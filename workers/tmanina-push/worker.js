/**
 * Tmanina Background Web Push Worker (Cloudflare Workers + KV + Cron)
 * Zero external dependencies — pure Web Crypto API (RFC 8291 aes128gcm + RFC 8292 VAPID ES256).
 *
 * Required Bindings / Environment Variables in Cloudflare Dashboard:
 *  - KV Namespace binding: PUSH_KV
 *  - Cron Trigger:         * /5 * * * *  (every 5 minutes, without space)
 *  - Text variable:        VAPID_PUBLIC_KEY
 *  - Secret variable:      VAPID_PRIVATE_KEY
 *  - Text variable:        VAPID_SUBJECT    (e.g. mailto:your-email@example.com)
 *  - Text variable:        ALLOWED_ORIGIN   (e.g. https://tmanina.github.io)
 */

// The TEST worker also has a dedicated KV binding. Separate prefixes keep its
// scheduler isolated even if a namespace is accidentally bound incorrectly.
function subscriptionPrefix(env) {
  return env.TEST_PUSH === true ? "test:sub:" : "sub:"
}

const SUB_TTL_SECONDS = 180 * 24 * 60 * 60 // 180 days
const TRIGGER_WINDOW_MINUTES = 20 // Tolerates cron jitter while sentLog prevents duplicates

const textEncoder = new TextEncoder()

function b64uEncode(bytes) {
  let binary = ""
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function b64uDecode(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4)
  const binary = atob(padded)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

function concatBytes(...arrays) {
  const total = arrays.reduce((sum, a) => sum + a.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const a of arrays) {
    out.set(a, offset)
    offset += a.length
  }
  return out
}

async function hmacSha256(keyBytes, dataBytes) {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  )
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, dataBytes))
}

async function sha256Hex(str) {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", textEncoder.encode(str)))
  return Array.from(hash, b => b.toString(16).padStart(2, "0")).join("")
}

/** RFC 8292: Create ES256 VAPID Authorization header */
async function createVapidAuthHeader(endpoint, env) {
  const origin = new URL(endpoint).origin
  const header = b64uEncode(textEncoder.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })))
  const payload = b64uEncode(
    textEncoder.encode(
      JSON.stringify({
        aud: origin,
        exp: Math.floor(Date.now() / 1000) + 12 * 3600,
        sub: env.VAPID_SUBJECT || "mailto:admin@tmanina.github.io",
      })
    )
  )
  const unsigned = `${header}.${payload}`

  const pubRaw = b64uDecode(env.VAPID_PUBLIC_KEY)
  if (pubRaw.length !== 65 || pubRaw[0] !== 0x04) {
    throw new Error("Invalid VAPID_PUBLIC_KEY format")
  }
  const x = b64uEncode(pubRaw.slice(1, 33))
  const y = b64uEncode(pubRaw.slice(33, 65))
  const d = env.VAPID_PRIVATE_KEY

  const signingKey = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x, y, d, ext: true },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  )

  const sig = new Uint8Array(
    await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      signingKey,
      textEncoder.encode(unsigned)
    )
  )
  const jwt = `${unsigned}.${b64uEncode(sig)}`
  return `vapid t=${jwt}, k=${env.VAPID_PUBLIC_KEY}`
}

