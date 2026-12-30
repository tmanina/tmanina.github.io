"use client"

import { useLanguage } from "@/components/language-provider"
import { openShare } from "@/lib/share-card"
import { BookOpenText, Search, X } from "lucide-react"
import React, { useState, useCallback } from "react"

interface HadithResult {
  hadith: string
  rawi: string
  mohdith: string
  source: string
  ref: string
  grade: string
}

const DORAR_API = "https://tmanina-dorar-api.smitten-rust-chip.workers.dev/"

function parseDorarHtml(html: string): HadithResult[] {
  const results: HadithResult[] = []
  const blocks = html.split("--------------")
  for (const block of blocks) {
    const hadithMatch = block.match(/<div class="hadith"[^>]*>([\s\S]*?)<\/div>/)
    if (!hadithMatch) continue
    const hadith = hadithMatch[1].replace(/<[^>]*>/g, "").replace(/^\d+\s*-\s*/, "").trim()
    if (!hadith) continue
    const rawi = extractField(block, "الراوي")
    const mohdith = extractField(block, "المحدث")
    const source = extractField(block, "المصدر")
    const ref = extractField(block, "الصفحة أو الرقم")
    const grade = extractField(block, "خلاصة حكم المحدث")
    results.push({ hadith, rawi, mohdith, source, ref, grade })
  }
  return results
}

function extractField(html: string, label: string): string {
  const regex = new RegExp(`${label}:<\\/span>\\s*([\\s\\S]*?)(?:<\\/span>|<br|\\n)`)
  const match = html.match(regex)
  if (!match) return ""
  return match[1].replace(/<[^>]*>/g, "").replace(/^\s*-\s*$/, "").trim()
}

