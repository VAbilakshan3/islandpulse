import {useEffect,useState} from 'react';
import type {ArcGIS} from '../config/arcgis.config';
import type {Announcement,Cyclone,TrackPoint} from './cms';
import {https,layerUrl} from './domain';

const fields={
  cycloneUrl:'event_id,title,classification,advisory_at,source_url,movement,track_type,latitude,longitude,valid_at,wind_kmh,active',
  warningsUrl:'title,body,authority,source_url,severity,area,issued_at,expires_at',
} as const;
type Layer=keyof typeof fields;
type Row=Record<string,unknown>;
const text=(value:unknown)=>typeof value==='string'?value.trim():'';
const time=(value:unknown)=>{
  if(typeof value!=='number'&&typeof value!=='string')return '';
  const date=new Date(value);
  return Number.isFinite(date.valueOf())?date.toISOString():'';
};
async function lookup(url:URL,layer:Layer):Promise<Row[]>{
  const target=new URL(url);
  target.pathname=target.pathname.replace(/\/$/,'')+'/query';
  const params=new URLSearchParams({f:'json',where:layer==='cycloneUrl'?'active = 1':'1=1',returnGeometry:'false',outFields:fields[layer],orderByFields:layer==='cycloneUrl'?'advisory_at DESC, valid_at ASC':'issued_at DESC',resultRecordCount:'250'});
  const rows:Row[]=[];
  for(let offset=0;offset<1000;offset+=250){
    params.set('resultOffset',String(offset));target.search=params.toString();
    const result=await fetch(target,{signal:AbortSignal.timeout(12000),credentials:'omit'});
    if(!result.ok)throw new Error('ArcGIS HTTP '+result.status);
    const data=await result.json();
    if(!Array.isArray(data.features)||data.error)throw new Error('Official layer query was rejected.');
    rows.push(...data.features.map((feature:{attributes:Row})=>feature.attributes));
    if(!data.exceededTransferLimit)return rows;
    if(data.features.length!==250)throw new Error('Official layer pagination is unavailable.');
  }
  throw new Error('Official layer pagination limit reached.');
}
function useLayer(raw:string,layer:Layer,refreshSeconds:number){
  const [state,setState]=useState<{url:string;rows:Row[];failed:boolean}>({url:'',rows:[],failed:false});
  useEffect(()=>{
    const url=layerUrl(raw);
    if(!url)return;
    let live=true;
    let pending=false;
    async function refresh(){
      if(!url||document.hidden||pending)return;
      pending=true;
      try{const rows=await lookup(url,layer);if(live)setState({url:raw,rows,failed:false});}
      catch{if(live)setState({url:raw,rows:[],failed:true});}
      finally{pending=false;}
    }
    void refresh();
    const id=setInterval(refresh,Math.min(3600,Math.max(60,refreshSeconds||60))*1000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{live=false;clearInterval(id);document.removeEventListener('visibilitychange',refresh);};
  },[raw,layer,refreshSeconds]);
  return state.url===raw?state:{rows:[],failed:false};
}
function cycloneRecords(rows:Row[]){
  const events=new Map<string,Cyclone>();
  const advisories=new Map<string,string>();
  for(const row of rows){
    const id=text(row.event_id),title=text(row.title),classification=text(row.classification),source=https(text(row.source_url))?.href;
    const advisoryAt=time(row.advisory_at),validAt=time(row.valid_at);
    const lat=row.latitude,lon=row.longitude,type=row.track_type;
    if(!id||!title||!classification||!source||!advisoryAt||Date.parse(advisoryAt)>Date.now()||!(row.active===1||row.active===true))continue;
    if(!events.has(id)){
      events.set(id,{title,classification,advisoryAt,source,movement:text(row.movement),active:true,points:[]});
      advisories.set(id,advisoryAt);
    }
    if(typeof lat!=='number'||!Number.isFinite(lat)||Math.abs(lat)>90||typeof lon!=='number'||!Number.isFinite(lon)||Math.abs(lon)>180||!validAt)continue;
    if(type!=='observed'&&type!=='forecast'||type==='forecast'&&advisories.get(id)!==advisoryAt)continue;
    const wind=typeof row.wind_kmh==='number'&&row.wind_kmh>=0?row.wind_kmh:undefined;
    const point:TrackPoint={lat,lon,type,validAt,wind};
    const event=events.get(id)!;
    if(!event.points.some(other=>other.type===type&&other.validAt===validAt))event.points.push(point);
  }
  return [...events.values()];
}
export function useOfficialLayers(config:ArcGIS,offline:boolean){
  const cyclone=useLayer(!offline&&config.cycloneSource==='arcgis'&&!config.disabled?.includes('cycloneUrl')?config.cycloneUrl||'':'','cycloneUrl',config.refreshSeconds||60);
  const warnings=useLayer(!offline&&config.useWarningLayer&&!config.disabled?.includes('warningsUrl')?config.warningsUrl||'':'','warningsUrl',config.refreshSeconds||60);
  const notices=warnings.rows.flatMap(row=>{
    const source=https(text(row.source_url))?.href,title=text(row.title),authority=text(row.authority),severity=text(row.severity),area=text(row.area);
    const startsAt=time(row.issued_at),endsAt=time(row.expires_at);
    if(!source||!title||!authority||!severity||!area||!startsAt||!endsAt||Date.parse(startsAt)>Date.now()||Date.parse(endsAt)<=Date.now())return [];
    const notice:Announcement={title,body:text(row.body),category:'Official warning',authority,severity,area,source,startsAt,endsAt};
    return [notice];
  });
  return {cyclones:cycloneRecords(cyclone.rows),notices,failed:cyclone.failed||warnings.failed};
}
