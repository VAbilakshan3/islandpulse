export const mms = 'https://v2.meteorology.gov.mv/alerts';
export const ndma = 'https://ndma.gov.mv/en';
export const imd = 'https://rsmcnewdelhi.imd.gov.in/index.php?lang=en';
export const fieldName = /^[a-z][a-z0-9_]{0,62}$/i;
export function https(value?:string) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url;
  } catch { return; }
}
export function arcgisUrl(value?:string) {
  const url = https(value);
  if (!url || url.port || !['arcgis.com','arcgis.app','esri.com'].some(domain => url.hostname === domain || url.hostname.endsWith('.'+domain))) return;
  const blocked = /^(token|access_?token|api_?key|password|client_?secret|credential|authorization|code|globalid|mode|portalurl|callback|url|redirect_?uri)$/i;
  if ([...url.searchParams.keys()].some(key => blocked.test(key) || (key.toLowerCase()==='webmap'&&!/^[0-9a-f]{32}$/i.test(url.searchParams.get(key)||''))) || url.hash.includes('=')) return;
  return url;
}
export function layerUrl(value?:string) {
  const url = arcgisUrl(value);
  if (url && /\/rest\/services\/.+\/FeatureServer\/\d+\/?$/i.test(url.pathname) && !url.search && !url.hash) return url;
}
export function surveyLink(value?:string,field?:string,island?:string) {
  const url = arcgisUrl(value);
  if (!url || url.hostname !== 'survey123.arcgis.com' || !/^\/share\/[0-9a-f]{32}\/?$/i.test(url.pathname)) return;
  for (const key of [...url.searchParams.keys()]) if (key.toLowerCase().startsWith('field:')) url.searchParams.delete(key);
  if (field && island && fieldName.test(field)) url.searchParams.set('field:'+field,island);
  return url;
}
export const sqlText = (value:string) => "'" + value.replaceAll("'","''") + "'";
export const mvt = (value:string|number) => new Intl.DateTimeFormat('en-GB',{timeZone:'Indian/Maldives',dateStyle:'medium',timeStyle:'short'}).format(new Date(value))+' MVT';
export function distance(a:{lat:number;lon:number}, b:{lat:number;lon:number}) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat-a.lat)*rad/2)**2 + Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}
export function readLocal<T>(key:string, fallback:T):T {
  try { return JSON.parse(localStorage.getItem('ip:'+key) || 'null') ?? fallback; } catch { return fallback; }
}
export function writeLocal(key:string,value:unknown) {
  try { localStorage.setItem('ip:'+key,JSON.stringify(value)); } catch { /* Storage can be disabled. */ }
}

