// ========================================
// طمأنينة PWA Service Worker
// Version: 5.0 - Comprehensive Offline Support
// ========================================

// Cache versions - INCREMENT THESE FOR UPDATES!
const APP_VERSION = 'v28';
const CACHE_STATIC = `tmanina-static-${APP_VERSION}`;
const CACHE_ASSETS = `tmanina-assets-${APP_VERSION}`;
const CACHE_TIMINGS = 'tmanina-timings-v1';

// Filled from this exact static export by scripts/inject-css.mjs.
const BUILD_FILES = /* OFFLINE_BUILD_FILES */ [];
const STATIC_FILES = [
    '/', '/manifest.json', '/icon-192x192.png', '/icon-512x512.png',
    ...BUILD_FILES
];
const CACHE_QURAN_DATA = 'tmanina-quran-data-v1';

// Quran API patterns
const QURAN_API_PATTERNS = [
    'https://api.quran.com/api/v4/quran/verses/uthmani',
    'https://api.quran.com/api/v4/verses/by_page/',
    'https://api.alquran.cloud/v1/page/'
];

// Audio streaming patterns (require network)
const AUDIO_PATTERNS = [
    '.mp3',
    'stream.zeno.fm',
    'backup.qurango.net',
    'list.qurango.net',
    'mp3quran.net',
    'podcasts.mp3quran.net'
];

// ========================================
// INSTALL EVENT - Cache static resources
// ========================================
self.addEventListener('install', (event) => {
    console.log(`[SW ${APP_VERSION}] Installing...`);

    // Commit the whole shell together. A failed download leaves the working version intact.
    event.waitUntil(caches.open(CACHE_STATIC).then(cache =>
        cache.addAll(STATIC_FILES.map(file => new Request(file, { cache: 'reload' })))
    ));

    // Skip waiting - activate immediately
    self.skipWaiting();
});

// ========================================
// ACTIVATE EVENT - Clean old caches
// ========================================
self.addEventListener('activate', (event) => {
    console.log(`[SW ${APP_VERSION}] Activating...`);

    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    // Delete old version caches
                    if (/^tmanina-(static|pages|assets)-v[0-9]+$/.test(cacheName) &&
                        cacheName !== CACHE_STATIC && cacheName !== CACHE_ASSETS) {
                        console.log(`[SW ${APP_VERSION}] Deleting old cache:`, cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => {
            console.log(`[SW ${APP_VERSION}] Taking control of clients`);
            return self.clients.claim();
        }).then(() => {
            // Notify all clients about the update
            return self.clients.matchAll().then(clients => {
                clients.forEach(client => {
                    client.postMessage({
                        type: 'SW_UPDATED',
                        version: APP_VERSION
                    });
                });
            });
        })
    );
});

// ========================================
// HELPER FUNCTIONS
// ========================================

function isQuranApiRequest(url) {
    return QURAN_API_PATTERNS.some(pattern => url.includes(pattern));
}

function isAudioRequest(url) {
    return AUDIO_PATTERNS.some(pattern => url.includes(pattern));
}

function isNavigationRequest(request) {
    return request.mode === 'navigate' ||
        (request.method === 'GET' && request.headers.get('accept')?.includes('text/html'));
}

function isAssetRequest(url) {
    return url.includes('/_next/') ||
        url.endsWith('.js') ||
        url.endsWith('.css') ||
        url.endsWith('.woff2') ||
        url.endsWith('.woff') ||
        url.endsWith('.ttf') ||
        url.endsWith('.png') ||
        url.endsWith('.jpg') ||
        url.endsWith('.svg') ||
        url.endsWith('.ico');
}

// Create offline response for audio
function createOfflineAudioResponse() {
    return new Response(
        JSON.stringify({
            error: true,
            message: 'يرجى الاتصال بالإنترنت لتشغيل الصوت',
            offline: true
        }),
        {
            status: 503,
            statusText: 'Offline',
            headers: { 'Content-Type': 'application/json' }
        }
    );
}

