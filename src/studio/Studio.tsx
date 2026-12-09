import {useEffect,useState} from 'react';
import type {Session} from '@supabase/supabase-js';
import {Link,useSearchParams} from 'react-router-dom';
import { Activity, ArrowUpRight, CheckCircle2, ChevronDown, Eye, FileText, FolderOpen, LayoutDashboard, LockKeyhole, LogOut, Menu, Monitor, Moon, Plus, Redo2, Smartphone, Sun, Tablet, Undo2 } from 'lucide-react';
import {cms,type Content,type Json,type Kind,type Role} from '../lib/cms';
import {defaultTheme,type Home,type Theme} from '../config/site';
import {seedIslands} from '../data/islands';
import {arcgisUrl,mvt} from '../lib/domain';
import {Brand,Empty,External} from '../components/Common';
import {collections,Fields,initial,kinds,Text,validate} from './fields';
import Media from './media';
import {IslandImport} from './imports';
import IntegrationGuide from './IntegrationGuide';
import {StudioBackups,StudioMembers} from './operations';
import './studio.css';

const sections:Kind[]=['home','page','navigation','announcement','island','weather','cyclone','integrations','studio_settings','theme','translations','seo','feature_flags'];
const names:Record<Role,string>={super_admin:'Super Administrator',admin:'Administrator',editor:'Content Editor',moderator:'Moderator'};
const editorKinds:Kind[]=['home','page','announcement','translations','seo'];
type Entry='overview'|'activity'|'media'|'backup'|'users'|'guide'|Kind;
type Revision={id:number;published_at:string};
type Audit={id:number;actor:string;action:string;entity:string;created_at:string};
const adminRole=(role:Role)=>role==='super_admin'||role==='admin';
const errorMessage=(error:unknown)=>error instanceof Error?error.message:'The request failed. Check your connection and retry.';