/** RFC 8291: Encrypt JSON payload using aes128gcm content encoding */
async function encryptWebPushPayload(subscription, payloadObj) {
  const uaPublicBytes = b64uDecode(subscription.keys.p256dh)
  const authSecret = b64uDecode(subscription.keys.auth)

  const asKeyPair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  )
  const asPublicBytes = new Uint8Array(await crypto.subtle.exportKey("raw", asKeyPair.publicKey))

  const uaPublicKey = await crypto.subtle.importKey(
    "raw",
    uaPublicBytes,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  )
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: uaPublicKey }, asKeyPair.privateKey, 256)
  )

  const salt = crypto.getRandomValues(new Uint8Array(16))

  // IKM derivation
  const prkKey = await hmacSha256(authSecret, ecdhSecret)
  const keyInfo = concatBytes(textEncoder.encode("WebPush: info\0"), uaPublicBytes, asPublicBytes)
  const ikm = await hmacSha256(prkKey, concatBytes(keyInfo, new Uint8Array([0x01])))

  // CEK & Nonce derivation
  const prk = await hmacSha256(salt, ikm)
  const cek = (
    await hmacSha256(
      prk,
      concatBytes(textEncoder.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([0x01]))
    )
  ).slice(0, 16)
  const nonce = (
    await hmacSha256(
      prk,
      concatBytes(textEncoder.encode("Content-Encoding: nonce\0"), new Uint8Array([0x01]))
    )
  ).slice(0, 12)

  // RFC 8188 single final record (plaintext + 0x02 delimiter)
  const plaintext = concatBytes(textEncoder.encode(JSON.stringify(payloadObj)), new Uint8Array([0x02]))
  const aesKey = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"])
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aesKey, plaintext)
  )

  // Binary header: salt(16) || rs(4: 4096) || idlen(1: 65) || asPublic(65) || ciphertext
  const recordSize = new Uint8Array([0x00, 0x00, 0x10, 0x00])
  const idLen = new Uint8Array([asPublicBytes.length])
  return concatBytes(salt, recordSize, idLen, asPublicBytes, ciphertext)
}

async function sendWebPush(subscription, payloadObj, env) {
  if (env.TEST_PUSH === true) payloadObj = { ...payloadObj, title: `TEST · ${payloadObj.title}` }
  const body = await encryptWebPushPayload(subscription, payloadObj)
  const authorization = await createVapidAuthHeader(subscription.endpoint, env)

  const res = await fetch(subscription.endpoint, {
    ...(env.TEST_PUSH === true ? { redirect: "manual" } : {}),
    method: "POST",
    headers: {
      Authorization: authorization,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "86400",
      Urgency: "high",
    },
    body,
  })
  return { ok: res.ok, status: res.status }
}

function isValidTime(value) {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}

function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number)
  return h * 60 + m
}

function getCorsHeaders(request, env) {
  const origin = request.headers.get("Origin") || ""
  const allowed = (env.ALLOWED_ORIGIN || "https://tmanina.github.io").trim()
  const isAllowed =
    origin === allowed ||
    origin === "http://localhost:3000" ||
    origin === "http://127.0.0.1:3000"
  return {
    "Access-Control-Allow-Origin": isAllowed ? origin : allowed,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  }
}

function jsonResponse(data, status, corsHeaders) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders },
  })
}

function validateSubscription(sub) {
  return (
    sub &&
    typeof sub.endpoint === "string" &&
    sub.endpoint.startsWith("https://") &&
    sub.keys &&
    typeof sub.keys.p256dh === "string" &&
    typeof sub.keys.auth === "string"
  )
}