// Create offline page response
function createOfflinePageResponse() {
    return new Response(`
        <!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>غير متصل - طمأنينة</title>
            <style>
                * { margin: 0; padding: 0; box-sizing: border-box; }
                body {
                    font-family: 'Segoe UI', Tahoma, sans-serif;
                    background: linear-gradient(135deg, #2b5a4b 0%, #1a3830 100%);
                    min-height: 100vh;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                    text-align: center;
                    padding: 2rem;
                }
                .container {
                    max-width: 400px;
                }
                .icon {
                    font-size: 4rem;
                    margin-bottom: 1.5rem;
                    opacity: 0.8;
                }
                h1 {
                    font-size: 1.5rem;
                    margin-bottom: 1rem;
                }
                p {
                    opacity: 0.8;
                    margin-bottom: 2rem;
                    line-height: 1.6;
                }
                button {
                    background: white;
                    color: #2b5a4b;
                    border: none;
                    padding: 1rem 2rem;
                    border-radius: 50px;
                    font-size: 1rem;
                    font-weight: 600;
                    cursor: pointer;
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="icon">📡</div>
                <h1>غير متصل بالإنترنت</h1>
                <p>يرجى التحقق من اتصالك بالإنترنت والمحاولة مرة أخرى.</p>
                <button onclick="location.reload()">إعادة المحاولة</button>
            </div>
        </body>
        </html>
    `, {
        status: 503,
        headers: { 'Content-Type': 'text/html; charset=utf-8' }
    });
}

// ========================================
// FETCH EVENT - Routing strategies
// ========================================
// Prayer times are keyed by the complete dated URL (including city coordinates and method).
async function fetchTimings(cache, url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Timings unavailable');
    const { code, data } = await response.clone().json();
    const fields = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
    if (code !== 200 || data?.meta?.timezone !== 'Africa/Cairo' ||
        data?.date?.gregorian?.date !== url.pathname.split('/').pop() ||
        !fields.every(key => /^([01]\d|2[0-3]):[0-5]\d$/.test(data.timings?.[key]))) {
        throw new Error('Invalid timings');
    }
    await cache.put(url.href, response.clone()).catch(() => {});
    return response;
}

async function prepareWeek(cache, url) {
    const [day, month, year] = url.pathname.split('/').pop().split('-').map(Number);
    for (let offset = 1; offset < 7; offset++) {
        const future = new Date(Date.UTC(year, month - 1, day + offset));
        const date = future.toISOString().slice(0, 10).split('-').reverse().join('-');
        const next = new URL('/v1/timings/' + date, url);
        next.search = url.search;
        if (!await cache.match(next.href)) await fetchTimings(cache, next);
    }
    // Limit saved city/day combinations, independent of the app shell.
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - 70)).map(key => cache.delete(key)));
}

