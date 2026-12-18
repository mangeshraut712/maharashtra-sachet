# Contributing

Thank you for helping improve this **independent civic CAP relay**. It is MIT-licensed software that republishes **public** official feeds. It is **not** a government website, not NDMA/SDMA, and not an emergency dispatch service.

**In immediate danger call 112.** Zero relayed alerts does not mean an area is safe. Official CAP (and the issuing agency) remains the sole authority for alert content, lifecycle, and instructions.

## What not to claim

Do **not** in issues, PRs, forks, screenshots, or marketing:

- Present the project, a fork, or a Worker URL as official government, NDMA, SDMA, IMD, INCOIS, CWC, or CPCB.
- Imply origination of **cell broadcast**, India’s C-DOT CBS, US Wireless Emergency Alerts, or IPAWS.
- Treat a healthy empty feed, a missing village, or a source outage as an all-clear.
- Invent LGD/Census codes, village/ward completeness, or impact in a neighbouring state from distance or magnitude.
- Relabel CPCB pollutant concentrations as calculated AQI, or promote earthquake observations into tsunami warnings.
- Add reconnaissance, port scanning, or other offensive tooling to this repository.

Keep banners, `/api/meta.disclaimer`, and “unofficial” API fields honest.

## Setup

Node.js 24 LTS (see `.node-version`) and npm:

```sh
npm ci
npm start
# http://127.0.0.1:8787  live public sources (unofficial local relay)

npm run demo
# http://127.0.0.1:8799  labelled fixture alerts for demos; never production
```

Do not seed production D1 with demo fixtures.

## Tests and checks

```sh
npm test                 # offline tests; live network checks skipped
npm run typecheck
npm run types            # regenerate worker-configuration.d.ts via wrangler
git diff --exit-code -- worker-configuration.d.ts
npm run build            # wrangler dry-run
npm run test:e2e         # after: npx playwright install --no-shell chromium
npm audit
```

CI (`.github/workflows/verify.yml`) runs the same gate on pull requests. Optional live proof of two advancing production generations: `npm run verify:realtime` (read-only). Deploy, secrets, and rollback: [docs/OPERATIONS.md](docs/OPERATIONS.md).

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/FORKING.md](docs/FORKING.md) before large geography or collector changes. TypeSafe live calls require `JEV_USE_LIVE=true` plus `JEV_API_KEY` or the `cursor` secret; CI must stay on fixtures.

## Pull request norms

Grok Bot and Cursor follow one contract: [docs/pr-setup.md](docs/pr-setup.md) and [`.cursor/skills/pr-setup/SKILL.md`](.cursor/skills/pr-setup/SKILL.md). Title is `type(scope): subject`. Body sections are Why, Scope, Tradeoffs, Blast Radius, and Verification. Open the pull request ready. Bugbot reviews [`.cursor/BUGBOT.md`](.cursor/BUGBOT.md). Do not merge unless the maintainer asked to ship.

- One concern per PR when practical (docs, collector, UI, ops).
- Add or extend tests in `test/` for behaviour changes; keep live fetches behind `RUN_LIVE_TESTS=1`.
- Preserve CAP identity (`source` + identifier), issuer-matched Update/Cancel, expiry, and last-good snapshots on collector failure.
- Public HTTP remains **GET/HEAD only**, except `POST /api/explain` (rate limit, body cap, and the privacy note in `docs/PRIVACY.md`). New mutation, push, or report APIs need auth, abuse controls, and a privacy review.
- Collectors must use bounded sizes/deadlines, approved hosts, schema checks, and allowlisted error codes (never log bodies or credentialed URLs).
- Feature flags that add non-CAP layers (for example situational overlays or ops shadow pipelines) stay **off by default** in `wrangler.jsonc` for staging and production.
- Do not enable Jev/situational layers by default. Do not add Osiris-style recon.
- Keep UI copy bilingual (English/Marathi) for user-visible chrome when you change strings in this Maharashtra tree; forks may swap languages—see [docs/FORKING.md](docs/FORKING.md).
- Describe user-visible risk in the PR template (authority, coverage, freshness).

## Issues

Use the templates under `.github/ISSUE_TEMPLATE`:

- **Bug** — product/API/UI defects.
- **Source health** — feed outages, schema drift, false empty “all clear” presentation.
- **Docs** — CONTRIBUTING, architecture, forking, README accuracy.
- **Collector or region pack** — source, district/LGD, or fork geography.

Questions and fork coordination belong in [GitHub Issues](https://github.com/mangeshraut712/maharashtra-sachet/issues). Please avoid requests to make this project official.

Suggested issue labels (maintainers: create them on GitHub if missing):

| Label | For |
| --- | --- |
| `good first issue` | Small, well-scoped first contributions |
| `docs` | README, architecture, forking, translations of docs |
| `collectors` | SACHET / IMD / INCOIS / CWC / CPCB ingestion |
| `map` | Optional MapLibre, CAP polygons, region pack |
| `situational` | Optional USGS / FIRMS layers (never official alerts) |
| `jev-shadow` | Ops-only System One triage; no public bulletin mutation |
| `a11y` | Keyboard, contrast, axe failures |
| `i18n` | English / Marathi (or a fork's languages) |
| `bug` | Incorrect relay, unsafe rendering, false all-clear |
| `fork-help` | Questions from people adapting this to another jurisdiction |

Suggested repository **topics**: `civic-tech`, `cap-alerts`, `cloudflare-workers`, `open-data`, `disaster-preparedness`, `india`, `mit-license`.

## Security

Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md). Do not post credentials, private upstream records, or exploit payloads against the public Worker.

## License

Contributions are accepted under the [MIT License](LICENSE). Government feed text remains attributed to its issuer.

## Documentation map

See [REPOSITORY_GUIDE.md](REPOSITORY_GUIDE.md) for project references and documentation maintenance rules.
