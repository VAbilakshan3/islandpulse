import {useEffect,useState} from 'react';
import {cms,type Content,type Json,type Kind,type Role} from '../lib/cms';
import {kinds,validate} from './fields';
import {saveFile} from './imports';

const choices:Record<Role,string>={super_admin:'Super Administrator',admin:'Administrator',editor:'Content Editor',moderator:'Moderator'};
type Member={user_id:string;email:string;role:Role;created_at:string};
export function StudioMembers({userId}:{userId:string}){
  const [members,setMembers]=useState<Member[]>([]);
  const [selected,setSelected]=useState('');
  const [role,setRole]=useState<Role>('editor');
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    if(!cms)return;
    let live=true;
    void cms.rpc('list_studio_members').then(({data,error})=>{
      if(live){if(error)setStatus(error.message);else setMembers(data||[]);}
    });
    return ()=>{live=false;};
  },[refresh]);
  async function change(id:string,next:Role|null){
    if(!cms||busy)return;
    if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)){setStatus('Enter the UUID of an existing Supabase Auth user.');return;}
    if((!next||next==='super_admin')&&!window.confirm(next?'Grant Super Administrator access to this account?':'Remove this account’s Studio access?'))return;
    setBusy(true);
    try{
      const {error}=await cms.rpc('set_studio_role',{p_user:id,p_role:next});
      if(error)throw new Error(error.message);
      setStatus(next?'Studio role saved.':'Studio role removed.');
      setRefresh(value=>value+1);
    }catch(error){setStatus(error instanceof Error?error.message:'Role change failed.');}
    finally{setBusy(false);}
  }
  return <section className="panel stack"><h2>Studio access</h2><p>Create users in Supabase Authentication before assigning access. Each account has one Studio role.</p>
    <div className="action-row"><label>Supabase user UUID<input value={selected} onChange={event=>setSelected(event.target.value)}/></label><label>Role<select value={role} onChange={event=>setRole(event.target.value as Role)}>{Object.entries(choices).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><button className="button" disabled={busy||!selected.trim()} onClick={()=>void change(selected.trim(),role)}>Save role</button></div>
    <ul className="clean-list">{members.map(member=><li key={member.user_id}><div className="section-head"><div><strong>{member.email||member.user_id}</strong><p>{choices[member.role]}</p></div><div className="action-row">{member.user_id!==userId&&<><button className="button secondary" onClick={()=>{setSelected(member.user_id);setRole(member.role);}}>Edit role</button><button className="button danger" disabled={busy} onClick={()=>void change(member.user_id,null)}>Remove access</button></>}</div></div></li>)}</ul><p role="status">{status}</p>
  </section>;
}
type BackupRow={kind:Kind;slug:string;draft:Json;revision:number};
const singletons=new Set(['home','theme','integrations','navigation','weather','seo','translations','feature_flags']);
const collection=new Set(['page','announcement','island','cyclone']);
function asObject(value:unknown):Json|null{return value&&typeof value==='object'&&!Array.isArray(value)?value as Json:null;}
export function StudioBackups({rows,onSaved}:{rows:Content[];onSaved:(items:Content[])=>void}){
  const [status,setStatus]=useState('');
  const [pending,setPending]=useState<BackupRow[]>([]);
  const [busy,setBusy]=useState(false);
  async function inspect(file:File) {
    setPending([]);setStatus('');
    try{
      if(file.size>5000000)throw new Error('Select a Studio JSON backup smaller than 5 MB.');
      const raw=asObject(JSON.parse(await file.text()));
      if(raw?.schema!==1||!Array.isArray(raw.content)||!raw.content.length||raw.content.length>250)throw new Error('Select a version 1 backup containing 1–250 items.');
      const pairs=new Set<string>();
      const entries=raw.content.map((value,index)=>{
        const row=asObject(value);
        if(!row||typeof row.kind!=='string'||typeof row.slug!=='string')throw new Error('Invalid entry at position '+(index+1)+'.');
        const kind=row.kind as Kind,slug=row.slug,draft=asObject(row.draft);
        if(!draft||!collection.has(kind)&&(!singletons.has(kind)||slug!=='main'))throw new Error('Unrecognized or private backup entry '+(index+1)+'.');
        const issue=validate(kind,slug,draft);
        if(issue)throw new Error(kinds[kind]+' · '+slug+': '+issue);
        if(pairs.has(kind+'/'+slug))throw new Error('The backup contains a duplicate record.');
        pairs.add(kind+'/'+slug);
        return {kind,slug,draft,revision:rows.find(item=>item.kind===kind&&item.slug===slug)?.revision||0};
      });
      setPending(entries);
    }catch(error){setStatus(error instanceof Error?error.message:'Could not validate the backup.');}
  }
  async function download(){
    if(!cms||busy)return;
    setBusy(true);
    try{
      const {error}=await cms.rpc('audit_export');
      if(error)throw new Error(error.message);
      const safe=rows.filter(item=>item.kind!=='studio_settings').map(({kind,slug,draft,published})=>({kind,slug,draft,published}));
      saveFile(JSON.stringify({schema:1,exportedAt:new Date().toISOString(),content:safe},null,2),'application/json','islandpulse-content.json');
      setStatus('Configuration export created.');
    }catch(error){setStatus(error instanceof Error?error.message:'Export failed.');}
    finally{setBusy(false);}
  }
  async function restore(){
    if(!cms||busy||!pending.length||!window.confirm('Replace the matching drafts with '+pending.length+' backup records? Published content stays live until you publish a restored draft.'))return;
    setBusy(true);
    try{
      const {data,error}=await cms.rpc('restore_drafts',{p_items:pending});
      if(error)throw new Error(error.message);
      onSaved(data as Content[]);setPending([]);
      setStatus('Backup restored to drafts. Review and publish each changed item.');
    }catch(error){setStatus(error instanceof Error?error.message:'Backup restore failed.');}
    finally{setBusy(false);}
  }
  return <section className="panel stack"><h2>Configuration backup</h2><p>Export website drafts and published snapshots. Restore applies the exported draft records together, leaving published content active for review.</p>
    <button className="button" disabled={busy||!rows.length} onClick={()=>void download()}>Export content and settings JSON</button>
    <label>Restore Studio backup<input type="file" disabled={busy} accept=".json" onChange={event=>{const file=event.target.files?.[0];if(file)void inspect(file);event.target.value='';}}/></label>
    <button className="button secondary" disabled={busy||!pending.length} onClick={()=>void restore()}>Restore {pending.length||''} records to drafts</button>
    <p role="status">{busy?'Working…':status}</p></section>;
}
