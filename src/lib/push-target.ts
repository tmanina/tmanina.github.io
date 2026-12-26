// Public Cloudflare Worker endpoint & public VAPID applicationServerKey (no secrets here!)
const PUSH_WORKER_URL = "https://tmanina-push.cheer-icky-runner.workers.dev"
const VAPID_PUBLIC_KEY =
  "BCQW9uloU7vn3jXk5oPb6dJN8EjSVlsvEeRk-Cf4C49bWAfzbYg4qCyaSKNb71_WeYCF1NWGqveaaRFENKdir48"

export function resolvePushTarget(origin: string, testingBuild: boolean, testPublicKey: string) {
  if (testingBuild) {
    if (origin !== "https://tmanina-test.pages.dev" || !testPublicKey.trim() || testPublicKey === VAPID_PUBLIC_KEY) return null
    return { url: "https://tmanina-push-test.cheer-icky-runner.workers.dev", publicKey: testPublicKey }
  }
  if (origin !== "https://tmanina.github.io") return null
  return { url: PUSH_WORKER_URL, publicKey: VAPID_PUBLIC_KEY }
}
