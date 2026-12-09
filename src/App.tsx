import {lazy,Suspense,useEffect,useState,type CSSProperties} from 'react';
import {Link,NavLink,Route,Routes,useLocation,useNavigate,useParams} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {AnimatePresence,motion} from 'motion/react';
import {ArrowUpRight,BarChart3,ChevronDown,CloudSun,Compass,FileText,Globe2,Heart,House,LocateFixed,Map,MapPin,Menu,Moon,Search,Sun,Wind,X} from 'lucide-react';
import {arcgisConfig,type ArcGIS} from './config/arcgis.config';
import {defaultHome,defaultNav,defaultTheme,defaultWeather,type Block,type Home,type NavItem,type Theme} from './config/site';
import {seedIslands,oneMapSource,oneMapLicense,type Island} from './data/islands';
import {contentValue,usePublished,type Announcement,type Cyclone} from './lib/cms';
import {useOfficialLayers} from './lib/official-layers';
import {distance,mms,mvt,ndma,readLocal,writeLocal} from './lib/domain';
import {Brand,Empty,External,OfficialStrip,PageTitle,Share} from './components/Common';
import {WeatherPanel} from './components/Weather';
import {embeds,getEmbed,Integration,IslandServices,Reports,type EmbedPath} from './components/ArcGIS';
import {Cyclones} from './components/Cyclone';
import ContentBlock,{blockStyle,staticTypes} from './components/ContentBlock';
import {dictionaries} from './i18n';
import Dashboard from './components/Dashboard';
import EmergencyPage from './components/Emergency';
import {StormMonitor} from './components/StormMonitor';
import './dashboard.css';

const Studio=lazy(()=>import('./studio/Studio'));
const icons:Record<string,typeof House>={home:House,myIsland:MapPin,weather:CloudSun,cyclone:Wind,storm:Wind,map:Map,report:FileText,analytics:BarChart3,explorer:Compass};
type PublicProps={island:Island;theme:Theme;home:Home;settings:typeof defaultWeather;arcgis:ArcGIS;announcements:Announcement[];cyclones:Cyclone[];flags:Record<string,boolean>};
type IslandProps={islands:Island[];island:Island;choose:(island:Island)=>void};
const normalize=(text:string)=>text.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase();

