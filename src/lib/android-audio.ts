import { isAndroidTest } from "@/lib/android-test"

export type ListeningState = {
  title?: string; artist?: string; live?: boolean
  owner: string; playing: boolean; loading: boolean; ended: boolean; error: boolean
  position: number; duration: number
}
type Metadata = { title: string; artist: string; live?: boolean; way2Quran?: boolean }
type Listening = {
  control(options: Record<string, unknown>): Promise<void>
  addListener(event: "state", listener: (state: ListeningState) => void): { remove(): void }
}

export function listeningBridge() {
  if (!isAndroidTest()) return
  return (window as Window & { Capacitor?: { Plugins?: { Listening?: Listening } } }).Capacitor?.Plugins?.Listening
}

// A single native session owns playback even when the WebView goes into the background.
let counter = 0
export class AndroidAudio extends EventTarget {
  private handle?: { remove(): void }
  private owner = ""
  private source = ""
  private position = 0
  private level = 1
  private rate = 1
  private loading = false
  paused = true
  ended = false
  error = false
  duration = 0
  preload = "none"
  get readyState() { return this.loading ? 1 : 4 }
  constructor(private readonly metadata: (src: string) => Metadata) { super() }

  private command(action: string, values: Record<string, unknown> = {}) {
    if (this.owner) void listeningBridge()?.control({ action, owner: this.owner, ...values }).catch(() => this.fail())
  }
  private emit(name: string) { this.dispatchEvent(new Event(name)) }
  private fail() {
    if (this.error) return
    this.paused = this.error = true
    this.loading = false
    this.emit("error")
  }
  private update = (state: ListeningState) => {
    if (state.owner !== this.owner) {
      if (this.owner && (!this.paused || this.loading)) { this.paused = true; this.loading = false; this.emit("pause") }
      return
    }
    if (state.error) return this.fail()
    this.position = state.position / 1000
    if (this.duration !== state.duration / 1000) {
      this.duration = state.duration / 1000
      this.emit("loadedmetadata")
    }
    this.emit("timeupdate")
    if (state.ended) {
      if (!this.ended) {
        this.paused = this.ended = true
        this.emit("ended")
      }
      return
    }
    if (state.loading && !this.loading) this.emit("waiting")
    this.loading = state.loading
    if (state.playing && (this.paused || !this.started || this.ended)) {
      this.ended = false
      this.started = true
      this.paused = false
      this.emit("playing")
    } else if (!state.playing && !state.loading && !this.paused) {
      this.paused = true
      this.emit("pause")
    }
  }
  private started = false
  owns(owner: string) { return !!owner && this.owner === owner }
  get src() { return this.source }
  set src(value: string) {
    if (!value) this.command("stop")
    this.owner = ""
    this.source = value
    this.position = this.duration = 0
    this.paused = true
    this.error = this.ended = this.started = this.loading = false
  }
  get currentTime() { return this.position }
  set currentTime(seconds: number) {
    this.position = seconds
    this.command("seek", { position: Math.round(seconds * 1000) })
  }
  get volume() { return this.level }
  set volume(volume: number) { this.level = volume; this.command("volume", { volume }) }
  get playbackRate() { return this.rate }
  set playbackRate(rate: number) { this.rate = rate; this.command("rate", { rate }) }
  load() { /* ExoPlayer prepares the URL when play is requested. */ }
  removeAttribute(name: string) { if (name === "src") this.src = "" }
  private deadline = 0
  setSleepDeadline(sleepAt: number) {
    this.deadline = sleepAt
    this.command("sleep", { sleepAt })
  }
  pause() { this.command("pause") }
  async play() {
    const api = listeningBridge()
    if (!api || !this.source) throw new Error("No audio source")
    this.handle ??= api.addListener("state", this.update)
    const { way2Quran, ...metadata } = this.metadata(this.source)
    if (!this.owner) this.owner = (way2Quran ? "way2:" : "") + Date.now() + "-" + (++counter)
    this.error = this.ended = this.started = false
    await api.control({ action: "play", owner: this.owner, url: this.source, ...metadata,
      volume: this.level, rate: this.rate, ...(this.deadline ? { sleepAt: this.deadline } : {}) })
  }
  detach() { this.handle?.remove(); this.handle = undefined }
}

export function nativeAudio(metadata: (source: string) => Metadata) {
  return listeningBridge() ? new AndroidAudio(metadata) : null
}