export default {
  async fetch(request, env) {
    const corsHeaders = getCorsHeaders(request, env)
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders })
    }

    const url = new URL(request.url)

    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
      return jsonResponse({ ok: true, service: "tmanina-push" }, 200, corsHeaders)
    }

    if (request.method !== "POST") {
      return jsonResponse({ error: "Method not allowed" }, 405, corsHeaders)
    }

    let body
    try {
      body = await request.json()
    } catch {
      return jsonResponse({ error: "Invalid JSON" }, 400, corsHeaders)
    }

    // POST /subscribe — save or update device schedule
    if (url.pathname === "/subscribe") {
      const { subscription, timezoneOffset, adhkar, khatma } = body || {}
      if (!validateSubscription(subscription)) {
        return jsonResponse({ error: "Invalid subscription" }, 400, corsHeaders)
      }

      const key = `${subscriptionPrefix(env)}${(await sha256Hex(subscription.endpoint)).slice(0, 32)}`
      const existingRaw = await env.PUSH_KV.get(key)
      const existing = existingRaw ? JSON.parse(existingRaw) : null

      const nextAdhkar = {
        enabled: Boolean(adhkar?.enabled),
        morning: isValidTime(adhkar?.morning) ? adhkar.morning : "07:00",
        evening: isValidTime(adhkar?.evening) ? adhkar.evening : "18:00",
      }
      const nextKhatma = {
        enabled: Boolean(khatma?.enabled),
        time: isValidTime(khatma?.time) ? khatma.time : "20:00",
        planName: typeof khatma?.planName === "string" ? khatma.planName.slice(0, 80) : "خطة ختم القرآن",
      }

      // Preserve sentLog for unchanged times; reset if user picked a new time
      const sentLog = { ...(existing?.sentLog || {}) }
      if (existing?.adhkar?.morning !== nextAdhkar.morning) delete sentLog.morning
      if (existing?.adhkar?.evening !== nextAdhkar.evening) delete sentLog.evening
      if (existing?.khatma?.time !== nextKhatma.time) delete sentLog.khatma

      const extra = env.TEST_PUSH === true ? {
        salawat: body.extra?.salawat === true,
        night: isValidTime(body.extra?.night) ? body.extra.night : null,
        prayers: Array.isArray(body.extra?.prayers) ? body.extra.prayers.slice(0, 150)
          .filter(n => Number.isSafeInteger(n) && n > 0 && n % 10 < 5) : [],
      } : undefined
      if (extra && extra.night !== existing?.extra?.night) delete sentLog.night

      const record = {
        extra,
        subscription: {
          endpoint: subscription.endpoint,
          keys: {
            p256dh: subscription.keys.p256dh,
            auth: subscription.keys.auth,
          },
        },
        timezoneOffset:
          typeof timezoneOffset === "number" && Number.isFinite(timezoneOffset)
            ? Math.max(-840, Math.min(840, Math.round(timezoneOffset)))
            : -120,
        adhkar: nextAdhkar,
        khatma: nextKhatma,
        sentLog,
        updatedAt: Date.now(),
      }

      await env.PUSH_KV.put(key, JSON.stringify(record), { expirationTtl: SUB_TTL_SECONDS })
      return jsonResponse({ ok: true }, 200, corsHeaders)
    }

    // POST /unsubscribe — remove device schedule
    if (url.pathname === "/unsubscribe") {
      const endpoint = body?.endpoint
      if (typeof endpoint !== "string" || !endpoint.startsWith("https://")) {
        return jsonResponse({ error: "Invalid endpoint" }, 400, corsHeaders)
      }
      const key = `${subscriptionPrefix(env)}${(await sha256Hex(endpoint)).slice(0, 32)}`
      await env.PUSH_KV.delete(key)
      return jsonResponse({ ok: true }, 200, corsHeaders)
    }

    // POST /test — send an immediate real Web Push to verify closed-app delivery
    if (url.pathname === "/test") {
      const { subscription, title, body: msgBody, targetUrl } = body || {}
      if (!validateSubscription(subscription)) {
        return jsonResponse({ error: "Invalid subscription" }, 400, corsHeaders)
      }
      try {
        const result = await sendWebPush(
          subscription,
          {
            title: typeof title === "string" ? title.slice(0, 100) : "تذكير من طمأنينة 📖",
            body:
              typeof msgBody === "string"
                ? msgBody.slice(0, 220)
                : "إشعارات الخلفية تعمل بنجاح حتى عند إغلاق التطبيق!",
            tag: "tmanina-push-test",
            url: typeof targetUrl === "string" && targetUrl.startsWith("/") ? targetUrl : "/",
          },
          env
        )
        return jsonResponse({ ok: result.ok, status: result.status }, result.ok ? 200 : 502, corsHeaders)
      } catch (err) {
        return jsonResponse({ ok: false, error: String(err?.message || "Push failed") }, 500, corsHeaders)
      }
    }

    return jsonResponse({ error: "Not found" }, 404, corsHeaders)
  },

  /** Cron Trigger (runs every 5 minutes) — dispatches due Adhkar & Khatma reminders */
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(runScheduledReminders(env))
  },
}