function IslandSearch({islands,island,choose}:{islands:Island[];island:Island;choose:(item:Island)=>void}) {
  const {t}=useTranslation();
  const [query,setQuery]=useState('');
  const [open,setOpen]=useState(false);
  const navigate=useNavigate();
  const matches=islands.filter(item=>normalize(item.name+' '+item.atoll+' '+item.code).includes(normalize(query.trim())));
  function select(item:Island){choose(item);setOpen(false);setQuery('');navigate('/island/'+item.slug);}
  return <form className="island-search" role="search" onSubmit={event=>{event.preventDefault();if(matches[0])select(matches[0]);}} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);}} onKeyDown={event=>{if(event.key==='Escape')setOpen(false);}}>
    <div className="search-core"><Search size={20}/><input aria-label={t('search')} aria-expanded={open} aria-controls="island-results" autoComplete="off" value={query} placeholder={t('search')+'…'} onFocus={()=>setOpen(true)} onChange={event=>{setQuery(event.target.value);setOpen(true);}}/><button type="button" aria-label={t('select')} className="selected-island" onClick={()=>setOpen(!open)}><MapPin size={16}/> {island.name}<ChevronDown size={15}/></button></div>
    {open&&<ul className="search-results" id="island-results">{matches.length?matches.slice(0,12).map(item=><li key={item.id}><button type="button" onClick={()=>select(item)}><MapPin size={16}/><strong>{item.name}</strong><small>{item.atoll}</small></button></li>):<li className="no-result">No islands found.</li>}</ul>}
  </form>;
}
function Nav({nav,theme,dark,toggle}:{nav:NavItem[];theme:Theme;dark:boolean;toggle:()=>void}) {
  const {t,i18n}=useTranslation();
  const [open,setOpen]=useState(false);
  const location=useLocation();
  const visible=nav.filter(item=>item.key!=='report');
  const report=nav.find(item=>item.key==='report');
  const primary=visible.filter(item=>['home','myIsland','weather','storm','map'].includes(item.key));
  const extra=visible.filter(item=>!primary.includes(item));
  const label=(item:NavItem)=>item.label===defaultNav.find(value=>value.key===item.key)?.label?t(item.key):item.label;
  function navLink(item:NavItem){return item.to.startsWith('/')&&!item.to.startsWith('//')?<NavLink end={item.to==='/'} key={item.key} to={item.to} onClick={()=>setOpen(false)}>{label(item)}</NavLink>:<External key={item.key} url={item.to}>{label(item)}</External>;}
  return <><a href="#content" className="skip">Skip to content</a><header className="top"><div className="wrap top-inner"><Link to="/" aria-label="IslandPulse home"><Brand theme={theme}/></Link>
    <nav className="desktop-nav" aria-label="Main navigation">{primary.map(navLink)}</nav>
    <div className="top-controls"><label className="lang"><Globe2 size={17}/><select aria-label="Language" value={i18n.resolvedLanguage||'en'} onChange={event=>void i18n.changeLanguage(event.target.value)}><option value="en">EN</option><option value="ta">தமிழ்</option><option value="dv">ދިވެހި</option></select></label><button className="icon-button" aria-label={dark?'Use light theme':'Use dark theme'} onClick={toggle}>{dark?<Sun size={19}/>:<Moon size={19}/>}</button>{report&&<Link className="button top-report" to="/report"><FileText size={16}/>{label(report)}</Link>}
    <button className="icon-button" aria-label="More navigation" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<X size={21}/>:<Menu size={21}/>}</button></div>
    {open&&<nav className="menu-panel" aria-label="More navigation"><div className="menu-mobile">{primary.map(navLink)}</div>{extra.map(navLink)}<Link to="/emergency" onClick={()=>setOpen(false)}>{t('emergencyTitle')}</Link><Link to="/welcome" onClick={()=>setOpen(false)}>{t('welcome')}</Link><Link to="/about" onClick={()=>setOpen(false)}>{t('about')}</Link><Link to="/sources" onClick={()=>setOpen(false)}>{t('sources')}</Link><Link to="/contact" onClick={()=>setOpen(false)}>{t('contact')}</Link></nav>}
  </div></header>
  <nav className="bottom-nav" aria-label="Mobile navigation">{nav.filter(item=>item.mobile&&item.to.startsWith('/')&&!item.to.startsWith('//')).slice(0,5).map(item=>{const Icon=icons[item.key]||Compass;return <NavLink end={item.to==='/'} key={item.key} to={item.to} onClick={()=>setOpen(false)} aria-current={location.pathname===item.to?'page':undefined}><Icon size={20}/><span>{label(item)}</span></NavLink>;})}</nav></>;
}
function AnnouncementList({items,officialOnly=false}:{items:Announcement[];officialOnly?:boolean}) {
  const filtered=items.filter(item=>officialOnly?item.category==='Official warning':item.category!=='Official warning');
  if(!filtered.length)return officialOnly?null:<Empty title="No announcements are published." />;
  return <div className="announcements">{filtered.map((item,i)=><article className={'panel '+(officialOnly?'official-warning':'')} key={item.title+i}><small>{item.category}{item.authority?' · '+item.authority:''}{item.severity?' · '+item.severity:''}</small><h3>{item.title}</h3><p>{item.body}</p>{item.area&&<p>Affected area: {item.area}</p>}{item.startsAt&&<p>Issued {mvt(item.startsAt)}{item.endsAt?' · Expires '+mvt(item.endsAt):''}</p>}{item.source&&<External url={item.source}>Original source <ArrowUpRight size={14}/></External>}</article>)}</div>;
}
const shortcuts=[
  {path:'/my-island',key:'myIsland',icon:MapPin,detail:'Island conditions and local updates',color:'blue'},
  {path:'/weather',key:'weather',icon:CloudSun,detail:'Hourly, daily and marine forecasts',color:'teal'},
  {path:'/cyclone',key:'cyclone',icon:Wind,detail:'Official advisories and tracks',color:'violet'},
  {path:'/map',key:'map',icon:Map,detail:'Explore the Maldives on the map',color:'blue'},
  {path:'/report',key:'report',icon:FileText,detail:'Submit a community observation',color:'teal'},
  {path:'/analytics',key:'analytics',icon:BarChart3,detail:'Browse approved report patterns',color:'violet'},
  {path:'/explorer',key:'explorer',icon:Compass,detail:'Open the interactive island explorer',color:'blue'},
];
function HomePage(props:PublicProps&IslandProps) {
  const {t}=useTranslation();
  const {home,island,settings,arcgis,announcements,cyclones,flags}=props;
  const words=home.headline===defaultHome.headline;
  return <>
    {home.showHero!==false&&<section className="hero"><div className={'wrap hero-inner'+(home.showForecast===false?' hero-no-forecast':'')}><motion.div className="hero-copy" initial={{opacity:0,y:9}} animate={{opacity:1,y:0}} transition={{duration:.3}}>
      <div className="eyebrow hero-tag"><span/> MALDIVES COMMUNITY INFORMATION</div>
      <h1>{words?<>Your Island.<br/>Your Updates.<br/><em>Your Pulse.</em></>:home.headline}</h1>
      <p>{home.summary}</p>
      <IslandSearch islands={props.islands} island={island} choose={props.choose}/>
      <div className="hero-actions"><Link className="button" to={'/island/'+island.slug}>{t('browse')} <ArrowUpRight size={18}/></Link>{flags.report!==false&&<Link className="button ghost" to="/report"><FileText size={16}/>{t('report')}</Link>}</div>
    </motion.div>{home.showForecast!==false&&<div className="hero-weather"><WeatherPanel island={island} settings={settings} compact/></div>}</div></section>}
    <div className="wrap home-content"><AnnouncementList items={announcements} officialOnly/><OfficialStrip/>
    <Cyclones cyclones={cyclones} island={island} compact/>
    {home.blocks.filter(block=>block.visible).map(block=>staticTypes.has(block.type)?<ContentBlock key={block.id} block={block} theme={props.theme}/>:<section className="home-block" key={block.id} style={blockStyle(block)}><div className="section-head"><h2>{block.type==='tools'&&block.label==='Island services'?t('services'):block.label}</h2>{block.type==='tools'&&<Share title="IslandPulse.mv"/>}</div>
      {block.type==='tools'&&<div className="shortcut-grid">{shortcuts.filter(item=>flags[item.key]!==false).map(({path,key,icon:Icon,detail,color})=><Link className="shortcut" key={key} to={path}><span className={'shortcut-icon '+color}><Icon size={22}/></span><span><strong>{t(key)}</strong><small>{detail}</small></span><ArrowUpRight className="shortcut-arrow" size={17}/></Link>)}</div>}
      {block.type==='announcements'&&<AnnouncementList items={announcements}/>}
      {block.type==='observations'&&<Reports config={arcgis}/>}
      <DataBlock block={block} props={props}/>
    </section>)}
    {flags.map!==false&&!home.blocks.some(block=>block.type==='map')&&getEmbed(arcgis,'/map')&&<section className="home-block"><div className="section-head"><h2>{t('map')}</h2><Link to="/map">{t('map')} <ArrowUpRight size={16}/></Link></div><Integration config={arcgis} path="/map"/></section>}
    </div>
  </>;
}
function DataBlock({block,props}:{block:Block;props:PublicProps}){
  const {type}=block;
  if(props.flags[type]===false)return null;
  if(type==='weather')return <WeatherPanel island={props.island} settings={props.settings} compact/>;
  if(type==='cyclone')return <Cyclones cyclones={props.cyclones} island={props.island}/>;
  if(['map','report','analytics','explorer'].includes(type))return <Integration config={props.arcgis} path={'/'+type as EmbedPath} island={props.island}/>;
  return null;
}
function IslandDirectory({islands,island,choose}:{islands:Island[];island:Island;choose:(item:Island)=>void}) {
  const {t}=useTranslation();
  const [filter,setFilter]=useState('');
  const [query,setQuery]=useState('');
  const [location,setLocation]=useState('');
  const [favorites,setFavorites]=useState(()=>readLocal<string[]>('favorites',[]));
  const recent=readLocal<string[]>('recent',[]);
  const navigate=useNavigate();
  const items=islands.filter(item=>(!filter||item.atoll===filter)&&normalize(item.name+' '+item.atoll).includes(normalize(query)));
  function nearest(){
    if(!navigator.geolocation){setLocation('Location is unavailable.');return;}
    setLocation('Waiting for location permission…');
    navigator.geolocation.getCurrentPosition(result=>{
      const coords={lat:result.coords.latitude,lon:result.coords.longitude};
      const nearest=islands.reduce((best,item)=>distance(item,coords)<distance(best,coords)?item:best,islands[0]);
      if(nearest){choose(nearest);navigate('/island/'+nearest.slug);}
    },()=>setLocation('Location was unavailable or permission was declined.'),{timeout:12000,maximumAge:0});
  }
  return <div className="wrap page"><PageTitle label={t('myIsland')} title={t('choose')}>Find island forecasts and recent community information.</PageTitle><div className="action-row"><Link className="button" to={'/island/'+island.slug}>Open {island.name}</Link><button className="button secondary" onClick={nearest}><LocateFixed size={16}/> Find nearest island</button><span role="status">{location}</span></div>
    <div className="filters"><label>{t('search')} <input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Island name"/></label><label>Atoll <select value={filter} onChange={event=>setFilter(event.target.value)}><option value="">All atolls</option>{[...new Set(islands.map(item=>item.atoll))].sort().map(item=><option key={item}>{item}</option>)}</select></label></div>
    {recent.length>0&&<div className="action-row"><strong>Recently viewed</strong>{recent.map(id=>islands.find(item=>item.id===id)).filter((item):item is Island=>!!item).map(item=><Link className="button secondary" key={item.id} to={'/island/'+item.slug}>{item.name}</Link>)}</div>}
    <div className="shortcut-grid directory">{[...items].sort((a,b)=>Number(favorites.includes(b.id))-Number(favorites.includes(a.id))).map(item=><article className="shortcut" key={item.id}><span className="shortcut-icon teal"><MapPin size={22}/></span><Link to={'/island/'+item.slug} onClick={()=>choose(item)}><strong>{item.name}</strong><small>{item.atoll} · {item.category}</small></Link><button className="icon-button" aria-label={'Favourite '+item.name} aria-pressed={favorites.includes(item.id)} onClick={()=>{const next=favorites.includes(item.id)?favorites.filter(id=>id!==item.id):[...favorites,item.id];setFavorites(next);writeLocal('favorites',next);}}><Heart size={19} fill={favorites.includes(item.id)?'currentColor':'none'}/></button></article>)}</div>
    {!items.length&&<Empty title="No matching islands"/>}
    <small>{t('islandDataCredit')} <External url={oneMapLicense}>{t('islandDataLicense')}</External></small>
  </div>;
}
function IslandPage({props,islands,choose}:{props:PublicProps;islands:Island[];choose:(item:Island)=>void}) {
  const {t}=useTranslation();
  const {slug}=useParams();
  const island=islands.find(item=>item.slug===slug);
  useEffect(()=>{if(island){choose(island);writeLocal('recent',[island.id,...readLocal<string[]>('recent',[]).filter(id=>id!==island.id)].slice(0,5));}},[island,choose]);
  if(!island)return <Missing/>;
  const alerts=forIsland(props.announcements,island);
  return <div className="wrap page"><PageTitle label={island.atoll} title={island.name}>{island.description||'Island forecast and community information'}</PageTitle><div className="action-row"><Link className="button" to="/report">Report an Update</Link><Link className="button secondary" to="/map">View on Map</Link><Share title={island.name+' · IslandPulse'}/></div>
    <AnnouncementList items={alerts} officialOnly/><OfficialStrip/><WeatherPanel island={island} settings={props.settings}/><Reports config={props.arcgis} island={island}/>
    <IslandServices config={props.arcgis} island={island}/><div className="action-row"><External url={island.source}>Island coordinate source</External>{island.source===oneMapSource&&<small>{t('islandDataCredit')} <External url={oneMapLicense}>{t('islandDataLicense')}</External></small>}</div></div>;
}
const forIsland=(items:Announcement[],island:Island)=>items.filter(item=>!item.area||normalize(item.area)==='maldives'||normalize(item.area).includes(normalize(island.name))||normalize(item.area).includes(normalize(island.atoll)));
function Missing(){return <div className="wrap page"><PageTitle title="Page unavailable">The address may have changed, or the page may be unpublished.</PageTitle><Link className="button" to="/">Go to homepage</Link></div>;}
function Info({kind,theme}:{kind:string;theme:Theme}) {
  const {t}=useTranslation();
  return <article className="wrap page narrow"><PageTitle title={t(kind)} /><div className="panel prose">
  {kind==='about'&&<><p>IslandPulse is an independent information platform for the Maldives. It brings together island forecasts, links to official advisories and approved community observations.</p><p>For urgent assistance and official instructions, consult the relevant authorities.</p><OfficialStrip/></>}
  {kind==='sources'&&<><ul><li><External url="https://open-meteo.com/en/docs">Open-Meteo weather models</External></li><li><External url="https://open-meteo.com/en/docs/marine-weather-api">Open-Meteo marine models and attribution</External></li><li><External url={mms}>Maldives Meteorological Service</External></li><li><External url={ndma}>National Disaster Management Authority</External></li><li><External url="https://www.geonames.org/export/">GeoNames geographic data</External></li><li><External url={oneMapSource}>OneMap island registry</External>. {t('islandDataCredit')} <External url={oneMapLicense}>{t('islandDataLicense')}</External></li></ul><p>ArcGIS publishers are responsible for the approved observation and map layers they connect.</p></>}
  {kind==='privacy'&&<><p>Public information is accessible without an account. This website stores your island choices, forecast cache, language and theme preferences in your browser.</p><p>Location is requested only when you use Find nearest island. This website uses that location in your browser to select a listed island. Forecast requests use the published island coordinates.</p><p>Survey123 submissions go directly to the ArcGIS form publisher. ArcGIS, Supabase, the forecast provider and sharing services may receive standard request information. Embedded Survey123 camera and location access require separate browser permission.</p></>}
  {kind==='contact'&&(theme.contact?<p>Contact IslandPulse at <a href={'mailto:'+encodeURIComponent(theme.contact)}>{theme.contact}</a>.</p>:<p>IslandPulse contact information has yet to be published. Use the official sources for urgent weather and disaster information.</p>)}
  </div></article>;
}
export default function App() {
  const {i18n,t}=useTranslation();
  const {rows,failed}=usePublished();
  const [dark,setDark]=useState(()=>readLocal('dark',window.matchMedia('(prefers-color-scheme: dark)').matches));
  const [selected,setSelected]=useState(()=>readLocal('island','mv-male'));
  const [offline,setOffline]=useState(!navigator.onLine);
  const location=useLocation();
  const isAdmin=location.pathname==='/admin'||location.pathname.startsWith('/admin/');
  const dictionaryRow=rows.find(row=>row.kind==='translations'&&row.slug==='main');
  useEffect(()=>{
    for(const [language,base] of Object.entries(dictionaries)){
      const overrides=dictionaryRow?.payload[language];
      const supported=Object.fromEntries(Object.entries(overrides&&typeof overrides==='object'?overrides:{}).filter(([key,value])=>Object.hasOwn(base,key)&&typeof value==='string'&&value.trim()));
      i18n.addResourceBundle(language,'translation',{...base,...supported});
    }
  },[dictionaryRow,i18n]);
  const theme=contentValue(rows,'theme',defaultTheme);
  const home=contentValue(rows,'home',defaultHome);
  const settings=contentValue(rows,'weather',defaultWeather);
  const arcgis=contentValue(rows,'integrations',arcgisConfig);
  const official=useOfficialLayers(arcgis,offline);
  const flags=contentValue<Record<string,boolean>>(rows,'feature_flags',{});
  const nav=(contentValue(rows,'navigation',{items:defaultNav}).items||defaultNav).filter(item=>flags[item.key]!==false);
  const islands=seedIslands.map(seed=>({...seed,...rows.find(row=>row.kind==='island'&&row.slug===seed.slug)?.payload})).concat(rows.filter(row=>row.kind==='island'&&!seedIslands.some(seed=>seed.slug===row.slug)).map(row=>({...row.payload,slug:row.slug} as Island))).filter(item=>!('disabled' in item&&item.disabled)&&Number.isFinite(item.lat)&&Number.isFinite(item.lon));
  const island=islands.find(item=>item.id===selected)||islands[0]||seedIslands[0];
  const announcements=[...official.notices,...rows.filter(row=>row.kind==='announcement').map(row=>row.payload as Announcement).filter(item=>(!item.endsAt||Date.parse(item.endsAt)>Date.now())&&(!item.startsAt||Date.parse(item.startsAt)<=Date.now())&&(!failed&&!offline||item.category!=='Official warning'))].sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned));
  const cyclones=offline?[]:arcgis.cycloneSource==='arcgis'?official.cyclones:failed?[]:rows.filter(row=>row.kind==='cyclone').map(row=>row.payload as Cyclone);
  const props={island,theme,home,settings,arcgis,announcements,cyclones,flags};
  // Use a stable callback so an island route can persist its selected island.
  const [choose]=useState(()=> (item:Island)=>{setSelected(item.id);writeLocal('island',item.id);});
  const toggle=()=>{setDark(!dark);writeLocal('dark',!dark);};
  useEffect(()=>{document.documentElement.lang=i18n.resolvedLanguage||'en';document.documentElement.dir=isAdmin?'ltr':i18n.dir();},[i18n,i18n.resolvedLanguage,isAdmin]);
  useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';},[dark]);
  useEffect(()=>{const update=()=>setOffline(!navigator.onLine);window.addEventListener('online',update);window.addEventListener('offline',update);return ()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};},[]);
  useEffect(()=>{window.scrollTo({top:0,behavior:'instant'});},[location.pathname]);
  const seo=contentValue(rows,'seo',{title:'',description:'',image:'',noindex:false});
  useEffect(()=>{
    document.title=isAdmin?'IslandPulse Studio':location.pathname==='/'?seo.title||theme.name+'.mv · Maldives community information':theme.name+'.mv · '+location.pathname.split('/').filter(Boolean).at(-1)?.replaceAll('-',' ');
    const description=document.querySelector('meta[name="description"]');
    if(seo.description)description?.setAttribute('content',seo.description);
    const robots=document.querySelector('meta[name="robots"]')||document.createElement('meta');
    robots.setAttribute('name','robots');robots.setAttribute('content',isAdmin||seo.noindex?'noindex, nofollow':'index, follow');document.head.append(robots);
  },[isAdmin,location.pathname,seo.title,seo.description,seo.noindex,theme.name]);
  const pageSlug=location.pathname.slice(1);
  const custom=rows.find(row=>row.kind==='page'&&row.slug===pageSlug);
  const color=(value:string,fallback:string)=>/^#[0-9a-f]{6}$/i.test(value)?value:fallback;
  const style={'--accent':color(theme.accent,defaultTheme.accent),'--primary':color(theme.primary,defaultTheme.primary),'--custom-bg':color(theme.background,defaultTheme.background),'--radius':Math.max(4,Math.min(40,theme.radius||22))+'px'} as CSSProperties;
  if(isAdmin)return <div className="app" style={style}><Suspense fallback={<div className="wrap page" role="status">Loading IslandPulse Studio…</div>}><Studio toggleTheme={toggle} dark={dark}/></Suspense></div>;
  const islandProps={islands,island,choose};
  return <div className="app" style={style}><Nav nav={nav} theme={theme} dark={dark} toggle={toggle}/>
    <AnimatePresence>{offline&&<motion.div className="status-bar" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} role="status">Offline · Available forecasts are cached. Check the original forecast timestamp.</motion.div>}</AnimatePresence>
    {failed&&!offline&&<div className="status-bar" role="status">Website content updates are temporarily unavailable.</div>}
    {official.failed&&!offline&&<div className="status-bar" role="status">An official advisory layer is temporarily unavailable. Check the issuing authority for current information.</div>}
    <main id="content"><Routes>
      <Route index element={<Dashboard {...islandProps} settings={settings} announcements={announcements} cyclones={cyclones} flags={flags} offline={offline} officialWarnings={<AnnouncementList items={announcements} officialOnly/>} notices={<AnnouncementList items={announcements}/>}/>}/>
      <Route path="/welcome" element={<HomePage {...props} {...islandProps}/>}/>
      <Route path="/emergency" element={<EmergencyPage/>}/>
      <Route path="/integration-guide" element={<Missing/>}/>
      <Route path="/storm-centre" element={flags.storm!==false?<div className="wrap page"><PageTitle title={t('storm')}>{t('stormMonitorSummary')}</PageTitle><AnnouncementList items={announcements} officialOnly/><StormMonitor island={island} offline={offline} standalone/><OfficialStrip/><Link to="/cyclone" className="button secondary">{t('cyclone')}</Link></div>:<Missing/>}/>
      <Route path="/my-island" element={flags.myIsland!==false?<IslandDirectory {...islandProps}/>:<Missing/>}/>
      <Route path="/island/:slug" element={<IslandPage props={props} islands={islands} choose={choose}/>}/>
      <Route path="/weather" element={flags.weather!==false?<div className="wrap page"><PageTitle label="Maldives forecast" title={t('weather')}>Model-based forecasts in Maldives time.</PageTitle><IslandSearch {...islandProps}/><AnnouncementList items={forIsland(announcements,island)} officialOnly/><WeatherPanel island={island} settings={settings}/><Link className="button secondary" to="/creator">Weather card creator</Link></div>:<Missing/>}/>
      <Route path="/creator" element={<div className="wrap page"><PageTitle title="Weather card creator"/><WeatherPanel island={island} settings={settings} creator warning={forIsland(announcements,island).find(item=>item.category==='Official warning')?.title}/></div>}/>
      <Route path="/cyclone" element={flags.cyclone!==false?<div className="wrap page"><PageTitle label="Official advisories" title={t('cyclone')}>Sourced cyclone positions, tracks and advisories for the Maldives region.</PageTitle><AnnouncementList items={announcements} officialOnly/><OfficialStrip/><Cyclones cyclones={cyclones} island={island}/><div className="action-row"><Link className="button secondary" to="/storm-centre">{t('storm')}</Link><Link className="button secondary" to="/storm-centre?view=kaani">Kaani.live coverage</Link></div></div>:<Missing/>}/>
      {(Object.keys(embeds) as EmbedPath[]).map(path=><Route key={path} path={path} element={flags[path.slice(1)]!==false?<div className="wrap page"><PageTitle label="IslandPulse services" title={t(path.slice(1))}>{embeds[path].description}</PageTitle>{path==='/report'&&<p className="panel">Report only what you can observe safely. Avoid sharing personal details or private locations.</p>}<Integration config={arcgis} path={path} island={island}/>{path==='/analytics'&&<Reports config={arcgis}/>}</div>:<Missing/>}/>)}
      {['about','sources','privacy','contact'].map(kind=><Route key={kind} path={'/'+kind} element={<Info kind={kind} theme={theme}/>}/>)}
      <Route path="*" element={custom?<article className="wrap page narrow"><PageTitle title={String(custom.payload.title||'')}/>{!!custom.payload.body&&<p className="panel preline">{String(custom.payload.body)}</p>}{(Array.isArray(custom.payload.blocks)?custom.payload.blocks as Block[]:[]).filter(block=>block.visible).map(block=>staticTypes.has(block.type)?<ContentBlock key={block.id} block={block} theme={theme}/>:<section className="home-block" key={block.id} style={blockStyle(block)}><h2>{block.label}</h2>{block.type==='announcements'?<AnnouncementList items={announcements}/>:block.type==='observations'?<Reports config={arcgis}/>:block.type==='tools'?<div className="action-row">{shortcuts.filter(item=>flags[item.key]!==false).map(item=><Link className="button secondary" to={item.path} key={item.key}>{t(item.key)}</Link>)}</div>:<DataBlock block={block} props={props}/>}</section>)}</article>:<Missing/>}/>
    </Routes></main>
    <footer className="footer"><div className="wrap footer-inner"><div><Link to="/"><Brand theme={theme}/></Link><p>{theme.tagline}</p><small>{theme.footer}</small></div><nav aria-label="Footer"><Link to="/emergency">{t('emergencyTitle')}</Link>{['about','sources','privacy','contact'].map(kind=><Link key={kind} to={'/'+kind}>{t(kind)}</Link>)}</nav></div></footer>
  </div>;
}

