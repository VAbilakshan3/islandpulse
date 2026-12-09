import type {CSSProperties} from 'react';
import {Link} from 'react-router-dom';
import type {Block,Theme} from '../config/site';
import {https} from '../lib/domain';
import {External,Share} from './Common';

export const staticTypes=new Set(['heading','text','image','gallery','button','cta','faq','contact','social','divider','spacer']);
const color=(value?:string)=>value&&/^#[0-9a-f]{6}$/i.test(value)?value:undefined;
export function blockStyle(block:Block):CSSProperties{
  const limit=(value:number|undefined,max:number)=>typeof value==='number'&&Number.isFinite(value)?Math.max(0,Math.min(value,max)):undefined;
  return {textAlign:['start','center','end'].includes(block.align||'')?block.align:undefined,backgroundColor:color(block.background),color:color(block.color),padding:limit(block.spacing,100),borderRadius:limit(block.radius,40)};
}
function Button({value,label}:{value?:string;label:string}){
  const internal=value&&/^\/(?![\\/])[^\\]*$/.test(value);
  return internal?<Link className="button" to={value}>{label}</Link>:value?<External className="button" url={value}>{label}</External>:null;
}
export default function ContentBlock({block,theme}:{block:Block;theme:Theme}){
  if(!block.visible)return null;
  if(block.type==='divider')return <hr className="block-divider"/>;
  if(block.type==='spacer')return <div aria-hidden="true" style={{height:Math.max(8,Math.min(block.spacing??24,100))}}/>;
  const style=blockStyle(block);
  if(block.type==='heading')return <h2 style={style}>{block.label}</h2>;
  if(block.type==='button')return <div style={style}><Button value={block.url} label={block.label}/></div>;
  if(block.type==='social')return <div style={style}><Share title={theme.name}/></div>;
  if(block.type==='image'||block.type==='gallery'){
    const images=(block.type==='image'?[block.url]:block.text?.split('\n').slice(0,12)||[]).map(value=>https(value?.trim())).filter(Boolean);
    return <section className="panel" style={style}><h2>{block.label}</h2><div className="image-block">{images.map((image,i)=><img key={i} src={image!.href} alt={block.alt||''} loading="lazy"/>)}</div></section>;
  }
  if(block.type==='faq')return <details className="panel" style={style}><summary>{block.label}</summary><p className="preline">{block.text}</p></details>;
  return <section className="panel" style={style}><h2>{block.label}</h2>{block.type==='contact'?<Link to="/contact">Contact {theme.name}</Link>:<p className="preline">{block.text}</p>}{block.type==='cta'&&<Button value={block.url} label={block.label}/>}</section>;
}
