import baseline from './ga-weights.json' with { type: 'json' };
import {readFileSync} from 'node:fs';
const weights=process.env.LUDO_AI_MODEL?JSON.parse(readFileSync(process.env.LUDO_AI_MODEL,'utf8')):baseline;
if(!Array.isArray(weights.layers)||weights.layers.length!==2||weights.layers[0].length!==6||weights.layers[0].some(r=>r.length!==61||r.some(v=>!Number.isFinite(v)))||weights.layers[1].length!==4||weights.layers[1].some(r=>r.length!==7||r.some(v=>!Number.isFinite(v))))throw Error('Invalid Ludo AI model dimensions.');
import {COLORS,trackIndex,legalMoves} from '../game/engine.js';

// The reference network uses positions relative to the moving player.
const mod=n=>((n%52)+52)%52;
const stars=new Set([5,11,18,24,31,37,44,50]);
const home=p=>p>=51&&p!==99;
const start=p=>p>=0&&p<51&&p%13===0;
const globe=p=>p>=0&&p<51&&(p%13===0||p%13===8);
const star=(p,d)=>p>=0&&p!==99&&!home(p)&&stars.has(p+d);
const jump=p=>[5,18,31,44].includes(p)?6:[11,24,37,50].includes(p)?7:0;
function destination(p,d){
 const target=p+d;
 return star(p,d)?target+jump(target):target;
}

export function relativePositions(game){
 const current=game.players[game.turn];
 const color=COLORS.indexOf(current.color);
 const own=current.tokens.map(p=>p===56?99:p);
 const opponents=game.players.filter(p=>p.id!==current.id&&!p.forfeited).flatMap(p=>{
  const other=COLORS.indexOf(p.color);
  return p.tokens.map(v=>v<0?-1:v>50?99:mod(trackIndex(other,v)-color*13));
 });
 return {own,opponents};
}

// Boolean features follow the reference's 15 flags per pawn. Its star-jump
// projections are retained for the trained network's input representation.
export function features(game){
 const {own,opponents}=relativePositions(game),d=game.dice;
 const onEnemyStart=p=>p>0&&start(p);
 const canGlobe=(p,roll)=>{
  if(p<0||p===99||home(p)||p+roll>=51)return false;
  const target=p+roll;
  if(target%13===8)return true;
  const dest=destination(p,roll);
  return own.filter(v=>v===dest).length>=(roll===0?2:1);
 };
 const onGlobe=p=>p===0||canGlobe(p,0);
 const safeStar=p=>p===0||star(p,0);
 const quiet=(p,roll)=>{
  if(p<0||p===99||home(p))return false;
  const dest=destination(p,roll);
  for(let n=1;n<=5;n++)if(opponents.includes(mod(dest-n)))return false;
  return true;
 };
 const kill=(p,roll)=>{
  if(p<0||p===99||home(p))return false;
  const dest=destination(p,roll);
  return dest<51&&!globe(dest)&&opponents.filter(v=>v===dest).length===1;
 };
 const threatened=(p,roll)=>{
  if(p<0||p===99||home(p)||p+roll>50)return false;
  const dest=destination(p,roll);
  return !globe(dest)&&opponents.some(v=>v===dest);
 };
 return own.flatMap(p=>[
  kill(p,d),p+d===56||p+d===50,p+d>=51&&p<51,
  star(p,d),canGlobe(p,d),quiet(p,d),threatened(p,d),
  p===-1&&d===6,p>=0&&p!==99&&!home(p)&&p+d<51&&(p+d)%13===0,
  p!==99&&(p!==-1||d===6),onEnemyStart(p),home(p),quiet(p,0),onGlobe(p),safeStar(p)
 ].map(Number));
}

const sigmoid=x=>1/(1+Math.exp(-Math.max(-150,Math.min(150,x))));
export function evaluate(input,layers=weights.layers){
 if(input.length!==60)throw Error('Expected 60 inputs.');
 let values=input;
 for(const layer of layers){
  values=layer.map(row=>sigmoid(row[values.length]+values.reduce((s,v,i)=>s+v*row[i],0)));
 }
 return values;
}
export function chooseMove(game,layers=weights.layers){
 const legal=legalMoves(game);
 if(!legal.length)return null;
 const scores=evaluate(features(game),layers);
 return [...legal].sort((a,b)=>scores[b]-scores[a]||a-b)[0];
}
