"use client"

import { nativeAudio, type AndroidAudio } from "@/lib/android-audio"

/**
 * Singleton HTML5 Audio engine for Adhkar & Dua playback.
 * - Plays individual dhikrs/duas ONCE cleanly (never auto-repeats N times unless user enables loop).
 * - Supports full-category playlists, seeking (-10s / +10s / scrub), speed control (0.75x..1.5x), and optional loop.
 */

export const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5] as const
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number]

export interface AdhkarAudioState {
  /** Unique playback identifier: e.g. "category:morning" or "dhikr:morning-2" or "dua:quranic-0" */
  activeId: string | null
  title: string
  sectionLabel: string
  isPlaying: boolean
  isLoading: boolean
  currentTime: number
  duration: number
  /** Playback progress within current track (0..1) */
  progress: number
  playbackRate: PlaybackSpeed
  loop: boolean
  currentTrack: number
  totalTracks: number
}

type Listener = (state: AdhkarAudioState) => void

const IDLE_STATE: AdhkarAudioState = {
  activeId: null,
  title: "",
  sectionLabel: "الأذكار",
  isPlaying: false,
  isLoading: false,
  currentTime: 0,
  duration: 0,
  progress: 0,
  playbackRate: 1,
  loop: false,
  currentTrack: 0,
  totalTracks: 0,
}

class AdhkarAudioEngine {
  private audio: HTMLAudioElement | AndroidAudio | null = null
  private state: AdhkarAudioState = { ...IDLE_STATE }
  private listeners = new Set<Listener>()
  private queue: string[] = []
  private queueIndex = 0
  private playRequest = 0
  private onCompleteCb: (() => void) | null = null
  private onErrorCb: ((message: string) => void) | null = null

  private ensureAudio(): HTMLAudioElement | AndroidAudio | null {
    if (typeof window === "undefined") return null
    if (!this.audio) {
      const el = nativeAudio(() => ({ title: this.state.title, artist: "طمأنينة · " + this.state.sectionLabel })) ?? new Audio()
      el.preload = "metadata"
      el.addEventListener("playing", () => {
        this.setState({ isPlaying: true, isLoading: false })
      })
      el.addEventListener("waiting", () => {
        if (this.state.activeId) this.setState({ isLoading: true })
      })
      el.addEventListener("loadedmetadata", () => {
        if (el.duration && Number.isFinite(el.duration)) {
          this.setState({ duration: el.duration })
        }
      })
      el.addEventListener("durationchange", () => {
        if (el.duration && Number.isFinite(el.duration)) {
          this.setState({ duration: el.duration })
        }
      })
      el.addEventListener("pause", () => {
        if (this.state.activeId && !el.ended) {
          this.setState({ isPlaying: false, isLoading: false })
        }
      })
      el.addEventListener("timeupdate", () => {
        const dur = el.duration && Number.isFinite(el.duration) ? el.duration : 0
        const cur = Number.isFinite(el.currentTime) ? el.currentTime : 0
        this.setState({
          currentTime: cur,
          duration: dur,
          progress: dur > 0 ? Math.min(1, cur / dur) : 0,
        })
      })
      el.addEventListener("ended", () => {
        this.handleTrackEnded()
      })
      el.addEventListener("error", () => {
        if (!el.error || !this.state.activeId) return
        const cb = this.onErrorCb
        this.stop()
        cb?.("تعذّر تشغيل الصوت الآن — تحقّق من اتصالك بالإنترنت وحاول مجدداً.")
      })
      this.audio = el
    }
    return this.audio
  }

  private setState(patch: Partial<AdhkarAudioState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((fn) => fn(this.state))
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    listener(this.state)
    return () => {
      this.listeners.delete(listener)
    }
  }

  // Only the floating player needs the continuous progress events.
  subscribeControls(listener: Listener) {
    let previous: AdhkarAudioState | undefined
    return this.subscribe(state => {
      if (previous?.activeId === state.activeId && previous.isPlaying === state.isPlaying &&
          previous.isLoading === state.isLoading) return
      previous = state
      listener(state)
    })
  }

  getState(): AdhkarAudioState {
    return this.state
  }

  private handleTrackEnded() {
    if (this.state.loop && this.queue.length === 1) {
      // Optional user-enabled loop on single track
      this.playCurrentQueueItem()
      return
    }

    if (this.queueIndex + 1 < this.queue.length) {
      this.queueIndex += 1
      this.playCurrentQueueItem()
      return
    }

    if (this.state.loop && this.queue.length > 1) {
      this.queueIndex = 0
      this.playCurrentQueueItem()
      return
    }

    const doneCb = this.onCompleteCb
    // Keep player open in paused-at-end state or stop cleanly
    this.setState({ isPlaying: false, isLoading: false, progress: 1 })
    doneCb?.()
  }

  // A late rejection from an interrupted load must never stop the next track.
  private startPlayback(audio: HTMLAudioElement | AndroidAudio) {
    const request = ++this.playRequest
    void audio.play().catch(() => {
      if (request !== this.playRequest) return
      const cb = this.onErrorCb
      this.stop()
      cb?.("تعذّر تشغيل الصوت الآن — تحقّق من اتصالك بالإنترنت وحاول مجدداً.")
    })
  }

