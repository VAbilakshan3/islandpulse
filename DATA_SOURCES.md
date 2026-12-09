# Data sources and terms

## Weather and marine

IslandPulse uses the Open-Meteo forecast and marine endpoints at the selected island reference coordinate with timezone `Indian/Maldives` (UTC+5). Values represent model forecasts. Each displayed forecast retains its provider timestamp when shown from cache. Some marine model fields can be missing for locations over land.

The Open-Meteo free API permits noncommercial use below 600 calls per minute, 5,000 per hour and 10,000 per day. Model data are licensed CC BY 4.0. Review the marine model attribution and the provider's licensing before an expanded or commercial launch. Both project requests returned HTTP 200 for Malé on December 9, 2026. The weather response returned 168 hourly records, seven days and UTC+5. See [Forecast API](https://open-meteo.com/en/docs), [Marine API and model attribution](https://open-meteo.com/en/docs/marine-weather-api) and [Terms of service](https://open-meteo.com/en/terms).

## Geography

IslandPulse bundles 201 forecast locations. It preserves the original six location records and adds 195 from OneMap. Coverage includes all 189 locations classified as Residential Island in the retrieved layer, ten selected resort islands, and two airport islands. The list is a snapshot from December 9, 2026. The coordinates represent approximate island locations suitable for model lookup and nearest-listed-island search. [OneMap national registry](https://readme.onemap.mv/) · [Geomatics data license](https://readme.onemap.mv/pdf/Data%20Usage%20License.pdf)

The OneMap snapshot uses the public island layer’s name, atoll, feature code, category and latitude/longitude attributes. Coordinates were converted from degrees, minutes and seconds to decimal degrees. New IslandPulse IDs use the OneMap feature code with an `mv-` prefix. Repeated names receive an atoll prefix in the page URL. Featured islands are an editorial shortlist for faster selection. Source and license credit go to the Geomatics Department, Ministry of Infrastructure, Housing and Urban Development. [Bundled records](src/data/onemap-islands.ts) · [IslandPulse records and featured list](src/data/islands.ts)

The six original records retain these coordinate sources.

| Island | Geographic source |
| --- | --- |
| Malé | [GeoNames Malé](https://www.geonames.org/1282027/male.html) |
| Hulhumalé | [GeoNames Hulhumalé](https://www.geonames.org/6930996/hulhumale.html) |
| Maafushi | [GeoNames Maafushi](https://www.geonames.org/1282326/maafushi.html) |
| Thulusdhoo | [Thulusdhoo coordinates](https://en.wikipedia.org/wiki/Thulusdhoo) |
| Kulhudhuffushi | [GeoNames Maldives populated locations](https://www.geonames.org/MV/largest-cities-in-maldives.html) |
| Fuvahmulah | [Fuvahmulah coordinates](https://en.wikipedia.org/wiki/Fuvahmulah) |

GeoNames data are CC BY 4.0. Wikipedia source pages retain their own attribution and license notices. Atoll and city designations were checked against the [Maldives Bureau of Statistics](https://statisticsmaldives.gov.mv/mbs/wp-content/uploads/2024/10/Statistical-Pocketbook-of-Maldives-2024.pdf) and published atoll references. Verify coordinates, atoll codes, source licensing and reuse conditions before expanding the directory.

## Warnings, cyclones and community reports

- [Maldives Meteorological Service](https://v2.meteorology.gov.mv/alerts) and the [National Disaster Management Authority](https://ndma.gov.mv/en) are the primary official resources for Maldives advisories.
- The potential [Maldives CAP RSS endpoint](https://cap.meteorology.gov.mv/rss/alerts/) responded with HTTP 200 and an XML content type on December 9, 2026. The test request included an Origin header and the response lacked `Access-Control-Allow-Origin`. Browser polling is disabled. Feed redistribution conditions remain unconfirmed.
- [IMD RSMC New Delhi](https://rsmcnewdelhi.imd.gov.in/index.php?lang=en) publishes regional cyclone bulletins. Record the source advisory URL and timestamp in Studio when entering a track. ArcGIS Living Atlas storm layers require independent checks of origin, regional coverage and terms before being connected. No Living Atlas layer is preconfigured.
- Community observations come from your ArcGIS public sanitized layer. Community records can differ from independent verification and official observations. Check the publishing layer's terms and safety review before sharing it.
- On-demand geographical previews use OpenStreetMap tiles and attribution. Browser caching follows provider headers and the site performs no tile prefetch. See the [OSMF tile policy](https://operations.osmfoundation.org/policies/tiles/).

## Dashboard satellite, storm coverage and contact directory

- The Storm Monitor displays EUMETSAT Meteosat Indian Ocean infrared imagery from EUMETView's `msg_iodc:ir108` WMS layer. It reads the provider's advertised acquisition time, requests that explicit time and marks delayed updates. Earlier frame controls request the preceding advertised intervals. Requests go directly from the visitor's browser to EUMETSAT. Satellite imagery shows cloud patterns and complements the official notices. [EUMETView Indian Ocean infrared layer](https://view.eumetsat.int/productviewer/productDetails/msg_iodc:ir108?v=default) · [EUMETSAT data policy](https://www.eumetsat.int/legal-framework/data-policy)
- Kaani.live is the default view in the Storm Monitor. It opens in a third-party iframe with the publisher’s branding and timestamps. Select Satellite for EUMETSAT imagery. Treat Kaani.live reporting as editorial coverage. [Kaani.live Storm Tracker](https://kaani.live/)
- The Windy action opens Windy's own Maldives-centered satellite view. Windy limits full-site framing and restricts free widget use by weather apps. For an embedded Windy deployment, review Windy's licensed Map Forecast API with the provider. [Windy terms](https://account.windy.com/agreements/windy-terms-of-use) · [Map Forecast API](https://api.windy.com/map-forecast/pricing)
- Emergency contacts were cross-checked on December 9, 2026. The directory identifies national and Greater Malé ambulance lines separately. Local island station details are available through the police directory. [Maldives Police Service](https://www.police.gov.mv/contact) · [Police contact directory](https://www.police.gov.mv/important-contacts) · [NDMA](https://ndma.gov.mv/en) · [Hushiyaaru](https://hushiyaaru.mv/en/page/emergency-contacts-every-maldivian-should-save-en)

## Artwork

[The homepage image](public/atolls.jpg) is generated illustrative artwork. It depicts an imagined tropical reef scene for branding and has no geographic or weather meaning. It was generated with the built-in ImageGen tool using this prompt.

> Generate an original wide 3:2 high-end aerial editorial photograph for a Maldives community weather website, illustrative and not intended to represent any named island. Oblique drone at blue hour over two small lush reef islands, rich deep petrol navy Indian Ocean, cyan reef shallows with fine realistic ripples and curving white sand at the center bottom and middle right. Mostly open dark ocean on the left and top for text contrast. Understated colors, believable topography, crisp photographic textures. The image is site background art. No text, icons, interface, grids, lines, markings or logo.
