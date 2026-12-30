import { LanguageProvider, Label } from "@/components/language-provider"
import { ContentShare } from "@/components/content-share"
import type { Metadata } from "next"
import "./globals.css"
import { fontScript } from "@/lib/appearance"
import { Cairo, Amiri, Tajawal, Noto_Naskh_Arabic } from "next/font/google"
import Script from "next/script"
import { Footer } from "@/components/footer"
import {
  ThemeProvider,
  themePreHydrationScript,
} from "@/components/theme-provider"

// Arabic fonts
const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--type-cairo",
  display: "swap",
})

const amiri = Amiri({
  weight: ["400", "700"],
  subsets: ["arabic", "latin"],
  variable: "--type-amiri",
  display: "swap",
})

const tajawal = Tajawal({
  weight: ["400", "700"],
  subsets: ["arabic"],
  variable: "--type-tajawal",
  preload: false,
  display: "swap",
})
const naskh = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  variable: "--type-naskh",
  preload: false,
  display: "swap",
})

const isTesting = process.env.CF_PAGES_BRANCH === "testing"
const appName = isTesting ? "طمأنينة TEST" : "طمأنينة"

export const metadata: Metadata = {
  robots: isTesting ? { index: false, follow: false } : undefined,
  title: isTesting ? appName : "طمأنينة - رفيقك الروحاني",
  description: "تطبيقك الشامل للأذكار، مواقيت الصلاة، والتقويم الإسلامي. تقرّب إلى الله بالأذكار والعبادات في مكان واحد.",
  keywords: ["أذكار", "صلاة", "تقويم إسلامي", "قرآن", "دعاء", "تسبيح"],
  authors: [{ name: "طمأنينة" }],
  viewport: {
    width: "device-width",
    initialScale: 1,
    maximumScale: 5,
    userScalable: true,
    viewportFit: "cover",
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ar" dir="rtl" data-push-env={isTesting ? "testing" : "production"} suppressHydrationWarning>
      <head>
        {/* App utility styles - loaded separately for proper CSS cascade */}
        <link rel="stylesheet" href="/app.css?v=10" />

        {/* Font Awesome */}
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
          integrity="sha512-iecdLmaskl7CVkqkXNQ/ZH/XLlvWZOJyj7Yy7tcenmpD1ypASozpmT/E0iPtmFIB46ZmdtAc9eNBvH0H/ZpiBw=="
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
        />

        {/* Capture the one-shot install event even before React hydrates. */}
        <script dangerouslySetInnerHTML={{ __html: `
          window.addEventListener("beforeinstallprompt", function (event) {
            event.preventDefault()
            window.tmaninaInstall = event
          }, { once: true })
        ` }} />
        {/* PWA Manifest */}
        <link rel="manifest" href={isTesting ? "/testing/manifest.json" : "/manifest.json"} />
        <meta name="theme-color" content="#f0f6fa" id="theme-color-meta" />
        {/*
          Pre-hydration theme bootstrap — adds the `.dark` class on <html>
          before first paint so dark-mode users never see a flash of light
          theme. React-side logic (persistence, cross-tab sync, meta updates,
          system-preference fallback) lives in <ThemeProvider><LanguageProvider>.
        */}
        <script dangerouslySetInnerHTML={{ __html: themePreHydrationScript }} />
        <script dangerouslySetInnerHTML={{ __html: fontScript }} />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content={appName} />
        <link rel="apple-touch-icon" href={isTesting ? "/testing/icon-192.png" : "/icon-192x192.png"} />

        {/* Favicon */}
        <link rel="icon" href={isTesting ? "/testing/icon-192.png" : "/favicon.ico?v=25"} sizes={isTesting ? "192x192" : "16x16 32x32 48x48 64x64"} />
      </head>

      <body className={`${cairo.variable} ${amiri.variable} ${tajawal.variable} ${naskh.variable} flex flex-col min-h-screen`} style={{ fontFamily: "var(--font-cairo), Arial, sans-serif" }}>
        <ThemeProvider><LanguageProvider>
          {/* Skip to content link for accessibility */}
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:right-2 focus:z-[99999] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:shadow-lg"
          >
            <Label>تخطّي إلى المحتوى الرئيسي</Label>
          </a>

          {/* المحتوى الرئيسي */}
          <main id="main-content" className="flex-1">
            {children}
          </main>

          {/* Footer يظهر فقط على الـ Desktop */}
          <div className="hidden md:block">
            <Footer />
          </div>

          {/* زر العودة للأعلى */}
          <button
            id="backToTopBtn"
            className="back-to-top-btn"
            aria-label="العودة للأعلى"
          >
            <i className="fas fa-arrow-up"></i>
          </button>

          {/* سكريبت زر العودة للأعلى */}
          <Script id="back-to-top-script" strategy="afterInteractive">
            {`
              const btn = document.getElementById('backToTopBtn');

              window.addEventListener('scroll', () => {
                if (window.scrollY > 300) {
                  btn.style.display = 'flex';
                } else {
                  btn.style.display = 'none';
                }
              });

              btn.addEventListener('click', () => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              });
            `}
          </Script>
          <ContentShare />
        </LanguageProvider></ThemeProvider>
      </body>
    </html>
  )
}
