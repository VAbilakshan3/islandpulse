const endpoint='https://view.eumetsat.int/geoserver/msg_iodc/wms';
const layer='msg_iodc:ir108';
export const satelliteProduct='https://view.eumetsat.int/productviewer/productDetails/msg_iodc:ir108?v=default';
export const windySatellite='https://www.windy.com/-Satellite-satellite?satellite,4.175,73.509,6';
export const kaaniSite='https://kaani.live/';
export type Extent={west:number;south:number;east:number;north:number};

export function satelliteImage(observation:string,box:Extent) {
  const url=new URL(endpoint);
  url.search=new URLSearchParams({service:'WMS',version:'1.1.1',request:'GetMap',layers:layer,styles:'',srs:'EPSG:4326',bbox:[box.west,box.south,box.east,box.north].map(number=>number.toFixed(3)).join(','),width:'900',height:'480',format:'image/png',transparent:'false',time:observation}).toString();
  return url.href;
}
export async function latestSatelliteTime(signal:AbortSignal) {
  const response=await fetch(endpoint+'?service=WMS&version=1.3.0&request=GetCapabilities',{signal,cache:'no-cache'});
  if(!response.ok)throw new Error('Satellite catalogue unavailable.');
  const xml=new DOMParser().parseFromString(await response.text(),'application/xml');
  const infrared=Array.from(xml.getElementsByTagNameNS('*','Layer')).find(node=>
    Array.from(node.children).some(child=>child.localName==='Name'&&[layer,'ir108'].includes(child.textContent||'')));
  const time=Array.from(infrared?.children||[]).find(child=>child.localName==='Dimension'&&child.getAttribute('name')==='time');
  const advertised=time?.getAttribute('default')||'';
  const [,end,step]=time?.textContent?.trim().split('/')||[];
  const stamp=Number.isFinite(Date.parse(advertised))?advertised:end;
  if(!stamp||!Number.isFinite(Date.parse(stamp)))throw new Error('The imagery provider supplied no acquisition time.');
  const cadence=step?.match(/^PT([1-9]\d*)M$/)?.[1];
  return {stamp:new Date(stamp).toISOString(),cadence:cadence?Number(cadence):null};
}
