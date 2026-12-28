import { afterEach, describe, expect, it, vi } from "vitest"
import worker from "../../workers/tmanina-chat-test/worker.js"

const origin = "https://tmanina-test.pages.dev"
function request(source = origin, question = "سؤال") {
  const body = JSON.stringify({ question })
  return new Request("https://example.test/chat", {
    method: "POST",
    headers: { Origin: source, "Content-Type": "application/json", "Content-Length": String(Buffer.byteLength(body)) },
    body,
  })
}

describe("TEST chat", () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it("does not call the provider for other sites, missing secrets, invalid or limited requests", async () => {
    const provider = vi.fn()
    vi.stubGlobal("fetch", provider)
    const env = { DAHL_API_KEY: "fixture", CHAT_LIMIT: { limit: async () => ({ success: false }) } }
    expect((await worker.fetch(request("https://example.org"), env)).status).toBe(403)
    expect((await worker.fetch(request(), {})).status).toBe(503)
    expect((await worker.fetch(request(origin, " "), env)).status).toBe(400)
    expect((await worker.fetch(request(), env)).status).toBe(429)
    expect(provider).not.toHaveBeenCalled()
  })

  it("limits source links to trusted hosts and suppresses internal reasoning", async () => {
    const content = "<think>hidden</think>جواب [أ](https://dorar.net/a) [ب](https://dorar.net.example.org)"
    vi.stubGlobal("fetch", async () => Response.json({ choices: [{ message: { content } }] }))
    const response = await worker.fetch(request("https://localhost"), {
      DAHL_API_KEY: "fixture", CHAT_LIMIT: { limit: async () => ({ success: true }) },
    })
    expect(await response.json()).toEqual({ text: "جواب أ ب", sources: ["https://dorar.net/a"] })
  })
})
