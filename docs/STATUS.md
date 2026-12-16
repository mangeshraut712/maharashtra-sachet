# Historical production snapshot — 22 Sept 2026

Checked against https://maharashtra-sachet.mangeshraut712.workers.dev at **15:24 IST**. Production version `3f9a6a2e-6c5a-4bae-b690-908f529f4454` returned HTTP 200 with `status: healthy` and `generatedAt` `2026-09-22T09:54:17.314Z`.

The bulletin had **5** active thunderstorm advisories across **18** districts. SACHET retained **115** records. Polygon files at `FetchPolygonXMLFile` return HTTP 403, so those alerts are published without map outlines. This is not complete coverage: CWC and CPCB are disconnected, and local incidents may not have a consumable public feed.

Screenshots in [screenshots/](screenshots/) are the 6 Sept production layout. The live bulletin now lists the thunderstorm advisories.

## Production

| Surface | Observed |
| --- | --- |
| Homepage | Independent banner, 36-district panel, bilingual masthead, five nav links, partial-coverage banner |
| Latest status | Partial coverage because CWC and CPCB are not connected |
| Public bulletin | **5** active thunderstorm advisories |
| `/api/health` | HTTP 200, `status: healthy`, `environment: production` |
| `/api/alerts` | HTTP 200, `count: 5` |
| `/api/coverage` | `totalDistricts: 36`, `liveCovered: 18` |
| SACHET | `healthy`, 115 retained records, polygon geometry `unavailable` where the outline URL returned 403 |
| IMD | `healthy`, 3 retained records at 15:24 IST |
| INCOIS | `healthy`, 0 current records |
| CWC FloodWatch | `disabled` — use the official directory link |
| CPCB AQI | `disabled` — use the official directory link |
| Phone guide | `/phone-alerts` HTTP 200. `/phone-alerts.html` redirects there |
| Pitch | `/pitch` HTTP 200, 9 slides. `/pitch.html` redirects there. `/pitch.pptx` HTTP 200 |
| Demo controls | Hidden on production |

Place search on production:

| Query | HTTP | Result |
| --- | --- | --- |
| `Pune` | 200 | Pune district aliases |
| `Navi Mumbai` | 200 | Raigad and Thane (`precision: district-alias`) |
| `Sawantwadi` | 200 | Sindhudurg |
| `Marunji` | 200 | Pune (`precision: district-alias`) |
| `Panaji` | 200 | No Maharashtra district match |

## Feature flags (upgrade sequence)

| Flag | Default (prod/staging) | Purpose |
| --- | --- | --- |
| `SITUATIONAL_LAYERS_ENABLED` | `false` | USGS/FIRMS map layers via `/api/situational` — not official alerts |
| `JEV_SHADOW_ENABLED` | `false` | Shadow Jev triage logs at `/api/jev/shadow` — ops only, no bulletin mutation |
| `JEV_SHADOW_KILL` | unset | Emergency halt for shadow triage when `true` |
| `FIRMS_MAP_KEY` | unset | NASA FIRMS when situational layers are enabled |
| `JEV_API_KEY` / `cursor` / `JEV_USE_LIVE` | unset / unset / `false` | Optional live TypeSafe System One (`POST /v1/systemone`, model `jev-latest`). Key is `JEV_API_KEY` or the `cursor` secret. CI stays on mock fixtures. |

## Staging

## Local gates the same day

Node 24.21.0, commit `422613b`. `npm run typecheck` passed. `npm test` passed 76 tests and skipped 3 live-network tests. The local browser suite passed 18 tests on desktop and mobile. `npm run build` completed a staging dry-run. `npm audit` still fails on `sharp` inside Wrangler/Miniflare, which are not part of the public Worker.

The 6 Sept staging version `d4af16ea-0bdc-41c4-bb52-35f416ce58d1` is historical. It is not the version observed on 22 Sept.

## Screenshots

| File | What it shows |
| --- | --- |
| [desktop-home.png](screenshots/desktop-home.png) | English production homepage, captured 6 Sept |
| [desktop-search-navi-mumbai.png](screenshots/desktop-search-navi-mumbai.png) | Ambiguous place search chips |
| [desktop-source-health.png](screenshots/desktop-source-health.png) | Bulletin and source panel, captured 6 Sept |
| [desktop-marathi.png](screenshots/desktop-marathi.png) | Marathi interface |
| [mobile-phone-guide.png](screenshots/mobile-phone-guide.png) | Phone / WEA readiness page at a mobile viewport |
| [mobile-home.png](screenshots/mobile-home.png) | Narrow production viewport |

Full release evidence and limitations are in [REALTIME-DEMO-VERIFICATION-2026-09-06.md](REALTIME-DEMO-VERIFICATION-2026-09-06.md). Earlier measurements remain in [history/VERIFICATION-2026-09-05.md](history/VERIFICATION-2026-09-05.md).
