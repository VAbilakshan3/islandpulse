import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arcgisUrl,distance,https,layerUrl,mvt,sqlText,surveyLink} from '../src/lib/domain.ts';
import {groupForecastIslands,seedIslands} from '../src/data/islands.ts';
const survey='https://survey123.arcgis.com/share/0123456789abcdef0123456789abcdef';

test('Survey123 accepts public share URLs and safely prepopulates the selected island',()=>{
  assert.equal(surveyLink(survey+'?field%3Aprevious=old','island_id','Malé & Hulhumalé')?.searchParams.get('field:island_id'),'Malé & Hulhumalé');
  assert.equal(surveyLink(survey+'?field%3Aprevious=old','bad field','Malé')?.search,'');
  assert.equal(surveyLink(survey+'?token=secret'),undefined);
  assert.equal(surveyLink('https://www.arcgis.com/share/0123456789abcdef0123456789abcdef'),undefined);
});
test('External and layer URLs reject unsafe protocols, credentials, imitation hosts and tokens',()=>{
  for(const value of ['javascript:alert(1)','http://www.arcgis.com','https://www.arcgis.com.evil.test','https://esri.com@evil.test','https://a.arcgis.com?%74oken=x','https://a.arcgis.com/?webmap=https://example.test'])assert.equal(arcgisUrl(value),undefined);
  assert.equal(https('https://example.org/official')?.origin,'https://example.org');
  assert.ok(arcgisUrl('https://www.arcgis.com/apps/mapviewer/index.html?webmap=0123456789abcdef0123456789abcdef'));
  assert.ok(layerUrl('https://services.arcgis.com/org/arcgis/rest/services/published/FeatureServer/0'));
  assert.equal(layerUrl('https://services.arcgis.com/org/arcgis/rest/services/published/FeatureServer/0?f=json'),undefined);
});
test('ArcGIS SQL values and island time and distance use the intended semantics',()=>{
  assert.equal(sqlText("A'B"),"'A''B'");
  assert.match(mvt('2026-12-09T06:00:00Z'),/11:00 MVT/);
  assert.equal(distance(seedIslands[0],seedIslands[0]),0);
  assert.ok(Math.abs(distance(seedIslands[0],seedIslands[2])-26)<2);
  assert.equal(new Set(seedIslands.map(item=>item.id)).size,seedIslands.length);
});
test('The forecast selector lists each valid island once, featuring well-known destinations first',()=>{
  const groups=groupForecastIslands(seedIslands);
  assert.equal(groups.featured.length,18);
  assert.deepEqual(groups.featured.slice(0,4).map(place=>place.id),['mv-male','mv-hulhumale','mv-maafushi','mv-thulusdhoo']);
  const ordered=[...groups.featured,...groups.atolls.flatMap(([,places])=>places)];
  assert.equal(ordered.length,201);
  assert.equal(new Set(ordered.map(place=>place.id)).size,201);
  assert.equal(new Set(ordered.map(place=>place.slug)).size,201);
  assert.ok(ordered.every(({lat,lon})=>lat>=-1&&lat<=8&&lon>=71&&lon<=75));
  assert.ok(ordered.some(place=>place.slug==='s-hithadhoo'&&place.lat<0));
});
