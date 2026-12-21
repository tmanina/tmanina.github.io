"use client"

import * as React from "react"
import { Check, RotateCw } from "lucide-react"
import { PrayerBeads } from "@/components/navigation-shortcuts"

type TasbihButton = {
    id: string
    text: string
}

export function TasbihCircle() {
    // All 6 buttons in one array
    const allButtons: TasbihButton[] = [
        { id: "subhan", text: "سبحان الله" },
        { id: "hamd", text: "الحمد لله" },
        { id: "akbar", text: "الله أكبر" },
        { id: "tahlil", text: "لا إله إلا الله" },
        { id: "lahawla", text: "لا حول ولا قوة إلا بالله" },
        { id: "istighfar", text: "استغفر الله" },
    ]

    const [buttons, setButtons] = React.useState<TasbihButton[]>(allButtons)
    const [clickCount, setClickCount] = React.useState(0)
    const [isPressed, setIsPressed] = React.useState(false)
    const [allCompleted, setAllCompleted] = React.useState(false)
    const [completedDhikrs, setCompletedDhikrs] = React.useState<string[]>([])

    const TARGET = 3 // 3 total clicks
    const selectedDhikr = buttons[0].id // Always the first button

    const handleRotateButtons = () => {
        // Move first button to the end (rotation)
        setButtons((prev) => {
            const [first, ...rest] = prev
            return [...rest, first]
        })
        // Reset counter when rotating
        setClickCount(0)
        // Do NOT reset completed dhikrs here, so we can track progress of all 6
    }

    const handleCircleClick = () => {
        if (clickCount >= TARGET || completedDhikrs.includes(selectedDhikr)) return

        // Animation
        setIsPressed(true)
        setTimeout(() => setIsPressed(false), 200)

        // Vibration on each click (always enabled)
        if (navigator.vibrate) navigator.vibrate(50)

        const newCount = clickCount + 1

        if (newCount >= TARGET) {
            // Completed this dhikr
            setClickCount(TARGET)

            // Strong vibration on completion (always enabled)
            if (navigator.vibrate) navigator.vibrate([100, 50, 100])

            // Mark as completed
            const newCompleted = [...completedDhikrs, selectedDhikr]
            setCompletedDhikrs(newCompleted)

            // Auto-rotate to next dhikr after 500ms
            setTimeout(() => {
                if (newCompleted.length >= 6) {
                    // All 6 completed
                    setAllCompleted(true)
                } else {
                    // Rotate to next dhikr
                    handleRotateButtons()
                }
            }, 500)
        } else {
            setClickCount(newCount)
        }
    }

    const handleReset = () => {
        setClickCount(0)
        setAllCompleted(false)
        setButtons(allButtons) // Reset to original order
        setCompletedDhikrs([])
    }

    const selectedButton = buttons[0] // Always the first button

    return (
        <div>
            <div className="shadow-sm rounded-xl overflow-hidden bg-card border border-border text-card-foreground">
                {/* Header */}
                <div className="bg-[var(--tint)] p-3 text-center text-foreground">
                    <h4 className="mb-0 flex items-center justify-center gap-2">
                        <PrayerBeads size={21} aria-hidden="true" />
                        <span>حلقة تسبيح</span>
                    </h4>
                </div>

                {/* Content */}
                <div className="p-4">
                    {!allCompleted ? (
                        <div className="flex items-center justify-center gap-8 max-md:gap-4 max-[420px]:flex-col-reverse">
                            {/* Buttons Column - Always Left */}
                            <div className="relative min-w-40 max-[420px]:w-full">
                                {/* Rotation button in corner */}
                                <button
                                    type="button"
                                    onClick={handleRotateButtons}
                                    className="inline-flex items-center justify-center rounded-full border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground transition-all"
                                    style={{
                                        position: "absolute",
                                        top: "-35px",
                                        right: "-10px",
                                        width: "32px",
                                        height: "32px",
                                        padding: "0",
                                        zIndex: 10,
                                    }}
                                    title="تدوير الأذكار"
                                >
                                    <RotateCw size={15} aria-hidden="true" />
                                </button>

                                <div className="flex flex-col gap-2">
                                    {buttons.slice(0, 3).map((button, index) => (
                                        <div
                                            key={button.id}
                                            className={`rounded-full px-4 py-2 text-center text-sm font-semibold ${index === 0
                                                ? "gradient-bg text-white"
                                                : completedDhikrs.includes(button.id)
                                                    ? "bg-green-500 text-white"
                                                    : "border border-input bg-background text-foreground"
                                                }`}
                                            style={{
                                                transition: "all 0.3s ease",
                                                fontSize: "0.85rem",
                                                fontWeight: "600",
                                                padding: "0.4rem 1.2rem",
                                                opacity: completedDhikrs.includes(button.id) ? 0.6 : 1,
                                                cursor: "default",
                                                pointerEvents: "none",
                                            }}
                                        >
                                            {button.text}
                                            {completedDhikrs.includes(button.id) && <Check className="ms-2 inline" size={16} aria-hidden="true" />}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Circle with 3-segment Progress Border */}
                            <button
                                type="button"
                                onClick={handleCircleClick}
                                className={`w-[220px] h-[220px] max-sm:w-[180px] max-sm:h-[180px] max-[360px]:w-[160px] max-[360px]:h-[160px] relative cursor-pointer select-none touch-manipulation rounded-full bg-transparent transition-all duration-300 mb-4 active:scale-95 flex items-center justify-center ${isPressed ? "animate-shake animate-pulse-circle" : ""}`}
                            >
                                {/* SVG Border */}
                                <svg
                                    style={{
                                        position: "absolute",
                                        top: 0,
                                        left: 0,
                                        width: "100%",
                                        height: "100%",
                                        pointerEvents: "none",
                                        zIndex: 1
                                    }}
                                    viewBox="0 0 220 220"
                                    preserveAspectRatio="xMidYMid meet"
                                >
                                    {/* Base Arc Segments - Three separate arcs with gaps */}
                                    {[0, 1, 2].map((segmentIndex) => {
                                        const radius = 105
                                        const centerX = 110
                                        const centerY = 110

                                        // Each arc is 100 degrees with 20 degree gaps
                                        const arcAngle = 100
                                        const gapAngle = 20
                                        const startAngle = -90 + segmentIndex * (arcAngle + gapAngle)
                                        const endAngle = startAngle + arcAngle

                                        const startRad = (startAngle * Math.PI) / 180
                                        const endRad = (endAngle * Math.PI) / 180

                                        const x1 = centerX + radius * Math.cos(startRad)
                                        const y1 = centerY + radius * Math.sin(startRad)
                                        const x2 = centerX + radius * Math.cos(endRad)
                                        const y2 = centerY + radius * Math.sin(endRad)

                                        return (
                                            <path
                                                key={`base-${segmentIndex}`}
                                                d={`M ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2}`}
                                                fill="none"
                                                stroke="hsl(var(--border))"
                                                strokeWidth="8"
                                                opacity="0.8"
                                                strokeLinecap="round"
                                            />
                                        )
                                    })}

                                    {/* Progress Segments - Fill in as clicked */}
                                    {[0, 1, 2].map((segmentIndex) => {
                                        if (clickCount <= segmentIndex) return null

                                        const radius = 105
                                        const centerX = 110
                                        const centerY = 110

                                        // Match the base arc dimensions
                                        const arcAngle = 100
                                        const gapAngle = 20
                                        const startAngle = -90 + segmentIndex * (arcAngle + gapAngle)
                                        const endAngle = startAngle + arcAngle

                                        const startRad = (startAngle * Math.PI) / 180
                                        const endRad = (endAngle * Math.PI) / 180

                                        const x1 = centerX + radius * Math.cos(startRad)
                                        const y1 = centerY + radius * Math.sin(startRad)
                                        const x2 = centerX + radius * Math.cos(endRad)
                                        const y2 = centerY + radius * Math.sin(endRad)

                                        return (
                                            <path
                                                key={`progress-${segmentIndex}`}
                                                d={`M ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2}`}
                                                fill="none"
                                                stroke="hsl(var(--primary))"
                                                strokeWidth="8"
                                                strokeLinecap="round"
                                                style={{ transition: "all 0.3s ease" }}
                                            />
                                        )
                                    })}
                                </svg>

                                {/* Text Content */}
                                <span className="text-2xl text-center px-4 font-bold gradient-text" style={{ zIndex: 2 }}>
                                    {selectedButton?.text}
                                </span>
                            </button>
                        </div>
                    ) : (
                        <>
                            {/* Completion Message */}
                            <div className="text-center py-5">
                                <h2 className="mb-5 gradient-text font-bold" style={{ fontSize: "2.5rem" }}>تم بحمد الله</h2>
                                <br />

                                <button
                                    type="button"
                                    onClick={handleReset}
                                    className="gradient-bg text-white rounded-full px-5 py-3 text-lg font-semibold inline-flex items-center justify-center"
                                >
                                    <RotateCw className="me-2" size={16} aria-hidden="true" />
                                    أعد التسبيح
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    )
}
