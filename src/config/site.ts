export const defaultTheme = {name:'IslandPulse',tagline:'Stay Connected. Stay Informed. Stay Safe.',accent:'#49dfc3',primary:'#082b40',background:'#edf5f7',radius:22,contact:'',logo:'',footer:'Independent community information for the Maldives.'};
export type Theme = typeof defaultTheme;
export const defaultNav = [
  {to:'/',label:'Home',key:'home',mobile:true},{to:'/my-island',label:'My Island',key:'myIsland',mobile:true},
  {to:'/weather',label:'Weather',key:'weather',mobile:true},{to:'/storm-centre',label:'Storm Centre',key:'storm',mobile:false},{to:'/cyclone',label:'Cyclone Tracker',key:'cyclone',mobile:false},
  {to:'/map',label:'Live Map',key:'map',mobile:true},{to:'/report',label:'Report an Update',key:'report',mobile:true},
  {to:'/analytics',label:'Community Analytics',key:'analytics',mobile:false},{to:'/explorer',label:'Island Explorer',key:'explorer',mobile:false},
];
export type NavItem = typeof defaultNav[number];
export type Block={id:string;type:string;label:string;visible:boolean;text?:string;url?:string;alt?:string;align?:'start'|'center'|'end';background?:string;color?:string;spacing?:number;radius?:number};
export type Home={headline:string;summary:string;showHero?:boolean;showForecast?:boolean;blocks:Block[]};
export const defaultHome:Home = {headline:'Your Island. Your Updates. Your Pulse.',summary:'Local weather, official advisories and community updates for the Maldives. Find what matters to your island, wherever you are.',blocks:[
  {id:'tools',type:'tools',label:'Island services',visible:true},
  {id:'announcements',type:'announcements',label:'Announcements',visible:true},
  {id:'observations',type:'observations',label:'Community observations',visible:true},
]};
export const defaultWeather = {refreshSeconds:600, staleMinutes:90, marine:true, days:7};

