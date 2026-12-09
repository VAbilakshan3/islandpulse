import {useEffect,useState} from 'react';
import {External} from '../components/Common';
import {cms} from '../lib/cms';

type Asset={name:string;id:string;metadata?:{size?:number}};
const mime=['image/png','image/jpeg','image/webp','application/pdf'];
export default function Media(){
  const [bucket,setBucket]=useState('studio-drafts');
  const [items,setItems]=useState<Asset[]>([]);
  const [query,setQuery]=useState('');
  const [file,setFile]=useState<File>();
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    if(!cms)return;
    let live=true;
    void cms.storage.from(bucket).list('',{limit:100,sortBy:{column:'created_at',order:'desc'}}).then(({data,error})=>{
      if(live){setItems(data||[]);if(error)setStatus(error.message);}
    });
    return ()=>{live=false;};
  },[bucket,revision]);
  async function upload(){
    if(!cms||!file||busy)return;
    if(!mime.includes(file.type)||file.size>8388608){setStatus('Choose a PNG, JPEG, WebP or PDF under 8 MB.');return;}
    if(bucket==='studio-public'&&!window.confirm('Make this file publicly accessible immediately?'))return;
    setBusy(true);
    try{
      const name=crypto.randomUUID()+'-'+file.name.toLowerCase().replace(/[^a-z0-9._-]/g,'-').slice(-90);
      const {error}=await cms.storage.from(bucket).upload(name,file,{contentType:file.type,upsert:false});
      if(error)throw error;
      setFile(undefined);setStatus('File uploaded.');setRevision(n=>n+1);
    }catch(error){setStatus(error instanceof Error?error.message:'Upload failed.');}
    finally{setBusy(false);}
  }
  async function preview(name:string){
    if(!cms)return;
    const {data,error}=await cms.storage.from(bucket).createSignedUrl(name,60);
    if(error){setStatus(error.message);return;}
    window.open(data.signedUrl,'_blank','noopener,noreferrer');
  }
  async function remove(name:string){
    if(!cms||!window.confirm('Delete this file permanently? Remove references to it from published pages first.'))return;
    const {error}=await cms.storage.from(bucket).remove([name]);
    setStatus(error?.message||'File deleted.');setRevision(n=>n+1);
  }
  return <section className="panel stack"><h2>Website media</h2><div className="action-row"><label>Visibility <select value={bucket} onChange={event=>{setItems([]);setBucket(event.target.value);}}><option value="studio-drafts">Private drafts</option><option value="studio-public">Public files</option></select></label><label>Search files<input value={query} onChange={event=>setQuery(event.target.value)}/></label></div><label>Upload file<input key={revision} type="file" accept={mime.join(',')} onChange={event=>setFile(event.target.files?.[0])}/></label><button className="button" disabled={!file||busy} onClick={()=>void upload()}>{busy?'Uploading…':'Upload file'}</button><p role="status">{status}</p>
    <ul className="clean-list">{items.filter(item=>item.name.includes(query.trim().toLowerCase())).map(item=><li key={item.id}><strong>{item.name}</strong><p>{typeof item.metadata?.size==='number'?Math.ceil(item.metadata.size/1024)+' KB':''}</p><div className="action-row">{bucket==='studio-public'?<External className="button secondary" url={cms!.storage.from(bucket).getPublicUrl(item.name).data.publicUrl}>Open public file</External>:<button className="button secondary" onClick={()=>void preview(item.name)}>Preview</button>}<button className="button danger" onClick={()=>void remove(item.name)}>Delete</button></div></li>)}</ul>
  </section>;
}
