import {useState} from 'react';
import {ExternalLink, Phone, Siren} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {emergencyContacts,callUrl} from '../config/emergency';
import {External,PageTitle,Share} from './Common';

export function EmergencyStrip(){
  const {t}=useTranslation();
  return <section className="emergency-strip" aria-label={t('emergencyTitle')}>
    <span className="emergency-icon"><Siren size={21}/></span>
    <div><strong>{t('immediateHelp')}</strong><p>{t('emergencyNational')}</p></div>
    <a className="emergency-dial" href="tel:911"><Phone size={16}/>{t('call911')}</a>
    <Link className="button secondary" to="/emergency">{t('allContacts')}</Link>
  </section>;
}
export default function EmergencyPage(){
  const {t}=useTranslation();
  const [filter,setFilter]=useState('');
  const groups=[...new Set(emergencyContacts.map(row=>row.group))];
  const matching=emergencyContacts.filter(row=>[row.name,row.number,row.detail,row.group].join(' ').toLowerCase().includes(filter.trim().toLowerCase()));
  return <div className="wrap page emergency-page">
    <PageTitle label="Maldives" title={t('emergencyTitle')}>{t('emergencySummary')}</PageTitle>
    <section className="emergency-strip"><span className="emergency-icon"><Siren size={21}/></span><div><strong>{t('immediateHelp')}</strong><p>{t('emergencyNational')} · <External url={emergencyContacts[0].source}>Maldives Police Service</External></p></div><a className="emergency-dial" href="tel:911"><Phone size={16}/>{t('call911')}</a></section>
    <div className="section-head"><label>Find a contact<input value={filter} type="search" onChange={event=>setFilter(event.target.value)} placeholder="Search by service, location or number"/></label><Share title="Maldives emergency contacts · IslandPulse"/></div>
    {groups.map(group=>{const groupRows=matching.filter(row=>row.group===group);return groupRows.length>0&&<section key={group} className="stack emergency-group"><h2>{group}</h2><div className="contact-grid">{groupRows.map(row=><article className="panel contact-card" key={row.name}><div><h3>{row.name}</h3><p>{row.detail}</p></div><a className="button secondary contact-number" aria-label={'Call '+row.name+' on '+row.number} href={callUrl(row.number)}><Phone size={16}/>{row.number}</a><External className="contact-source" url={row.source}>{row.issuer} <ExternalLink size={13}/></External></article>)}</div></section>;})}
    {!matching.length&&<p role="status">No contacts match your search.</p>}
    <section className="panel"><h2>Island and local contacts</h2><p>Use the Maldives Police Service directory to find local stations, council numbers and additional services.</p><div className="action-row"><External url="https://www.police.gov.mv/contact" className="button secondary">Find a police station</External><External url="https://www.police.gov.mv/important-contacts" className="button secondary">Additional service contacts</External><External url="https://ndma.gov.mv/en" className="button secondary">NDMA advice and contacts</External></div></section>
  </div>;
}
