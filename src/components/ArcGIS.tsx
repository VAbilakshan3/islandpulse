import {useEffect,useRef,useState} from 'react';
import {ExternalLink,Maximize,FileText,Map,BarChart3,Compass,RefreshCw} from 'lucide-react';
import {arcgisUrl,mvt,surveyLink} from '../lib/domain';
import type {ArcGIS,IntegrationKey} from '../config/arcgis.config';
import type {Island} from '../data/islands';
import {useReports} from '../lib/reports';
import {Empty,External,Share} from './Common';

export const embeds = {
  '/report':{key:'surveyUrl',id:'surveyId',title:'Report an Update',description:'Share a local observation through the public Survey123 form.',icon:FileText},
  '/map':{key:'webMapUrl',id:'webMapId',title:'Live Map',description:'Explore approved observations and official layers across the Maldives.',icon:Map},
  '/analytics':{key:'dashboardUrl',id:'dashboardId',title:'Community Analytics',description:'Explore patterns in approved community observations.',icon:BarChart3},
  '/explorer':{key:'experienceUrl',id:'experienceId',title:'Island Explorer',description:'Open the interactive ArcGIS Experience Builder application.',icon:Compass},
} as const;
export type EmbedPath=keyof typeof embeds;
export function getEmbed(config:ArcGIS,path:EmbedPath,island?:Island,mobile=false) {
  const info=embeds[path];
  if(config.disabled?.includes(info.key))return;
  let raw=config[info.key];
  const id=config[info.id];
  if(path==='/analytics'&&mobile&&!config.disabled?.includes('mobileDashboardUrl')) raw=config.mobileDashboardUrl||raw;
  if(!raw && id && /^[0-9a-f]{32}$/i.test(id)) {
    const base=arcgisUrl(config.portalUrl)?.origin||'https://www.arcgis.com';
    if(path==='/report') raw='https://survey123.arcgis.com/share/'+id;
    if(path==='/map') raw=base+'/apps/mapviewer/index.html?webmap='+id;
    if(path==='/analytics') raw=base+'/apps/dashboards/'+id;
    if(path==='/explorer') raw='https://experience.arcgis.com/experience/'+id;
  }
  if(path==='/report')return surveyLink(raw,config.surveyIslandField,config.surveyValue==='name'?island?.name:island?.id);
  return arcgisUrl(raw);
}
export function EmbedFrame({url,title,survey=false}:{url:URL;title:string;survey?:boolean}) {
  const ref=useRef<HTMLDivElement>(null);
  const frame=useRef<HTMLIFrameElement>(null);
  const [state,setState]=useState<'loading'|'loaded'|'timeout'>('loading');
  const [surveyHeight,setSurveyHeight]=useState<number>();
  useEffect(()=>{const id=setTimeout(()=>setState(value=>value==='loading'?'timeout':value),16000);return ()=>clearTimeout(id);},[url.href]);
  const origin=url.origin;
  useEffect(()=>{
    if(!survey||origin!=='https://survey123.arcgis.com')return;
    function resize(event:MessageEvent){
      if(event.origin!==origin||event.source!==frame.current?.contentWindow)return;
      let payload=event.data;
      if(typeof payload==='string'){
        try{payload=JSON.parse(payload);}catch{return;}
      }
      if(!payload||typeof payload!=='object'||!['survey123:webform:formLoaded','survey123:onFormLoaded'].includes(payload.event))return;
      const value=payload.contentHeight;
      if(typeof value!=='number'&&!(typeof value==='string'&&/^\d+(\.\d+)?$/.test(value)))return;
      const height=Number(value);
      if(Number.isFinite(height)&&height>0)setSurveyHeight(Math.ceil(Math.min(5000,Math.max(440,height))));
    }
    window.addEventListener('message',resize);
    return ()=>window.removeEventListener('message',resize);
  },[survey,origin]);
  return <section className="panel embed-panel">
    <div className="action-row"><External className="button secondary" url={url.href}>Open original <ExternalLink size={16}/></External><button className="button secondary" onClick={()=>{const box=ref.current;if(box?.requestFullscreen)void box.requestFullscreen().catch(()=>window.open(url.href,'_blank','noopener,noreferrer'));else window.open(url.href,'_blank','noopener,noreferrer');}}><Maximize size={16}/> Full screen</button>{survey&&<Share url={url.href} title={title}/>}</div>
    {state!=='loaded'&&<p role="status">{state==='timeout'?'The embed is taking longer than expected. Use Open original if it remains blank.':'Loading ArcGIS…'}</p>}
    <div className="iframe-box" ref={ref} style={surveyHeight?{height:surveyHeight}:undefined}><iframe ref={frame} name={survey?'survey123webform':undefined} title={title} src={url.href} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads" allow={survey&&origin==='https://survey123.arcgis.com'?'camera '+origin+'; geolocation '+origin+'; microphone '+origin:undefined} allowFullScreen onLoad={()=>setState('loaded')} onError={()=>setState('timeout')}/></div>
    <p className="meta">Source: {survey?'Esri Survey123':'ArcGIS Online and the application publisher'}. If the frame is blank or asks for permission, open the original application.</p>
  </section>;
}
export function Integration({config,path,island}:{config:ArcGIS;path:EmbedPath;island?:Island}) {
  const [mobile,setMobile]=useState(()=>window.matchMedia('(max-width: 640px)').matches);
  useEffect(()=>{const media=window.matchMedia('(max-width: 640px)');const resize=()=>setMobile(media.matches);media.addEventListener('change',resize);return ()=>media.removeEventListener('change',resize);},[]);
  const url=getEmbed(config,path,island,mobile);
  return url?<EmbedFrame key={url.href} url={url} title={embeds[path].title} survey={path==='/report'}/>:<Empty title={embeds[path].title+' is currently unavailable'}/>;
}
const services=[['Electricity',/electric|power/],['Internet',/internet|telecom/],['Transport',/transport|ferry/],['Flooding',/flood/],['Water supply',/water[ _-]?supply/]] as const;
export function IslandServices({config,island}:{config:ArcGIS;island:Island}) {
  const {data,error}=useReports(config,island.id);
  return <section className="panel"><h2>Island services</h2><div className="detail-metrics">{services.map(([label,matches])=>{
    const item=!error&&data?.recent.find(row=>{
      const time=row.observation_time??row.creation_date;
      const expiry=row.expiry_time;
      return typeof time==='number'&&time<=Date.now()&&Date.now()-time<86400000&&(expiry==null||typeof expiry==='number'&&expiry>Date.now())&&matches.test(String(row.report_category||'').toLowerCase());
    });
    const status=item&&(item.service_status||item.severity);
    return <span key={label}>{label}<strong>{item?'Community report'+(status?' · '+String(status):''):'No recent information'}</strong>{item&&<small>{String(item.verification_status||'Verification status unavailable')}</small>}</span>;
  })}</div></section>;
}
export function Reports({config,island}:{config:ArcGIS;island?:Island}) {
  const {data,enabled,error,refresh}=useReports(config,island?.id);
  const [category,setCategory]=useState('');
  const [date,setDate]=useState('');
  if(!enabled)return <Empty title="Community observations are unavailable">The approved public report layer or island mapping has yet to be connected.</Empty>;
  if(!data)return <Empty title={error?'Community reports could not be loaded':'Loading approved observations…'}>{error&&<button className="text-button" onClick={refresh}>Retry</button>}</Empty>;
  const visible=data.recent.filter(row=>{
    const value=row.observation_time??row.creation_date;
    const displayDate=typeof value==='number'?new Date(value+18000000).toISOString().slice(0,10):'';
    return (!category||row.report_category===category)&&(!date||displayDate===date);
  });
  return <section className="panel"><div className="section-head"><div><h2>Approved community observations</h2><p>Community observations may not be independently verified.</p></div><button className="button secondary" onClick={refresh}><RefreshCw size={16}/> Refresh</button></div>
    <div className="stat-row"><div><strong>{data.total}</strong><span>Approved observations</span></div>{!island&&data.islands!==null&&<div><strong>{data.islands}</strong><span>Islands reporting</span></div>}</div>
    {data.categories.length>0&&<p>{data.categories.map(item=>item.name+' · '+item.total).join('  /  ')}</p>}
    {data.dates.length>0&&<details><summary>Observation dates (MVT)</summary><ul>{data.dates.map(item=><li key={item.date}>{item.date} · {item.total}</li>)}</ul></details>}
    <div className="action-row"><label>Recent category <select value={category} onChange={event=>setCategory(event.target.value)}><option value="">All categories</option>{[...new Set(data.recent.map(row=>String(row.report_category||'')).filter(Boolean))].map(item=><option key={item}>{item}</option>)}</select></label><label>Recent date <input type="date" value={date} onChange={event=>setDate(event.target.value)}/></label></div>
    {visible.length?<ul className="clean-list">{visible.map((row,i)=><li key={i}><strong>{String(row.report_category||'Observation')} · {String(row.island_name||island?.name||'Island unspecified')}</strong><p>{String(row.description||'')}</p><small>{String(row.verification_status||'Verification status unavailable')}{typeof (row.observation_time??row.creation_date)==='number'?' · '+mvt(Number(row.observation_time??row.creation_date)):''}</small></li>)}</ul>:<p>No matching recent observations.</p>}
    <small>{error?'Cached results · ':''}Last successful refresh {mvt(data.at)}</small>
  </section>;
}
export function integrationStatus(config:ArcGIS,key:IntegrationKey) {return !config.disabled?.includes(key)&&!!arcgisUrl(config[key]);}

