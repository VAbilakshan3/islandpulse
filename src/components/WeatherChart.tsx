import {Area,AreaChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
type Hour={time:string;temperature:string|number|null;chance:string|number|null};
export default function WeatherChart({rows}:{rows:Hour[]}) {
  return <div className="chart"><ResponsiveContainer width="100%" height={215}><AreaChart data={rows} margin={{top:10,right:16,left:-20,bottom:0}}><CartesianGrid stroke="var(--line)" vertical={false}/><XAxis tickFormatter={value=>value.slice(11)} interval="preserveStartEnd" dataKey="time" tick={{fontSize:12,fill:'var(--muted)'}}/><YAxis tick={{fontSize:12,fill:'var(--muted)'}} unit="°" domain={['dataMin - 1','dataMax + 1']}/><Tooltip labelFormatter={value=>String(value).replace('T',' ')+' MVT'}/><Area name="Temperature °C" dataKey="temperature" stroke="#16a990" fill="#46d7ba" fillOpacity={.25} isAnimationActive={false}/></AreaChart></ResponsiveContainer></div>;
}