function Login({recovery,onReset}:{recovery:boolean;onReset:()=>void}) {
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [mode,setMode]=useState<'signIn'|'reset'>('signIn');
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  async function submit(event:React.FormEvent){
    event.preventDefault();
    if(!cms||busy)return;
    setBusy(true);setStatus('');
    try {
      if(recovery){
        const {error}=await cms.auth.updateUser({password});
        if(error)throw error;
        await cms.auth.signOut();
        onReset();
        setPassword('');setMode('signIn');setStatus('Password updated. Sign in with the new password.');
      }else if(mode==='reset'){
        const {error}=await cms.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+import.meta.env.BASE_URL+'admin'});
        if(error)throw error;
        setStatus('If an account exists, a reset link will be sent.');
      }else{
        const {error}=await cms.auth.signInWithPassword({email,password});
        if(error)throw error;
      }
    }catch(error){setStatus(errorMessage(error));}finally{setBusy(false);}
  }
  return <main className="studio-login"><div className="panel login-panel"><span className="shortcut-icon teal"><LockKeyhole size={21}/></span><h1>IslandPulse Studio</h1><p>{recovery?'Set a new administrator password.':mode==='reset'?'Request a password reset link.':'Sign in to manage the IslandPulse website.'}</p>
    {!cms?<Empty title="Studio setup required">Configure the Supabase project URL and publishable key, then apply the database migrations.</Empty>:<form className="stack" onSubmit={submit}>
      {!recovery&&<label>Email<input type="email" required autoComplete="username" value={email} onChange={event=>setEmail(event.target.value)}/></label>}
      {(recovery||mode==='signIn')&&<label>{recovery?'New password':'Password'}<input type="password" required minLength={recovery?12:undefined} autoComplete={recovery?'new-password':'current-password'} value={password} onChange={event=>setPassword(event.target.value)}/></label>}
      <button className="button" disabled={busy}>{busy?'Working…':recovery?'Update password':mode==='reset'?'Send reset link':'Sign in'}</button>
      {!recovery&&<button className="text-button" type="button" onClick={()=>{setMode(mode==='reset'?'signIn':'reset');setStatus('');}}>{mode==='reset'?'Back to sign in':'Forgot password?'}</button>}
    </form>}
    <p role="status" className="studio-feedback">{status}</p><Link to="/" className="text-button">Return to IslandPulse</Link>
  </div></main>;
}
function Preview({kind,draft,theme}:{kind:Kind;draft:Json;theme:Theme}) {
  const [width,setWidth]=useState('100%');
  const colors=kind==='theme'?{...theme,...draft} as Theme:theme;
  const home=kind==='home'?draft as Home:initial.home as Home;
  const actualTheme={...defaultTheme,...colors};
  return <section className="panel studio-preview"><div className="section-head"><h2>Draft preview</h2><div className="action-row">{[['100%',Monitor,'Desktop'],['760px',Tablet,'Tablet'],['375px',Smartphone,'Mobile']].map(([size,Icon,label])=>{const Device=Icon as typeof Monitor;return <button className="icon-button" key={String(size)} aria-label={String(label)} aria-pressed={width===size} onClick={()=>setWidth(String(size))}><Device size={17}/></button>;})}</div></div>
    <div className="preview-shell"><div className="preview-frame" style={{width,maxWidth:'100%',background:actualTheme.background,borderRadius:actualTheme.radius}}>
      <header style={{background:actualTheme.primary}}><Brand theme={actualTheme}/></header>
      {kind==='announcement'||kind==='page'?<article><small>{String(draft.category||'')}</small><h2>{String(draft.title||'Untitled')}</h2><p className="preline">{String(draft.body||'')}</p></article>:<><div className="preview-hero" style={{backgroundColor:actualTheme.primary}}><h2>{home.headline}</h2><p>{home.summary}</p><span className="button" style={{background:actualTheme.accent}}>Explore Your Island</span></div><div className="preview-blocks">{home.blocks.filter(item=>item.visible).map(item=><article key={item.id}><strong>{item.label}</strong></article>)}</div></>}
    </div></div>
  </section>;
}
function ContentEditor({kind,entry,slug,role,theme,onSaved}:{kind:Kind;entry?:Content;slug:string;role:Role;theme:Theme;onSaved:(item:Content)=>void}) {
  const [record,setRecord]=useState(entry);
  const [newSlug,setSlug]=useState(slug);
  const base=kind==='island'?seedIslands.find(item=>item.slug===slug):undefined;
  const [draft,setDraft]=useState<Json>(entry?.draft||base||initial[kind]);
  const [past,setPast]=useState<Json[]>([]);
  const [future,setFuture]=useState<Json[]>([]);
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const [preview,setPreview]=useState(kind==='home');
  const [versions,setVersions]=useState<Revision[]>([]);
  const [version,setVersion]=useState('');
  const modified=JSON.stringify(draft)!==JSON.stringify(record?.draft||base||initial[kind]);
  const canPublish=adminRole(role)&&kind!=='studio_settings';
  const recordSlug=record?.slug;
  useEffect(()=>{
    if(!cms||!recordSlug||!canPublish)return;
    let alive=true;
    void cms.from('content_versions').select('id,published_at').eq('kind',kind).eq('slug',recordSlug).order('id',{ascending:false}).limit(15).then(({data,error})=>{
      if(alive){setVersions(data||[]);if(error)setStatus(error.message);}
    });
    return ()=>{alive=false;};
  },[kind,recordSlug,record?.published_at,canPublish]);
  function change(next:Json){setPast(old=>[...old.slice(-29),draft]);setFuture([]);setDraft(next);}
  function undo(){const last=past.at(-1);if(last){setFuture([draft,...future]);setPast(past.slice(0,-1));setDraft(last);}}
  function redo(){const next=future[0];if(next){setPast([...past,draft]);setFuture(future.slice(1));setDraft(next);}}
  async function execute(action:'save'|'publish'|'unpublish'|'restore'){
    if(!cms||busy)return;
    const target=record?.slug||newSlug.trim();
    if(action==='unpublish'&&!window.confirm('Unpublish this item now?'))return;
    if(action==='restore'&&!window.confirm('Replace the current draft with this published revision?'))return;
    const problem=action==='unpublish'||action==='restore'?undefined:validate(kind,target,draft);
    if(problem){setStatus(problem);return;}
    setBusy(true);setStatus('');
    let current=record;
    async function write(operation:typeof action){
      const {data,error}=await cms!.rpc('write_content',{p_kind:kind,p_slug:target,p_action:operation,p_revision:current?.revision||0,p_payload:operation==='save'?draft:null,p_version:operation==='restore'?Number(version):null});
      if(error)throw new Error(error.message);
      const result=(Array.isArray(data)?data[0]:data) as Content;
      if(!result)throw new Error('Studio did not return the saved record.');
      setRecord(result);onSaved(result);current=result;
      return result;
    }
    try{
      if(action==='publish'&&(modified||!current))await write('save');
      const result=await write(action);
      if(action==='restore'){change(result.draft);setStatus('Previous version restored to the draft. Publish it when ready.');}
      else setStatus(action==='publish'?'Published. Public pages refresh content within 30 seconds while open.':action==='unpublish'?'Unpublished.':'Draft saved.');
    }catch(error){setStatus(errorMessage(error));}finally{setBusy(false);}
  }
  return <div className={'editor-layout'+(preview?' has-preview':'')}>
    <section className="panel editor-form"><div className="section-head"><h2>{kinds[kind]}</h2><span className="pill">{record?.published_at?'Published':record?'Draft':'New'}</span></div>
    {collections.includes(kind)&&(record||base?<label>URL slug<input value={newSlug} readOnly/></label>:<Text label="URL slug" value={newSlug} onChange={setSlug}/>)}
    <Fields kind={kind} draft={draft} onChange={change}/>
    <div className="action-row editor-actions"><button className="icon-button" aria-label="Undo" disabled={!past.length||busy} onClick={undo}><Undo2 size={17}/></button><button className="icon-button" aria-label="Redo" disabled={!future.length||busy} onClick={redo}><Redo2 size={17}/></button>
    {['home','theme','page','announcement'].includes(kind)&&<button className="button secondary" aria-expanded={preview} onClick={()=>setPreview(!preview)}><Eye size={17}/> Preview</button>}
    <button className="button secondary" disabled={busy} onClick={()=>void execute('save')}>Save draft</button>
    {canPublish&&<button className="button" disabled={busy} onClick={()=>void execute('publish')}>Publish</button>}
    {canPublish&&record?.published_at&&<button className="button secondary" disabled={busy||kind==='home'} onClick={()=>void execute('unpublish')}>Unpublish</button>}</div>
    {canPublish&&versions.length>0&&<div className="action-row"><label>Published revisions <select value={version} onChange={event=>setVersion(event.target.value)}><option value="">Select a version</option>{versions.map(item=><option value={item.id} key={item.id}>{mvt(item.published_at)}</option>)}</select></label><button className="button secondary" disabled={!version||busy} onClick={()=>void execute('restore')}>Restore to draft</button></div>}
    <p role="status" className="studio-feedback">{busy?'Saving…':status}</p>
    </section>{preview&&<Preview kind={kind} draft={draft} theme={theme}/>}
  </div>;
}

