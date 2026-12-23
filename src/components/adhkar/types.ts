// Shared types for adhkar components

export type AdhkarItem = {
    zekr: string
    repeat: number
    bless: string
    /** Verified HTTPS audio URL for reciting this specific dhikr once. */
    audioUrl?: string
}

export type RemainingMap = Record<string, number>

export type ProgressData = {
    history: Record<string, number>
    lastDate?: string
}

export type AdhkarConfig = {
    id?: string
    title: string
    subtitle?: string
    icon: string
    gradient: string
    /** Verified HTTPS full-chapter audio URL (plays the whole category continuously). */
    audioUrl?: string
    data: AdhkarItem[]
}
