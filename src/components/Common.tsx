import {useState,type ReactNode} from 'react';
import {Check, ExternalLink, Link2, Share2, MapPin, Radio, TriangleAlert} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import type {Theme} from '../config/site';
import {https,mms,ndma} from '../lib/domain';

export function Brand({theme}:{theme:Theme}) {
  return <span className="brand"><img src={https(theme.logo)?.href||import.meta.env.BASE_URL+'logo.svg'} width="42" height="42" alt=""/><span>{theme.name}<small>.mv</small></span></span>;
}
export function External({url,children,className}:{url:string;children:ReactNode;className?:string}) {
  const link=https(url);
  return link?<a href={link.href} className={className} target="_blank" rel="noopener noreferrer">{children}</a>:null;
}
export function Empty({title,children}:{title:string;children?:ReactNode}) {
  return <div className="empty"><Radio size={23}/><div><strong>{title}</strong>{children&&<p>{children}</p>}</div></div>;
}
export function PageTitle({label,title,children}:{label?:string;title:string;children?:ReactNode}) {
  return <header className="page-title">{label&&<div className="eyebrow">{label}</div>}<h1>{title}</h1>{children&&<p>{children}</p>}</header>;
}
export function Share({title,url=window.location.href}:{title:string;url?:string}) {
  const {t}=useTranslation();
  const [state,setState]=useState('');
  const [open,setOpen]=useState(false);
  async function copy(){
    try {await navigator.clipboard.writeText(url);setState('Link copied');}
    catch {setState('Copy the address below');}
  }
  return <div className="share"><button type="button" className="button secondary" aria-expanded={open} onClick={()=>{setOpen(!open);setState('');}}><Share2 size={16}/>{t('share')}</button>
  {open&&<div className="share-panel">
    {navigator.share&&<button className="button secondary" onClick={()=>void navigator.share({title,url}).catch(()=>setState('Use one of the other sharing options.'))}>Share to an app</button>}
    <button className="button secondary" onClick={()=>void copy()}>{state==='Link copied'?<Check size={16}/>:<Link2 size={16}/>} Copy link</button>
    <External url={'https://wa.me/?text='+encodeURIComponent(title+' '+url)}>WhatsApp</External>
    <External url={'https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(url)}>Facebook</External>
    <External url={'https://t.me/share/url?url='+encodeURIComponent(url)+'&text='+encodeURIComponent(title)}>Telegram</External>
    <small role="status">{state}</small>{state==='Copy the address below'&&<input aria-label="Share URL" readOnly value={url} onFocus={event=>event.target.select()}/>}
  </div>}</div>;
}
export function OfficialStrip() {
  const {t}=useTranslation();
  return <section className="official" aria-label={t('official')}><span className="icon-puck"><TriangleAlert size={20}/></span><div><strong>{t('official')}</strong><p>Check the issuing authorities for the latest advisories.</p></div><External url={mms} className="button secondary">Met Service <ExternalLink size={15}/></External><External url={ndma} className="button secondary">NDMA <ExternalLink size={15}/></External></section>;
}
export function Place({children}:{children:ReactNode}) {return <span className="place"><MapPin size={16}/>{children}</span>;}

