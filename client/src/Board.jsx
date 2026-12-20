import React,{useId,useEffect,useRef,useState} from 'react';
import geo from './board.json';

const palette=['#ef1826','#00a847','#ffda08','#23a9ed'];
const light=['#ff9b9b','#78efaa','#fff18a','#91dcff'];
const dark=['#a30d1c','#00652b','#b48100','#0872af'];
const yard=[[1,1],[1,10],[10,10],[10,1]];

export function tokenPosition(seat,token,p){
 if(p<0)return [yard[seat][0]+.5+Math.floor(token/2)*2,yard[seat][1]+.5+token%2*2];
 if(p>=51)return geo.home[seat][p-51];
 return geo.track[(seat*13+p)%52];
}

function MovingPawn({seat,token,progress,x,y,scale,active,onToken,children}){
 const [point,setPoint]=useState([x,y]);
 const previous=useRef({progress,x,y});
 useEffect(()=>{
  const old=previous.current;
  previous.current={progress,x,y};
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduced||old.progress===progress){setPoint([x,y]);return;}
  const points=[[old.x,old.y]];
  if(old.progress>=0&&progress>old.progress){
   for(let p=old.progress+1;p<progress;p++){
    const [r,c]=tokenPosition(seat,token,p);points.push([c*40+20,r*40+20]);
   }
  }else if(progress===-1&&old.progress>0&&old.progress<=50){
   for(let p=old.progress-1;p>=0;p--){
    const [r,c]=tokenPosition(seat,token,p);points.push([c*40+20,r*40+20]);
   }
  }
  points.push([x,y]);
  const segments=points.length-1;
  const stepDuration=progress===-1?Math.min(70,900/segments):260;
  const duration=segments*stepDuration;
  let frame,start;
  function tick(now){
   start??=now;
   const t=Math.min(1,(now-start)/duration),step=Math.min(segments-1,Math.floor(t*segments));
   const phase=t===1?1:Math.min(1,(t*segments-step)/0.82);
   const f=phase*phase*(3-2*phase);
   const a=points[step],b=points[step+1];
   const hop=progress===-1?0:Math.sin(Math.PI*f)*4;
   setPoint([a[0]+(b[0]-a[0])*f-hop,a[1]+(b[1]-a[1])*f]);
   if(t<1)frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
  return ()=>cancelAnimationFrame(frame);
 },[seat,token,progress,x,y]);
 return <g className={'board-token '+(active?'selectable':'')} style={{transition:'none'}} transform={'translate('+point[0]+' '+point[1]+') rotate(90) scale('+scale+')'}
  role={active?'button':undefined} tabIndex={active?0:undefined} aria-label={active?'Move token '+(token+1):undefined}
  onClick={active?()=>onToken(token):undefined} onKeyDown={active?e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onToken(token)}}:undefined}>
  {children}
 </g>;
}

