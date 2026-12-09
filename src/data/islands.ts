import {oneMapIslands} from './onemap-islands.ts';

export type Island = { id:string; name:string; slug:string; atoll:string; code:string; lat:number; lon:number; category:string; source:string; description?:string };
const source = 'https://www.geonames.org/MV/largest-cities-in-maldives.html';
export const oneMapSource = 'https://readme.onemap.mv/#downloads';
export const oneMapLicense = 'https://readme.onemap.mv/pdf/Data%20Usage%20License.pdf';
export const seedIslands: Island[] = [
  {id:'mv-male',slug:'male',name:'Malé',atoll:'Malé City',code:'MLE',lat:4.17521,lon:73.50916,category:'City',source:'https://www.geonames.org/1282027/male.html'},
  {id:'mv-hulhumale',slug:'hulhumale',name:'Hulhumalé',atoll:'Malé City',code:'MLE',lat:4.21169,lon:73.54008,category:'Inhabited',source:'https://www.geonames.org/6930996/hulhumale.html'},
  {id:'mv-maafushi',slug:'maafushi',name:'Maafushi',atoll:'Kaafu',code:'K',lat:3.94231,lon:73.4907,category:'Inhabited',source:'https://www.geonames.org/1282326/maafushi.html'},
  {id:'mv-thulusdhoo',slug:'thulusdhoo',name:'Thulusdhoo',atoll:'Kaafu',code:'K',lat:4.37278,lon:73.64889,category:'Inhabited',source:'https://en.wikipedia.org/wiki/Thulusdhoo'},
  {id:'mv-kulhudhuffushi',slug:'kulhudhuffushi',name:'Kulhudhuffushi',atoll:'Haa Dhaalu',code:'HDh',lat:6.62207,lon:73.06998,category:'City',source},
  {id:'mv-fuvahmulah',slug:'fuvahmulah',name:'Fuvahmulah',atoll:'Gnaviyani',code:'Gn',lat:-0.2932111,lon:73.4236,category:'City',source:'https://en.wikipedia.org/wiki/Fuvahmulah'},
  ...oneMapIslands.map(([feature,slug,name,atoll,code,lat,lon,category])=>({id:'mv-'+feature,slug,name,atoll,code,lat,lon,category,source:oneMapSource})),
];

const featuredSlugs = ['male','hulhumale','maafushi','thulusdhoo','dhigurah','thoddoo','dhiffushi','rasdhoo','ukulhas','fulidhoo','gulhi','k-guraidhoo','dhangethi','dharavandhoo','eydhafushi','fuvahmulah','s-hithadhoo','kulhudhuffushi'];
export function groupForecastIslands(islands:Island[]) {
  const featured=featuredSlugs.map(slug=>islands.find(place=>place.slug===slug)).filter(place=>place!==undefined);
  const featuredIds=new Set(featured.map(place=>place.id));
  const groups=new Map<string,Island[]>();
  for(const place of islands) {
    if(featuredIds.has(place.id))continue;
    const entries=groups.get(place.atoll)||[];
    entries.push(place);
    groups.set(place.atoll,entries);
  }
  return {featured,atolls:[...groups.entries()].sort(([a],[b])=>a.localeCompare(b,'en')).map(([atoll,places])=>[atoll,places.sort((a,b)=>a.name.localeCompare(b.name,'en'))] as const)};
}