function AuditList({items}:{items:Audit[]}) {
  return items.length?<ul className="clean-list">{items.map(item=><li key={item.id}><strong>{item.action} · {item.entity}</strong><small className="audit-detail">{mvt(item.created_at)} · {item.actor||'Former account'}</small></li>)}</ul>:<Empty title="No administrative activity is available"/>;
}
export default function Studio({dark,toggleTheme}:{dark:boolean;toggleTheme:()=>void}) {
  const [session,setSession]=useState<Session|null>();
  const [role,setRole]=useState<Role|null>();
  const [roleError,setRoleError]=useState('');
  const [recovery,setRecovery]=useState(false);
  const [params,setParams]=useSearchParams();
  const [requestedSection,setSection]=useState<Entry>('overview');
  const [active,setActive]=useState('');
  const [search,setSearch]=useState('');
  const [collapsed,setCollapsed]=useState(()=>window.matchMedia('(max-width: 720px)').matches);
  const [rows,setRows]=useState<Content[]>([]);
  const [audit,setAudit]=useState<Audit[]>([]);
  const [dataError,setDataError]=useState('');
  const [loaded,setLoaded]=useState(false);
  const [reload,setReload]=useState(0);
  const linkedSection=params.get('section');
  useEffect(()=>{if(linkedSection==='guide'||linkedSection==='integrations')setSection(linkedSection);},[linkedSection]);
  useEffect(()=>{
    if(!cms){setSession(null);return;}
    const listener=cms.auth.onAuthStateChange((event,current)=>{
      setSession(current);
      if(event==='PASSWORD_RECOVERY')setRecovery(true);
      if(event==='SIGNED_OUT'){setRole(undefined);setRoleError('');setRows([]);setAudit([]);setLoaded(false);setSection('overview');}
    });
    return ()=>listener.data.subscription.unsubscribe();
  },[]);
  const userId=session?.user.id;
  useEffect(()=>{
    if(!cms||!userId)return;
    let live=true;
    setRole(undefined);setRoleError('');
    void cms.rpc('current_studio_role').then(({data,error})=>{
      if(!live)return;
      setRole(data||null);
      if(error)setRoleError(error.message);
    });
    return ()=>{live=false;};
  },[userId,reload]);
  useEffect(()=>{
    if(!cms||!role||!userId)return;
    let live=true;
    setLoaded(false);setDataError('');
    void Promise.all([
      cms.from('content').select('kind,slug,draft,published,published_at,revision').order('slug'),
      adminRole(role)?cms.from('audit_logs').select('id,actor,action,entity,created_at').order('id',{ascending:false}).limit(30):Promise.resolve({data:[],error:null}),
    ]).then(([content,logs])=>{
      if(!live)return;
      setRows((content.data||[]) as Content[]);
      setAudit(logs.data||[]);
      setDataError(content.error?.message||logs.error?.message||'');setLoaded(!content.error);
    });
    return ()=>{live=false;};
  },[role,userId,reload]);
  function onSaved(item:Content){
    setRows(old=>[...old.filter(existing=>existing.kind!==item.kind||existing.slug!==item.slug),item]);
    if(cms&&role&&adminRole(role))void cms.from('audit_logs').select('id,actor,action,entity,created_at').order('id',{ascending:false}).limit(30).then(({data})=>{if(data)setAudit(data);});
  }
  if(recovery||session===null)return <Login recovery={recovery} onReset={()=>setRecovery(false)}/>;
  if(session===undefined||role===undefined)return <main className="wrap page" role="status">Checking your Studio session…</main>;
  if(!role)return <main className="studio-login"><div className="panel login-panel"><h1>Studio access unavailable</h1><p>{roleError||'Your account has no IslandPulse Studio role.'}</p><button className="button secondary" onClick={()=>void cms?.auth.signOut()}>Sign out</button>{roleError&&<button className="button secondary" onClick={()=>setReload(n=>n+1)}>Retry</button>}</div></main>;
  const available=adminRole(role)?sections:role==='editor'?editorKinds:[];
  const items:[Entry,string][]=[['overview','Overview'],...available.map(kind=>[kind,kinds[kind]] as [Entry,string]),...(adminRole(role)?[['guide','Survey123 and ArcGIS setup'],['media','Media Library'],['activity','Activity Log'],['backup','Backup and Restore']] as [Entry,string][]:[]),...(role==='super_admin'?[['users','Users and Roles']] as [Entry,string][]:[])];
  const section=items.some(([key])=>key===requestedSection)?requestedSection:'overview';
  const collection=collections.includes(section as Kind);
  const records=rows.filter(row=>row.kind===section);
  const theme={...defaultTheme,...rows.find(row=>row.kind==='theme')?.published};
  const current=typeof active==='string'?active:'';
  const choose=(next:Entry)=>{setSearch('');setSection(next);setActive(collections.includes(next as Kind)?'':'main');if(linkedSection)setParams({}, {replace:true});};
  const activeSlug=current==='new'?'':current;
  return <div className={'studio'+(collapsed?' studio-collapsed':'')}><aside className="studio-side"><Link to="/"><Brand theme={defaultTheme}/><span className="studio-label">Studio</span></Link><nav aria-label="Studio navigation">{items.map(([key,label])=><button key={key} aria-current={section===key?'page':undefined} onClick={()=>choose(key)}>{key==='overview'?<LayoutDashboard size={17}/>:key==='activity'?<Activity size={17}/>:key==='media'?<FolderOpen size={17}/>:<FileText size={17}/>} {label}</button>)}</nav></aside>
    <div className="studio-main"><header className="studio-top"><button className="icon-button" onClick={()=>setCollapsed(!collapsed)} aria-label="Toggle Studio sidebar" aria-expanded={!collapsed}><Menu size={20}/></button><strong>{items.find(([key])=>key===section)?.[1]||'IslandPulse Studio'}</strong><div className="studio-account"><span>{session.user.email}</span><small>{names[role]}</small></div><Link to="/" className="button secondary">Public site <ArrowUpRight size={15}/></Link><button className="icon-button" onClick={toggleTheme} aria-label="Toggle theme">{dark?<Sun size={18}/>:<Moon size={18}/>}</button><button className="icon-button" onClick={()=>void cms?.auth.signOut()} aria-label="Sign out"><LogOut size={18}/></button></header>
      <main className="studio-content">
        <div className="section-head studio-heading"><div><div className="eyebrow">ISLANDPULSE STUDIO</div><h1>{items.find(([key])=>key===section)?.[1]||'Overview'}</h1></div>{dataError&&<button className="button secondary" onClick={()=>setReload(value=>value+1)}>Reload</button>}</div>
        {dataError&&<p role="alert" className="stale">{dataError}</p>}
        {!loaded&&!dataError&&<p role="status">Loading content…</p>}
        {loaded&&section==='overview'&&<div className="stack"><div className="studio-summary"><div className="panel"><small>Website content</small><h2>{rows.filter(item=>item.published_at).length}</h2><p>Published records</p></div><div className="panel"><small>Content drafts</small><h2>{rows.filter(item=>JSON.stringify(item.draft)!==JSON.stringify(item.published)).length}</h2><p>Records with unpublished changes</p></div><div className="panel"><small>Supabase</small><h2><CheckCircle2 size={20}/> Connected</h2><p>Studio content is accessible for your role.</p></div></div>
          <div className="action-row">{available.filter(kind=>['home','announcement','integrations'].includes(kind)).map(kind=><button key={kind} onClick={()=>choose(kind)} className="button secondary">{kinds[kind]}</button>)}</div>
          {role==='moderator'&&<Empty title="ArcGIS moderation">{arcgisUrl(String(rows.find(row=>row.kind==='studio_settings')?.draft.moderationUrl||''))?<External url={String(rows.find(row=>row.kind==='studio_settings')?.draft.moderationUrl)} className="button secondary">Open private ArcGIS moderation</External>:'Your administrator can connect the private moderation application.'}</Empty>}
          {adminRole(role)&&<section className="panel"><h2>Recent activity</h2><AuditList items={audit.slice(0,6)}/></section>}
        </div>}
        {loaded&&section==='activity'&&adminRole(role)&&<section className="panel"><h2>Recent administrative activity</h2><AuditList items={audit}/></section>}
        {section==='guide'&&adminRole(role)&&<IntegrationGuide/>}
        {loaded&&section==='media'&&adminRole(role)&&<Media/>}
        {loaded&&section==='backup'&&adminRole(role)&&<StudioBackups rows={rows} onSaved={items=>items.forEach(onSaved)}/>}
        {loaded&&section==='users'&&role==='super_admin'&&<StudioMembers userId={session.user.id}/>}
        {loaded&&available.includes(section as Kind)&&<>
          {section==='island'&&!current&&<IslandImport records={records} onSaved={onSaved} validateIsland={(slug,draft)=>validate('island',slug,draft)}/>}
          {collection&&<div className="action-row"><label>Search records <input value={search} onChange={event=>setSearch(event.target.value)} placeholder={'Search '+kinds[section as Kind].toLowerCase()}/></label><button className="button secondary" onClick={()=>setActive('new')}><Plus size={16}/> New</button>{current&&<button className="button secondary" onClick={()=>setActive('')}>Back to records</button>}</div>}
          {collection&&!current&&<div className="panel stack">{[...new Set([...records.map(item=>item.slug),...(section==='island'?seedIslands.map(item=>item.slug):[])])].filter(item=>item.includes(search.toLowerCase().trim())||records.some(row=>row.slug===item&&String(row.draft.title||row.draft.name||'').toLowerCase().includes(search.toLowerCase().trim()))).map(slug=><button key={slug} className="studio-record" onClick={()=>setActive(slug)}><span>{String(records.find(item=>item.slug===slug)?.draft.title||records.find(item=>item.slug===slug)?.draft.name||seedIslands.find(item=>item.slug===slug)?.name||slug)}</span><small>{records.find(item=>item.slug===slug)?.published_at?'Published':records.some(item=>item.slug===slug)?'Draft':'Baseline'}</small><ChevronDown size={16}/></button>)}{!records.length&&section!=='island'&&<p>No records yet. Select New to create one.</p>}</div>}
          {(!collection||current)&&<ContentEditor key={section+':'+current+':'+reload} kind={section as Kind} entry={records.find(item=>item.slug===activeSlug)} slug={activeSlug||(!collection?'main':'')} role={role} theme={theme} onSaved={onSaved}/>}
        </>}
      </main>
    </div>
  </div>;
}