export default function Board({game,onToken,legal=[],mine=false,decorative=false}){
 const uid=useId().replace(/[^a-zA-Z0-9_-]/g,'');
 const paint=name=>'url(#'+uid+name+')';
 const cells=new Map(geo.track.map((p,i)=>[p.join(','),i]));
 const home=new Map(geo.home.flatMap((lane,i)=>lane.map(p=>[p.join(','),i])));
 const starts=new Map([0,13,26,39].map((v,i)=>[v,i]));
 const occupied=new Map();
 const tokens=(game?.players||[]).filter(p=>!p.forfeited).flatMap(p=>p.tokens.map((v,t)=>({seat:geo.colors.indexOf(p.color),token:t,progress:v,xy:tokenPosition(geo.colors.indexOf(p.color),t,v)})));
 if(decorative)tokens.push(...[0,1,2,3].flatMap(s=>[0,1,2,3].map(t=>({seat:s,token:t,progress:-1,xy:tokenPosition(s,t,-1)}))));
 tokens.forEach(t=>{let k=t.xy.join(',');occupied.set(k,(occupied.get(k)||0)+1)});
 const seen=new Map();
 return <svg className="ludo-board" viewBox="-6 -6 612 612" role={decorative?'img':'group'} aria-label={decorative?'Ludo board illustration':'Ludo game board'}>
 <defs>
  <linearGradient id={uid+'wood'} x2=".8" y2="1"><stop stopColor="#f6d68b"/><stop offset=".22" stopColor="#ad6730"/><stop offset=".5" stopColor="#e2a65a"/><stop offset=".8" stopColor="#91501f"/><stop offset="1" stopColor="#5d321c"/></linearGradient>
  <linearGradient id={uid+'tile'} x2=".7" y2="1"><stop stopColor="#fffef1"/><stop offset=".65" stopColor="#f3e5c5"/><stop offset="1" stopColor="#dac397"/></linearGradient>
  <linearGradient id={uid+'ivory'} x2=".8" y2="1"><stop stopColor="#fffceb"/><stop offset="1" stopColor="#e6cf98"/></linearGradient>
  {palette.map((c,i)=><React.Fragment key={c}>
   <linearGradient id={uid+'enamel'+i} x2=".8" y2="1"><stop stopColor={light[i]}/><stop offset=".3" stopColor={c}/><stop offset="1" stopColor={dark[i]}/></linearGradient>
   <radialGradient id={uid+'head'+i} cx=".32" cy=".24" r=".8"><stop stopColor="#fff9df"/><stop offset=".16" stopColor={light[i]}/><stop offset=".48" stopColor={c}/><stop offset="1" stopColor={dark[i]}/></radialGradient>
   <linearGradient id={uid+'pawn'+i} x1="0" y1="0" x2="1" y2=".12">
    <stop stopColor={dark[i]}/><stop offset=".2" stopColor={c}/>
    <stop offset=".39" stopColor={light[i]}/><stop offset=".57" stopColor={c}/>
    <stop offset=".83" stopColor={c}/><stop offset="1" stopColor={dark[i]}/>
   </linearGradient>
   <radialGradient id={uid+'gloss'+i} cx=".32" cy=".24" r=".75">
    <stop stopColor={light[i]}/><stop offset=".38" stopColor={c}/>
    <stop offset=".8" stopColor={c}/><stop offset="1" stopColor={dark[i]}/>
   </radialGradient>
  </React.Fragment>)}
  <filter id={uid+'shadow'} x="-45%" y="-40%" width="190%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
 </defs>
 <g transform="rotate(-90 300 300)">
 <rect x="-4" y="-4" width="608" height="608" rx="3" fill="#f9fafb" stroke="#243449" strokeWidth="2"/>
 {yard.map(([r,c],i)=>{const x=c===10?360:0,y=r===10?360:0;return <g key={i}>
  <rect x={x} y={y} width="240" height="240" fill={palette[i]} stroke="#263344" strokeWidth="1.5"/>
  <rect x={x+40} y={y+40} width="160" height="160" fill="#fff" stroke="#263344" strokeWidth="1.5"/>
  {[0,1,2,3].map(t=>{let [a,b]=tokenPosition(i,t,-1);return <circle key={t} cx={b*40+20} cy={a*40+20} r="22" fill={palette[i]} stroke="#263344" strokeWidth="1.2"/>})}
 </g>})}
 {Array.from({length:225},(_,i)=>{let r=Math.floor(i/15),c=i%15,k=r+','+c,idx=cells.get(k),h=home.get(k);if(idx===undefined&&h===undefined)return null;
  let start=starts.get(idx),col=h!==undefined?h:start,fill=col!==undefined?palette[col]:'#fff';
  return <g key={i}>
   <rect x={c*40} y={r*40} width="40" height="40" fill={fill} stroke="#263344" strokeWidth="1.3"/>
   {start!==undefined ? <path d="M-12 0 H11 M4 -7 L11 0 L4 7" transform={'translate('+(c*40+20)+' '+(r*40+20)+') rotate('+start*90+')'} fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
    : geo.safe.includes(idx)&&<path d="M0 -13 L4 -4 L13 -4 L6 3 L8 12 L0 7 L-8 12 L-6 3 L-13 -4 L-4 -4 Z" transform={'translate('+(c*40+20)+' '+(r*40+20)+')'} fill="none" stroke="#263344" strokeWidth="1.5"/>}
  </g>
 })}
 <g stroke="#263344" strokeWidth="1.5">
  <path d="M240 240 L360 240 L300 300 Z" fill={palette[1]}/>
  <path d="M360 240 L360 360 L300 300 Z" fill={palette[2]}/>
  <path d="M360 360 L240 360 L300 300 Z" fill={palette[3]}/>
  <path d="M240 360 L240 240 L300 300 Z" fill={palette[0]}/>
 </g>
 {tokens.map(({seat,token,xy,progress})=>{let k=xy.join(','),n=seen.get(k)||0;seen.set(k,n+1);let count=occupied.get(k);
  const cols=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/cols),row=Math.floor(n/cols);
  const inRow=Math.min(cols,count-row*cols);
  const sx=(n%cols-(inRow-1)/2)*(40/cols),sy=(row-(rows-1)/2)*(40/rows);
  const scale=count===1?1:Math.min(1,1.35/cols,1.1/rows);
  // The board is rotated 90 degrees, so convert screen offsets to board coordinates.
  let x=xy[1]*40+20-sy,y=xy[0]*40+20+sx;
  let active=mine&&legal.includes(token)&&game?.players[game.turn]?.color===geo.colors[seat];
  return <MovingPawn key={seat+'-'+token} seat={seat} token={token} progress={progress} x={x} y={y} scale={scale} active={active} onToken={onToken}>
   {active&&<circle r="20" fill="#fff4a2" opacity=".8" stroke="#ffdb48" strokeWidth="2"/>}
   <ellipse cy="14" rx="13" ry="5" fill="#382315" opacity=".42" filter={paint('shadow')}/>
   <path d="M-11 12 C-10 4 -7 -1 -5 -5 C-10 -10 -8 -18 0 -18 C8 -18 10 -10 5 -5 C7 -1 10 4 11 12 Q10 16 0 16 Q-10 16 -11 12Z"
    fill={paint('pawn'+seat)} stroke={dark[seat]} strokeWidth=".65"/>
   <ellipse cy="-11" rx="7.6" ry="7.2" fill={paint('gloss'+seat)}/>
   <path d="M-5 -3 Q-8 4 -8 10 Q-6 5 -3 -2Z" fill={light[seat]} opacity=".46"/>
   <path d="M-9 12 Q0 15 9 12" fill="none" stroke={light[seat]} strokeOpacity=".55" strokeWidth="1"/>
   <ellipse cx="-2.8" cy="-14" rx="2.5" ry="1.4" fill="#fff" opacity=".38"/>
  </MovingPawn>
 })}
 </g>
 </svg>;
}
export function BrandMark(){return <svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#6245dc"/><path d="M8 19a6 6 0 0 1 6-6h5v6z" fill="#ff7773"/><path d="M21 8h5a6 6 0 0 1 6 6v5H21z" fill="#6bd9a5"/><path d="M8 21h11v11h-5a6 6 0 0 1-6-6z" fill="#71adff"/><path d="M21 21h11v5a6 6 0 0 1-6 6h-5z" fill="#ffcd57"/></svg>}
