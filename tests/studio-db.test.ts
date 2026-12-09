import {after,before,test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

const db=new PGlite();
const admin='10000000-0000-4000-8000-000000000001';
const editor='10000000-0000-4000-8000-000000000002';
const outsider='10000000-0000-4000-8000-000000000003';
const migration=(name:string)=>readFile(new URL('../supabase/migrations/'+name,import.meta.url),'utf8');
before(async()=>{
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key,email text);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    grant usage on schema auth to anon,authenticated;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
    create table storage.objects(id int primary key,bucket_id text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to anon,authenticated;
    grant select,insert,delete on storage.objects to anon,authenticated;
    insert into auth.users values ('${admin}','admin@example.test'),('${editor}','editor@example.test'),('${outsider}','outsider@example.test');
  `);
  await db.exec(await migration('202612090001_studio.sql'));
  await db.exec(await migration('202612090002_media.sql'));
  await db.exec(await migration('202612090003_admin_operations.sql'));
  await db.exec(await migration('202612090004_dashboard_routes.sql'));
  await db.query("insert into public.user_roles values ($1,'super_admin'),($2,'editor')",[admin,editor]);
});
after(()=>db.close());
async function identity(user:string|null){
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);
  await db.exec('set role '+(user?'authenticated':'anon'));
}
function write(kind:string,slug:string,action:string,rev:number,payload?:object,version?:number) {
  return db.query('select public.write_content($1,$2,$3,$4,$5,$6)',[kind,slug,action,rev,payload?JSON.stringify(payload):null,version??null]);
}
async function publicRows() {
  return (await db.query<{kind:string;slug:string;payload:Record<string,unknown>}>('select * from public.published_content()')).rows;
}
test('Studio publication, optimistic revisions, restore and private settings',async()=>{
  await identity(admin);
  await write('home','main','save',0,{headline:'Draft headline',blocks:[]});
  await write('studio_settings','main','save',0,{moderationUrl:'Private'});
  await assert.rejects(write('studio_settings','main','publish',1),/private/);
  await identity(null);
  assert.deepEqual(await publicRows(),[]);
  await assert.rejects(db.query('select * from public.content'),/permission denied/);
  await assert.rejects(write('home','main','publish',1),/permission denied/);
  await identity(admin);
  await write('home','main','publish',1);
  await assert.rejects(write('home','main','save',1,{headline:'Lost update'}),/changed in another session/);
  await write('home','main','save',2,{headline:'Second headline',blocks:[]});
  await identity(null);
  assert.deepEqual((await publicRows()).map(row=>row.payload),[{headline:'Draft headline',blocks:[]}]);
  await identity(admin);
  await write('home','main','publish',3);
  const versions=await db.query<{id:number}>("select id from public.content_versions where kind='home' order by id");
  assert.equal(versions.rows.length,2);
  await write('home','main','restore',4,undefined,versions.rows[0].id);
  assert.equal((await publicRows())[0].payload.headline,'Second headline');
  await write('home','main','publish',5);
  assert.equal((await publicRows())[0].payload.headline,'Draft headline');
  await write('home','main','unpublish',6);
  await identity(null);
  assert.deepEqual(await publicRows(),[]);
});
test('Roles prevent unauthorized writes, private reads and audit changes',async()=>{
  await identity(outsider);
  assert.deepEqual((await db.query('select * from public.content')).rows,[]);
  await assert.rejects(write('home','main','save',7,{headline:'Unauthorized'}),/cannot perform/);
  await identity(editor);
  await write('page','sample','save',0,{title:'Editor draft'});
  await assert.rejects(write('page','sample','publish',1),/cannot perform/);
  await assert.rejects(write('theme','main','save',0,{accent:'#000000'}),/cannot perform/);
  assert.deepEqual((await db.query("select * from public.content where kind='studio_settings'")).rows,[]);
  await identity(admin);
  assert.ok((await db.query('select * from public.audit_logs')).rows.length>=8);
  await assert.rejects(db.exec("insert into public.audit_logs(action,entity) values ('forged','item')"),/permission denied/);
});
test('Database time gates scheduled and expired announcements and validates warning provenance',async()=>{
  await identity(admin);
  const now=Date.now();
  const date=(offset:number)=>new Date(now+offset).toISOString();
  await write('announcement','scheduled','save',0,{title:'Scheduled',startsAt:date(3600000)});
  await write('announcement','scheduled','publish',1);
  await write('announcement','expired','save',0,{title:'Expired',endsAt:date(-3600000)});
  await write('announcement','expired','publish',1);
  await write('announcement','live','save',0,{title:'Live',startsAt:date(-3600000),endsAt:date(3600000)});
  await write('announcement','live','publish',1);
  await write('announcement','incomplete','save',0,{title:'Warning',category:'Official warning'});
  await assert.rejects(write('announcement','incomplete','publish',1),/Official warnings require/);
  await identity(null);
  assert.deepEqual((await publicRows()).map(item=>item.slug),['live']);
});
test('Storage policies reject anonymous and editor uploads and allow administrator uploads',async()=>{
  await identity(null);
  await assert.rejects(db.exec("insert into storage.objects values (1,'studio-drafts')"),/row-level security/);
  await identity(editor);
  await assert.rejects(db.exec("insert into storage.objects values (1,'studio-drafts')"),/row-level security/);
  await identity(admin);
  await db.exec("insert into storage.objects values (1,'studio-drafts')");
  assert.equal((await db.query('select * from storage.objects')).rows.length,1);
  await identity(null);
  assert.equal((await db.query('select * from storage.objects')).rows.length,0);
});
test('Role administration checks privileges and cannot remove the active super administrator',async()=>{
  await identity(editor);
  await assert.rejects(db.query("select public.set_studio_role($1,'moderator')",[outsider]),/Super Administrator/);
  await identity(admin);
  await assert.rejects(db.query('select public.set_studio_role($1,null)',[admin]),/separate Super Administrator/);
  await db.query("select public.set_studio_role($1,'moderator')",[outsider]);
  assert.equal((await db.query('select * from public.list_studio_members()')).rows.length,3);
  await identity(outsider);
  assert.equal((await db.query("select * from public.content where kind='studio_settings'")).rows.length,1);
  await assert.rejects(db.query('select * from public.list_studio_members()'),/Super Administrator/);
  await identity(admin);
  await db.query('select public.set_studio_role($1,null)',[outsider]);
});
test('Backup restores are atomic and leave published records visible until republished',async()=>{
  await identity(admin);
  await assert.rejects(db.query('select * from public.restore_drafts($1)',[JSON.stringify([
    {kind:'announcement',slug:'backup-item',draft:{title:'Recovered'},revision:0},
    {kind:'page',slug:'sample',draft:{title:'Stale'},revision:0},
  ])]),/changed in another session/);
  assert.equal((await db.query("select * from public.content where slug='backup-item'")).rows.length,0);
  await db.query('select * from public.restore_drafts($1)',[JSON.stringify([
    {kind:'announcement',slug:'live',draft:{title:'Recovered draft'},revision:2},
    {kind:'page',slug:'sample',draft:{title:'Recovered page'},revision:1},
  ])]);
  assert.equal((await publicRows())[0].payload.title,'Live');
  await db.query('select public.audit_export()');
  assert.ok((await db.query("select * from public.audit_logs where action in ('export_backup','import_backup')")).rows.length===2);
});
