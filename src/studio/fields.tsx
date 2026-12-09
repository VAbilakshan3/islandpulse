import {useState,type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {ArrowDown,ArrowUp, Copy, Eye, GripVertical, Plus, Trash2} from 'lucide-react';
import {defaultHome,defaultNav,defaultTheme,defaultWeather,type Home,type NavItem} from '../config/site';
import {arcgisConfig,integrationFields,mappingKeys,type ArcGIS,type IntegrationKey} from '../config/arcgis.config';
import {arcgisUrl,fieldName,https,layerUrl,surveyLink} from '../lib/domain';
import type {Cyclone,Json,Kind,TrackPoint} from '../lib/cms';
import {External} from '../components/Common';
import {EmbedFrame} from '../components/ArcGIS';
import {MapPreview,TrackPlot} from '../components/Cyclone';
import {dictionaries} from '../i18n';
import {trackImport} from './imports';

export const kinds:Record<Kind,string>={
  home:'Visual Editor',theme:'Branding',integrations:'ArcGIS Integrations',navigation:'Navigation',weather:'Weather',announcement:'Announcements',
  island:'Islands',cyclone:'Cyclone Manager',page:'Pages',seo:'SEO',translations:'Languages',feature_flags:'Settings',studio_settings:'Community Reports',
};
export const collections:Kind[]=['announcement','island','cyclone','page'];
export const slugPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const categories=['General information','Weather update','Official warning','Transport update','Utility interruption','Community announcement','Website update'];
export const initial:Record<Kind,Json>={
  home:defaultHome,theme:defaultTheme,integrations:arcgisConfig,navigation:{items:defaultNav},weather:defaultWeather,
  announcement:{title:'',body:'',category:categories[0]},island:{id:'',name:'',atoll:'',code:'',lat:'',lon:'',category:'Inhabited',source:''},
  cyclone:{title:'',classification:'',source:'',movement:'',active:true,points:[]},page:{title:'',body:''},
  seo:{title:'',description:'',image:'',noindex:false},translations:{},feature_flags:{},studio_settings:{moderationUrl:''},
};
const reserved = new Set(['admin','my-island','island','map','weather','report','cyclone','creator','analytics','explorer','about','sources','contact','privacy','api','assets','welcome','storm-centre','emergency','integration-guide']);
const axes:('lat'|'lon')[]=['lat','lon'];
const limits={lat:90,lon:180};
const validDate=(value:unknown)=>typeof value==='string'&&Number.isFinite(Date.parse(value));
const validCoordinate=(value:unknown,axis:'lat'|'lon')=>typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=limits[axis];
const officialSource=(value:unknown)=>typeof value==='string'&&!!https(value);
export function validate(kind:Kind,slug:string,value:Json) {
  if(!slugPattern.test(slug)||slug.length>90)return 'Enter a slug using lower-case letters, numbers and single hyphens.';
  if(kind==='page'&&reserved.has(slug))return 'This slug is reserved for an application route.';
  if(['page','announcement','cyclone'].includes(kind)&&String(value.title||'').trim()==='')return 'Enter a title.';
  if(kind==='home'&&(typeof value.headline!=='string'||!value.headline.trim()))return 'Enter a headline.';
  if(kind==='theme'&&value.logo&&!officialSource(value.logo))return 'Enter an HTTPS logo URL.';
  if(kind==='theme'&&value.contact&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value.contact)))return 'Enter a valid contact email.';
  if(kind==='seo'&&value.image&&!officialSource(value.image))return 'Enter an HTTPS preview image URL.';
  if(kind==='studio_settings'&&value.moderationUrl&&!arcgisUrl(String(value.moderationUrl)))return 'Use an approved ArcGIS URL without credentials.';
  if(kind==='integrations'){
    for(const key of Object.keys(integrationFields) as IntegrationKey[]){
      const input=String(value[key]||'').trim();
      if(!input) continue;
      if(key.endsWith('Id')&&!/^[0-9a-f]{32}$/i.test(input))return integrationFields[key]+' must be a 32-character hexadecimal item ID.';
      if(key==='surveyIslandField'&&!fieldName.test(input))return 'Enter a valid Survey123 field name.';
      if(key==='surveyUrl'&&!surveyLink(input))return 'Use the public Survey123 share URL without credentials.';
      if(key.endsWith('Url')&&key!=='surveyUrl'&&!(key==='reportsUrl'||key==='boundariesUrl'||key==='cycloneUrl'||key==='warningsUrl'?layerUrl(input):arcgisUrl(input)))return 'Enter an approved HTTPS ArcGIS URL for '+integrationFields[key]+'.';
    }
    for(const field of Object.values((value as ArcGIS).mapping||{})) if(field&&!fieldName.test(field))return 'Field mappings may use letters, numbers and underscores.';
  }
  if(kind==='island'){
    if(!slugPattern.test(String(value.id||''))||!value.name||!value.atoll||!value.code||!value.category||!officialSource(value.source))return 'Enter a stable ID, island name, atoll, code, category and source URL.';
    if(axes.some(axis=>!validCoordinate(value[axis],axis)))return 'Enter valid WGS84 latitude and longitude.';
  }
  if(kind==='announcement'){
    if(value.source&&!officialSource(value.source))return 'Enter an HTTPS announcement source URL.';
    if(value.startsAt&&!validDate(value.startsAt)||value.endsAt&&!validDate(value.endsAt))return 'Enter valid publication dates.';
    if(value.startsAt&&value.endsAt&&Date.parse(String(value.endsAt))<=Date.parse(String(value.startsAt)))return 'Expiry must follow publication.';
    if(value.category==='Official warning'&&!(value.authority&&value.severity&&value.area&&officialSource(value.source)&&value.startsAt&&value.endsAt))return 'Official warnings require an authority, original source, affected area, classification, issue time and expiry.';
  }
  if(kind==='cyclone'){
    if(!officialSource(value.source)||!validDate(value.advisoryAt)||!value.classification)return 'Enter the original official advisory URL, issue time and classification.';
    if(!Array.isArray(value.points)||value.points.some(point=>!point||!['observed','forecast'].includes(point.type)||axes.some(axis=>!validCoordinate(point[axis],axis))||!validDate(point.validAt)||(point.wind!=null&&(typeof point.wind!=='number'||point.wind<0))))return 'Each track point requires coordinates, a track type and a valid time.';
  }
  if(kind==='navigation'){
    if(!Array.isArray(value.items)||value.items.some(item=>!item.label||!item.key||!slugPattern.test(item.key)||!(https(item.to)||(typeof item.to==='string'&&/^\/(?![\\/])[^\\]*$/.test(item.to)))))return 'Each navigation item needs a label, unique key and internal path or HTTPS URL.';
    if(new Set(value.items.map(item=>item.key)).size!==value.items.length)return 'Navigation keys must be unique.';
  }
}
export function Field({label,children}:{label:string;children:ReactNode}){return <label>{label}{children}</label>;}
export function Text({label,value,onChange,area=false,type='text'}:{label:string;value:unknown;onChange:(value:string)=>void;area?:boolean;type?:string}){
  return <Field label={label}>{area?<textarea value={String(value??'')} onChange={event=>onChange(event.target.value)}/>:<input type={type} value={String(value??'')} onChange={event=>onChange(event.target.value)}/>}</Field>;
}
export function Toggle({label,value,onChange}:{label:string;value:unknown;onChange:(value:boolean)=>void}){
  return <label className="toggle"><input type="checkbox" checked={!!value} onChange={event=>onChange(event.target.checked)}/>{label}</label>;
}
function NumberField({label,value,onChange,min,max,step='1'}:{label:string;value:unknown;onChange:(value:number|null)=>void;min?:number;max?:number;step?:string}){
  return <Field label={label}><input type="number" min={min} max={max} step={step} value={value==null?'':String(value)} onChange={event=>onChange(Number.isFinite(event.target.valueAsNumber)?event.target.valueAsNumber:null)}/></Field>;
}
function DateField({label,value,onChange}:{label:string;value:unknown;onChange:(value:string|null)=>void}){
  const show=validDate(value)?new Date(Date.parse(String(value))+18000000).toISOString().slice(0,16):'';
  return <Field label={label+' (MVT)'}><input type="datetime-local" value={show} onChange={event=>onChange(event.target.value?event.target.value+':00+05:00':null)}/></Field>;
}
function move<T>(items:T[],start:number,end:number) {
  if(start<0||end<0||start>=items.length||end>=items.length)return items;
  const next=[...items];next.splice(end,0,next.splice(start,1)[0]);return next;
}
const blockLabels:Record<string,string>={tools:'Island services',announcements:'Announcements',observations:'Community observations',map:'Live Map',heading:'Heading',text:'Text',image:'Image',gallery:'Image gallery',button:'Button',cta:'Call to action',weather:'Weather card',cyclone:'Cyclone information',report:'Survey123 form',analytics:'ArcGIS Dashboard',explorer:'Experience Builder',faq:'FAQ',contact:'Contact information',social:'Sharing',divider:'Divider',spacer:'Spacer'};
function Blocks({items,onChange}:{items:Home['blocks'];onChange:(next:Home['blocks'])=>void}) {
  const [type,setType]=useState('map');
  const [drag,setDrag]=useState(-1);
  return <div className="stack"><h3>Page sections</h3>{items.map((block,i)=>{const patch=(updates:Partial<typeof block>)=>onChange(items.map(item=>item.id===block.id?{...item,...updates}:item));return <div className="block-row" key={block.id} draggable onDragStart={event=>{event.dataTransfer.setData('text/plain',String(i));setDrag(i);}} onDragEnd={()=>setDrag(-1)} onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();if(drag>=0)onChange(move(items,drag,i));setDrag(-1);}}>
    <GripVertical size={18} aria-hidden="true"/><Text label={blockLabels[block.type]||block.type} value={block.label} onChange={label=>onChange(items.map(item=>item.id===block.id?{...item,label}:item))}/><Toggle label="Visible" value={block.visible} onChange={visible=>onChange(items.map(item=>item.id===block.id?{...item,visible}:item))}/>
    <div className="action-row"><button className="icon-button" aria-label={'Move '+block.label+' up'} disabled={i===0} onClick={()=>onChange(move(items,i,i-1))}><ArrowUp size={16}/></button><button className="icon-button" aria-label={'Move '+block.label+' down'} disabled={i===items.length-1} onClick={()=>onChange(move(items,i,i+1))}><ArrowDown size={16}/></button><button className="icon-button" aria-label={'Duplicate '+block.label} onClick={()=>onChange([...items.slice(0,i+1),{...block,id:crypto.randomUUID()},...items.slice(i+1)])}><Copy size={16}/></button><button className="icon-button" aria-label={'Remove '+block.label} onClick={()=>onChange(items.filter(item=>item.id!==block.id))}><Trash2 size={16}/></button></div>
    <details className="block-properties"><summary>Section settings</summary><div className="studio-grid">
    {['text','gallery','cta','faq'].includes(block.type)&&<Text area label={block.type==='gallery'?'Image HTTPS URLs, one per line':'Section text'} value={block.text} onChange={text=>patch({text})}/>}
    {['image','button','cta'].includes(block.type)&&<Text label="URL" value={block.url} onChange={url=>patch({url})}/>}
    {['image','gallery'].includes(block.type)&&<Text label="Alt text" value={block.alt} onChange={alt=>patch({alt})}/>}
    <Field label="Alignment"><select value={block.align||'start'} onChange={event=>patch({align:event.target.value as typeof block.align})}><option value="start">Start</option><option value="center">Center</option><option value="end">End</option></select></Field>
    <Text label="Background colour" type="color" value={block.background||'#ffffff'} onChange={background=>patch({background})}/>
    <Text label="Text colour" type="color" value={block.color||'#102b3b'} onChange={color=>patch({color})}/>
    <NumberField label="Padding (px)" value={block.spacing} min={0} max={100} onChange={spacing=>patch({spacing:spacing??undefined})}/>
    <NumberField label="Border radius (px)" value={block.radius} min={0} max={40} onChange={radius=>patch({radius:radius??undefined})}/>
    </div></details>
  </div>;})}<div className="action-row"><Field label="Section type"><select value={type} onChange={event=>setType(event.target.value)}>{Object.entries(blockLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></Field><button className="button secondary" onClick={()=>onChange([...items,{id:crypto.randomUUID(),type,label:blockLabels[type],visible:true}])}><Plus size={16}/> Add section</button></div></div>;
}
function IntegrationFields({draft,change}:{draft:Json;change:(key:string,value:unknown)=>void}) {
  const config=draft as ArcGIS;
  const [status,setStatus]=useState<Record<string,string>>({});
  const [preview,setPreview]=useState<{url:URL;key:IntegrationKey}>();
  const disabled=config.disabled||[];
  async function test(key:IntegrationKey,url:URL) {
    if(!layerUrl(url.href)){setStatus(old=>({...old,[key]:'URL format accepted. Check the preview and open the original in a signed-out browser.'}));return;}
    setStatus(old=>({...old,[key]:'Testing public REST connection…'}));
    try{
      const target=new URL(url);target.pathname=target.pathname.replace(/\/$/,'')+'/query';target.search=new URLSearchParams({f:'json',where:'1=0',returnCountOnly:'true'}).toString();
      const response=await fetch(target,{credentials:'omit',signal:AbortSignal.timeout(10000)});
      const data=await response.json();
      if(!response.ok||data.error||typeof data.count!=='number')throw new Error('Public count query failed.');
      setStatus(old=>({...old,[key]:'Public count query succeeded · '+new Date().toLocaleString('en-GB',{timeZone:'Indian/Maldives'})+' MVT'}));
    }catch(error){setStatus(old=>({...old,[key]:error instanceof Error?error.message:'Connection test failed.'}));}
  }
  return <div className="stack"><p>Publish only applications intended for anonymous access. Use Community Reports for a private moderation link.</p><Link to="/admin?section=guide">Survey123 and ArcGIS setup guide</Link>
    {Object.entries(integrationFields).map(([entry,label])=>{
      const key=entry as IntegrationKey;
      const url=key==='surveyUrl'?surveyLink(config[key]):arcgisUrl(config[key]);
      return <div className="integration-field" key={key}><Text label={label} value={config[key]} onChange={value=>change(key,value.trim())}/>
      {key.endsWith('Url')&&key!=='portalUrl'&&<div className="action-row"><Toggle label="Enabled" value={!disabled.includes(key)} onChange={enabled=>change('disabled',enabled?disabled.filter(item=>item!==key):[...disabled,key])}/><button className="button secondary" disabled={!url} onClick={()=>url&&void test(key,url)}>Test connection</button>{url&&<><External url={url.href} className="button secondary">Open original</External>{!layerUrl(url.href)&&<button className="button secondary" onClick={()=>setPreview({url,key})}><Eye size={16}/> Preview</button>}</>}</div>}
      {status[key]&&<small role="status">{status[key]}</small>}</div>;
    })}
    {preview&&<div><button className="button secondary" onClick={()=>setPreview(undefined)}>Close preview</button><EmbedFrame key={preview.url.href} url={preview.url} title={integrationFields[preview.key]} survey={preview.key==='surveyUrl'}/></div>}
    <Field label="Survey prepopulation value"><select value={config.surveyValue||'id'} onChange={event=>change('surveyValue',event.target.value)}><option value="id">Stable island ID</option><option value="name">Island name</option></select></Field>
    <NumberField label="Report refresh interval (seconds)" value={config.refreshSeconds??60} min={30} max={3600} onChange={value=>change('refreshSeconds',value)}/>
    <Field label="Cyclone data source"><select value={config.cycloneSource||'studio'} onChange={event=>change('cycloneSource',event.target.value)}><option value="studio">Studio advisories</option><option value="arcgis">Public ArcGIS cyclone track layer</option></select></Field>
    <Toggle label="Show official advisories from the public warnings layer" value={config.useWarningLayer} onChange={value=>change('useWarningLayer',value)}/>
    <Text label="Approved moderation value" value={config.approvedValue} onChange={value=>change('approvedValue',value)}/>
    <h3>Public report field mappings</h3><div className="studio-grid">{mappingKeys.map(key=><Text key={key} label={key.replaceAll('_',' ')} value={config.mapping?.[key]} onChange={value=>change('mapping',{...config.mapping,[key]:value.trim()})}/>)}</div>
  </div>;
}
function TranslationFields({draft,change}:{draft:Json;change:(key:string,value:unknown)=>void}){
  const [language,setLanguage]=useState<keyof typeof dictionaries>('en');
  const values=(draft[language]||{}) as Record<string,string>;
  const [missing,setMissing]=useState(false);
  return <><Field label="Language"><select value={language} onChange={event=>setLanguage(event.target.value as typeof language)}><option value="en">English</option><option value="ta">Tamil</option><option value="dv">Dhivehi</option></select></Field>
  <Toggle label="Show keys without Studio overrides" value={missing} onChange={setMissing}/>
  <div className="studio-grid">{Object.entries(dictionaries[language]).filter(([key])=>!missing||!values[key]).map(([key,base])=><Field key={key} label={key}><input dir={language==='dv'?'rtl':'ltr'} value={values[key]||''} placeholder={base} onChange={event=>change(language,{...values,[key]:event.target.value})}/></Field>)}</div></>;
}
function TrackImporter({onImport}:{onImport:(points:TrackPoint[])=>void}){
  const [status,setStatus]=useState('');
  async function importFile(file:File){
    try{
      const points=await trackImport(file);
      onImport(points);
      setStatus('Imported '+points.length+' track points into the draft. Verify them against the original advisory.');
    }catch(error){setStatus(error instanceof Error?error.message:'Import failed.');}
  }
  return <details><summary>Import official track points</summary><p>CSV fields are type, lat, lon, validAt and optional wind in km/h. Use observed or forecast as type and include a timezone offset in validAt. GeoJSON accepts Point features with coordinates and the same time and type properties.</p><Field label="CSV or GeoJSON track file"><input type="file" accept=".csv,.geojson,.json" onChange={event=>{const file=event.target.files?.[0];if(file)void importFile(file);event.target.value='';}}/></Field><p role="status">{status}</p></details>;
}
export function Fields({kind,draft,onChange}:{kind:Kind;draft:Json;onChange:(next:Json)=>void}) {
  const change=(key:string,value:unknown)=>onChange({...draft,[key]:value});
  const text=(key:string,label:string,area=false,type='text')=><Text key={key} label={label} value={draft[key]} onChange={value=>change(key,value)} area={area} type={type}/>;
  const toggle=(key:string,label:string)=><Toggle key={key} label={label} value={draft[key]} onChange={value=>change(key,value)}/>;
  const num=(key:string,label:string,min?:number,max?:number,step?:string)=><NumberField key={key} label={label} value={draft[key]} onChange={value=>change(key,value)} min={min} max={max} step={step}/>;
  const date=(key:string,label:string)=><DateField label={label} value={draft[key]} onChange={value=>change(key,value)}/>;
  if(kind==='home')return <><p>These settings edit <Link to="/welcome" target="_blank" rel="noopener">Explore IslandPulse</Link>. Dashboard service visibility is in Settings.</p>{text('headline','Welcome page headline')}{text('summary','Welcome page description',true)}<Toggle label="Show welcome page hero" value={draft.showHero!==false} onChange={value=>change('showHero',value)}/><Toggle label="Show hero forecast" value={draft.showForecast!==false} onChange={value=>change('showForecast',value)}/><Blocks items={(draft as Home).blocks||defaultHome.blocks} onChange={items=>change('blocks',items)}/></>;
  if(kind==='theme')return <>{text('name','Website name')}{text('tagline','Tagline')}{text('logo','Logo HTTPS URL')}{text('contact','Contact email',false,'email')}{text('footer','Footer information',true)}<div className="action-row">{text('accent','Accent colour',false,'color')}{text('primary','Primary colour',false,'color')}{text('background','Background colour',false,'color')}{num('radius','Card radius',4,40)}</div></>;
  if(kind==='integrations')return <IntegrationFields draft={draft} change={change}/>;
  if(kind==='translations')return <TranslationFields draft={draft} change={change}/>;
  if(kind==='announcement')return <>{text('title','Announcement title')}{text('body','Announcement text',true)}<Field label="Category"><select value={String(draft.category)} onChange={event=>change('category',event.target.value)}>{categories.map(category=><option key={category}>{category}</option>)}</select></Field>{text('area','Affected island, atoll or area')}{text('authority','Issuing authority')}{text('severity','Official classification or severity')}{text('source','Original source URL')}{date('startsAt','Issue or scheduled publication time')}{date('endsAt','Expiry time')}{toggle('pinned','Pin on homepage')}</>;
  if(kind==='page')return <>{text('title','Page title')}{text('body','Page content',true)}<Blocks items={(draft.blocks||[]) as Home['blocks']} onChange={items=>change('blocks',items)}/></>;
  if(kind==='island')return <>{text('id','Stable island ID')}{text('name','Island name')}{text('atoll','Atoll or city')}{text('code','Atoll or city code')}{num('lat','Latitude',-90,90,'any')}{num('lon','Longitude',-180,180,'any')}{text('category','Island category')}{text('source','Coordinate source URL')}{text('description','Island description',true)}{toggle('disabled','Disable this island')}{axes.every(axis=>validCoordinate(draft[axis],axis))&&<MapPreview points={[]} place={{lat:Number(draft.lat),lon:Number(draft.lon),name:String(draft.name||'Island')}}/>}</>;
  if(kind==='cyclone'){
    const points=(draft as Cyclone).points||[];
    const validPoints=points.filter(p=>axes.every(axis=>validCoordinate(p[axis],axis))&&validDate(p.validAt));
    const update=(index:number,key:string,value:unknown)=>change('points',points.map((point,i)=>i===index?{...point,[key]:value}:point));
    return <>{text('title','Cyclone name')}{text('classification','Official classification')}{text('source','Original advisory URL')}{text('movement','Reported movement and speed')}{date('advisoryAt','Advisory issued')}{toggle('active','Show as an active cyclone')}
    <p>Enter observed and forecast positions from the issuing authority.</p>{points.map((point,i)=><div key={i} className="studio-grid block-row"><Field label="Track type"><select value={point.type} onChange={event=>update(i,'type',event.target.value)}><option value="observed">Observed</option><option value="forecast">Official forecast</option></select></Field>
    <NumberField label="Latitude" value={point.lat} min={-90} max={90} step="any" onChange={value=>update(i,'lat',value)}/><NumberField label="Longitude" value={point.lon} min={-180} max={180} step="any" onChange={value=>update(i,'lon',value)}/><NumberField label="Wind (km/h)" value={point.wind} min={0} step="any" onChange={value=>update(i,'wind',value)}/><DateField label="Position valid at" value={point.validAt} onChange={value=>update(i,'validAt',value)}/><button className="button secondary" onClick={()=>change('points',points.filter((_,index)=>i!==index))}>Remove point</button></div>)}
    <button className="button secondary" onClick={()=>change('points',[...points,{type:'observed',lat:null,lon:null,validAt:null}])}><Plus size={16}/> Add track point</button><TrackImporter onImport={values=>change('points',[...points,...values])}/>
    {validPoints.length>0&&<MapPreview points={validPoints}/>}<TrackPlot points={validPoints}/></>;
  }
  if(kind==='weather')return <><p>Forecasts use Open-Meteo weather and marine models.</p>{num('refreshSeconds','Refresh interval and cache duration (seconds)',60,3600)}{num('staleMinutes','Stale-data threshold (minutes)',5,1440)}{num('days','Daily forecast length',1,7)}{toggle('marine','Enable marine forecasts')}</>;
  if(kind==='seo')return <>{text('title','Homepage SEO title')}{text('description','Homepage meta description',true)}{text('image','Social preview image HTTPS URL')}{toggle('noindex','Request that search engines avoid indexing')}<p>GitHub Pages serves build-time crawler metadata. See the deployment guide for updating the crawler preview.</p></>;
  if(kind==='feature_flags')return <>{defaultNav.filter(item=>item.key!=='home').map(item=><Toggle key={item.key} label={item.label} value={draft[item.key]!==false} onChange={value=>change(item.key,value)}/>)}</>;
  if(kind==='studio_settings')return <>{text('moderationUrl','Private ArcGIS moderation application URL')}{arcgisUrl(String(draft.moderationUrl||''))&&<External className="button secondary" url={String(draft.moderationUrl)}>Open moderation application</External>}<p>Access is enforced by ArcGIS. Save Draft stores this link for Studio users with administrator permissions.</p></>;
  if(kind==='navigation'){
    const items=(draft.items||[]) as NavItem[];
    function update(index:number,key:keyof NavItem,value:string|boolean){change('items',items.map((item,i)=>i===index?{...item,[key]:value}:item));}
    return <>{items.map((item,index)=><div className="block-row" key={index}><Text label="Menu label" value={item.label} onChange={value=>update(index,'label',value)}/><Text label="Key" value={item.key} onChange={value=>update(index,'key',value)}/><Text label="Link" value={item.to} onChange={value=>update(index,'to',value)}/><Toggle label="Mobile bar" value={item.mobile} onChange={value=>update(index,'mobile',value)}/><div className="action-row"><button aria-label="Move menu item up" className="icon-button" disabled={!index} onClick={()=>change('items',move(items,index,index-1))}><ArrowUp size={16}/></button><button aria-label="Move menu item down" className="icon-button" disabled={index===items.length-1} onClick={()=>change('items',move(items,index,index+1))}><ArrowDown size={16}/></button><button aria-label="Remove menu item" className="icon-button" onClick={()=>change('items',items.filter((_,i)=>i!==index))}><Trash2 size={16}/></button></div></div>)}<button className="button secondary" onClick={()=>change('items',[...items,{key:'link-'+(items.length+1),label:'',to:'/',mobile:false}])}><Plus size={16}/> Add menu item</button></>;
  }
  return <p>Built-in translations are maintained in the project locale files.</p>;
}

