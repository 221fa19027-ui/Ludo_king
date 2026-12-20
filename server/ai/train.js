import {writeFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {randomUUID} from 'node:crypto';
import base from './ga-weights.json' with {type:'json'};
import {newGame,resolveRoll,move,legalMoves} from '../game/engine.js';
import {chooseMove} from './ann-player.js';

const {values}=parseArgs({options:{
 generations:{type:'string',default:'5'},population:{type:'string',default:'12'},
 games:{type:'string',default:'8'},output:{type:'string'}
}});
function integer(name,min,max){
 const n=Number(values[name]);
 if(!Number.isInteger(n)||n<min||n>max)throw Error(name+' must be '+min+'–'+max);
 return n;
}
const generations=integer('generations',1,1000),population=integer('population',4,200),games=integer('games',1,1000);
const widths=[base.layers[0].length,base.layers[0][0].length];
const flatten=layers=>layers.flat(2);
function unflatten(weights){
 const [hidden,width]=widths;
 return [Array.from({length:hidden},(_,i)=>weights.slice(i*width,(i+1)*width)),
  Array.from({length:4},(_,i)=>weights.slice(hidden*width+i*(hidden+1),hidden*width+(i+1)*(hidden+1)))];
}
function normal(){
 return Math.sqrt(-2*Math.log(Math.max(Number.MIN_VALUE,Math.random())))*Math.cos(2*Math.PI*Math.random());
}
function mutate(w){return w.map(v=>Math.random()<0.45?v+normal()*2:v);}
function crossover(a,b){
 if(Math.random()>=0.85)return [a.slice(),b.slice()];
 const x=Math.floor(Math.random()*a.length),y=Math.floor(Math.random()*a.length);
 const lo=Math.min(x,y),hi=Math.max(x,y);
 return [[...a.slice(0,lo),...b.slice(lo,hi),...a.slice(hi)],
         [...b.slice(0,lo),...a.slice(lo,hi),...b.slice(hi)]];
}
function play(layers){
 const g=newGame(['candidate','a','b','c'].map(id=>({id})));
 for(let step=0;step<2500&&!g.winnerId&&g.status==='playing';step++){
  const id=g.players[g.turn].id;
  if(g.dice===null)resolveRoll(g,id,1+Math.floor(Math.random()*6));
  else{
   const legal=legalMoves(g);
   if(!legal.length)throw Error('Unexpected empty move list.');
   const token=id==='candidate'?chooseMove(g,layers):legal[Math.floor(Math.random()*legal.length)];
   move(g,id,token);
  }
 }
 const progress=p=>p.tokens.reduce((s,v)=>s+(v===56?70:v<0?-10:v),0);
 return {win:g.winnerId==='candidate'?1:0,progress:(progress(g.players[0])-g.players.slice(1).reduce((s,p)=>s+progress(p),0)/3)/4};
}
function evaluateGenome(w){
 const layers=unflatten(w);let score=0;
 for(let i=0;i<games;i++){const r=play(layers);score+=r.win+r.progress*0.0001;}
 return Math.max(0.000001,score/games+0.01);
}
let pool=Array.from({length:population},(_,i)=>i?mutate(flatten(base.layers)):flatten(base.layers));
let best=null;
for(let generation=1;generation<=generations;generation++){
 const ranked=pool.map(w=>({w,fitness:evaluateGenome(w)})).sort((a,b)=>b.fitness-a.fitness);
 if(!best||ranked[0].fitness>best.fitness)best=ranked[0];
 console.log('Generation '+generation+' best fitness '+ranked[0].fitness.toFixed(4));
 const total=ranked.reduce((s,r)=>s+r.fitness,0);
 function parent(){
  let n=Math.random()*total;
  for(const r of ranked){n-=r.fitness;if(n<=0)return r.w;}
  return ranked.at(-1).w;
 }
 const next=ranked.slice(0,2).map(r=>r.w.slice());
 while(next.length<population)for(const child of crossover(parent(),parent())){
  if(next.length<population)next.push(mutate(child));
 }
 pool=next;
}
const output=values.output||new URL('./trained-'+randomUUID()+'.json',import.meta.url);
await writeFile(output,JSON.stringify({source:'Local genetic training',fitness:best.fitness,layers:unflatten(best.w)},null,2),{flag:'wx'});
console.log('Saved model:',String(output));