async function runScheduledReminders(env) {
  if (!env.PUSH_KV || !env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return

  let cursor
  const nowMs = Date.now()

  do {
    const page = await env.PUSH_KV.list({ prefix: subscriptionPrefix(env), cursor, limit: 100 })
    cursor = page.list_complete ? undefined : page.cursor

    await Promise.all(
      page.keys.map(async ({ name }) => {
        const raw = await env.PUSH_KV.get(name)
        if (!raw) return
        let record
        try {
          record = JSON.parse(raw)
        } catch {
          return
        }
        if (!validateSubscription(record.subscription)) return

        // Convert UTC -> user local wall-clock time using JS getTimezoneOffset() convention
        const offsetMin = typeof record.timezoneOffset === "number" ? record.timezoneOffset : -120
        const localDateObj = new Date(nowMs - offsetMin * 60_000)
        const localDate = localDateObj.toISOString().slice(0, 10)
        const localMinutes = localDateObj.getUTCHours() * 60 + localDateObj.getUTCMinutes()

        const sentLog = record.sentLog || {}
        const dueNotifications = []

        const checkSlot = (kind, enabled, hhmm, payload) => {
          if (!enabled || !isValidTime(hhmm)) return
          if (sentLog[kind] === localDate) return
          const targetMin = timeToMinutes(hhmm)
          const diff = localMinutes - targetMin
          if (diff >= 0 && diff < TRIGGER_WINDOW_MINUTES) {
            dueNotifications.push({ kind, payload })
          }
        }

        checkSlot("morning", record.adhkar?.enabled, record.adhkar?.morning, {
          title: "حان وقت أذكار الصباح ☀️",
          body: "ابدأ يومك بحفظ الله واطمئنان قلبك — افتح أذكار الصباح في طمأنينة.",
          tag: "tmanina-adhkar-morning",
          url: "/?view=adhkar-list&id=morning",
        })

        checkSlot("evening", record.adhkar?.enabled, record.adhkar?.evening, {
          title: "حان وقت أذكار المساء 🌙",
          body: "حصّن نفسك بأذكار المساء — افتح طمأنينة واقرأ وردك.",
          tag: "tmanina-adhkar-evening",
          url: "/?view=adhkar-list&id=evening",
        })

        checkSlot("khatma", record.khatma?.enabled, record.khatma?.time, {
          title: "حان موعد وردك القرآني 📖",
          body: `لا تنسَ وردك اليومي في ${record.khatma?.planName || "خطة ختم القرآن"} — افتح مصحفك الآن.`,
          tag: "tmanina-khatma-daily",
          url: "/?view=khatma",
        })

        if (env.TEST_PUSH === true && record.extra) {
          const extra = record.extra
          const url = "/?view=prayer-times"
          checkSlot("night", true, extra.night, {
            title: "تذكير بقيام الليل", body: "حان موعدك لقيام الليل.", tag: "test-night", url,
          })
          const nowMinute = Math.floor(nowMs / 60000)
          const slot = nowMinute - localMinutes % 30
          if (extra.salawat && nowMinute - slot < 15 && sentLog.salawat !== slot) {
            dueNotifications.push({ kind: "salawat", stamp: slot, payload: {
              title: "صلِّ على محمد ﷺ", body: "تذكير الصلاة على النبي", tag: "test-salawat", url,
            } })
          }
          const names = ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"]
          for (const entry of extra.prayers || []) {
            const age = nowMinute - Math.floor(entry / 10)
            if (age < 0 || age >= 15 || sentLog.prayer === entry) continue
            dueNotifications.push({ kind: "prayer", stamp: entry, payload: {
              title: "حان وقت صلاة " + names[entry % 10], body: "مواقيت الصلاة", tag: "test-prayer", url,
            } })
            break
          }
        }

        if (!dueNotifications.length) return

        let changed = false
        for (const item of dueNotifications) {
          try {
            const res = await sendWebPush(record.subscription, item.payload, env)
            if (res.status === 404 || res.status === 410) {
              // Subscription expired on device -> prune from KV
              await env.PUSH_KV.delete(name)
              return
            }
            if (res.ok) {
              sentLog[item.kind] = item.stamp ?? localDate
              changed = true
            }
          } catch {
            // Keep unsent so next 5-minute tick can retry within window
          }
        }

        if (changed) {
          record.sentLog = sentLog
          await env.PUSH_KV.put(name, JSON.stringify(record), { expirationTtl: SUB_TTL_SECONDS })
        }
      })
    )
  } while (cursor)
}
