"use client"

import { usePlayerCommands } from "./assistant-player"

import { useLanguage } from "@/components/language-provider"
import { useListening } from "@/components/use-listening"
import * as React from "react"
import { Timer, Volume2 } from "lucide-react"
import { CompactPlayer, NowListening, useRecoveredSession } from "./now-listening"
import s from "./recitation.module.css"
import { useRadioContext, VERSE_PLAYER_ID } from "@/contexts/radio-context"
import { FloatingToast } from "@/components/floating-toast"
import { Today } from "@/components/today"
import type { ToastVariant } from "@/components/floating-toast"

const RADIOS = [
    {
        id: 90000,
        name: "إذاعة القرآن الكريم من القاهرة",
        shortName: "القاهرة",
        url: "https://stream.zeno.fm/ru2hqnplhk7uv",
    },
    {
        id: 90029,
        name: "المنشاوي - اذاعة القران الكريم",
        shortName: "المنشاوي",
        url: "https://radio.alhuwayni.com/listen/alminshawi/radio.mp3",
    },
    {
        id: 90030,
        name: "الرقية الشرعية",
        shortName: "الرقية الشرعية",
        url: "https://qurango.net/radio/roqiah",
    },
]

export function MiniRadioPlayer({ hideWhenIdle = false, dedicatedPlayer = false, openCalendar }: { hideWhenIdle?: boolean; dedicatedPlayer?: boolean; openCalendar?: () => void }) {
  const { t } = useLanguage()
    const [isPlaying, setIsPlaying] = React.useState(false)
    const [volume, setVolume] = React.useState(0.7)
    const [audioError, setAudioError] = React.useState(false)
    const [isBuffering, setIsBuffering] = React.useState(false)
    const [currentRadioIndex, setCurrentRadioIndex] = React.useState(0)
    const [toast, setToast] = React.useState<{ message: string; variant: ToastVariant } | null>(null)
    const handleCloseToast = React.useCallback(() => setToast(null), [])

    const currentRadio = RADIOS[currentRadioIndex]
    const { audioRef, browserRef, native } = useListening({
        metadata: url => ({title: RADIOS.find(r => r.url === url)?.name || "إذاعة القرآن الكريم", artist: "طمأنينة · بث مباشر", live: true}),
        playing: () => {
            wantsPlaybackRef.current = true
            setActiveRadio(currentRadioRef.current.id, true)
            handlePlaying()
        },
        pause: () => {
            wantsPlaybackRef.current = false
            startingPlaybackRef.current = false
            clearRecoveryTimers()
            setIsPlaying(false)
            setIsBuffering(false)
        },
        error: () => handleAudioError(),
        ended: () => handleEnded(),
    })
    const retryCountRef = React.useRef(0)
    const retryTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
    const stallTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
    const wantsPlaybackRef = React.useRef(false)
    const startingPlaybackRef = React.useRef(false)
    const currentRadioRef = React.useRef(currentRadio)
    const playRequestRef = React.useRef(0)
    const prevRadioNameRef = React.useRef(currentRadio.name)
    const { activeRadioId, activeIsPlaying, setActiveRadio } = useRadioContext()

    // Handle volume changes
    React.useEffect(() => {
        if (audioRef.current) {
            audioRef.current.volume = volume
        }
    }, [volume])

    const clearRecoveryTimers = React.useCallback(() => {
        if (retryTimerRef.current) clearTimeout(retryTimerRef.current)
        if (stallTimerRef.current) clearTimeout(stallTimerRef.current)
        retryTimerRef.current = null
        stallTimerRef.current = null
    }, [])

    const stopPlayback = React.useCallback((updateContext: boolean) => {
        wantsPlaybackRef.current = false
        startingPlaybackRef.current = false
        playRequestRef.current++
        clearRecoveryTimers()
        retryCountRef.current = 0
        audioRef.current?.pause()
        setIsPlaying(false)
        setIsBuffering(false)
        if (updateContext) setActiveRadio(currentRadioRef.current.id, false)
    }, [clearRecoveryTimers, setActiveRadio])

    // Retry only while this station is still the one the listener chose.
    const scheduleReconnect = (radio = currentRadioRef.current) => {
        if (!wantsPlaybackRef.current || currentRadioRef.current.id !== radio.id || retryTimerRef.current) return
        if (stallTimerRef.current) clearTimeout(stallTimerRef.current)
        stallTimerRef.current = null

        if (retryCountRef.current >= 5) {
            stopPlayback(true)
            setAudioError(true)
            setToast({ message: 'تعذر إعادة الاتصال بالراديو، اضغط للتشغيل مجددًا', variant: 'warning' })
            return
        }

        const delay = Math.min(2000 * ++retryCountRef.current, 10000)
        setIsPlaying(false)
        setIsBuffering(true)
        retryTimerRef.current = setTimeout(() => {
            retryTimerRef.current = null
            if (!wantsPlaybackRef.current || currentRadioRef.current.id !== radio.id || !audioRef.current) return

            const audio = audioRef.current
            const request = ++playRequestRef.current
            startingPlaybackRef.current = true
            audio.src = radio.url
            audio.load()
            audio.play().then(() => {
                if (request === playRequestRef.current) startingPlaybackRef.current = false
            }).catch((err) => {
                if (request !== playRequestRef.current || !wantsPlaybackRef.current) return
                startingPlaybackRef.current = false
                if (err instanceof DOMException && err.name === 'NotAllowedError') {
                    stopPlayback(true)
                    setAudioError(true)
                    setToast({ message: 'اضغط للتشغيل مجددًا', variant: 'warning' })
                } else {
                    scheduleReconnect(radio)
                }
            })
        }, delay)
    }

    const [timerOpen, setTimerOpen] = React.useState(false)
    const [deadline, setDeadline] = React.useState(0)
    const [remaining, setRemaining] = React.useState(0)
    const setTimer = React.useCallback((minutes: number) => {
        const until = minutes ? Date.now() + minutes * 60000 : 0
        native?.setSleepDeadline(until)
        setDeadline(until)
        setRemaining(minutes * 60)
        setTimerOpen(false)
    }, [native])

    React.useEffect(() => {
        if (!deadline) return
        const tick = () => {
            const left = Math.ceil((deadline - Date.now()) / 1000)
            if (left > 0) return setRemaining(left)
            setTimer(0)
            stopPlayback(true)
            setToast({ message: "توقّف البث لانتهاء المؤقّت", variant: "info" })
        }
        const id = window.setInterval(tick, 1000)
        document.addEventListener("visibilitychange", tick)
        return () => {
            window.clearInterval(id)
            document.removeEventListener("visibilitychange", tick)
        }
    }, [deadline, setTimer, stopPlayback])
    const countdown = remaining ? Math.floor(remaining / 60) + ":" + String(remaining % 60).padStart(2, "0") : ""

    // Sync with RadioContext: pause if another component starts playing a different radio
    React.useEffect(() => {
        if (activeRadioId !== null && activeRadioId !== currentRadio.id && activeIsPlaying) {
            setTimer(0)
            if (wantsPlaybackRef.current) stopPlayback(false)
        }
    }, [activeRadioId, activeIsPlaying, currentRadio.id, stopPlayback, setTimer])

    const togglePlay = () => {
        if (!audioRef.current) return

        if (wantsPlaybackRef.current) {
            stopPlayback(true)
        } else {
            wantsPlaybackRef.current = true
            currentRadioRef.current = currentRadio
            retryCountRef.current = 0
            clearRecoveryTimers()
            setActiveRadio(currentRadio.id, true)
            setAudioError(false)
            setIsBuffering(true)
            startingPlaybackRef.current = true
            if (audioError || !audioRef.current.src) {
                audioRef.current.src = currentRadio.url
                audioRef.current.load()
            }
            const request = ++playRequestRef.current
            audioRef.current.play()
                .then(() => {
                    if (request !== playRequestRef.current || !wantsPlaybackRef.current) return
                    startingPlaybackRef.current = false
                    setIsPlaying(true)
                    setIsBuffering(false)
                    setAudioError(false)
                    retryCountRef.current = 0
                })
                .catch((err) => {
                    if (request !== playRequestRef.current || !wantsPlaybackRef.current) return
                    startingPlaybackRef.current = false
                    if (err instanceof DOMException && err.name === 'NotAllowedError') {
                        stopPlayback(true)
                        setAudioError(true)
                        setToast({ message: 'اضغط للتشغيل مجددًا', variant: 'warning' })
                    } else {
                        scheduleReconnect(currentRadio)
                    }
                })
        }
    }

    const selectRadio = (index: number) => {
        if (currentRadioIndex === index) return

        const radio = RADIOS[index]
        clearRecoveryTimers()
        retryCountRef.current = 0
        wantsPlaybackRef.current = true
        startingPlaybackRef.current = true
        currentRadioRef.current = radio
        setCurrentRadioIndex(index)

        if (!audioRef.current) return

        playRequestRef.current++
        audioRef.current.pause()
        audioRef.current.src = radio.url
        audioRef.current.load()
        setActiveRadio(radio.id, true)
        setIsBuffering(true)
        setAudioError(false)
        const request = ++playRequestRef.current
        audioRef.current.play()
            .then(() => {
                if (request !== playRequestRef.current || !wantsPlaybackRef.current) return
                startingPlaybackRef.current = false
                setIsPlaying(true)
                setIsBuffering(false)
                setAudioError(false)
                retryCountRef.current = 0
            })
            .catch((err) => {
                if (request !== playRequestRef.current || !wantsPlaybackRef.current) return
                startingPlaybackRef.current = false
                if (err instanceof DOMException && err.name === 'NotAllowedError') {
                    stopPlayback(true)
                    setAudioError(true)
                    setToast({ message: 'اضغط للتشغيل مجددًا', variant: 'warning' })
                } else {
                    scheduleReconnect(radio)
                }
            })
    }

    usePlayerCommands(activeRadioId === currentRadio.id, wantsPlaybackRef.current, togglePlay, setTimer, index => {
        if (!RADIOS[index]) return
        if (index !== currentRadioIndex) selectRadio(index)
        else if (!wantsPlaybackRef.current) togglePlay()
    })

    const renderRadioButtons = () => (
        RADIOS.map((radio, index) => (
            <button
                key={radio.id}
                type="button"
                aria-pressed={currentRadioIndex === index}
                onClick={() => selectRadio(index)}
            >
                {t(radio.shortName)}
            </button>
        ))
    )

    // Refs for Media Session handlers (defined after togglePlay to avoid TDZ)
    const togglePlayRef = React.useRef(togglePlay)

    React.useEffect(() => {
        togglePlayRef.current = togglePlay
    })

    // Media Session API - show playing info in mobile notification/lock screen
    React.useEffect(() => {
        if (native) return
        if (!('mediaSession' in navigator) || activeRadioId !== currentRadio.id) return

        navigator.mediaSession.metadata = new MediaMetadata({
            title: currentRadio.name,
            artist: 'إذاعة القرآن الكريم',
            album: 'راديو القرآن',
            artwork: [
                { src: '/icon-192x192.png', sizes: '192x192', type: 'image/png' },
                { src: '/icon-512x512.png', sizes: '512x512', type: 'image/png' },
            ]
        })

        navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused'

        // Register handlers — they use refs to always have fresh state
        navigator.mediaSession.setActionHandler('play', () => {
            if (audioRef.current && !wantsPlaybackRef.current) {
                togglePlayRef.current()
            }
        })

        navigator.mediaSession.setActionHandler('pause', () => {
            if (audioRef.current && wantsPlaybackRef.current) {
                togglePlayRef.current()
            }
        })

        navigator.mediaSession.setActionHandler('stop', () => {
            stopPlayback(true)
        })

        return () => {
            if ('mediaSession' in navigator) {
                navigator.mediaSession.metadata = null
                navigator.mediaSession.setActionHandler('play', null)
                navigator.mediaSession.setActionHandler('pause', null)
                navigator.mediaSession.setActionHandler('stop', null)
            }
        }
    }, [isPlaying, currentRadio, activeRadioId, stopPlayback])

    const handleAudioError = () => {
        startingPlaybackRef.current = false
        if (wantsPlaybackRef.current) scheduleReconnect()
    }

    const handleWaiting = () => {
        if (!wantsPlaybackRef.current || stallTimerRef.current) return
        setIsBuffering(true)
        stallTimerRef.current = setTimeout(() => {
            stallTimerRef.current = null
            if (wantsPlaybackRef.current && audioRef.current &&
                audioRef.current.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) {
                scheduleReconnect()
            }
        }, 15000)
    }

    const handlePlaying = () => {
        if (!wantsPlaybackRef.current) {
            audioRef.current?.pause()
            return
        }
        clearRecoveryTimers()
        retryCountRef.current = 0
        startingPlaybackRef.current = false
        setIsBuffering(false)
        setIsPlaying(true)
        setAudioError(false)

        // Show a notification when a new station starts playing
        if (prevRadioNameRef.current !== currentRadio.name) {
            prevRadioNameRef.current = currentRadio.name
            setToast({
                message: `جاري تشغيل ${currentRadio.name}`,
                variant: 'info',
            })
        }
    }

    const handleEnded = () => {
        startingPlaybackRef.current = false
        if (wantsPlaybackRef.current) scheduleReconnect()
    }

    const handlePause = () => {
        setIsPlaying(false)
        if (wantsPlaybackRef.current && !startingPlaybackRef.current) scheduleReconnect()
    }

    React.useEffect(() => {
        if (native) return
        const resumeIfInterrupted = () => {
            if (wantsPlaybackRef.current && audioRef.current &&
                (audioRef.current.paused || audioRef.current.error)) {
                scheduleReconnect()
            }
        }
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') resumeIfInterrupted()
        }
        document.addEventListener('visibilitychange', handleVisibilityChange)
        window.addEventListener('online', resumeIfInterrupted)
        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange)
            window.removeEventListener('online', resumeIfInterrupted)
        }
    })

    React.useEffect(() => () => {
        wantsPlaybackRef.current = false
        startingPlaybackRef.current = false
        playRequestRef.current++
        clearRecoveryTimers()
    }, [clearRecoveryTimers])

    const recovered = useRecoveredSession(native, dedicatedPlayer || activeRadioId === VERSE_PLAYER_ID)
    const active = isPlaying || isBuffering
    const engaged = active || audioError || activeRadioId === currentRadio.id
    const close = () => {
        setTimer(0)
        stopPlayback(false)
        setActiveRadio(null, false)
        setAudioError(false)
        if (native) native.src = ""
    }

    return (
        <>
            {!native && <audio
                ref={browserRef}
                onError={handleAudioError}
                onWaiting={handleWaiting}
                onStalled={handleWaiting}
                onPlaying={handlePlaying}
                onPause={handlePause}
                onEnded={handleEnded}
                crossOrigin="anonymous"
                preload="metadata"
            />}

            {recovered ? (
                <NowListening key={recovered.owner} track={recovered} onError={() => setToast({ message: "تعذّر التحكم في الصوت", variant: "warning" })} />
            ) : !dedicatedPlayer && (!hideWhenIdle || engaged) && (
                <CompactPlayer title={t(currentRadio.name)} live engaged={engaged} playing={active} time={countdown}
                    status={audioError ? t("تعذّر الاتصال، حاول مجددًا") : isBuffering ? t("جارٍ الاتصال…") : isPlaying ? t("بث مباشر") : engaged ? t("متوقف مؤقتًا") : t("إذاعات طمأنينة")}
                    toggle={togglePlay} close={close}>
                    <div className={s.stations}>{renderRadioButtons()}</div>
                    <div className={s.radioFooter}>
                        <button type="button" aria-label={t("مؤقت الإذاعة السريعة")} aria-expanded={timerOpen}
                            onClick={() => setTimerOpen(!timerOpen)} data-counting={!!countdown}>
                            <Timer size={16} /><bdi>{countdown || t("المؤقّت")}</bdi>
                        </button>
                        <label>
                            <Volume2 size={16} aria-hidden="true" />
                            <input type="range" min="0" max="1" step="0.05" value={volume}
                                onChange={e => setVolume(e.currentTarget.valueAsNumber)} aria-label={t("مستوى الصوت")} />
                        </label>
                    </div>
                    {timerOpen && (
                        <form className={s.quickTimer} onSubmit={e => {
                            e.preventDefault()
                            const minutes = Number(new FormData(e.currentTarget).get("minutes"))
                            if (Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440) setTimer(minutes)
                        }}>
                            <div>
                                <span>{t("إيقاف بعد")}</span>
                                {[5, 15, 30, 60].map(n => (
                                    <button type="button" key={n} aria-label={n + " " + t("دقيقة")} onClick={() => setTimer(n)}>{n}</button>
                                ))}
                                <span>{t("دقيقة")}</span>
                            </div>
                            <div>
                                <input name="minutes" type="number" inputMode="numeric" min={1} max={1440} required
                                    placeholder={t("دقائق")} aria-label={t("مدة المؤقت بالدقائق")} />
                                <button type="submit">{t("تأكيد")}</button>
                                {deadline > 0 && <button type="button" onClick={() => setTimer(0)}>{t("إلغاء المؤقّت")}</button>}
                            </div>
                        </form>
                    )}
                    {!hideWhenIdle && (
                        <button type="button" className={s.calendarLink} onClick={openCalendar} aria-label={t("فتح التقويم")} disabled={!openCalendar}>
                            <Today className="text-white/85" />
                        </button>
                    )}
                </CompactPlayer>
            )}

            <FloatingToast
                message={t(toast?.message || "")}
                variant={toast?.variant || 'info'}
                isVisible={toast !== null}
                onClose={handleCloseToast}
                autoCloseMs={4000}
            />
        </>
    )
}
