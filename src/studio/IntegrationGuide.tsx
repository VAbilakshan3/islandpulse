import {ArrowUpRight,Check, ClipboardList, ExternalLink, Layers} from 'lucide-react';
import {Link} from 'react-router-dom';
import {External} from '../components/Common';

const connections=[
  {title:'Survey123',field:'Survey123 public URL',source:'In Survey123, open Collaborate → Share survey and copy the public share URL. Set public submitters to add-only. Add the island field name if your form accepts island prefill.',path:'/report',label:'Report an Update'},
  {title:'ArcGIS Web Map',field:'Web Map embed URL',source:'In Map Viewer, open the published map and copy its supported embed URL. Share the map and every public layer it depends on.',path:'/map',label:'Live Map'},
  {title:'ArcGIS Dashboard',field:'Dashboard embed URL',source:'Copy the public dashboard URL. If you publish a separate mobile version, paste that URL in Mobile dashboard URL.',path:'/analytics',label:'Community Analytics'},
  {title:'ArcGIS Experience Builder',field:'Experience Builder URL',source:'Publish and share the experience, then copy its public runtime URL.',path:'/explorer',label:'Island Explorer'},
  {title:'Approved reports',field:'Approved reports layer URL',source:'Copy the public read-only layer URL ending in /FeatureServer/0 or another layer number. Complete the field mappings using the actual ArcGIS field names.',path:'/analytics',label:'Community Analytics'},
];
export default function IntegrationGuide(){
  return <div className="stack integration-guide">
    <section className="panel guide-step"><span className="shortcut-icon teal"><ClipboardList size={22}/></span><div><h2>Open ArcGIS Integrations in Studio</h2><p>Connect the forms, maps and dashboards that visitors will use on IslandPulse. Check that each application and the data it uses are shared for the intended public audience.</p><p>For a source-only installation, set the public URLs in <code>src/config/arcgis.config.ts</code>. The names of the corresponding settings are in the project’s ArcGIS integration guide.</p><Link className="button" to="/admin?section=integrations">Open ArcGIS Integrations</Link></div></section>
    <section className="panel stack"><h2><Layers size={21}/> Paste the public URLs</h2><div className="guide-connections">{connections.map(item=><article key={item.title}><h3>{item.title}</h3><p><strong>Studio field</strong> · {item.field}</p><p>{item.source}</p><Link to={item.path}>Opens on {item.label} <ArrowUpRight size={14}/></Link></article>)}</div></section>
    <section className="panel guide-step"><span className="shortcut-icon teal"><Check size={22}/></span><div><h2>Test and publish</h2><p>Use Test connection or Preview beside each URL, then choose Publish. Open the target page in a signed-out browser. Test the Survey123 form with a submission and confirm that signed-out users cannot read existing submissions.</p><p>Put only the sanitized, approved read-only view in the public reports field. Keep the private hosted layer and moderation application restricted in ArcGIS.</p><External url="https://doc.esri.com/en/arcgis-survey123/latest/analyze/sharesurvey.html">Esri Survey123 sharing guide <ExternalLink size={14}/></External></div></section>
  </div>;
}
