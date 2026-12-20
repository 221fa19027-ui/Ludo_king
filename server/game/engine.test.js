import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,legalMoves,move,position,TRACK,SAFE,autoMoveToken,forfeit} from './engine.js';
test('board has a unique track and four finish lanes',()=>{assert.equal(TRACK.length,52);assert.equal(new Set(TRACK.map(String)).size,52);assert.deepEqual(position(0,0,51),[7,1]);assert.equal(SAFE.size,8);});
test('six exits yard and exact finish wins',()=>{const g=newGame([{id:'a'},{id:'b'}]);g.dice=6;assert.deepEqual(legalMoves(g),[0,1,2,3]);move(g,'a',0);assert.equal(g.players[0].tokens[0],0);assert.equal(g.turn,0);g.players[0].tokens=[56,56,56,55];g.dice=1;move(g,'a',3);assert.equal(g.winnerId,'a');});
test('cannot overshoot or move on another turn',()=>{const g=newGame([{id:'a'},{id:'b'}]);g.players[0].tokens=[55,-1,-1,-1];g.dice=2;assert.deepEqual(legalMoves(g),[]);assert.throws(()=>move(g,'b',0));});

test('captures on ordinary squares and protects safe squares',()=>{
 const g=newGame([{id:'a'},{id:'b'}]);
 g.players[0].tokens[0]=1;g.players[1].tokens[0]=28;g.dice=1;
 move(g,'a',0);assert.equal(g.players[1].tokens[0],-1);assert.equal(g.turn,0);
 const safe=newGame([{id:'a'},{id:'b'}]);
 safe.players[0].tokens[0]=7;safe.players[1].tokens[0]=34;safe.dice=1;
 move(safe,'a',0);assert.equal(safe.players[1].tokens[0],34);assert.equal(safe.turn,1);
});
test('four seats have distinct yards and home lanes',()=>{
 const g=newGame(['a','b','c','d'].map(id=>({id})));
 assert.equal(g.players.length,4);
 for(let seat=0;seat<4;seat++){
  assert.equal(new Set([0,1,2,3].map(t=>String(position(seat,t,-1)))).size,4);
  assert.equal(new Set([51,52,53,54,55,56].map(p=>String(position(seat,0,p)))).size,6);
 }
});

test('two players use opposite colors and auto-move only unambiguous choices',()=>{
 const g=newGame([{id:'a'},{id:'b'}]);
 assert.deepEqual(g.players.map(p=>p.color),['red','yellow']);
 g.dice=6;assert.equal(autoMoveToken(g),null);
 g.players[0].tokens=[4,4,-1,-1];g.dice=2;assert.equal(autoMoveToken(g),0);
 g.players[0].tokens=[4,5,-1,-1];assert.equal(autoMoveToken(g),null);
 g.players[0].tokens=[4,-1,-1,-1];assert.equal(autoMoveToken(g),0);
});
test('finished players are skipped and places are recorded',()=>{
 const g=newGame(['a','b','c','d'].map(id=>({id})));
 g.players[0].tokens=[56,56,56,55];g.dice=1;move(g,'a',3);
 assert.equal(g.status,'playing');assert.equal(g.winnerId,'a');assert.equal(g.turn,1);
 g.players[1].tokens=[56,56,56,55];g.dice=1;move(g,'b',3);
 assert.equal(g.turn,2);assert.deepEqual(g.rankings,['a','b']);
 g.players[2].tokens=[56,56,56,55];g.dice=1;move(g,'c',3);
 assert.equal(g.status,'finished');assert.deepEqual(g.rankings,['a','b','c','d']);
});

test('leaving forfeits a place and skips the player',()=>{
 const g=newGame(['a','b','c','d'].map(id=>({id})));
 assert.equal(forfeit(g,'a'),true);assert.equal(g.turn,1);assert.equal(g.status,'playing');
 assert.equal(forfeit(g,'c'),true);assert.equal(g.turn,1);
 assert.equal(forfeit(g,'d'),true);assert.equal(g.status,'finished');
 assert.equal(g.winnerId,'b');assert.deepEqual(g.rankings,['b','d','c','a']);
});
test('two-player forfeit awards the remaining player',()=>{
 const g=newGame([{id:'a'},{id:'b'}]);forfeit(g,'b');
 assert.equal(g.status,'finished');assert.deepEqual(g.rankings,['a','b']);
});

test('yard pawns are centered in their home squares',()=>{
 assert.deepEqual(position(0,0,-1),[1.5,1.5]);
 assert.deepEqual(position(0,3,-1),[3.5,3.5]);
 assert.deepEqual(position(2,0,-1),[10.5,10.5]);
 assert.deepEqual(position(2,3,-1),[12.5,12.5]);
});

test('captures increment the sound event counter only on a capture',()=>{
 const game=newGame([{id:'a'},{id:'b'}]);
 game.players[0].tokens[0]=1;game.players[1].tokens[0]=28;game.dice=1;
 move(game,'a',0);assert.equal(game.captureCount,1);assert.equal(game.players[1].tokens[0],-1);
 game.dice=1;move(game,'a',0);assert.equal(game.captureCount,1);
});