export function HadithSearch({ inputRef }: { inputRef?: React.Ref<HTMLInputElement> }) {
  const { t } = useLanguage()
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<HadithResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [hasSearched, setHasSearched] = useState(false)
  const [expanded, setExpanded] = useState<number | null>(null)

  const request = React.useRef<AbortController | null>(null)
  React.useEffect(() => () => { request.current?.abort(); request.current = null }, [])
  function edit(text: string) {
    setQuery(text)
    request.current?.abort()
    request.current = null
    setResults([])
    setLoading(false)
    setHasSearched(false)
    setExpanded(null)
    setError("")
  }

  const search = useCallback(async (term: string) => {
    if (!term.trim()) return
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    const timeout = setTimeout(() => controller.abort(), 20000)
    setExpanded(null)
    setLoading(true)
    setError("")
    setHasSearched(true)
    setResults([])

    try {
      const res = await fetch(`${DORAR_API}?skey=${encodeURIComponent(term)}`, {
        signal: controller.signal,
      })
      if (!res.ok) throw new Error("network")

      const data = await res.json()
      if(request.current !== controller) return
      const html = data?.ahadith?.result
      if (!html || typeof html !== "string") {
        setResults([])
        return
      }

      const parsed = parseDorarHtml(html)
      setResults(parsed)
    } catch {
      if(request.current !== controller) return
      setError("تعذر الاتصال بالبحث. حاول مرة أخرى.")
    } finally {
      clearTimeout(timeout)
      if(request.current === controller){request.current=null;setLoading(false)}
    }
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    search(query)
  }

  return (
    <div className="hadith-search-card">
      <style jsx>{`
        .hadith-search-card {
          border-radius: 1rem;
          overflow: hidden;
          background: hsl(var(--card));
          border: 1px solid hsl(var(--border));
        }
        .search-header {
          color: hsl(var(--primary));
          padding: 1rem 1.25rem 0;
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }
        .search-header-text h3 {
          margin: 0; font-size: 1rem; font-weight: 700; color: hsl(var(--foreground));
        }
        .search-header-text p {
          margin: 0; font-size: 0.75rem; color: hsl(var(--muted-foreground));
        }
        .search-form {
          padding: 1rem 1.25rem;
          display: flex; gap: 0.5rem;
        }
        .search-input {
          flex: 1; min-width: 0; padding: 0.65rem 1rem;
          border: 1px solid hsl(var(--border));
          border-radius: 0.75rem; font-size: 0.95rem;
          background: hsl(var(--background));
          color: hsl(var(--foreground));
          transition: border-color 0.2s;
        }
        .search-input:focus { outline: none; border-color: hsl(var(--primary)); }
        .search-input::placeholder { color: hsl(var(--muted-foreground)); }
        .search-btn {
          width: 46px; height: 46px; border-radius: 0.75rem; border: none;
          background: var(--action);
          color: white; font-size: 1rem; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0; transition: transform 0.2s, box-shadow 0.2s;
        }
        .search-btn:hover {
          transform: scale(1.05);
          box-shadow: 0 4px 12px hsl(var(--primary) / 0.12);
        }
        .search-btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
        .spinner {
          width: 20px; height: 20px;
          border: 2px solid rgba(255,255,255,0.3);
          border-top-color: white; border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        .error-msg {
          padding: 0.75rem 1.25rem; color: hsl(var(--destructive));
          font-size: 0.85rem; text-align: center;
        }
        .results-list {
          max-height: 60vh; overflow-y: auto;
          padding: 0 0.75rem 0.75rem;
        }
        .result-item {
          background: hsl(var(--muted));
          border: 1px solid hsl(var(--border));
          border-radius: 0.75rem; padding: 0.85rem;
          margin-bottom: 0.5rem; cursor: pointer;
          transition: border-color 0.2s;
        }
        .result-item:hover { border-color: hsl(var(--primary)); }
        .result-item.expanded { border-color: hsl(var(--primary)); background: hsl(var(--card)); }
        .result-grade {
          display: inline-block; padding: 0.15rem 0.5rem;
          border-radius: 12px; font-size: 0.7rem; font-weight: 700;
          margin-bottom: 0.4rem;
        }
        .grade-sahih { background: #dcfce7; color: #166534; }
        .dark .grade-sahih { background: rgba(34,197,94,0.15); color: #4ade80; }
        .grade-hasan { background: #fef3c7; color: #92400e; }
        .dark .grade-hasan { background: rgba(234,179,8,0.15); color: #facc15; }
        .grade-daif { background: #fee2e2; color: #991b1b; }
        .dark .grade-daif { background: rgba(239,68,68,0.15); color: #f87171; }
        .grade-other { background: hsl(var(--muted)); color: hsl(var(--muted-foreground)); }
        .result-meta {
          font-size: 0.78rem; color: hsl(var(--muted-foreground));
          margin-bottom: 0.25rem; line-height: 1.5;
        }
        .result-meta strong { color: hsl(var(--foreground)); }
        .result-hadith {
          font-family: 'Scheherazade New', 'Amiri', 'Traditional Arabic', serif;
          font-size: 1.05rem; line-height: 1.9;
          color: hsl(var(--foreground));
          direction: rtl; text-align: justify;
          margin-top: 0.5rem; padding-top: 0.5rem;
          border-top: 1px solid hsl(var(--border));
        }
        .no-results {
          text-align: center; padding: 1.5rem;
          color: hsl(var(--muted-foreground)); font-size: 0.9rem;
        }
        .powered-by {
          text-align: center; padding: 0.5rem; font-size: 0.7rem;
          color: hsl(var(--muted-foreground));
          border-top: 1px solid hsl(var(--border));
        }
        .powered-by a { color: hsl(var(--primary)); text-decoration: none; }
        @media (max-width: 640px) {
          .search-form { padding: 0.75rem 1rem; }
          .result-hadith { font-size: 0.95rem; }
        }
        .hadith-search-card {border-radius:22px;box-shadow:0 5px 18px #172e4408}
        .search-header {background:linear-gradient(270deg,var(--tint),transparent);padding:14px;gap:10px}
        .search-header-text h3 {font:700 22px/1.6 var(--font-amiri),serif}
        .search-header-text p {line-height:1.7;font-size:12px}
        .search-form {position:relative;align-items:center;padding:12px}
        .clear{position:absolute;left:70px;min-width:40px;height:42px;display:grid;place-items:center;color:hsl(var(--muted-foreground))}
        .search-input{height:48px;font:18px var(--font-amiri),serif;padding-inline:12px 40px;border-radius:15px}
        .search-btn{border-radius:15px}
        .result-item {width:100%;text-align:start;border-radius:16px;padding:14px}
        .result-hadith{font:20px/1.95 var(--font-amiri),serif}
        .result-preview{font:19px/1.8 var(--font-amiri),serif;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
        .result-meta{line-height:1.8;overflow-wrap:anywhere}
        .result-grade{font-size:13px}
      `}</style>

      <div className="search-header">
        <BookOpenText size={25} aria-hidden="true" />
        <div className="search-header-text">
          <h3>{t("البحث في الأحاديث النبوية")}</h3>
          <p>{t("بحث مباشر من الموسوعة الحديثية (الدرر السنية)")}</p>
        </div>
      </div>

      <form className="search-form" onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          type="text"
          className="search-input"
          aria-label={t("البحث في الأحاديث النبوية")}
          placeholder={t("اكتب كلمة للبحث في الأحاديث...")}
          value={query}
          onChange={(e) => edit(e.target.value)}
          dir="rtl"
        />
        {query && <button className="clear" type="button" aria-label={t("مسح البحث")} onClick={e=>{e.currentTarget.form?.querySelector("input")?.focus();edit("")}}><X size={18}/></button>}
        <button
          type="submit"
          className="search-btn"
          aria-label={t("بحث")}
          disabled={loading || !query.trim()}
        >
          {loading ? <span className="spinner"></span> : <Search size={20} aria-hidden="true" />}
        </button>
      </form>

      {error && <div className="error-msg">{error}</div>}

      {hasSearched && !loading && results.length === 0 && !error && (
        <div className="no-results">{t("لا توجد نتائج لهذا البحث")}</div>
      )}

      {results.length > 0 && (
        <div className="results-list">
          {results.map((item, idx) => (
            <div
              key={idx}
              role="button" tabIndex={0} aria-expanded={expanded===idx}
              onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();e.currentTarget.click()}}}
              className={`result-item ${expanded === idx ? "expanded" : ""}`}
              onClick={() => setExpanded(expanded === idx ? null : idx)}
            >
              <span className={`result-grade ${getGradeClass(item.grade)}`}>
                {item.grade || "غير محدد"}
              </span>
              <div className="result-meta">
                {item.mohdith && <span><strong>{t("المحدث:")}</strong> {item.mohdith}</span>}
                {item.source && <span> — <strong>{t("المصدر:")}</strong> {item.source}</span>}
                {item.ref && <span> ({item.ref})</span>}
              </div>
              {item.rawi && item.rawi !== "-" && (
                <div className="result-meta"><strong>{t("الراوي:")}</strong> {item.rawi}</div>
              )}
              {expanded !== idx && <div className="result-preview">{item.hadith}</div>}
              {expanded === idx && (
                <div className="result-hadith">{item.hadith}
                  <button type="button" className="block min-h-11 font-bold" onKeyDown={e => e.stopPropagation()}
                    onClick={event => {
                      event.stopPropagation()
                      openShare({ title: "الموسوعة الحديثية", text: item.hadith,
                        source: [item.rawi, item.mohdith, item.source, item.ref, item.grade, "الدرر السنية"].filter(Boolean).join(" · ") })
                    }}>{t("مشاركة الحديث")}</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="powered-by">
        البيانات من <a href="https://dorar.net" target="_blank" rel="noopener noreferrer">{t("الدرر السنية")}</a>
      </div>
    </div>
  )
}

function getGradeClass(grade: string): string {
  if (!grade) return "grade-other"
  if (grade.includes("صحيح")) return "grade-sahih"
  if (grade.includes("حسن")) return "grade-hasan"
  if (grade.includes("ضعيف") || grade.includes("موضوع") || grade.includes("منكر")) return "grade-daif"
  return "grade-other"
}
