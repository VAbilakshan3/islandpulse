import {useState} from 'react';
import Papa from 'papaparse';
import {cms,type Content,type Json,type TrackPoint} from '../lib/cms';
import {seedIslands} from '../data/islands';

const num=(value:unknown)=>typeof value==='number'?value:typeof value==='string'&&value.trim()?Number(value):NaN;
async function readPoints(file:File):Promise<Json[]>{
  if(file.size>1000000)throw new Error('Select a CSV or GeoJSON file smaller than 1 MB.');
  const input=await file.text();
  if(/\.csv$/i.test(file.name)){
    const list=Papa.parse<Json>(input,{header:true,skipEmptyLines:'greedy',transformHeader:field=>field.trim()});
    if(list.errors.length)throw new Error('CSV: '+list.errors[0].message);
    return list.data;
  }
  const source=JSON.parse(input);
  if(source.type!=='FeatureCollection'||!Array.isArray(source.features))throw new Error('Use a WGS84 GeoJSON FeatureCollection of Points.');
  return source.features.map((feature:{geometry?:{type?:string;coordinates?:number[]};properties?:Json})=>{
    if(feature.geometry?.type!=='Point'||!Array.isArray(feature.geometry.coordinates))throw new Error('Every GeoJSON feature must contain a Point.');
    return {...feature.properties,lon:feature.geometry.coordinates[0],lat:feature.geometry.coordinates[1]};
  });
}
export async function trackImport(file:File):Promise<TrackPoint[]>{
  const values=await readPoints(file);
  if(!values.length||values.length>250)throw new Error('Import between 1 and 250 track positions at a time.');
  return values.map((row,index)=>{
    const lat=num(row.lat),lon=num(row.lon),validAt=String(row.validAt||'');
    const wind=row.wind==null||row.wind===''?undefined:num(row.wind);
    const type=row.type;
    if((type!=='observed'&&type!=='forecast')||!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lon)||Math.abs(lon)>180||!/(Z|[+-][0-9]{2}:[0-9]{2})$/.test(validAt)||!Number.isFinite(Date.parse(validAt))||wind!=null&&(!Number.isFinite(wind)||wind<0))throw new Error('Invalid track point in row '+(index+1)+'. Use type, lat, lon, validAt with UTC or offset, and optional wind in km/h.');
    return {type,lat,lon,validAt,wind};
  });
}
export function saveFile(content:string,type:string,name:string){
  const url=URL.createObjectURL(new Blob([content],{type}));
  const link=document.createElement('a');link.href=url;link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
export function IslandImport({records,onSaved,validateIsland}:{records:Content[];onSaved:(row:Content)=>void;validateIsland:(slug:string,draft:Json)=>string|undefined}){
  const [pending,setPending]=useState<{slug:string;draft:Json;revision:number}[]>([]);
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const [source,setSource]=useState('');
  async function parse(file:File){
    setStatus('');setPending([]);
    try{
      const entries=await readPoints(file);
      if(!entries.length||entries.length>150)throw new Error('Import between 1 and 150 islands at a time.');
      const slugs=new Set<string>(),ids=new Set<string>();
      const next=entries.map((row,index)=>{
        const slug=String(row.slug||'').trim(),id=String(row.id||'').trim();
        const current=records.find(item=>item.slug===slug);
        const draft={...row,slug,id,lat:num(row.lat),lon:num(row.lon),source:String(row.source||source).trim(),disabled:row.disabled===true||String(row.disabled).toLowerCase()==='true'};
        const problem=validateIsland(slug,draft);
        if(problem)throw new Error('Row '+(index+1)+': '+problem);
        if(slugs.has(slug)||ids.has(id)||seedIslands.some(seed=>seed.id===id&&seed.slug!==slug)||records.some(item=>item.slug!==slug&&item.draft.id===id))throw new Error('Duplicate slug or ID in row '+(index+1)+'.');
        slugs.add(slug);ids.add(id);
        return {slug,draft,revision:current?.revision||0};
      });
      setPending(next);
    }catch(error){setStatus(error instanceof Error?error.message:'Import failed.');}
  }
  async function apply(){
    if(!cms||!pending.length||busy)return;
    if(!window.confirm('Save '+pending.length+' island drafts? Existing drafts with the same slug will be replaced.'))return;
    setBusy(true);let done=0;
    try{
      for(const row of pending){
        const result=await cms.rpc('write_content',{p_kind:'island',p_slug:row.slug,p_action:'save',p_revision:row.revision,p_payload:row.draft});
        if(result.error)throw new Error(result.error.message);
        onSaved((Array.isArray(result.data)?result.data[0]:result.data) as Content);
        done++;
      }
      setStatus('Saved '+done+' drafts. Review each island in Studio before publishing.');
    }catch(error){setStatus('Saved '+done+' of '+pending.length+' drafts. '+(error instanceof Error?error.message:'Import stopped.'));}
    finally{setBusy(false);setPending([]);}
  }
  function exportCsv(){
    const slugs=[...new Set([...seedIslands.map(item=>item.slug),...records.map(item=>item.slug)])];
    const rows=slugs.map(slug=>({...seedIslands.find(item=>item.slug===slug),...records.find(item=>item.slug===slug)?.published,slug}));
    saveFile(Papa.unparse(rows.filter(row=>row.name),{columns:['id','name','slug','atoll','code','lat','lon','category','source','description','disabled'],escapeFormulae:true}),'text/csv;charset=utf-8','islandpulse-islands.csv');
  }
  return <details className="panel"><summary>Import or export islands</summary><div className="stack"><p>Import CSV with id, slug, name, atoll, code, lat, lon, category and source. GeoJSON accepts WGS84 Point features with the same properties and coordinates in longitude, latitude order.</p><label>Default source HTTPS URL<input value={source} onChange={event=>setSource(event.target.value)}/></label>
    <label>CSV or GeoJSON file<input type="file" accept=".csv,.geojson,.json" disabled={busy} onChange={event=>{const file=event.target.files?.[0];if(file)void parse(file);event.target.value='';}}/></label>
    <div className="action-row"><button className="button" disabled={!pending.length||busy} onClick={()=>void apply()}>Save {pending.length||''} island drafts</button><button className="button secondary" onClick={exportCsv}>Export public islands CSV</button></div><p role="status">{busy?'Saving drafts…':status}</p></div>
  </details>;
}