  private playCurrentQueueItem() {
    const audio = this.ensureAudio()
    if (!audio) return
    const url = this.queue[this.queueIndex]
    if (!url) {
      this.stop()
      return
    }
    this.setState({
      currentTrack: this.queueIndex + 1,
      totalTracks: this.queue.length,
      isLoading: true,
      currentTime: 0,
      duration: 0,
      progress: 0,
    })
    audio.src = url
    audio.playbackRate = this.state.playbackRate
    audio.currentTime = 0
    this.startPlayback(audio)
  }

  /**
   * Plays a full category playlist (single full-chapter track or ordered list of tracks).
   */
  playPlaylist(options: {
    id: string
    title: string
    sectionLabel?: string
    urls: string[]
    onError?: (message: string) => void
  }) {
    const { id, title, sectionLabel = "الأذكار", urls, onError } = options
    if (urls.length === 0) {
      onError?.("لا يتوفر تسجيل صوتي لهذا القسم حالياً.")
      return
    }

    if (this.state.activeId === id) {
      this.togglePause()
      return
    }

    const preservedRate = this.state.playbackRate
    this.stop()
    this.queue = [...urls]
    this.queueIndex = 0
    this.onCompleteCb = null
    this.onErrorCb = onError ?? null
    this.setState({
      activeId: id,
      title,
      sectionLabel,
      isPlaying: false,
      isLoading: true,
      playbackRate: preservedRate,
      loop: false,
      currentTrack: 1,
      totalTracks: urls.length,
      currentTime: 0,
      duration: 0,
      progress: 0,
    })
    this.playCurrentQueueItem()
  }

  /**
   * Plays a single dhikr or dua ONCE cleanly (no forced repeat).
   * Loop is OFF by default and can be toggled manually from the floating player.
   */
  playSingle(options: {
    id: string
    title: string
    sectionLabel?: string
    url: string
    onComplete?: () => void
    onError?: (message: string) => void
  }) {
    const { id, title, sectionLabel = "الأذكار", url, onComplete, onError } = options
    if (!url) {
      onError?.("لا يتوفر تسجيل صوتي لهذا العنصر حالياً.")
      return
    }

    if (this.state.activeId === id) {
      this.togglePause()
      return
    }

    const preservedRate = this.state.playbackRate
    this.stop()
    this.queue = [url]
    this.queueIndex = 0
    this.onCompleteCb = onComplete ?? null
    this.onErrorCb = onError ?? null
    this.setState({
      activeId: id,
      title,
      sectionLabel,
      isPlaying: false,
      isLoading: true,
      playbackRate: preservedRate,
      loop: false,
      currentTrack: 1,
      totalTracks: 1,
      currentTime: 0,
      duration: 0,
      progress: 0,
    })
    this.playCurrentQueueItem()
  }

  togglePause() {
    const audio = this.audio
    if (!audio || !this.state.activeId) return
    if (audio.paused) {
      if (audio.ended || (audio.duration > 0 && audio.currentTime >= audio.duration - 0.1)) {
        this.queueIndex = 0
        this.playCurrentQueueItem()
        return
      }
      audio.playbackRate = this.state.playbackRate
      this.setState({ isLoading: true })
      this.startPlayback(audio)
    } else {
      this.playRequest++
      audio.pause()
      this.setState({ isPlaying: false, isLoading: false })
    }
  }

  seekTo(seconds: number) {
    const audio = this.audio
    if (!audio || !this.state.activeId) return
    const dur = audio.duration && Number.isFinite(audio.duration) ? audio.duration : this.state.duration
    const clamped = Math.max(0, Math.min(dur || seconds, seconds))
    audio.currentTime = clamped
    this.setState({
      currentTime: clamped,
      progress: dur > 0 ? clamped / dur : 0,
    })
  }

  seekBy(deltaSeconds: number) {
    const audio = this.audio
    if (!audio || !this.state.activeId) return
    this.seekTo((audio.currentTime || 0) + deltaSeconds)
  }

  cycleSpeed() {
    const idx = PLAYBACK_SPEEDS.indexOf(this.state.playbackRate)
    const next = PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length]
    if (this.audio) {
      this.audio.playbackRate = next
    }
    this.setState({ playbackRate: next })
  }

  toggleLoop() {
    this.setState({ loop: !this.state.loop })
  }

  stop() {
    this.playRequest++
    if (this.audio) {
      this.audio.pause()
      this.audio.removeAttribute("src")
      this.audio.load()
    }
    this.queue = []
    this.queueIndex = 0
    this.onCompleteCb = null
    this.onErrorCb = null
    const preservedRate = this.state.playbackRate
    this.state = { ...IDLE_STATE, playbackRate: preservedRate }
    this.listeners.forEach((fn) => fn(this.state))
  }
}

export const adhkarAudio = new AdhkarAudioEngine()
