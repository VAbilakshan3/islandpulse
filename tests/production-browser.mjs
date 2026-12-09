import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile,stat} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const prefix='/IslandPulse_mv/';
const directory=resolve('dist');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(!pathname.startsWith(prefix)){res.writeHead(404).end();return;}
  const target=resolve(directory,pathname.slice(prefix.length));
  if(target!==directory&&!target.startsWith(directory+sep)){res.writeHead(404).end();return;}
  let file=target;
  let status=200;
  try{if((await stat(file)).isDirectory())file=resolve(file,'index.html');await stat(file);}
  catch{file=resolve(directory,'404.html');status=404;}
  res.writeHead(status,{'content-type':types[extname(file)]||'application/octet-stream'});
  res.end(await readFile(file));
});
let browser;
try{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const base=origin+prefix;
  browser=await chromium.launch();
  const context=await browser.newContext();
  const stamp='2026-12-09T11:00';
  await context.route('https://**open-meteo.com/**',route=>route.fulfill({json:{
    current:{time:stamp,temperature_2m:28,weather_code:1},
    daily:{time:['2026-12-09'],weather_code:[1],temperature_2m_max:[29],temperature_2m_min:[25]},
    hourly:{time:[stamp],temperature_2m:[28],precipitation_probability:[11]}
  }}));
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  let response=await page.goto(base);
  assert.equal(response.status(),200);
  await page.getByRole('heading',{name:'Maldives at a glance'}).waitFor();
  await page.getByText('2026-12-09 11:00 MVT',{exact:true}).waitFor();
  await page.waitForFunction(()=>navigator.serviceWorker.controller!=null);
  const manifest=await (await page.request.get(base+'manifest.webmanifest')).json();
  assert.ok(manifest.icons.some(icon=>icon.sizes==='512x512'));
  await context.setOffline(true);
  await page.reload();
  await page.getByText(/Offline · Available forecasts are cached/).waitFor();
  await page.getByText('2026-12-09 11:00 MVT',{exact:true}).waitFor();
  await page.getByText(/Cached forecast. Conditions may have changed./).waitFor();
  await page.getByRole('link',{name:'All contacts'}).click();
  await page.getByRole('heading',{name:'Emergency contacts',exact:true}).waitFor();
  assert.equal(await page.getByRole('link',{name:'Call 911'}).getAttribute('href'),'tel:911');
  await context.setOffline(false);
  const clean=await browser.newContext({serviceWorkers:'block'});
  await clean.route('https://**open-meteo.com/**',route=>route.abort());
  const deep=await clean.newPage();
  response=await deep.goto(base+'island/maafushi');
  assert.equal(response.status(),200);
  await deep.getByRole('heading',{name:'Maafushi',exact:true}).waitFor();
  response=await deep.goto(base+'welcome');
  assert.equal(response.status(),200);
  await deep.getByRole('heading',{name:/Your Island/}).waitFor();
  assert.match(await deep.locator('.hero').evaluate(el=>getComputedStyle(el).backgroundImage),/IslandPulse_mv\/atolls\.jpg/);
  for(const [path,title] of [['emergency','Emergency contacts'],['storm-centre','Storm Centre'],['island/dhigurah','Dhigurah']]){
    response=await deep.goto(base+path);
    assert.equal(response.status(),200);
    await deep.getByRole('heading',{name:title,exact:true}).waitFor();
  }
  response=await deep.goto(base+'integration-guide');
  assert.equal(response.status(),404);
  await deep.getByRole('heading',{name:'Page unavailable'}).waitFor();
  response=await deep.goto(base+'admin');
  assert.equal(response.status(),200);
  await deep.getByText('Studio setup required',{exact:true}).waitFor();
  response=await deep.goto(base+'unpublished-address');
  assert.equal(response.status(),404);
  await deep.getByRole('heading',{name:'Page unavailable'}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('Production subpath, existing deep links, 404 fallback, service-worker registration and timestamped offline forecast cache passed.');
}finally{
  if(browser)await browser.close();
  await new Promise(resolveClose=>server.close(resolveClose));
}