async function serveShell(request) {
    const cache = await caches.open(CACHE_STATIC);
    try {
        const response = await fetch(request);
        if (response.ok) return response;
        return await cache.match('/') || response;
    } catch {
        return await cache.match('/') || createOfflinePageResponse();
    }
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = request.url;

    // Skip non-GET requests
    if (request.method !== 'GET') {
        return;
    }

    // Skip chrome-extension and other non-http
    if (!url.startsWith('http')) {
        return;
    }

    const parsed = new URL(url);
    if (parsed.origin === self.location.origin) {
        // All view/id links use the same exported HTML, including never-visited links.
        if (isNavigationRequest(request) && ['/', '/index.html'].includes(parsed.pathname)) {
            event.respondWith(serveShell(request));
            return;
        }
        if (parsed.pathname === '/index.txt' || STATIC_FILES.includes(parsed.pathname + parsed.search)) {
            const key = parsed.pathname === '/index.txt' ? '/index.txt' : request;
            event.respondWith(caches.open(CACHE_STATIC).then(async cache =>
                await cache.match(key, { ignoreVary: true }) || fetch(request)
            ));
            return;
        }
    }
    if (parsed.origin === 'https://api.aladhan.com' &&
        /^\/v1\/timings\/\d{2}-\d{2}-\d{4}$/.test(parsed.pathname) &&
        parsed.searchParams.get('method') === '5') {
        const cache = caches.open(CACHE_TIMINGS);
        const fresh = cache.then(store => fetchTimings(store, parsed));
        event.respondWith(fresh.catch(async () => (await cache).match(request)).then(
            response => response || Response.error()
        ));
        event.waitUntil(fresh.then(async () => prepareWeek(await cache, parsed)).catch(() => {}));
        return;
    }

    // HLS playlists and rolling video segments must never replay from the app cache.
    if (
        (parsed.origin === 'https://win.holol.com' && /^\/live\/(quran|sunnah)\//.test(parsed.pathname)) ||
        (parsed.origin === 'https://cdn-globecast.akamaized.net' && /^\/live\/eds\/saudi_(quran|sunnah)\/hls_roku\//.test(parsed.pathname))
    ) {
        return;
    }

    // Skip external proxy APIs and Web Push Worker - never cache these
    if (url.includes('allorigins.win') || url.includes('dorar.net') || url.includes('workers.dev')) {
        return;
    }

    // ========================================
    // AUDIO: Network Only with offline message
    // ========================================
    if (isAudioRequest(url)) {
        event.respondWith(
            fetch(request).catch(() => createOfflineAudioResponse())
        );
        return;
    }

    // ========================================
    // QURAN API: Stale-While-Revalidate
    // ========================================
    if (isQuranApiRequest(url)) {
        event.respondWith(
            caches.open(CACHE_QURAN_DATA).then(cache => {
                return cache.match(request).then(cachedResponse => {
                    const fetchPromise = fetch(request)
                        .then(networkResponse => {
                            if (networkResponse && networkResponse.ok) {
                                cache.put(request, networkResponse.clone());
                            }
                            return networkResponse;
                        })
                        .catch(() => cachedResponse);

                    return cachedResponse || fetchPromise;
                });
            })
        );
        return;
    }

    // ========================================
    // Other documents have their own paths and must not receive the app shell.
    if (isNavigationRequest(request)) return;

    // ========================================
    // ASSETS (JS/CSS/Images): Stale-While-Revalidate
    // ========================================
    if (isAssetRequest(url)) {
        event.respondWith(
            caches.open(CACHE_ASSETS).then(cache => {
                return cache.match(request).then(cachedResponse => {
                    const fetchPromise = fetch(request)
                        .then(networkResponse => {
                            if (networkResponse && networkResponse.ok) {
                                cache.put(request, networkResponse.clone());
                            }
                            return networkResponse;
                        })
                        .catch(() => cachedResponse);

                    return cachedResponse || fetchPromise;
                });
            })
        );
        return;
    }

    // ========================================
    // FALLBACK: Stale-While-Revalidate
    // ========================================
    event.respondWith(
        caches.match(request).then(cachedResponse => {
            const fetchPromise = fetch(request)
                .then(networkResponse => {
                    if (networkResponse && networkResponse.ok) {
                        caches.open(CACHE_STATIC).then(cache => {
                            cache.put(request, networkResponse.clone());
                        });
                    }
                    return networkResponse;
                })
                .catch(() => cachedResponse);

            return cachedResponse || fetchPromise;
        })
    );
});

// ========================================
// MESSAGE EVENT - Handle client messages
// ========================================
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }

    if (event.data && event.data.type === 'GET_VERSION') {
        event.ports[0].postMessage({ version: APP_VERSION });
    }

    // Pre-cache all Quran pages for offline reading
    if (event.data && event.data.type === 'PRECACHE_QURAN') {
        precacheAllQuranPages(event.source);
    }

    // Check Quran cache status
    if (event.data && event.data.type === 'CHECK_QURAN_CACHE') {
        checkQuranCacheStatus().then(status => {
            event.source.postMessage({
                type: 'QURAN_CACHE_STATUS',
                ...status
            });
        });
    }
});

// ========================================
// QURAN PRE-CACHING - Download all 604 pages
// ========================================
const TOTAL_QURAN_PAGES = 604;
const BATCH_SIZE = 10; // Download 10 pages at a time to avoid overwhelming

