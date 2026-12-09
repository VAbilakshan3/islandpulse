import {lazy,Suspense,useState} from 'react';
import {CloudLightning} from 'lucide-react';
import type {Cyclone,TrackPoint} from '../lib/cms';
import {distance,https,imd,mms,mvt} from '../lib/domain';
import type {Island} from '../data/islands';
import {Empty,External} from './Common';
const TrackMap=lazy(()=>import('./TrackMap'));

export function MapPreview({points,place}:{points:TrackPoint[];place?:{lat:number;lon:number;name:string}}){
  const [open,setOpen]=useState(false);
  return <div className="map-preview"><button className="button secondary" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Hide geographic map':'Open geographic map'}</button>{open&&<Suspense fallback={<p role="status">Loading map…</p>}><TrackMap points={points} place={place}/></Suspense>}</div>;
}

export function TrackPlot({points,island}:{points:TrackPoint[];island?:Island}) {
  const [index,setIndex]=useState(-1);
  if(!points.length)return null;
  const all=[...points,...(island?[island]:[])];
  const west=Math.min(...all.map(p=>p.lon)),east=Math.max(...all.map(p=>p.lon));
  const south=Math.min(...all.map(p=>p.lat)),north=Math.max(...all.map(p=>p.lat));
  const x=(lon:number)=>45+540*(lon-west+.3)/(east-west+.6);
  const y=(lat:number)=>275-230*(lat-south+.3)/(north-south+.6);
  const line=(type:TrackPoint['type'])=>points.filter(p=>p.type===type).sort((a,b)=>Date.parse(a.validAt)-Date.parse(b.validAt)).map(p=>x(p.lon)+','+y(p.lat)).join(' ');
  const detail=points[index];
  return <div className="track-wrap"><svg className="track" viewBox="0 0 630 325" role="group" aria-label="Interactive cyclone track coordinate plot">
    <rect x="45" y="45" width="540" height="230" rx="12" fill="var(--soft)"/>
    {[0,1,2,3,4].map(i=><g key={i}><path d={'M '+(45+135*i)+' 45 v230 M45 '+(45+57.5*i)+' h540'} stroke="var(--line)"/><text x={45+135*i} y="300" textAnchor="middle">{(west-.3+(east-west+.6)*i/4).toFixed(1)}° E</text><text x="40" y={49+57.5*i} textAnchor="end">{(north+.3-(north-south+.6)*i/4).toFixed(1)}°</text></g>)}
    <polyline points={line('observed')} stroke="#19a88e" strokeWidth="3" fill="none"/><polyline points={line('forecast')} stroke="#d26936" strokeWidth="3" strokeDasharray="7 5" fill="none"/>
    {island&&<g><rect x={x(island.lon)-5} y={y(island.lat)-5} width="10" height="10" fill="var(--ink)"/><text x={x(island.lon)+8} y={y(island.lat)-8}>{island.name}</text></g>}
    {points.map((point,i)=><circle key={i} role="button" aria-label={point.type+' '+mvt(point.validAt)} aria-pressed={i===index} tabIndex={0} cx={x(point.lon)} cy={y(point.lat)} r={i===index?9:6} fill={point.type==='observed'?'#19a88e':'#d26936'} onClick={()=>setIndex(i)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();setIndex(i);}}}/>)}
  </svg><p>{detail?detail.type+' · '+mvt(detail.validAt)+' · '+detail.lat+'°, '+detail.lon+'°'+(detail.wind!=null?' · '+detail.wind+' km/h':''):'Select a point for its official valid time and coordinates.'}</p><div className="legend"><span>Solid teal · Observed</span><span>Dashed orange · Official forecast</span></div></div>;
}
export function Cyclones({cyclones,island,compact=false}:{cyclones:Cyclone[];island:Island;compact?:boolean}) {
  const valid=cyclones.filter(item=>item.active&&https(item.source)&&Number.isFinite(Date.parse(item.advisoryAt)));
  return <>{valid.length?valid.map(item=>{
    const points=(item.points||[]).filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180&&['observed','forecast'].includes(p.type)&&Number.isFinite(Date.parse(p.validAt)));
    const observed=points.filter(p=>p.type==='observed').sort((a,b)=>Date.parse(b.validAt)-Date.parse(a.validAt))[0];
    return <article className="panel" key={item.title}><h2><CloudLightning size={22}/>{item.title}</h2><p>{item.classification} · Advisory {mvt(item.advisoryAt)}</p>{item.movement&&<p>Reported movement: {item.movement}</p>}
    {observed&&<p>Last reported position {observed.lat}°, {observed.lon}° · {mvt(observed.validAt)} · {Math.round(distance(island,observed))} km from {island.name}{observed.wind!=null?' · Winds '+observed.wind+' km/h':''}</p>}
    <External url={item.source}>Original advisory</External>{!compact&&points.length>0&&<><MapPreview points={points} place={island}/><TrackPlot points={points} island={island}/></>}</article>;
  }):!compact&&<Empty title="No active cyclone advisory is published here">For the latest official information, visit the issuing authorities.</Empty>}
  {!compact&&<div className="action-row"><External className="button secondary" url={mms}>Maldives Meteorological Service</External><External className="button secondary" url={imd}>IMD cyclone bulletins</External></div>}</>;
}
