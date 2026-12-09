# Deployment and first-time Studio setup

## Supabase

1. Create a Supabase project in a region suitable for your audience.
2. Apply the files in [supabase/migrations](supabase/migrations) in filename order via the Supabase CLI or SQL Editor. For a CLI checkout linked to the intended project, review and run `supabase db push`.
3. In Authentication, enable email and password sign-in and disable public account sign-ups. Configure the email sender and the production Site URL. Add the exact production Studio URL and `http://127.0.0.1:5173/admin` as allowed password-reset redirects. Configure email delivery and confirm a real reset reaches the intended mailbox.
4. Create the first user in Authentication → Users. Use a unique password and give access to the intended account holder only. Copy the account UUID shown by Supabase.
5. In the privileged SQL Editor, insert that UUID into the Studio roles table.

```sql
insert into public.user_roles (user_id, role)
values ('REPLACE_WITH_THE_AUTH_USER_UUID'::uuid, 'super_admin');
```

6. Copy the project URL and its **publishable** key (or the legacy **anon** key). Add them to `.env.local` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. The production build rejects legacy keys with a role other than anon. Keep service-role keys, SMTP credentials and ArcGIS privileges outside Vite environment variables.
7. Open `/admin`, sign in and publish your first Homepage, Branding and Integrations records. Studio changes start as drafts unless you choose Publish.
8. Confirm that both `studio-drafts` (private) and `studio-public` (public) exist under Storage. The migration restricts upload and deletion to administrators. Use the public bucket only for files that are ready to be accessible by URL.

## GitHub Pages

1. Add this project to your GitHub repository and push the files to `main`. Use a public repository if relying on free GitHub Pages.
2. In Settings → Pages, select **GitHub Actions** as the source.
3. In Settings → Secrets and variables → Actions → Variables, add the two `VITE_SUPABASE_*` public configuration values.
4. Open Actions → Deploy IslandPulse to GitHub Pages → Run workflow. The workflow installs from the lockfile, runs tests and lint, builds and deploys the static output.
5. Open the URL shown by the deployment job. For a repository site it will typically be `https://ACCOUNT.github.io/REPOSITORY/`. Open the live admin path, both forecast pages and an island deep link directly in a private window. Verify ArcGIS permissions separately.
6. If you later obtain `islandpulse.mv`, follow GitHub Pages custom domain verification and DNS setup, enable HTTPS, add the new Supabase redirect URL, then rerun the workflow.

GitHub Pages serves generated HTML shells for built-in paths and the 201 bundled island locations. New Studio pages and islands open through the router and a direct GitHub Pages request uses the application via `404.html`, with an HTTP 404 status. To return HTTP 200 for every new CMS route, prerender approved slugs during a scheduled build or use a static host with fallback rewrites.

The generated HTML includes default page titles and a social preview image when `VITE_SITE_URL` is present in the build environment. Studio SEO changes apply in the running application. To change crawler metadata on GitHub Pages, edit the build-time metadata in `index.html` and `scripts/pages.mjs`, or extend the build to fetch only the published SEO configuration. A DNS or hosting change is unnecessary for ordinary content publication.

## Acceptance checks on your live deployment

- Sign in, sign out and complete a password reset against the live Supabase project.
- Save a headline draft and check a signed-out window. Publish and confirm the headline appears after refresh. Restore an earlier revision to draft.
- Publish colour, announcement and section visibility changes. Confirm a future or expired announcement is excluded by database time.
- Configure a public Survey123 form, map, dashboard and Experience Builder app. Test frames, external opening and the survey in a signed-out mobile browser.
- Use an account without a Studio role and confirm that private rows and writes are denied. Keep unpublished media in the private bucket.
