# Maintaining IslandPulse

| To update | Use |
| --- | --- |
| Welcome page headline, description, hero and section order | Studio → Visual Editor. The welcome page is at `/welcome` |
| Website name, logo, contact and colours | Studio → Branding |
| Application URLs and public report field mappings | Studio → ArcGIS Integrations |
| Manual warnings, schedules, expiry and public notices | Studio → Announcements |
| CMS pages, navigation links and dashboard feature visibility | Studio → Pages, Navigation or Settings |
| Cyclone advisories and observed/forecast positions | Studio → Cyclone Manager |
| Island directory and verified WGS84 coordinates | Studio → Islands |
| Refresh, marine visibility and stale thresholds | Studio → Weather |
| Media uploads and preview | Studio → Media Library |
| Base branding defaults, environment variables and validated server endpoints | `src/config`, `src/lib`, `vite.config.ts` |
| Interface dictionaries | Studio → Languages. Initial keys and defaults live in `src/locales` |
| Emergency number directory | [Emergency contacts source configuration](src/config/emergency.ts). Verify changes with the issuing authority before publishing |

## Publishing routine

Save Draft stores a private copy. Preview shows the working copy, and desktop, tablet and mobile controls change the preview width. Publish atomically updates the public record and records a revision and audit entry. Public content checks for changes every 30 seconds in visible tabs. Use Unpublish to remove an item, or load a published revision back into the draft and publish it after review. The welcome page falls back to bundled content when no corresponding record has been published.

Official warning entries need the original source, issuing authority, affected area, classification, issue time and expiry. Use the source wording and preserve the official classification. Scheduled announcements are visible only during their publication window. Enter dates as Maldives time.

Set cyclone status to inactive when an advisory is superseded or the cyclone is archived. Record movement and wind only as reported by the official source. The track plot distinguishes observed positions from official forecast positions and measures straight-line distance from the island to the latest observed position.

Create accounts in Supabase Auth and assign their roles through Users and Roles as a Super Administrator. Editors can draft homepage, page, announcement, interface translations and SEO content. Administrators perform publication. ArcGIS separately controls private moderation access.

## Backups

Studio exports website content/settings JSON. Treat the export as private because it includes drafts. Restore imports the draft records atomically after validating them and checking their current revisions. Review and publish the resulting drafts individually. Keep private moderation settings, Supabase project credentials, authentication users, storage objects and full database backups in their respective services. Keep a separate tested backup of media and the database. Use the revision history to restore an individual item.

## Developer maintenance

Changes to provider allowlists, GIS schemas, database roles and policies, forecast payloads, route shells, crawler metadata and installed dependencies require developer review. GitHub Pages needs a rebuild for changes to its static files. Before granting access, run the authorization tests and repeat the signed-out checks on the real Supabase and ArcGIS projects.