async function precacheAllQuranPages(client) {
    const cache = await caches.open(CACHE_QURAN_DATA);
    let cachedCount = 0;
    let failedCount = 0;

    console.log(`[SW] Starting Quran pre-cache: ${TOTAL_QURAN_PAGES} pages`);

    // Notify client about start
    if (client) {
        client.postMessage({
            type: 'QURAN_PRECACHE_PROGRESS',
            current: 0,
            total: TOTAL_QURAN_PAGES,
            status: 'starting'
        });
    }

    // Check which pages are already cached
    const cachedPages = new Set();
    for (let page = 1; page <= TOTAL_QURAN_PAGES; page++) {
        const url = `https://api.quran.com/api/v4/verses/by_page/${page}?words=true&word_fields=text_uthmani,text_imlaei&per_page=50`;
        const cached = await cache.match(url);
        if (cached) {
            cachedPages.add(page);
        }
    }

    cachedCount = cachedPages.size;
    console.log(`[SW] Already cached: ${cachedCount} pages`);

    if (cachedCount === TOTAL_QURAN_PAGES) {
        if (client) {
            client.postMessage({
                type: 'QURAN_PRECACHE_PROGRESS',
                current: TOTAL_QURAN_PAGES,
                total: TOTAL_QURAN_PAGES,
                status: 'complete',
                message: 'القرآن الكريم محفوظ بالكامل!'
            });
        }
        return;
    }

    // Download missing pages in batches
    const pagesToDownload = [];
    for (let page = 1; page <= TOTAL_QURAN_PAGES; page++) {
        if (!cachedPages.has(page)) {
            pagesToDownload.push(page);
        }
    }

    for (let i = 0; i < pagesToDownload.length; i += BATCH_SIZE) {
        const batch = pagesToDownload.slice(i, i + BATCH_SIZE);

        await Promise.all(batch.map(async (page) => {
            const url = `https://api.quran.com/api/v4/verses/by_page/${page}?words=true&word_fields=text_uthmani,text_imlaei&per_page=50`;
            try {
                const response = await fetch(url);
                if (response.ok) {
                    await cache.put(url, response.clone());
                    cachedCount++;
                } else {
                    failedCount++;
                }
            } catch (error) {
                console.error(`[SW] Failed to cache page ${page}:`, error);
                failedCount++;
            }
        }));

        // Notify progress
        if (client) {
            client.postMessage({
                type: 'QURAN_PRECACHE_PROGRESS',
                current: cachedCount,
                total: TOTAL_QURAN_PAGES,
                failed: failedCount,
                status: 'downloading',
                message: `جاري التحميل... ${cachedCount}/${TOTAL_QURAN_PAGES}`
            });
        }

        // Small delay between batches to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 100));
    }

    console.log(`[SW] Quran pre-cache complete: ${cachedCount} cached, ${failedCount} failed`);

    // Final notification
    if (client) {
        client.postMessage({
            type: 'QURAN_PRECACHE_PROGRESS',
            current: cachedCount,
            total: TOTAL_QURAN_PAGES,
            failed: failedCount,
            status: 'complete',
            message: failedCount > 0
                ? `تم تحميل ${cachedCount} صفحة (${failedCount} فشل)`
                : 'القرآن الكريم محفوظ بالكامل!'
        });
    }
}

async function checkQuranCacheStatus() {
    const cache = await caches.open(CACHE_QURAN_DATA);
    let cachedCount = 0;

    for (let page = 1; page <= TOTAL_QURAN_PAGES; page++) {
        const url = `https://api.quran.com/api/v4/verses/by_page/${page}?words=true&word_fields=text_uthmani,text_imlaei&per_page=50`;
        const cached = await cache.match(url);
        if (cached) {
            cachedCount++;
        }
    }

    return {
        cached: cachedCount,
        total: TOTAL_QURAN_PAGES,
        complete: cachedCount === TOTAL_QURAN_PAGES,
        percentage: Math.round((cachedCount / TOTAL_QURAN_PAGES) * 100)
    };
}

console.log(`[SW ${APP_VERSION}] Loaded`);

// ========================================
// ADHKAR NOTIFICATION SCHEDULING
// ========================================
let adhkarTimers = [];

self.addEventListener('message', (event) => {
    // Schedule adhkar notifications from client
    if (event.data && event.data.type === 'SCHEDULE_ADHKAR') {
        const { morning, evening, enabled } = event.data;
        clearAdhkarTimers();
        if (enabled) {
            scheduleAdhkarNotification('morning', morning);
            scheduleAdhkarNotification('evening', evening);
        }
    }

    // Cancel adhkar notifications
    if (event.data && event.data.type === 'CANCEL_ADHKAR') {
        clearAdhkarTimers();
    }

    // Check for missed notifications (called on app open)
    if (event.data && event.data.type === 'CHECK_MISSED_ADHKAR') {
        const { morning, evening, enabled } = event.data;
        if (enabled) {
            checkMissedAdhkar('morning', morning);
            checkMissedAdhkar('evening', evening);
            // Also reschedule
            clearAdhkarTimers();
            scheduleAdhkarNotification('morning', morning);
            scheduleAdhkarNotification('evening', evening);
        }
    }
});

