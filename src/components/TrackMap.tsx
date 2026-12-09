import {useEffect,useRef,useState} from 'react';
import {circleMarker,latLngBounds,map,polyline,tileLayer,type LatLngTuple} from 'leaflet';
import type {TrackPoint} from '../lib/cms';
import {mvt} from '../lib/domain';
import {External} from './Common';
import 'leaflet/dist/leaflet.css';

export default function TrackMap({points,place}:{points:TrackPoint[];place?:{lat:number;lon:number;name:string}}) {
  const host=useRef<HTMLDivElement>(null);
  const [tileError,setTileError]=useState(false);
  const [picked,setPicked]=useState('');
  useEffect(()=>{
    if(!host.current||!points.length&&!place)return;
    const view=map(host.current,{scrollWheelZoom:false,zoomAnimation:false,fadeAnimation:false});
    tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      maxZoom:16,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      referrerPolicy:'strict-origin-when-cross-origin',
    }).on('tileerror',()=>setTileError(true)).addTo(view);
    const coordinates:LatLngTuple[]=points.map(point=>[point.lat,point.lon]);
    if(place)coordinates.push([place.lat,place.lon]);
    view.fitBounds(latLngBounds(coordinates),{padding:[30,30],maxZoom:place&&!points.length?12:9,animate:false});
    for(const type of ['observed','forecast'] as const){
      const color=type==='observed'?'#097665':'#a74b19';
      const track=points.filter(point=>point.type===type).sort((a,b)=>Date.parse(a.validAt)-Date.parse(b.validAt));
      polyline(track.map(point=>[point.lat,point.lon]),{color,weight:4,dashArray:type==='forecast'?'7 6':undefined}).addTo(view);
      for(const point of track){
        const text=(type==='observed'?'Observed':'Official forecast')+' · '+mvt(point.validAt)+' · '+point.lat+'°, '+point.lon+'°'+(point.wind!=null?' · '+point.wind+' km/h':'');
        const el=document.createElement('span');el.textContent=text;
        circleMarker([point.lat,point.lon],{radius:6,color,fillOpacity:.85}).addTo(view).bindPopup(el).on('click',()=>setPicked(text));
      }
    }
    if(place){
      const el=document.createElement('span');el.textContent=place.name;
      circleMarker([place.lat,place.lon],{color:'#143249',radius:8,fillOpacity:.7}).addTo(view).bindPopup(el);
    }
    const resize=new ResizeObserver(()=>view.invalidateSize({animate:false}));
    resize.observe(host.current);
    return ()=>{resize.disconnect();view.remove();};
  },[points,place]);
  return <div><div className="track-map" role="region" aria-label="Geographic track map" ref={host}/>{tileError&&<p role="status">Some map tiles could not be loaded.</p>}<p role="status">{picked}</p><External url="https://www.openstreetmap.org/fixthemap">Report a basemap issue</External></div>;
}
