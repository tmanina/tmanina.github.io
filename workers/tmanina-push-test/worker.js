import push from "../tmanina-push/worker.js"
import config from "./public.json"

const origin = "https://tmanina-test.pages.dev"
const hosts = new Set(["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"])

function bindings(env) {
  if (!env.PUSH_TEST_KV || !env.VAPID_PRIVATE_KEY) return null
  return {
    PUSH_KV: env.PUSH_TEST_KV,
    VAPID_PUBLIC_KEY: config.publicKey,
    VAPID_PRIVATE_KEY: env.VAPID_PRIVATE_KEY,
    VAPID_SUBJECT: origin,
    ALLOWED_ORIGIN: origin,
    TEST_PUSH: true,
  }
}

function allowedEndpoint(value) {
  try {
    const url = new URL(value)
    return url.protocol === "https:" && !url.username && !url.password && !url.port && hosts.has(url.hostname)
  } catch {
    return false
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const test = bindings(env)
    if (request.method === "GET" && url.pathname === "/health") {
      return Response.json({ service: "tmanina-push-test", ready: Boolean(test) }, { status: test ? 200 : 503 })
    }
    // Reject before parsing, writing a subscription or sending a message.
    if (request.headers.get("Origin") !== origin) return new Response(null, { status: 403 })
    if (!test) return new Response(null, { status: 503 })
    if (request.method === "POST") {
      const body = await request.clone().json().catch(() => null)
      const endpoint = url.pathname === "/unsubscribe" ? body?.endpoint : body?.subscription?.endpoint
      if (!allowedEndpoint(endpoint)) return new Response(null, { status: 400 })
      if (url.pathname === "/test" && body.targetUrl && !["/", "/?view=adhkar-list&id=morning", "/?view=khatma"].includes(body.targetUrl)) {
        return new Response(null, { status: 400 })
      }
    }
    return push.fetch(request, test)
  },
  async scheduled(event, env, ctx) {
    const test = bindings(env)
    if (test) await push.scheduled(event, test, ctx)
  },
}
