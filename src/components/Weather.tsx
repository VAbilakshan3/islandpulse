import {lazy,Suspense,useState} from 'react';
import { CloudSun, CloudRain, Droplets, Gauge, RefreshCw, Waves, Wind, Download } from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {Link} from 'react-router-dom';
import {condition,forecastUrl,marineSource,units,useWeather,weatherSource,type Weather,type Marine} from '../lib/weather';
import {mvt} from '../lib/domain';
import {defaultWeather} from '../config/site';
import type {Island} from '../data/islands';
import {Empty,External,Place} from './Common';
const Chart=lazy(()=>import('./WeatherChart'));
type Props={island:Island;settings:typeof defaultWeather;compact?:boolean;creator?:boolean;warning?:string};
export function WeatherPanel({island,settings,compact=false,creator=false,warning}:Props) {
  const {t}=useTranslation();
  const days=Math.min(7,Math.max(1,settings.days||7));
  const weather=useWeather<Weather>(forecastUrl(island,false,days),settings.refreshSeconds);
  const marine=useWeather<Marine>(!compact&&settings.marine?forecastUrl(island,true,days):'',settings.refreshSeconds);
  const [size,setSize]=useState('1080x1350');
  const [exportError,setExportError]=useState('');
  const snapshot=weather.value;
  const current=snapshot?.data.current;
  const stamp=typeof current?.time==='string'?current.time.replace('T',' ')+' MVT':undefined;
  const stale=!!snapshot&&(weather.error||Date.now()-snapshot.fetchedAt>(settings.staleMinutes||90)*60000);
  const rainChance=snapshot?.data.daily.precipitation_probability_max?.[0];
  const rainForecast=snapshot?.data.daily.precipitation_sum?.[0];
  const forecastHours=snapshot?.data.hourly.time.map((time,i)=>({time,temperature:snapshot.data.hourly.temperature_2m?.[i],chance:snapshot.data.hourly.precipitation_probability?.[i]})).filter(row=>!current?.time||row.time>=String(current.time)).slice(0,24)??[];

  function exportCard() {
    if(!snapshot || !current) return;
    setExportError('');
    const [width,height]=size.split('x').map(Number);
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');
    if(!ctx){setExportError('Image export is unavailable in this browser.');return;}
    const scale=Math.min(width/1080,height/1080);
    const x=90*scale;
    const font=(weight:number,px:number)=>weight+' '+Math.round(px*scale)+'px system-ui';
    const gradient=ctx.createLinearGradient(0,0,width,height);
    gradient.addColorStop(0,'#082439');gradient.addColorStop(1,'#0a5356');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
    ctx.fillStyle='#53e6cb';ctx.font=font(750,44);ctx.fillText('IslandPulse.mv',x,height*.15,width-x*2);
    ctx.strokeStyle='#53e6cb';ctx.lineWidth=4*scale;ctx.beginPath();ctx.moveTo(x,height*.19);ctx.lineTo(x+72*scale,height*.19);ctx.lineTo(x+90*scale,height*.17);ctx.lineTo(x+112*scale,height*.21);ctx.lineTo(x+133*scale,height*.19);ctx.lineTo(x+178*scale,height*.19);ctx.stroke();
    ctx.fillStyle='white';ctx.font=font(750,82);ctx.fillText(island.name,x,height*.31,width-x*2);
    ctx.font=font(700,135);ctx.fillText(units(current.temperature_2m,'°C'),x,height*.47,width-x*2);
    ctx.font=font(550,43);ctx.fillText(condition(current.weather_code),x,height*.55,width-x*2);
    ctx.font=font(500,35);ctx.fillText('Wind '+units(current.wind_speed_10m,' km/h')+'   ·   Daily rain '+units(rainForecast,' mm',1),x,height*.63,width-x*2);
    if(warning){ctx.fillStyle='#ffdf9a';ctx.fillText('Official warning: '+warning,x,height*.71,width-x*2);}
    ctx.fillStyle='#c5e6e9';ctx.font=font(500,27);ctx.fillText((stale?'STALE / CACHED · ':'')+'Open-Meteo model forecast · '+(stamp||'Time unavailable'),x,height*.83,width-x*2);
    ctx.fillText((import.meta.env.VITE_SITE_URL||window.location.origin+import.meta.env.BASE_URL),x,height*.89,width-x*2);
    canvas.toBlob(blob=>{
      if(!blob){setExportError('The weather image could not be generated.');return;}
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');link.href=url;link.download='islandpulse-'+island.slug+'-'+size+'.png';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),5000);
    },'image/png');
  }
  return <>
    <section className={compact?'weather-glass':'panel weather-detail'} aria-label={t('weatherNow')}>
      <div className="weather-head"><div><div className="eyebrow">{t('weatherNow')}</div><Place>{island.name}, {island.atoll}</Place></div><CloudSun size={42} strokeWidth={1.35}/></div>
      {current?<><div className="temperature">{units(current.temperature_2m,'°')}<span>{condition(current.weather_code)}</span></div><div className="weather-metrics">
        <div><Wind/><span>Wind</span><strong>{units(current.wind_speed_10m,' km/h')}</strong></div>
        <div><Droplets/><span>Humidity</span><strong>{units(current.relative_humidity_2m,'%')}</strong></div>
        <div><CloudRain/><span>Rain chance today</span><strong>{units(rainChance,'%')}</strong></div>
      </div></>:weather.loading?<div className="weather-placeholder" role="status"><div className="skeleton"/><p>Loading forecast…</p></div>:<div className="weather-placeholder"><strong>{t('unavailable')}</strong><p>The forecast provider did not respond.</p><button className="button secondary" onClick={weather.refresh}><RefreshCw size={14}/> Retry</button></div>}
      {stale&&<p className="stale" role="status">Cached forecast. Conditions may have changed.</p>}
      <div className="weather-foot"><External url={weatherSource}>{t('forecast')} · Open-Meteo</External>{stamp&&<time>{stamp}</time>}</div>
      {compact&&<Link className="weather-link" to="/weather">Full forecast</Link>}
      {!compact&&current&&<><div className="detail-metrics">
        <span>Feels like <strong>{units(current.apparent_temperature,'°C')}</strong></span>
        <span>Wind direction <strong>{units(current.wind_direction_10m,'°')}</strong></span>
        <span>Gusts <strong>{units(current.wind_gusts_10m,' km/h')}</strong></span>
        <span>Precipitation <strong>{units(current.precipitation,' mm',1)}</strong></span>
        <span><Gauge size={16}/> Pressure <strong>{units(current.pressure_msl,' hPa')}</strong></span>
      </div><small>Retrieved {mvt(snapshot!.fetchedAt)}</small> <button className="text-button" onClick={weather.refresh}><RefreshCw size={14}/> Refresh</button></>}
    </section>
    {!compact&&snapshot&&<div className="two-col">
      <section className="panel"><h2>Next 24 hours</h2><Suspense fallback={<div className="skeleton"/>}><Chart rows={forecastHours}/></Suspense><details><summary>Hourly forecast table</summary><div className="hour-table">{forecastHours.map(row=><div key={row.time}><time>{row.time.replace('T',' ')}</time><span>{units(row.temperature,'°C')}</span><span>{units(row.chance,'%')} rain</span></div>)}</div></details></section>
      <section className="panel"><h2>{days===7?'Seven-day forecast':days+'-day forecast'}</h2><div className="day-list">{snapshot.data.daily.time.map((day,i)=><div key={day}><time>{new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',timeZone:'UTC'}).format(new Date(day))}</time><span>{condition(snapshot.data.daily.weather_code?.[i])}</span><strong>{units(snapshot.data.daily.temperature_2m_min?.[i],'°')} / {units(snapshot.data.daily.temperature_2m_max?.[i],'°')}</strong></div>)}</div></section>
    </div>}
    {!compact&&settings.marine&&<section className="panel"><h2><Waves size={22}/> Marine forecast</h2>{marine.value?<><div className="detail-metrics">
      <span>Wave height <strong>{units(marine.value.data.current.wave_height,' m',1)}</strong></span>
      <span>Wave direction <strong>{units(marine.value.data.current.wave_direction,'°')}</strong></span>
      <span>Wave period <strong>{units(marine.value.data.current.wave_period,' s',1)}</strong></span>
      <span>Sea temperature <strong>{units(marine.value.data.current.sea_surface_temperature,'°C',1)}</strong></span>
      <span>Ocean current <strong>{units(marine.value.data.current.ocean_current_velocity,' km/h',1)}</strong></span>
    </div>{(marine.error||Date.now()-marine.value.fetchedAt>(settings.staleMinutes||90)*60000)&&<p className="stale">Cached marine forecast</p>}<p>Retrieved {mvt(marine.value.fetchedAt)}</p></>:<Empty title={marine.loading?'Loading marine forecast…':'Marine data unavailable for this location'}/>}<External url={marineSource}>Open-Meteo model attribution</External></section>}
    {creator&&snapshot&&<section className="panel"><h2>Export weather card</h2><label>PNG size <select value={size} onChange={event=>setSize(event.target.value)}>{['1080x1920','1080x1350','1920x1080'].map(item=><option key={item}>{item}</option>)}</select></label> <button className="button" onClick={exportCard}><Download size={16}/> Download PNG</button>{exportError&&<p role="status">{exportError}</p>}</section>}
  </>;
}
