// Optional, aggregate homepage measurements only. No identifiers or custom events.
function enableAnalytics() {
  if (location.origin !== 'https://maharashtra-sachet.mangeshraut712.workers.dev' || location.pathname !== '/') return
  const key = 'mh-sachet-analytics-off'
  try {
    if (location.search === '?analytics=off') localStorage.setItem(key, '1')
    if (location.search === '?analytics=on') localStorage.removeItem(key)
    if (location.search || location.hash || localStorage.getItem(key)) return
  } catch {
    // Cannot verify the opt-out preference.
    return
  }
  if (navigator.webdriver || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return
  if (/bot|crawler|spider|headless|playwright|puppeteer|selenium|lighthouse|monitor|preview|scanner/i.test(navigator.userAgent)) return

  const beacon = document.createElement('script')
  beacon.type = 'module'
  beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js'
  beacon.dataset.cfBeacon = JSON.stringify({ token: '5c80767777bf48039a593728366bb362', spa: false })
  document.head.append(beacon)
}

enableAnalytics()
