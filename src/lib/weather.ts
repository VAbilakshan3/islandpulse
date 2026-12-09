import { useEffect, useState } from 'react';
import type { Island } from '../data/islands';
import {readLocal,writeLocal} from './domain';

export const weatherSource = 'https://open-meteo.com/en/docs';
export const marineSource = 'https://open-meteo.com/en/docs/marine-weather-api';
const current = 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation,pressure_msl';
const hourly = 'temperature_2m,precipitation_probability,precipitation,weather_code';
const daily = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max';
type Series = {time:string[];[key:string]:Array<string|number|null>};
export type Weather = {current:Record<string,string|number|null>;hourly:Series;daily:Series};
export type Marine = {current:Record<string,string|number|null>};
type Snapshot<T>={data:T;fetchedAt:number};
const inflight = new Map<string,Promise<Snapshot<unknown>>>();

export function forecastUrl(island:Island,marine:boolean,days:number) {
  const url=new URL(marine?'https://marine-api.open-meteo.com/v1/marine':'https://api.open-meteo.com/v1/forecast');
  url.search=new URLSearchParams({latitude:String(island.lat),longitude:String(island.lon),timezone:'Indian/Maldives',forecast_days:String(days),current:marine?'wave_height,wave_direction,wave_period,sea_surface_temperature,ocean_current_velocity':current,...(marine?{}:{hourly,daily})}).toString();
  return url.href;
}

async function lookup<T>(url:string,cacheMs:number,force:boolean):Promise<Snapshot<T>> {
  const saved=readLocal<Snapshot<T>|null>(url,null);
  if (!force && saved && Date.now()-saved.fetchedAt < cacheMs) return saved;
  let pending=inflight.get(url);
  if (!pending) {
    pending=(async()=>{
      const result=await fetch(url,{signal:AbortSignal.timeout(12000)});
      if(!result.ok) throw new Error('Forecast service HTTP '+result.status);
      const data=await result.json();
      if(!data.current || (url.includes('/forecast?') && (!data.hourly?.time || !data.daily?.time))) throw new Error('Unexpected forecast response');
      const snapshot={data,fetchedAt:Date.now()};
      writeLocal(url,snapshot);
      return snapshot;
    })();
    inflight.set(url,pending);
  }
  try { return await pending as Snapshot<T>; }
  finally { if (inflight.get(url)===pending) inflight.delete(url); }
}
export function useWeather<T>(url:string,refreshSeconds:number) {
  const [revision,setRevision]=useState(0);
  const [state,setState]=useState<{url:string;value:Snapshot<T>|null;error:boolean;loading:boolean}>({url:'',value:null,error:false,loading:true});
  useEffect(()=>{
    let alive=true;
    const seconds=Math.min(3600,Math.max(60,refreshSeconds||600));
    function load(force=false) {
      if(!url || document.hidden) return;
      if(!navigator.onLine) {
        if(alive) setState({url,value:readLocal(url,null),error:true,loading:false});
        return;
      }
      void lookup<T>(url,seconds*1000,force).then(value=>{
        if(alive) setState({url,value,error:false,loading:false});
      }).catch(()=>{
        if(alive) setState({url,value:readLocal(url,null),error:true,loading:false});
      });
    }
    const wake=()=>load();
    load(revision>0);
    const timer=setInterval(wake,seconds*1000);
    document.addEventListener('visibilitychange',wake);
    window.addEventListener('online',wake);
    window.addEventListener('offline',wake);
    return ()=>{alive=false;clearInterval(timer);document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake);window.removeEventListener('offline',wake);};
  },[url,refreshSeconds,revision]);
  const current=state.url===url?state:{value:readLocal<Snapshot<T>|null>(url,null),error:false,loading:!!url};
  return {...current,refresh:()=>setRevision(n=>n+1)};
}
export function condition(code:unknown) {
  if(typeof code!=='number') return 'Condition unavailable';
  if(code===0) return 'Clear sky';
  if(code<=2) return 'Partly cloudy';
  if(code===3) return 'Overcast';
  if(code<=48) return 'Fog';
  if(code<=57) return 'Drizzle';
  if(code<=67) return 'Rain';
  if(code<=77) return 'Snow';
  if(code<=82) return 'Rain showers';
  if(code<=86) return 'Snow showers';
  return 'Thunderstorms';
}
export const units = (value:unknown,suffix:string,digits=0)=>typeof value==='number'&&Number.isFinite(value)?value.toFixed(digits)+suffix:'—';

