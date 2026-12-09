import {useEffect,useState} from 'react';
import {fieldName,layerUrl,sqlText} from './domain';
import type {ArcGIS,MappingKey} from '../config/arcgis.config';

type Stats={total:number;islands:number|null;recent:Record<string,unknown>[];categories:{name:string;total:number}[];dates:{date:string;total:number}[];at:number};
const cache=new Map<string,Stats>();
const inFlight=new Map<string,Promise<Stats>>();
async function request(url:URL,params:Record<string,string>) {
  const query=new URL(url);
  query.pathname=query.pathname.replace(/\/$/,'')+'/query';
  query.search=new URLSearchParams({f:'json',where:'1=1',returnGeometry:'false',...params}).toString();
  const res=await fetch(query,{signal:AbortSignal.timeout(12000)});
  if(!res.ok) throw new Error('ArcGIS HTTP '+res.status);
  const data=await res.json();
  if(data.error) throw new Error(data.error.message || 'ArcGIS query failed');
  return data;
}
const datesSql = (value:number)=>new Date(value).toISOString().slice(0,19).replace('T',' ');
export async function aggregate(config:ArcGIS,island?:string):Promise<Stats> {
  const url=layerUrl(config.reportsUrl);
  if(!url || config.disabled?.includes('reportsUrl')) throw new Error('Reports layer unconfigured');
  const mapping=config.mapping||{};
  const field=(key:MappingKey)=>mapping[key] && fieldName.test(mapping[key]!)?mapping[key]!:undefined;
  const id=field('island_id'), approval=field('moderation_status'), expiry=field('expiry_time'), category=field('report_category'), time=field('observation_time')||field('creation_date');
  const conditions=[];
  if(approval && config.approvedValue) conditions.push(approval+' = '+sqlText(config.approvedValue));
  if(expiry) conditions.push('('+expiry+' IS NULL OR '+expiry+" > TIMESTAMP '"+datesSql(Date.now())+"')");
  if(island && id) conditions.push(id+' = '+sqlText(island));
  const where=conditions.join(' AND ')||'1=1';
  const fields=(['island_name','report_category','description','severity','flood_depth','service_status','verification_status','observation_time','creation_date','expiry_time'] as const).filter(key=>field(key));
  const outFields=[...new Set(fields.map(field))].join(',');
  async function grouped(group:string) {
    const params={where,outStatistics:JSON.stringify([{statisticType:'count',onStatisticField:group,outStatisticFieldName:'report_total'}]),groupByFieldsForStatistics:group,orderByFields:group+' ASC',resultRecordCount:'100'};
    const rows:Record<string,unknown>[]=[];
    for(let offset=0;offset<10000;offset+=100) {
      const page=await request(url!,{...params,resultOffset:String(offset)});
      rows.push(...page.features.map((f:{attributes:Record<string,unknown>})=>f.attributes));
      if(!page.exceededTransferLimit) return rows;
      if(page.features.length!==100) throw new Error('ArcGIS statistics page size mismatch');
    }
    throw new Error('ArcGIS statistics pagination limit reached');
  }
  const results=await Promise.allSettled([
    request(url,{where,returnCountOnly:'true'}),
    outFields?request(url,{where,outFields,resultRecordCount:'8',...(time?{orderByFields:time+' DESC'}:{})}):Promise.resolve({features:[]}),
    id?grouped(id):Promise.resolve(null),category?grouped(category):Promise.resolve([]),
    time?grouped(time):Promise.resolve([]),
  ]);
  if(results[0].status!=='fulfilled'||results[1].status!=='fulfilled') throw new Error('Approved observations unavailable');
  const groupRows=(index:number)=>results[index].status==='fulfilled'?results[index].value:null;
  const buckets=new Map<string,number>();
  if(time) for(const row of groupRows(4)||[]) {
    if(typeof row[time]!=='number') continue;
    const day=new Date(Number(row[time])+18000000).toISOString().slice(0,10);
    buckets.set(day,(buckets.get(day)||0)+Number(row.report_total));
  }
  return {total:results[0].value.count,islands:groupRows(2)?.filter((row:Record<string,unknown>)=>row[id!]!=null).length??null,
    recent:results[1].value.features.map((f:{attributes:Record<string,unknown>})=>Object.fromEntries(fields.map(k=>[k,f.attributes[field(k)!]]))),
    categories:(groupRows(3)||[]).filter((row:Record<string,unknown>)=>row[category!]!=null).map((row:Record<string,unknown>)=>({name:String(row[category!]),total:Number(row.report_total)})),
    dates:[...buckets].map(([date,total])=>({date,total})),at:Date.now()};
}
export function useReports(config:ArcGIS,island?:string) {
  const [revision,setRevision]=useState(0);
  const [state,setState]=useState<{key:string;data?:Stats;error:boolean}>({key:'',error:false});
  const key=JSON.stringify([config,island]);
  const enabled=!!layerUrl(config.reportsUrl) && !config.disabled?.includes('reportsUrl') && (!island || fieldName.test(config.mapping?.island_id||''));
  useEffect(()=>{
    if(!enabled) return;
    let active=true;
    const [settings,selected]=JSON.parse(key) as [ArcGIS,string|undefined];
    const ms=Math.max(30,Math.min(3600,settings.refreshSeconds||60))*1000;
    function load(force=false) {
      if(document.hidden)return;
      const existing=cache.get(key);
      if(!force && existing && Date.now()-existing.at<ms){setState({key,data:existing,error:false});return;}
      let task=inFlight.get(key);
      if(!task){task=aggregate(settings,selected||undefined);inFlight.set(key,task);}
      const pending=task;
      void pending.then(data=>{cache.set(key,data);if(active)setState({key,data,error:false});}).catch(()=>{
        if(active)setState({key,data:cache.get(key),error:true});
      }).finally(()=>{if(inFlight.get(key)===pending)inFlight.delete(key);});
    }
    const wake=()=>load();
    load(revision>0);
    const timer=setInterval(wake,ms);
    document.addEventListener('visibilitychange',wake);
    return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',wake);};
  },[key,enabled,revision]);
  return {enabled,data:state.key===key?state.data:undefined,error:state.key===key&&state.error,refresh:()=>setRevision(n=>n+1)};
}

