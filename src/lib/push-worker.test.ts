import config from "../../workers/tmanina-push-test/public.json"
import { createECDH, randomBytes, webcrypto } from "node:crypto"
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest"
import worker from "../../workers/tmanina-push-test/worker.js"

const testOrigin = "https://tmanina-test.pages.dev"
const endpoint = "https://fcm.googleapis.com/fcm/send/fixture"
const subscription = { endpoint, keys: { p256dh: "fixture", auth: "fixture" } }

function setup() {
  const kv = {
    list: vi.fn().mockResolvedValue({ keys: [], list_complete: true }),
    get: vi.fn().mockResolvedValue(null),
    put: vi.fn(),
    delete: vi.fn(),
  }
  const env = { PUSH_TEST_KV: kv, VAPID_PRIVATE_KEY: "unused-in-storage-tests" }
  function post(path: string, origin = testOrigin, body: unknown = { subscription, endpoint }) {
    return worker.fetch(new Request("https://example.invalid/" + path, {
      method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body),
    }), env)
  }
  return { kv, env, post }
}

describe("TEST Worker isolation", () => {
  beforeEach(() => { vi.stubGlobal("crypto", webcrypto) })
  afterEach(() => { vi.unstubAllGlobals() })
  it.each(["subscribe", "unsubscribe", "test"])("rejects official %s before any side effect", async path => {
    const { kv, post } = setup()
    expect((await post(path, "https://tmanina.github.io")).status).toBe(403)
    expect(kv.put).not.toHaveBeenCalled()
    expect(kv.delete).not.toHaveBeenCalled()
  })

  it("uses a separate subscription prefix for writes, cron and removals", async () => {
    const { kv, env, post } = setup()
    const response = await post("subscribe")
    expect(response.status).toBe(200)
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(testOrigin)
    const key = kv.put.mock.calls[0][0]
    expect(key).toMatch(/^test:sub:/)
    const waitUntil = vi.fn()
    await worker.scheduled({}, env, { waitUntil })
    await waitUntil.mock.calls[0][0]
    expect(kv.list).toHaveBeenCalledWith(expect.objectContaining({ prefix: "test:sub:" }))
    expect((await post("unsubscribe")).status).toBe(200)
    expect(kv.delete).toHaveBeenCalledWith(key)
  })

  it("sends via the supported manual redirect mode and rejects provider redirects", async () => {
    const { env, post } = setup()
    const server = createECDH("prime256v1")
    const device = createECDH("prime256v1")
    const original = config.publicKey
    config.publicKey = server.generateKeys().toString("base64url")
    env.VAPID_PRIVATE_KEY = Buffer.from(server.getPrivateKey().toString("hex").padStart(64, "0"), "hex").toString("base64url")
    const keys = { p256dh: device.generateKeys().toString("base64url"), auth: randomBytes(16).toString("base64url") }
    const provider = vi.fn().mockResolvedValueOnce(new Response(null, { status: 201 }))
      .mockResolvedValueOnce(new Response(null, { status: 302 }))
    vi.stubGlobal("fetch", provider)
    try {
      const send = () => post("test", testOrigin, { subscription: { endpoint, keys } })
      expect((await send()).status).toBe(200)
      expect(provider.mock.calls[0][1].redirect).toBe("manual")
      expect((await send()).status).toBe(502)
      expect(provider).toHaveBeenCalledTimes(2)
    } finally {
      config.publicKey = original
    }
  })

  it("does not use production KV as a fallback", async () => {
    const { kv } = setup()
    const r = await worker.fetch(new Request("https://example.invalid/health"), { PUSH_KV: kv })
    expect(r.status).toBe(503)
  })
})
