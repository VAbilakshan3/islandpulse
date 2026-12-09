import {useEffect,useState} from 'react';
import {ExternalLink, Globe2, MapPin, RefreshCw, Satellite, Wind} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {Link,useSearchParams} from 'react-router-dom';
import type {Island} from '../data/islands';
import {mvt} from '../lib/domain';
import {latestSatelliteTime,satelliteImage,satelliteProduct,windySatellite,kaaniSite,type Extent} from '../lib/satellite';
import {Empty,External} from './Common';

export function SatelliteView({island,offline}:{island:Island;offline:boolean}) {
  const {t}=useTranslation();
  const [area,setArea]=useState<'region'|'island'>('region');
  const [offset,setOffset]=useState(0);
  const [revision,reload]=useState(0);
  const [frame,setFrame]=useState<{stamp:string;cadence:number|null}>();
  const [catalogueError,setCatalogueError]=useState(false);
  const [imageError,setImageError]=useState('');
  useEffect(()=>{
    if(offline)return;
    let active=true;
    let controller:AbortController|undefined;
    function load(){
      if(document.hidden||controller)return;
      controller=new AbortController();
      const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(9000)]);
      void latestSatelliteTime(signal).then(result=>{
        if(active){setFrame(result);setCatalogueError(false);}
      }).catch(()=>{if(active)setCatalogueError(true);}).finally(()=>{controller=undefined;});
    }
    load();
    const timer=window.setInterval(load,300000);
    document.addEventListener('visibilitychange',load);
    return ()=>{active=false;controller?.abort();clearInterval(timer);document.removeEventListener('visibilitychange',load);};
  },[offline,revision]);

  const local=island.lat>=-12&&island.lat<=20&&island.lon>=59&&island.lon<=89;
  const box:Extent=area==='region'||!local?{west:60,south:-7,east:90,north:9}:{west:island.lon-5,south:island.lat-2.667,east:island.lon+5,north:island.lat+2.667};
  const x=(island.lon-box.west)/(box.east-box.west)*100;
  const y=(box.north-island.lat)/(box.north-box.south)*100;
  const acquisition=frame?new Date(Date.parse(frame.stamp)-offset*(frame.cadence||0)*60000).toISOString():'';
  const src=acquisition?satelliteImage(acquisition,box):'';
  const stale=frame&&Date.now()-Date.parse(frame.stamp)>90*60000;
  const unavailable=!offline&&src&&src===imageError;
  return <div className="satellite-view">
    <div className="monitor-controls">
      <div className="segmented" aria-label="Satellite extent"><button type="button" aria-pressed={area==='region'} onClick={()=>setArea('region')}>{t('regionView')}</button><button type="button" aria-pressed={area==='island'} disabled={!local} onClick={()=>setArea('island')}>{t('islandView')}</button></div>
      <button type="button" className="icon-button" aria-label="Refresh satellite imagery" title="Refresh satellite imagery" disabled={offline} onClick={()=>{setImageError('');reload(value=>value+1);}}><RefreshCw size={16}/></button>
    </div>
    <div className="satellite-frame">
      {offline?<Empty title="Satellite requires an internet connection"/>:unavailable||catalogueError&&!frame?<Empty title="Satellite imagery is temporarily unavailable"><External url={satelliteProduct}>Open EUMETView</External></Empty>:src?<><img src={src} alt="Meteosat Indian Ocean infrared cloud imagery" width="900" height="480" onError={()=>setImageError(src)}/>{x>=0&&x<=100&&y>=0&&y<=100&&<span className="satellite-marker" style={{left:x+'%',top:y+'%'}}><MapPin size={14}/>{island.name}</span>}</>:<p className="satellite-loading" role="status">Loading satellite imagery…</p>}
    </div>
    <div className="monitor-caption">
      {acquisition&&!offline&&!unavailable&&<span><time dateTime={acquisition}>{mvt(acquisition)}</time>{offset>0?' · Earlier frame requested':stale||catalogueError?' · Latest feed may be delayed':' · Acquisition time'}</span>}
      <External url={satelliteProduct}>EUMETSAT / Meteosat infrared <ExternalLink size={13}/></External>
    </div>
    {frame?.cadence&&!offline&&<div className="monitor-controls"><div className="segmented" aria-label="Satellite acquisition time"><button type="button" aria-pressed={offset===0} onClick={()=>setOffset(0)}>Latest</button>{[1,2].map(step=><button type="button" key={step} aria-pressed={offset===step} onClick={()=>setOffset(step)}>{step*frame.cadence!} min earlier</button>)}</div></div>}
  </div>;
}

function KaaniFrame() {
  const [loaded,setLoaded]=useState(false);
  return <div className="kaani-view">
    <div className="monitor-caption"><strong>Kaani.live storm coverage</strong><External url={kaaniSite}>Open Kaani.live <ExternalLink size={13}/></External></div>
    <p className="monitor-note">Independent storm reporting. For warnings and instructions, use the official Maldives Meteorological Service and NDMA links.</p>
    {!loaded&&<p className="monitor-note" role="status">Loading Kaani.live…</p>}
    <iframe title="Kaani.live storm coverage" src={kaaniSite} className="kaani-frame" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerPolicy="strict-origin-when-cross-origin" loading="lazy" onLoad={()=>setLoaded(true)}/>
    <p className="monitor-note">If the panel stays blank, open Kaani.live directly.</p>
  </div>;
}
export function StormMonitor({island,offline,standalone=false}:{island:Island;offline:boolean;standalone?:boolean}) {
  const {t}=useTranslation();
  const [query,setQuery]=useSearchParams();
  const kaani=query.get('view')!=='satellite';
  function show(view:'kaani'|'satellite'){
    const next=new URLSearchParams(query);
    if(view==='satellite')next.set('view',view);
    else next.delete('view');
    setQuery(next,{replace:true,preventScrollReset:true});
  }
  return <section className="panel storm-monitor" id="storm-monitor" aria-labelledby="storm-heading">
    <div className="monitor-head"><div className="monitor-title"><span className="shortcut-icon teal"><Satellite size={20}/></span><div><h2 id="storm-heading">{t('stormMonitor')}</h2><p>{t('stormMonitorSummary')}</p></div></div>{!standalone&&<Link className="monitor-open" to={'/storm-centre'+(kaani?'':'?view=satellite')} aria-label="Open full storm centre"><ExternalLink size={17}/></Link>}</div>
    <div className="monitor-tabs" aria-label="Storm information layer">
      <button type="button" aria-pressed={kaani} onClick={()=>show('kaani')}><Globe2 size={16}/>Kaani.live</button>
      <button type="button" aria-pressed={!kaani} onClick={()=>show('satellite')}><Satellite size={16}/>{t('satellite')}</button>
      <External url={windySatellite}><Wind size={16}/> Windy <ExternalLink size={13}/></External>
    </div>
    {kaani?(offline?<Empty title="Kaani.live requires an internet connection"/>:<KaaniFrame/>):<SatelliteView island={island} offline={offline}/>}
  </section>;
}
