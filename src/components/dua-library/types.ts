export type DuaItem = {
  id: string
  text: string
  source: string
  reward?: string
  /** Verified HTTPS audio URL for reciting this dua once. */
  audioUrl?: string
}

export type DuaCategory = {
  id: string
  title: string
  icon: string
  gradient: string
  /** Optional full-chapter HTTPS audio URL for this category. */
  audioUrl?: string
  items: DuaItem[]
}
