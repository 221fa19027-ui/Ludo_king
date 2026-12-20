import assert from 'node:assert/strict';
import {io} from 'socket.io-client';
const url=process.env.TEST_URL;
if(!url)throw Error('Set TEST_URL to an isolated test server.');
const sockets=[];
const emit=(s,event,data={})=>new Promise((resolve,reject)=>s.timeout(8000).emit(event,data,(err,r)=>err?reject(err):r?.ok?resolve(r.data):reject(Error(r?.error||'Action failed'))));
const connect=()=>new Promise((resolve,reject)=>{const s=io(url,{forceNew:true,transports:['websocket'],reconnection:false});sockets.push(s);s.once('connect',()=>resolve(s));s.once('connect_error',reject);});
try{
 for(const count of [2,4]){
  const players=[],clients=[];
  for(let i=0;i<count;i++){
   const res=await fetch(url+'/api/guest/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'Test '+i,avatar:'fox'})});
   assert.equal(res.status,201);const p=await res.json();players.push(p);
   const s=await connect();await emit(s,'guest:attach',{id:p.id});clients.push(s);
  }
  const room=await emit(clients[0],'room:create');
  for(let i=1;i<count;i++)await emit(clients[i],'room:join',{code:room.code});
  const started=await emit(clients[0],'game:start');assert.equal(started.game.players.length,count);
  const chat=new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('Chat timeout')),8000);clients[1].once('chat:message',m=>{clearTimeout(t);resolve(m)});});
  await emit(clients[0],'chat:message',{message:'Hello from the test room'});assert.equal((await chat).message,'Hello from the test room');
  const value=await emit(clients[0],'game:rollDice');assert.ok(value>=1&&value<=6);
  clients[1].disconnect();const restored=await connect();await emit(restored,'guest:attach',{id:players[1].id});
  const joined=await emit(restored,'room:join',{code:room.code});assert.equal(joined.room.game.id,started.game.id);assert.equal(joined.room.players.length,count);
  for(const s of sockets)s.disconnect();
  console.log(count+'-player room passed');
 }
}finally{for(const s of sockets)s.disconnect();}
