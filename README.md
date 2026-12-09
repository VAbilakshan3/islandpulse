# IslandPulse.mv

IslandPulse is a mobile-first public information website for the Maldives. IslandPulse Studio is the visual CMS at `/admin`. ArcGIS owns community reporting data. Supabase stores website content, publication revisions and media.

The public dashboard is at `/`. It offers 201 forecast locations with popular islands first and the rest grouped by atoll. Use `/welcome` for the welcome page, `/storm-centre` for embedded Kaani coverage and satellite imagery, and `/emergency` for sourced tap-to-call numbers. The Survey123 and ArcGIS walkthrough is in Studio under **Survey123 and ArcGIS setup**.

## Run locally

Use Node.js 24 and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the public website](http://127.0.0.1:5173/) or [IslandPulse Studio](http://127.0.0.1:5173/admin). Forecasts and the starter island directory work without a Supabase project. Studio requires a configured Supabase project. Use [.env.example](.env.example) as the basis for `.env.local` and restart Vite after changing it.

## Verify locally

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm preview
```

`pnpm test` runs URL, geography and PostgreSQL authorization/publication tests. To run the separate responsive and interaction suite, install the Playwright Chromium headless shell with `pnpm exec playwright-core install chromium --only-shell`, then run `node tests/browser.mjs`. It starts its own local server and uses synthetic responses inside the test browser.

## Project layout

```text
src/config/            Brand, technical defaults and ArcGIS mappings
src/data/              Sourced starter islands
src/locales/           English, Tamil and Dhivehi interface dictionaries
src/lib/               Supabase, ArcGIS REST, weather, geography and URL services
src/components/        Forecast, sharing, block, map and report components
src/studio/            Studio authentication, editors and media library
supabase/migrations/   PostgreSQL content, access controls, revisions and storage
public/                Logo, application icons and hero artwork
scripts/               GitHub Pages route shells and crawler metadata
tests/                 Domain, database and browser checks
.github/workflows/     GitHub Pages deployment
```

- [Deployment and first-time Studio setup](DEPLOYMENT_GUIDE.md)
- [ArcGIS integration checklist](ARCGIS_INTEGRATION_GUIDE.md)
- [Maintenance and publication](MAINTENANCE_GUIDE.md)
- [Source data, licensing and update behavior](DATA_SOURCES.md)
- [Implementation and verification report](IMPLEMENTATION_REPORT.md)
