import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {seedIslands} from '../src/data/islands.ts';

const root = new URL('../dist/',import.meta.url);
const html=await readFile(new URL('index.html',root),'utf8');
const maybeUrl=process.env.VITE_SITE_URL;
let base;
try { if(maybeUrl){base=new URL(maybeUrl);if(base.protocol!=='https:')throw new Error('HTTPS required');if(!base.pathname.endsWith('/'))base.pathname+='/';} } catch {throw new Error('VITE_SITE_URL must be a public HTTPS URL');}
const shared=base?html.replace('</head>',`<meta property="og:image" content="${new URL('atolls.jpg',base).href}"></head>`):html;
const labels={
  'welcome':'Explore IslandPulse','storm-centre':'Storm Centre','emergency':'Emergency contacts',
  'my-island':'My Island','weather':'Weather','cyclone':'Cyclone Tracker','map':'Live Map','report':'Report an Update',
  'analytics':'Community Analytics','explorer':'Island Explorer','about':'About','sources':'Data Sources','privacy':'Privacy Policy',
  'contact':'Contact','creator':'Weather card creator','admin':'Studio',
  ...Object.fromEntries(seedIslands.map(island=>['island/'+island.slug,island.name+' · '+island.atoll])),
};
await writeFile(new URL('.nojekyll',root),'');
await writeFile(new URL('index.html',root),shared);
await writeFile(new URL('404.html',root),shared);
await Promise.all(Object.entries(labels).map(async ([slug,title])=>{
  const dir=new URL(slug+'/',root);
  await mkdir(dir,{recursive:true});
  let output=shared.replace(/<title>.*?<\/title>/,`<title>${title} · IslandPulse.mv</title>`).replace('property="og:title" content="IslandPulse.mv"',`property="og:title" content="${title} · IslandPulse.mv"`);
  if(slug==='admin')output=output.replace('</head>','<meta name="robots" content="noindex,nofollow"></head>');
  await writeFile(new URL(join('index.html'),dir),output);
}));
