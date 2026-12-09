# ArcGIS integration guide

Sign in to IslandPulse Studio as an administrator and choose **Survey123 and ArcGIS setup**, or open `/admin?section=guide`. Its **Open ArcGIS Integrations** button opens the editor at `/admin?section=integrations`. Add the public URL, choose Preview and Publish, and test the output page in a signed-out browser.

## Survey123 and approved publication data

1. Create your Survey123 form in ArcGIS Online. Include a stable island ID or island name field, category, observation time, public summary, and any structured fields you need. Separate public summary text from private contact or moderation fields.
2. Publish a public submission-only view. In Survey123 → Collaborate → Share survey, allow Everyone (Public) to submit and select the add-only permission. Follow the [Esri Survey123 sharing guide](https://doc.esri.com/en/arcgis-survey123/latest/analyze/sharesurvey.html). Test that anonymous users can submit and cannot query or edit existing reports.
3. Keep the source hosted feature layer private. Configure moderation in ArcGIS using the fields for approval, verification, expiry and editorial review. Review free text before publication and obtain any necessary consent for photographs.
4. Create a separate public read-only hosted feature layer view or a sanitized publication layer. Use a definition filter or a publication process that yields approved records only. Restrict fields at the service. Disable editing, attachments and export where appropriate. Generalize the public spatial locations and exclude personal data and private residences. Browser field selection is an additional control. The public layer's permissions determine exposure.
5. In a signed-out browser, inspect the public layer and its related records and attachments in ArcGIS. Confirm that unapproved rows, private fields and private IDs or media cannot be queried. Also check that the public form view cannot read submissions.

## Publish and connect the four ArcGIS applications

| Studio field | What to copy from ArcGIS |
| --- | --- |
| Portal URL | Your ArcGIS Online organization or portal HTTPS URL |
| Survey123 public URL | The public Survey123 share URL from the survey Collaborate tab |
| Survey123 item ID | The 32-character ID on the form item details page |
| Survey123 island field | The actual form field name and the stable ID or display name value mode |
| Web Map embed URL | The supported embed URL from the public Web Map, preferably copied from its embed dialog |
| Dashboard embed URL | The public dashboard URL. Set a separate mobile dashboard URL if you maintain one |
| Experience Builder URL | The published experience URL |
| Approved reports layer URL | The public sanitized layer URL ending in `/FeatureServer/{layer-number}` |
| Optional GIS layers | Public island boundary, cyclone track and official warning feature layer URLs |

1. Publish the Web Map and configure approved reports, boundaries, official cyclone tracks or warnings in the map as needed. Verify that the map and every referenced layer have suitable sharing.
2. Publish the Dashboard and the Experience Builder app with the intended public dataset. Locate item IDs in the ArcGIS item details URL after `id=`. Use each app's public runtime URL for embedding.
3. Open Studio → ArcGIS Integrations. Enter the URLs and applicable IDs. Only approved HTTPS ArcGIS and Esri domains are supported. Enterprise custom-host support needs a developer-reviewed allowlist extension.
4. Map the actual public field names, especially stable island ID, category and observation time. If you also map the moderation field and an approved value, the site adds a publication filter to its query. Never point that query at private source records.
5. Set the interval and enable the applications you want to display. Preview each embed. For feature layers, **Test connection** runs an anonymous count query. Check embeds in a signed-out browser since cross-origin frames can block inspection.
6. Publish. Open each public page, test mail-free and login-free access, check the dashboard on mobile and confirm Survey123 prepopulation for each mapped island. If camera or location permissions fail in the frame, test **Open original**.
7. To replace an app, enter its new URL, preview it and publish the configuration. Use **Community Reports** for a link to a private moderator app. Supabase never stores Survey123 submissions.
8. Review ArcGIS Online's organization credit status and storage usage. Monitor hosted layers, uploaded media, subscriber content and any additional services used by your apps.

The form adds Esri's documented `field:FIELD_NAME=value` parameter to the public share link. Published Studio values supersede the technical defaults. If you are running without Supabase, populate `surveyUrl`, `surveyIslandField`, `webMapUrl`, `dashboardUrl`, `mobileDashboardUrl`, `experienceUrl`, and optionally `reportsUrl` and its `mapping` inside `arcgisConfig`. Use only public URLs. Restart the preview or rebuild the production site after a source configuration change. [ArcGIS defaults](src/config/arcgis.config.ts)

## Optional published official layers

The standalone tracker uses Studio advisories by default. Select **Public ArcGIS cyclone track layer** to use a sanitized layer with text fields `event_id`, `title`, `classification`, `source_url`, `movement` and `track_type` (observed or forecast), ArcGIS dates `advisory_at` and `valid_at`, numeric `latitude`, `longitude` and optional `wind_kmh`, and `active` equal to 1 on the active events. Publish historical observed points and the current official forecast. The website requests approved, active layer attributes and ignores older forecast tracks.

For an official warnings layer, provide text fields `title`, `body`, `authority`, `source_url`, `severity` and `area` and ArcGIS dates `issued_at` and `expires_at`. Enable the layer in Studio. Use authorized source content and original HTTPS advisory URLs for all records.

- [Survey123 web URL parameters](https://doc.esri.com/en/arcgis-survey123/latest/get-started/integrate-launchwebapp.html)
- [Survey123 iframe permissions](https://developers.arcgis.com/survey123/guide/embed-a-survey-using-an-iframe/)
- [ArcGIS REST feature layer query](https://developers.arcgis.com/rest/services-reference/enterprise/query-feature-service-layer/)
- [ArcGIS Online credits](https://doc.arcgis.com/en/arcgis-online/administer/credits.htm)
