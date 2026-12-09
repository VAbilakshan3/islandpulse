import {ArrowUpRight, CloudSun, FileText, Map, MapPin, Radio, Satellite, ShieldCheck, Wind} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import type {ReactNode} from 'react';
import {groupForecastIslands,oneMapLicense,type Island} from '../data/islands';
import type {Announcement,Cyclone} from '../lib/cms';
import type {defaultWeather} from '../config/site';
import {imd,mms,ndma} from '../lib/domain';
import {External,Share} from './Common';
import {WeatherPanel} from './Weather';
import {EmergencyStrip} from './Emergency';
import {StormMonitor} from './StormMonitor';
import {Cyclones} from './Cyclone';

const actions=[
  {to:'/my-island',key:'myIsland',copy:'dashboardIsland',icon:MapPin,color:'teal'},
  {to:'/weather',key:'weather',copy:'dashboardWeather',icon:CloudSun,color:'blue'},
  {to:'/storm-centre',key:'storm',copy:'dashboardStorm',icon:Satellite,color:'violet'},
  {to:'/cyclone',key:'cyclone',copy:'dashboardCyclone',icon:Wind,color:'blue'},
  {to:'/map',key:'map',copy:'dashboardMap',icon:Map,color:'teal'},
  {to:'/report',key:'report',copy:'dashboardReport',icon:FileText,color:'violet'},
];

type Props={island:Island;islands:Island[];choose:(island:Island)=>void;settings:typeof defaultWeather;announcements:Announcement[];cyclones:Cyclone[];flags:Record<string,boolean>;offline:boolean;officialWarnings:ReactNode;notices:ReactNode};
export default function Dashboard({island,islands,choose,settings,announcements,cyclones,flags,offline,officialWarnings,notices}:Props) {
  const {t}=useTranslation();
  const hasWarning=announcements.some(item=>item.category==='Official warning');
  const forecastIslands=islands.length?islands:[island];
  const {featured,atolls}=groupForecastIslands(forecastIslands);
  return <div className="dashboard">
    <div className="wrap dashboard-inner">
      <header className="dashboard-mast">
        <div><div className="dashboard-kicker"><span className="dashboard-kicker-icon"><Radio size={14}/></span>{t('dashboardKicker')}</div><h1>{t('dashboardTitle')}</h1><p>{t('dashboardSummary')}</p></div>
        <div className="dashboard-place"><MapPin size={19}/><label>{t('dashboardSelect')}<select value={island.id} onChange={event=>{const next=forecastIslands.find(item=>item.id===event.target.value);if(next)choose(next);}}>
          {featured.length>0&&<optgroup label={t('featuredIslands')}>{featured.map(item=><option key={item.id} value={item.id}>{item.name} · {item.atoll}</option>)}</optgroup>}
          {atolls.map(([atoll,places])=><optgroup key={atoll} label={atoll}>{places.map(item=><option key={item.id} value={item.id}>{item.name} · {item.atoll}</option>)}</optgroup>)}
        </select></label></div>
      </header>
      <EmergencyStrip/>
      {hasWarning&&officialWarnings}
      <nav className="dashboard-actions" aria-label={t('dashboardQuickLinks')}>{actions.filter(item=>flags[item.key]!==false).map(({to,key,copy,icon:Icon,color})=><Link key={key} to={to}><span className={'shortcut-icon '+color}><Icon size={20}/></span><span><strong>{t(key)}</strong><small>{t(copy)}</small></span><ArrowUpRight size={15}/></Link>)}</nav>
      <div className="dashboard-grid">
        {flags.storm!==false&&<StormMonitor island={island} offline={offline}/>}
        <aside className="dashboard-side" aria-label={t('dashboardBriefing')}>
          {flags.weather!==false&&<WeatherPanel island={island} settings={settings} compact/>}
          <section className="panel official-card">
            <div className="monitor-title"><span className="shortcut-icon teal"><ShieldCheck size={20}/></span><div><h2>{t('official')}</h2><p>{t(hasWarning?'officialPublished':'officialCheck')}</p></div></div>
            <div className="official-sources">
              <External url={mms}>Maldives Met Service <ArrowUpRight size={16}/></External>
              <External url={ndma}>Disaster Management Authority <ArrowUpRight size={16}/></External>
              <External url={imd}>IMD cyclone bulletins <ArrowUpRight size={16}/></External>
            </div>
          </section>
        </aside>
      </div>
      {flags.cyclone!==false&&cyclones.some(item=>item.active)&&<Cyclones cyclones={cyclones} island={island} compact/>}
      <section className="panel dashboard-notices"><div className="section-head"><div><h2>{t('dashboardNotices')}</h2></div><Share title="IslandPulse Maldives dashboard"/></div>{notices}</section>
      <div className="dashboard-more">
        <Link className="guide-teaser" to="/welcome"><span className="shortcut-icon violet"><MapPin size={19}/></span><span><strong>{t('welcome')}</strong><small>{t('welcomeSummary')}</small></span><ArrowUpRight size={16}/></Link>
      </div>
      <small>{t('islandDataCredit')} <External url={oneMapLicense}>{t('islandDataLicense')}</External></small>
    </div>
  </div>;
}
