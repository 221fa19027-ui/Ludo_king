import { randomInt, randomUUID } from 'node:crypto';
export const COLORS = ['red','green','yellow','blue'];
export const TRACK = [[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]];
export const HOME = [
 [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],
 [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],
 [[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]],
 [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]]
];
export const SAFE = new Set([0,8,13,21,26,34,39,47]);
export function newGame(players) {
 const colors=players.length===2?['red','yellow']:COLORS;
 return {id:randomUUID(),players:players.map((p,i)=>({id:p.id,color:colors[i],tokens:[-1,-1,-1,-1]})),turn:0,dice:null,status:'playing',rankings:[],startedAt:new Date().toISOString(),deadline:Date.now()+30000,winnerId:null,revision:0};
}
export function legalMoves(game) {
 if(game.status!=='playing'||game.dice===null)return [];
 return game.players[game.turn].tokens.flatMap((p,i)=> (p===-1 ? game.dice===6 : p+game.dice<=56 && p<56) ? [i] : []);
}
export function trackIndex(seat,progress){return (seat*13+progress)%52;}
export function position(seat,token,progress){
 if(progress<0){const origins=[[1.5,1.5],[1.5,10.5],[10.5,10.5],[10.5,1.5]];return [origins[seat][0]+Math.floor(token/2)*2,origins[seat][1]+token%2*2];}
 if(progress>=51)return HOME[seat][progress-51];
 return TRACK[trackIndex(seat,progress)];
}
function nextTurn(game,extra=false){
 if(!extra){
  do{game.turn=(game.turn+1)%game.players.length;}
  while(game.players[game.turn].forfeited||game.players[game.turn].tokens.every(p=>p===56));
 }
 game.dice=null;game.deadline=Date.now()+30000;game.revision++;
}
export function forfeit(game,playerId){
 if(game.status!=='playing')return false;
 const index=game.players.findIndex(p=>p.id===playerId);
 if(index<0)return false;
 const player=game.players[index];
 if(player.forfeited||player.tokens.every(v=>v===56))return false;
 player.forfeited=true;game.forfeits??=[];game.forfeits.unshift(playerId);
 const remaining=game.players.filter(p=>!p.forfeited&&!p.tokens.every(v=>v===56));
 if(remaining.length<=1){
  const finished=game.rankings||[];
  game.rankings=[...finished,...remaining.map(p=>p.id),...game.forfeits];
  game.winnerId??=game.rankings[0]||null;
  game.status='finished';game.dice=null;game.completedAt=new Date().toISOString();game.revision++;
 }else if(game.turn===index)nextTurn(game);
 else game.revision++;
 return true;
}
export function autoMoveToken(game){
 const legal=legalMoves(game);
 if(legal.length===1)return legal[0];
 if(!legal.length)return null;
 const tokens=game.players[game.turn].tokens;
 const position=tokens[legal[0]];
 return position>=0&&legal.every(i=>tokens[i]===position)?legal[0]:null;
}
export function roll(game,playerId){
 return resolveRoll(game,playerId,randomInt(1,7));
}
// Shared by the offline training simulator. Live rolls always call roll().
export function resolveRoll(game,playerId,value){
 if(game.status!=='playing'||game.players[game.turn].id!==playerId||game.dice!==null)throw Error('It is not time to roll.');
 if(!Number.isInteger(value)||value<1||value>6)throw Error('Invalid dice value.');
 game.dice=value;game.revision++;
 if(!legalMoves(game).length)nextTurn(game);
 else{
  const token=autoMoveToken(game);
  if(token!==null)move(game,playerId,token);
 }
 return value;
}
export function move(game,playerId,token){
 if(game.status!=='playing'||game.players[game.turn].id!==playerId||!legalMoves(game).includes(token))throw Error('Choose a legal token.');
 const seat=game.turn,p=game.players[seat],old=p.tokens[token],d=game.dice;
 p.tokens[token]=old===-1?0:old+d;
 const progress=p.tokens[token];let capture=false;
 if(progress<=50){const idx=trackIndex(COLORS.indexOf(p.color),progress);if(!SAFE.has(idx)){
  for(let n=1;n<game.players.length&&!capture;n++){
   const other=game.players[(seat+n)%game.players.length],color=COLORS.indexOf(other.color);
   const t=other.forfeited?-1:other.tokens.findIndex(v=>v>=0&&v<=50&&trackIndex(color,v)===idx);
   if(t!==-1){other.tokens[t]=-1;capture=true;}
  }
 }}
 if(capture)game.captureCount=(game.captureCount||0)+1;
 if(p.tokens.every(v=>v===56)){
  game.rankings??=[];game.rankings.push(playerId);game.winnerId??=playerId;
  const remaining=game.players.filter(x=>!x.forfeited&&!x.tokens.every(v=>v===56));
  if(remaining.length<=1){
   game.rankings.push(...remaining.map(x=>x.id),...(game.forfeits||[]));game.status='finished';
   game.completedAt=new Date().toISOString();game.dice=null;game.revision++;return;
  }
  nextTurn(game);return;
 }
 nextTurn(game,d===6||capture||progress===56);
}
export function timeout(game){if(game.status==='playing'&&Date.now()>=game.deadline){nextTurn(game);return true;}return false;}
