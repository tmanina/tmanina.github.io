"use client"

import { useListening } from "@/components/use-listening"
import * as React from "react"
import { Pause, Play, Radio, Volume2 } from "lucide-react"
import { useRadioContext } from "@/contexts/radio-context"
import { FloatingToast } from "@/components/floating-toast"
import { Today } from "@/components/today"
import type { ToastVariant } from "@/components/floating-toast"

const RADIOS = [
    {
        id: 90000,
        name: "إذاعة القرأن الكريم من القاهرة",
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

export function MiniRadioPlayer({ hideWhenIdle = false }: { hideWhenIdle?: boolean }) {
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

    // Sync with RadioContext: pause if another component starts playing a different radio
    React.useEffect(() => {
        if (activeRadioId !== null && activeRadioId !== currentRadio.id && activeIsPlaying) {
            if (wantsPlaybackRef.current) stopPlayback(false)
        }
    }, [activeRadioId, activeIsPlaying, currentRadio.id, stopPlayback])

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

    const renderRadioButtons = () => (
        RADIOS.map((radio, index) => (
            <button
                key={radio.id}
                type="button"
                aria-pressed={currentRadioIndex === index}
                className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold whitespace-nowrap max-[360px]:text-[0.68rem] ${currentRadioIndex === index ? 'bg-[var(--action)] text-white' : 'text-muted-foreground hover:text-foreground'}`}
                onClick={() => selectRadio(index)}
            >
                {radio.shortName}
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

    return (
        <>
            <style>{`
                @keyframes wave {
                    0%, 100% { height: 30%; }
                    50% { height: 85%; }
                }
            `}</style>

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

            <div className={`${hideWhenIdle && !isPlaying && !isBuffering && !audioError ? "hidden" : "flex"} mini-radio mb-4 flex-wrap items-center gap-2.5 rounded-2xl border border-border bg-card p-3 md:gap-3 lg:px-4`}>
                <div className="flex w-full gap-1 rounded-xl bg-background p-1 [direction:ltr] md:order-2 md:w-auto">
                    {renderRadioButtons()}
                </div>
                <Radio className="hidden size-6 text-[hsl(var(--primary))] md:block" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-bold lg:text-base">{currentRadio.name}</h4>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className={`size-1.5 rounded-full ${audioError ? 'bg-red-500' : isBuffering || isPlaying ? 'bg-[hsl(var(--primary))] animate-pulse' : 'bg-current'}`} />
                        {audioError
                            ? 'تعذر الاتصال - اضغط لإعادة المحاولة'
                            : isBuffering
                                ? 'جاري التحميل...'
                                : isPlaying
                                    ? 'يتم البث الآن'
                                    : 'اضغط للتشغيل'
                        }
                    </div>
                </div>
                {/* Compact pages already show today's date in the header. */}
                {!hideWhenIdle && (
                    <Today className="order-6 w-full border-t border-border pt-2.5 text-[hsl(var(--primary))] lg:order-1 lg:w-auto lg:max-w-64 lg:border-s lg:border-t-0 lg:ps-3 lg:pt-0" />
                )}
                <div className="order-3 hidden items-center gap-2 text-muted-foreground md:flex">
                    <Volume2 size={17} aria-hidden="true" />
                    <input
                        type="range"
                        className="w-[70px] cursor-pointer accent-[var(--action)]"
                        min="0"
                        max="1"
                        step="0.05"
                        value={volume}
                        onChange={(e) => setVolume(parseFloat(e.target.value))}
                        title="مستوى الصوت"
                    />
                </div>
                <div className="order-4 hidden h-7 items-center gap-1 md:flex" aria-hidden="true">
                    {[30, 65, 90, 55, 30].map((height, i) => (
                        <span
                            key={i}
                            className="w-0.5 rounded-full bg-[hsl(var(--primary))]"
                            style={{
                                height: height + '%',
                                animation: isPlaying ? `wave 1.2s ease-in-out ${i * 0.2}s infinite` : 'none',
                            }}
                        />
                    ))}
                </div>
                <button
                    className="order-5 flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-white shadow-md shadow-[hsl(var(--primary)/0.16)] hover:bg-[var(--action)] dark:bg-[var(--action)]"
                    onClick={togglePlay}
                    type="button"
                    title={isPlaying || isBuffering ? 'إيقاف' : 'تشغيل'}
                    aria-label={isPlaying || isBuffering ? 'إيقاف الراديو' : 'تشغيل الراديو'}
                >
                    {isPlaying || isBuffering
                        ? <Pause size={18} fill="currentColor" aria-hidden="true" />
                        : <Play className="ml-0.5" size={18} fill="currentColor" aria-hidden="true" />}
                </button>
            </div>

            <FloatingToast
                message={toast?.message || ''}
                variant={toast?.variant || 'info'}
                isVisible={toast !== null}
                onClose={handleCloseToast}
                autoCloseMs={4000}
            />
        </>
    )
}