function clearAdhkarTimers() {
    adhkarTimers.forEach(t => clearTimeout(t));
    adhkarTimers = [];
}

function scheduleAdhkarNotification(kind, timeStr) {
    const [hours, minutes] = timeStr.split(':').map(Number);
    const now = new Date();
    const target = new Date();
    target.setHours(hours || 0, minutes || 0, 0, 0);
    if (target <= now) target.setDate(target.getDate() + 1);

    const delay = target.getTime() - now.getTime();
    const title = kind === 'morning' ? 'حان وقت أذكار الصباح' : 'حان وقت أذكار المساء';
    const body = 'افتح طمأنينة واقرأ وردك اليومي.';

    const timer = setTimeout(() => {
        self.registration.showNotification(title, {
            body,
            icon: '/icon-192x192.png',
            badge: '/icon-192x192.png',
            tag: `adhkar-${kind}`,
            renotify: true,
            vibrate: [200, 100, 200],
        });
        // Reschedule for next day
        scheduleAdhkarNotification(kind, timeStr);
    }, delay);

    adhkarTimers.push(timer);
}

function checkMissedAdhkar(kind, timeStr) {
    const [hours, minutes] = timeStr.split(':').map(Number);
    const now = new Date();
    const todayTarget = new Date();
    todayTarget.setHours(hours || 0, minutes || 0, 0, 0);

    // If the scheduled time was today and has passed (within last 2 hours), show it
    const diff = now.getTime() - todayTarget.getTime();
    if (diff > 0 && diff < 2 * 60 * 60 * 1000) {
        const title = kind === 'morning' ? 'حان وقت أذكار الصباح' : 'حان وقت أذكار المساء';
        self.registration.showNotification(title, {
            body: 'افتح طمأنينة واقرأ وردك اليومي.',
            icon: '/icon-192x192.png',
            badge: '/icon-192x192.png',
            tag: `adhkar-missed-${kind}`,
            renotify: true,
            vibrate: [200, 100, 200],
        });
    }
}

// ========================================
// WEB PUSH EVENT - Background notifications when app is closed
// ========================================
self.addEventListener('push', (event) => {
    let payload = {
        title: 'تذكير من طمأنينة 📖',
        body: 'افتح طمأنينة واقرأ وردك اليومي.',
        tag: 'tmanina-push',
        url: '/',
    };

    if (event.data) {
        try {
            const parsed = event.data.json();
            if (parsed && typeof parsed === 'object') {
                payload = {
                    title: typeof parsed.title === 'string' ? parsed.title : payload.title,
                    body: typeof parsed.body === 'string' ? parsed.body : payload.body,
                    tag: typeof parsed.tag === 'string' ? parsed.tag : payload.tag,
                    url: typeof parsed.url === 'string' && parsed.url.startsWith('/') ? parsed.url : '/',
                };
            }
        } catch {
            const text = event.data.text();
            if (text) payload.body = text;
        }
    }

    event.waitUntil(
        self.registration.showNotification(payload.title, {
            body: payload.body,
            icon: '/icon-192x192.png',
            badge: '/icon-192x192.png',
            tag: payload.tag,
            renotify: true,
            vibrate: [200, 100, 200],
            data: { url: payload.url },
        }).then(async () => {
            if (payload.tag !== 'test-prayer') return;
            const shown = await self.registration.getNotifications({ tag: payload.tag });
            await new Promise(resolve => setTimeout(resolve, 2000));
            shown.forEach(notification => notification.close());
        })
    );
});

// ========================================
// NOTIFICATION EVENTS
// ========================================
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const targetUrl = (event.notification.data && event.notification.data.url) || '/';

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
            // If app is already open, navigate & focus it
            for (const client of clientList) {
                if (client.url.includes(self.registration.scope) && 'focus' in client) {
                    if ('navigate' in client && targetUrl !== '/') {
                        return client.navigate(targetUrl).then((c) => (c ? c.focus() : client.focus())).catch(() => client.focus());
                    }
                    return client.focus();
                }
            }
            // Otherwise open the app directly on the target section
            if (clients.openWindow) {
                return clients.openWindow(targetUrl);
            }
        })
    );
});

self.addEventListener('notificationclose', (event) => {
    console.log('[SW] Notification closed:', event.notification.tag);
});
