import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import {createServer} from 'node:http';
import {randomUUID,randomInt} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {Server} from 'socket.io';
import {Player,Room,History,Chat} from './models.js';
import {newGame,roll,move,timeout,forfeit} from './game/engine.js';
import {chooseMove} from './ai/ann-player.js';
const uri=process.env.MONGODB_URI;
if(!uri)throw Error('Set MONGODB_URI in server/.env');
await mongoose.connect(uri);
await Promise.all([Player.init(),Room.init(),History.init()]);
const bootTime=Date.now();
const app=express(),http=createServer(app),io=new Server(http);
app.use(express.json({limit:'16kb'}));
const avatars=['fox','owl','panda','tiger','rabbit','bear','cat','frog'];
const cleanName=v=>typeof v==='string'&&v.trim().length>=2&&v.trim().length<=20;
const profile=p=>({id:p.guestId,username:p.username,avatar:p.avatar});
async function stats(id){
 const matches=await History.find({'players.id':id,status:'completed'}).lean();
 const wins=matches.filter(g=>g.winnerId===id).length;
 return {gamesPlayed:matches.length,wins,losses:matches.length-wins,points:wins*10,winPercentage:matches.length?Math.round(wins/matches.length*100):0};
}
app.post('/api/guest/login',async(req,res)=>{try{
 const {guestId,username,avatar}=req.body;
 if(guestId){const p=await Player.findOne({guestId});if(p)return res.json(profile(p));}
 if(!cleanName(username)||!avatars.includes(avatar))return res.status(400).json({error:'Choose a name of 2–20 characters and an avatar.'});
 const p=await Player.create({guestId:randomUUID(),username:username.trim(),avatar});res.status(201).json(profile(p));
}catch{res.status(500).json({error:'Unable to create guest.'});}});
app.get('/api/health',(_q,res)=>res.json({status:'ok'}));
app.get('/api/players/:id',async(req,res)=>{try{const p=await Player.findOne({guestId:req.params.id});if(!p)return res.sendStatus(404);res.json({...profile(p),...await stats(p.guestId)});}catch{res.sendStatus(500);}});
app.put('/api/players/:id',async(req,res)=>{try{if(!cleanName(req.body.username)||!avatars.includes(req.body.avatar))return res.status(400).json({error:'Invalid profile.'});const p=await Player.findOneAndUpdate({guestId:req.params.id},{username:req.body.username.trim(),avatar:req.body.avatar},{new:true});if(!p)return res.sendStatus(404);res.json(profile(p));}catch{res.sendStatus(500);}});
app.get('/api/players/:id/history',async(req,res)=>{try{res.json(await History.find({'players.id':req.params.id}).sort({completedAt:-1}).limit(50).lean());}catch{res.sendStatus(500);}});
app.get('/api/leaderboard',async(req,res)=>{try{
 const filter={status:'completed'};if(req.query.period==='week')filter.completedAt={$gte:new Date(Date.now()-7*86400000)};
 const games=await History.find(filter).lean(),rows=new Map();
 for(const g of games)for(const p of g.players){let r=rows.get(p.id)||{...p,gamesPlayed:0,wins:0};r.gamesPlayed++;if(g.winnerId===p.id)r.wins++;rows.set(p.id,r);}
 res.json([...rows.values()].map(r=>({...r,points:r.wins*10,winPercentage:Math.round(r.wins/r.gamesPlayed*100)})).sort((a,b)=>b.points-a.points||b.winPercentage-a.winPercentage||a.username.localeCompare(b.username)).slice(0,100));
}catch{res.sendStatus(500);}});
app.get('/api/games/:id',async(req,res)=>{try{const g=await History.findOne({gameId:req.params.id}).lean();if(!g)return res.sendStatus(404);res.json(g);}catch{res.sendStatus(500);}});
let chain=Promise.resolve();
function serial(fn){const result=chain.then(fn);chain=result.catch(()=>{});return result;}
const sockets=new Map();
const guests=new Map();
function presence(){io.emit("club:presence",{count:new Set(guests.values()).size});}
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function code(){return Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('');}
function publicRoom(r){return {code:r.code,hostId:r.hostId,players:r.players,status:r.status,game:r.game,rematch:r.rematch};}
function broadcast(r){io.to(r.code).emit('room:update',publicRoom(r));}
function captureCount(r){return r.game?.captureCount||0;}
function notifyCapture(r,previous){if(captureCount(r)>previous)io.to(r.code).emit('game:capture');}
async function save(r){r.markModified('players');r.markModified('game');await r.save();broadcast(r);}
async function finish(r){
 const g=r.game;r.status='finished';
 const players=g.players.map(p=>({...r.players.find(x=>x.id===p.id),id:p.id}));
 const byProgress=[...g.players].sort((a,b)=>b.tokens.reduce((s,v)=>s+Math.max(0,v),0)-a.tokens.reduce((s,v)=>s+Math.max(0,v),0)).map(p=>p.id);
 const ranking=[...new Set([...(g.rankings||[]),...(g.winnerId?[g.winnerId]:[]),...byProgress])];
 g.rankings=ranking;
 await History.updateOne({gameId:g.id},{$setOnInsert:{gameId:g.id,roomCode:r.code,players,winnerId:g.winnerId,rankings:ranking,startedAt:g.startedAt,completedAt:g.completedAt,duration:Math.round((Date.now()-Date.parse(g.startedAt))/1000),status:g.winnerId?(g.practice?'practice':'completed'):'abandoned'}},{upsert:true});
 r.rematch=[];r.expiresAt=new Date(Date.now()+86400000);
}
async function findRoom(c){if(typeof c!=='string'||!/^[A-Z0-9]{6}$/.test(c))throw Error('Enter a valid six-character code.');const r=await Room.findOne({code:c});if(!r||r.expiresAt<Date.now())throw Error('Room not found or expired.');return r;}
function start(r){r.game={...newGame(r.players),practice:r.players.some(p=>p.bot)};r.status='playing';r.rematch=[];r.expiresAt=new Date(Date.now()+7*86400000);}
io.on('connection',socket=>{
 socket.emit('club:presence',{count:new Set(guests.values()).size});
 let player=null,roomCode=null,lastChat=0;
 async function bind(id){const p=await Player.findOne({guestId:id});if(!p)throw Error('Guest session expired.');player=profile(p);return player;}
 function requirePlayer(){if(!player)throw Error('Sign in as a guest first.');}
 async function attach(r){if(roomCode&&roomCode!==r.code)throw Error('Leave your current room first.');roomCode=r.code;socket.join(r.code);sockets.set(socket.id,{id:player.id,code:r.code});}
 function on(event,fn){socket.on(event,(data,ack)=>{if(typeof data==='function'){ack=data;data={};}if(typeof ack!=='function')return;serial(async()=>{try{const value=await fn(data||{});ack({ok:true,data:value});}catch(e){ack({ok:false,error:e.message||'Unable to complete action.'});}});});}
 on('guest:attach',async d=>{const p=await bind(d.id);guests.set(socket.id,p.id);presence();return p;});
 on('room:create',async()=>{requirePlayer();if(roomCode)throw Error('Leave your current room first.');
 let c;do{c=code();}while(await Room.exists({code:c}));
 const r=await Room.create({code:c,hostId:player.id,players:[{...player,connected:true}],status:'waiting',rematch:[],expiresAt:new Date(Date.now()+86400000)});
 await attach(r);broadcast(r);return publicRoom(r);
 });
 on('room:practice',async d=>{
  requirePlayer();if(roomCode)throw Error('Leave your current room first.');
  if(![1,2,3].includes(d.opponents))throw Error('Choose one to three AI opponents.');
  let c;do{c=code();}while(await Room.exists({code:c}));
  const bots=Array.from({length:d.opponents},(_,i)=>({id:'bot:'+randomUUID(),username:'ANN Bot '+(i+1),avatar:'owl',bot:true,connected:true}));
  const r=await Room.create({code:c,hostId:player.id,players:[{...player,connected:true},...bots],status:'waiting',rematch:[],expiresAt:new Date(Date.now()+86400000)});
  start(r);await attach(r);await save(r);return publicRoom(r);
 });
 on('room:inspect',async d=>{const r=await findRoom(d.code);return {code:r.code,status:r.status,players:r.players.map(p=>({username:p.username,avatar:p.avatar})),available:4-r.players.length};});
 on('room:join',async d=>{requirePlayer();const r=await findRoom(d.code);if(roomCode&&roomCode!==r.code)throw Error('Leave your current room first.');
 let seat=r.players.find(p=>p.id===player.id);
 if(!seat){if(r.status!=='waiting'||r.players.length>=4)throw Error('This room is full or has started.');r.players.push({...player,connected:true});}
 else {if(seat.left)throw Error('You have left this match.');seat.connected=true;delete seat.disconnectedAt;}
 await attach(r);await save(r);
 const messages=await Chat.find({roomCode:r.code}).sort({createdAt:-1}).limit(50).lean();
 return {room:publicRoom(r),messages:messages.reverse()};
 });
 async function current(){requirePlayer();if(!roomCode)throw Error('Join a room first.');const r=await findRoom(roomCode);if(!r.players.some(p=>p.id===player.id&&!p.left))throw Error('You have left this room.');return r;}
 on('room:leave',async()=>{const r=await current();
 if(r.status==='playing'){
  const seat=r.players.find(p=>p.id===player.id);seat.left=true;seat.connected=false;delete seat.disconnectedAt;
  if(r.game.practice){r.game.status='finished';r.game.dice=null;r.game.winnerId=null;r.game.completedAt=new Date().toISOString();r.game.revision++;}
  else forfeit(r.game,player.id);
  if(r.hostId===player.id)r.hostId=r.players.find(p=>!p.left)?.id||null;
  if(r.game.status==='finished')await finish(r);
  for(const [id,s] of sockets){if(s.id===player.id&&s.code===r.code){io.sockets.sockets.get(id)?.leave(r.code);sockets.delete(id);}}
  roomCode=null;await save(r);return true;
 }
 r.players=r.players.filter(p=>p.id!==player.id);r.rematch=r.rematch.filter(id=>id!==player.id);
 if(!r.players.length){await r.deleteOne();}else{if(r.hostId===player.id)r.hostId=r.players[0].id;await save(r);}
 socket.leave(r.code);sockets.delete(socket.id);roomCode=null;return true;
 });
 on('game:start',async()=>{const r=await current();if(r.hostId!==player.id||r.status!=='waiting'||r.players.length<2||r.players.some(p=>!p.connected))throw Error('The host can start when 2–4 players are connected.');start(r);await save(r);return publicRoom(r);});
 on('game:rollDice',async()=>{const r=await current();if(r.status!=='playing')throw Error('Game is not active.');const previous=captureCount(r),value=roll(r.game,player.id);if(r.game.status==='finished')await finish(r);await save(r);io.to(r.code).emit('game:diceResult',{value});notifyCapture(r,previous);return value;});
 on('game:moveToken',async d=>{const r=await current();if(r.status!=='playing')throw Error('Game is not active.');const previous=captureCount(r);move(r.game,player.id,d.token);if(r.game.status==='finished')await finish(r);await save(r);notifyCapture(r,previous);return publicRoom(r);});
 on('game:rematch',async d=>{const r=await current();if(r.status!=='finished')throw Error('Finish the match first.');
 if(d.accept){if(!r.rematch.includes(player.id))r.rematch.push(player.id);}else r.rematch=r.rematch.filter(x=>x!==player.id);
 const eligible=r.players.filter(p=>!p.left);
 if(eligible.length>=2&&eligible.every(p=>p.connected&&(p.bot||r.rematch.includes(p.id)))){r.players=eligible;start(r);}
 await save(r);return publicRoom(r);
 });
 on('chat:message',async d=>{const r=await current();const msg=typeof d.message==='string'?d.message.trim():'';
 if(!msg||msg.length>300||Date.now()-lastChat<1000)throw Error('Use 1–300 characters and wait between messages.');
 lastChat=Date.now();const m=await Chat.create({roomCode:r.code,senderId:player.id,username:player.username,avatar:player.avatar,message:msg});io.to(r.code).emit('chat:message',m.toObject());return true;
 });
 socket.on('disconnect',()=>{guests.delete(socket.id);presence();serial(async()=>{const s=sockets.get(socket.id);sockets.delete(socket.id);if(!s||[...sockets.values()].some(x=>x.id===s.id&&x.code===s.code))return;
 const r=await Room.findOne({code:s.code});if(!r)return;const p=r.players.find(x=>x.id===s.id);if(p){p.connected=false;p.disconnectedAt=Date.now();await save(r);}
 }).catch(()=>{});});
});
setInterval(()=>serial(async()=>{
 const rooms=await Room.find({status:'playing'});
 for(const r of rooms){
  let changed=false,diceValue=null;
  const previous=captureCount(r);
  const current=r.game?.players[r.game.turn];
  const absent=r.players.filter(p=>{if(p.bot)return false;const live=[...sockets.values()].some(s=>s.id===p.id&&s.code===r.code);return !live&&((!p.connected&&p.disconnectedAt&&Date.now()-p.disconnectedAt>120000)||Date.now()-bootTime>120000&&p.connected);});
  if(absent.length&&r.game.practice){
   for(const p of absent){p.left=true;p.connected=false;delete p.disconnectedAt;}
   r.game.status='finished';r.game.winnerId=null;r.game.dice=null;r.game.completedAt=new Date().toISOString();
   await finish(r);changed=true;
  }else if(absent.length){
   const absentIds=new Set(absent.map(p=>p.id));
   const active=r.game.players.filter(p=>!p.forfeited&&!p.tokens.every(v=>v===56));
   const allAbsent=active.length>0&&active.every(p=>absentIds.has(p.id));
   for(const p of absent){p.left=true;p.connected=false;delete p.disconnectedAt;if(!allAbsent)forfeit(r.game,p.id);}
   if(allAbsent){
    for(const p of active)p.forfeited=true;
    r.game.forfeits=[...active.map(p=>p.id),...(r.game.forfeits||[])];
    r.game.rankings=[...(r.game.rankings||[]),...r.game.forfeits];
    r.game.status='finished';r.game.dice=null;r.game.completedAt=new Date().toISOString();r.game.revision++;
   }
   if(absent.some(p=>p.id===r.hostId))r.hostId=r.players.find(p=>!p.left)?.id||null;
   if(r.game.status==='finished')await finish(r);changed=true;
  }
  else if(r.game?.practice&&r.players.some(p=>p.id===current?.id&&p.bot)){
   if(r.game.dice===null)diceValue=roll(r.game,current.id);
   else{const token=chooseMove(r.game);if(token!==null)move(r.game,current.id,token);}
   if(r.game.status==='finished')await finish(r);
   changed=true;
  }else if(timeout(r.game))changed=true;
  if(changed){await save(r);if(diceValue!==null)io.to(r.code).emit('game:diceResult',{value:diceValue});notifyCapture(r,previous);}
 }
}).catch(()=>{}),1000).unref();
const clientDir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../client/dist');
app.use(express.static(clientDir));
app.get('*',(_req,res)=>res.sendFile(path.join(clientDir,'index.html')));
http.listen(process.env.PORT||3001,()=>console.log('Ludo server listening'));
