// Shared 180 × 128 illustration for the reading header and exported cards.
export function landscape(night: boolean) {
    const sky = night ? "#39396d" : "#ffce91"
    const ink = night ? "#151e3c" : "#864638"
    const gold = night ? "#ffe2a3" : "#fff9d5"
    const shapes = [
        { fill: gold, d: night
            ? "M79 16a20 20 0 1 0 18 28A21 21 0 0 1 79 16Z M96 16l1.6 5 5 1.6-5 1.6-1.6 5-1.6-5-5-1.6 5-1.6Z M54 19l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z M120 40l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"
            : "M84 31a26 26 0 1 0 .01 0Z" },
        { fill: night ? "#9084ac" : "#bd7350", d: "M0 81Q31 56 67 68T110 77Q138 78 180 128H0Z" },
        { fill: night ? "#595480" : "#a95d40", d: "M0 95Q41 61 92 88Q138 90 180 128H0Z" },
        { fill: ink, d: "M0 114Q31 91 80 101Q120 97 180 128H0Z M13 110V72H9Q8 61 22 55Q32 51 35 44Q38 51 48 55Q62 61 61 72H57V110Z M34 46V38H36V46Z M66 110V89H63Q62 81 76 75Q90 81 89 89H86V110Z M21 102H4V40L1 34H5V21L8 10L11 21V34H15L12 40V101Z M102 110V66L99 61H102V51L105 41L108 51V61H111L108 66V110Z" },
        { fill: gold, d: "M29 100V86Q35 75 41 86V100Z M17 94V85Q20 79 23 85V94Z M47 94V85Q50 79 53 85V94Z M73 100V95Q76 89 79 95V100Z" },
    ]
    return { sky, ink, shapes }
}
