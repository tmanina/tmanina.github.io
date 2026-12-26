import { describe, expect, it } from "vitest"
import { resolvePushTarget } from "./push-target"

const PROD_ORIGIN = "https://tmanina.github.io"
const TEST_ORIGIN = "https://tmanina-test.pages.dev"
const PROD_URL = "https://tmanina-push.cheer-icky-runner.workers.dev"
const TEST_URL = "https://tmanina-push-test.cheer-icky-runner.workers.dev"

describe("resolvePushTarget", () => {
  it("allows production origin only on official builds", () => {
    const target = resolvePushTarget(PROD_ORIGIN, false, "")
    expect(target?.url).toBe(PROD_URL)
    expect(target?.publicKey.length).toBeGreaterThan(0)
  })

  it("allows test origin on testing builds with a test key", () => {
    expect(resolvePushTarget(TEST_ORIGIN, true, "test-key")).toEqual({
      url: TEST_URL,
      publicKey: "test-key",
    })
  })

  it.each([
    ["cross-build prod", PROD_ORIGIN, true, "test-key"],
    ["cross-build test", TEST_ORIGIN, false, "test-key"],
    ["missing test key", TEST_ORIGIN, true, ""],
    ["blank test key", TEST_ORIGIN, true, "   "],
    ["preview", "https://abc123.tmanina-test.pages.dev", true, "test-key"],
    ["spoofed subdomain", "https://tmanina.github.io.evil.example", false, ""],
    ["localhost", "http://localhost:3000", true, "test-key"],
  ] as const)("blocks %s", (_label, origin, testingBuild, testPublicKey) => {
    expect(resolvePushTarget(origin, testingBuild, testPublicKey)).toBeNull()
  })
})
