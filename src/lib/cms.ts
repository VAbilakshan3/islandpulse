import {createClient} from '@supabase/supabase-js';
import {useEffect,useState} from 'react';
import {https} from './domain';

const endpoint = https(import.meta.env.VITE_SUPABASE_URL);
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
function publishable(value:string|undefined) {
  if (!value) return false;
  if (value.startsWith('sb_publishable_')) return true;
  try { return JSON.parse(atob(value.split('.')[1].replaceAll('-','+').replaceAll('_','/'))).role === 'anon'; } catch { return false; }
}
export const cms = endpoint && publishable(key) ? createClient(endpoint.origin,key!) : null;
export type Kind = 'home'|'theme'|'integrations'|'navigation'|'weather'|'announcement'|'island'|'cyclone'|'page'|'seo'|'translations'|'feature_flags'|'studio_settings';
export type Role = 'super_admin'|'admin'|'editor'|'moderator';
export type Json = Record<string,unknown>;
export type Published = {kind:Kind;slug:string;payload:Json;published_at:string};
export type Content = {kind:Kind;slug:string;draft:Json;published:Json|null;published_at:string|null;revision:number};
export type Announcement = {title:string;body:string;category:string;authority?:string;source?:string;severity?:string;startsAt?:string;endsAt?:string;area?:string;pinned?:boolean};
export type TrackPoint = {type:'observed'|'forecast';lat:number;lon:number;validAt:string;wind?:number};
export type Cyclone = {title:string;classification:string;advisoryAt:string;source:string;movement:string;active:boolean;points:TrackPoint[]};

export function usePublished() {
  const [rows,setRows] = useState<Published[]>([]);
  const [failed,setFailed] = useState(false);
  useEffect(()=>{
    const client=cms;
    if (!client) return;
    let active=true;
    let pending=false;
    async function refresh() {
      if (!client || document.hidden || pending) return;
      pending=true;
      try {
        const {data,error}=await client.rpc('published_content');
        if (active) {
          setFailed(!!error);
          if (!error && Array.isArray(data)) setRows(data);
        }
      } catch { if(active) setFailed(true); }
      finally { pending=false; }
    }
    void refresh();
    const interval=window.setInterval(refresh,30000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{active=false; clearInterval(interval);document.removeEventListener('visibilitychange',refresh);};
  },[]);
  return {rows,failed};
}
export function contentValue<T extends object>(rows:Published[],kind:Kind,fallback:T):T {
  return {...fallback,...rows.find(row=>row.kind===kind && row.slug==='main')?.payload};
}

