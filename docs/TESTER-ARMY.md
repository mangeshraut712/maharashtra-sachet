# Civic journey verification

The deterministic suite uses official tester-army/e2e **0.26.1** and
@e2e-dev/web **0.11.2**. Run `npm run test:tester-army` with the project's
Node 24 runtime (SDK minimum is Node 22.12). No model authentication is needed:
all interactions and postconditions use the documented browser and expect APIs.
Existing `npm test` and `npm run test:e2e` remain independent regression gates.

The runner owns labelled demo servers on free loopback ports and stops them
when finished. One worker avoids shared demo lifecycle races. Desktop 1440×900
and mobile browser 375×812 run the same 13 journeys (26 executions).
`.e2e/report.json` records run identity and outcomes; failure traces and screenshots
are under `.e2e/artifacts/`. CI uploads this report on success or failure.

## Flow manifest

| ID | Flow and functional postcondition | Boundary |
| --- | --- | --- |
| F01 | Bulletin contains two labelled demo records, literal hostile text never executes, instructions and official provenance link remain visible | Real demo API; synthetic alerts |
| F02 | Advance supersedes original, cancellation removes updated notice, reset restores original count and text | Local demo lifecycle mutations only |
| F03 | Sawantwadi lookup selects Sindhudurg and one matching alert; exact village precision is explicitly disclaimed | Real local locality API |
| F04 | Too-short and unknown queries show actionable messages; Marunji search then selects Pune with matching notice | Real validation and empty responses |
| F05 | Location API 503 displays district fallback; filtering works; restored network returns matching buttons | Controlled failed endpoint |
| F06 | Conflicting district/situation filters produce empty bulletin; clear restores both selectors and two alerts | Real filter UI |
| F07 | Marathi source content and preference survive reload; English can be restored; viewport has no overflow | Real local storage and rendered UI |
| F08 | Failed refresh retains two labelled last-known records; restored endpoint removes freshness warning | Controlled alert API 503 |
| F09 | Invalid initial snapshot never claims all-clear; retry obtains valid bulletin | Controlled malformed API response |
| F10 | Sample notifications are disabled; readiness guide and Apple link are reachable | Read-only sample mode; no permission prompt or notification |
| F11 | All 36 district coverage buttons and service/source information render; Pune coverage selection filters to one alert | Real metadata and UI |
| F12 | API pagination retrieves distinct records with stable snapshot; district filter, bad input, conflict, retired stream, HEAD, unknown path and prohibited publication method return correct outcomes | Real demo API; no alert publication |
| F13 | Cached snapshot survives reload during API outage with freshness warnings; restored endpoint clears warning | Controlled API failure; real stored snapshot |

## Coverage limits

These journeys do not cover the map UI, GPS selection, account/settings page, subscription,
SMS sending or official alert publication workflow. Language is its persisted
preference. No physical GPS, device permission grants, cell broadcast delivery,
real notifications, subscriptions or external source writes are exercised.
Mobile here is Chromium at phone width, not a physical device. Existing
Playwright additionally verifies full offline service-worker shell reload,
keyboard/accessibility, pitch and readiness pages, storage denial and >500-record
pagination. Live collector tests are optional and recorded separately; fixtures
prove consumer behavior, not live external feed availability or official content
correctness. Alert bodies are visibly labelled DEMO and retain synthetic issuer
identity. Source links are provenance destinations, never evidence that a demo
fixture was issued by that agency.

## Bug fixed during verification

F12 exposed changing demo snapshot tokens between unchanged pagination requests:
`createDemoRelay()` rebuilt timestamps on every read. A timestamp now remains
stable for a minute from the last refresh or until the demo advances or resets.
A later read refreshes the sample timestamps while preserving the lifecycle step.
The API journey checks pagination without stubbing or accepting conflicts.

Engineering attribution: GPT-6.1 Sol / Codex implemented the suite and demo
pagination fix; exact reasoning mode and token usage unavailable. Repository
publication and deployment are outside this local verification work.

## Local evidence (2026-10-03)

- Official runner: **26/26 passed**, run `01a10153-d5ef-7dff-83ef-10a47394011f`.
- Existing Playwright: **18/18 passed** across desktop/mobile.
- Node regression suite: **76 passed, 3 live-source tests skipped**, no failures (79 collected).
- `npm run typecheck`, `npm run build` (staging dry run), `git diff --check`: passed.
- Runtime: Node **24.21.0**; project Node 24 constraint retained.
- All runner-owned demo servers terminated after completion; no commit, push or deployment.
- Full `npm audit`: **zero vulnerabilities** after scoped patch overrides below.

## Development dependency security repair

Four high audit findings were rooted in Sharp 0.35.2 and Undici 7.29.0 under
Miniflare (with inherited findings on Miniflare and Wrangler). Scoped npm
`overrides` now resolve only Miniflare's Sharp to **0.35.4** and Undici to
**7.29.1**. This retains the existing Wrangler, Miniflare and workerd versions;
both replacements are patch releases within the existing minor series.

The [Sharp advisory](https://github.com/advisories/GHSA-rgj7-g3m4-5g8c) identifies
0.35.4 as patched; [Undici 7.29.1 release](https://github.com/nodejs/undici/releases/tag/v7.29.1)
is the patched release used by current upstream Miniflare metadata. The scoped
configuration follows [npm's supported overrides](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).
Remove these temporary overrides when the pinned Miniflare release incorporates
these fixed versions. The regression suite invokes real Miniflare Worker
requests to verify compatibility; Wrangler staging dry build and browser
journeys remain required gates. Package configuration and lockfile backups are
`/tmp/sachet-package-before-security.json` and `/tmp/sachet-lock-before-security.json`.
