import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,resolveRoll,legalMoves} from './engine.js';
import {chooseMove,features,evaluate,relativePositions} from '../ai/ann-player.js';

test('network produces four finite scores from sixty flags',()=>{
 const game=newGame([{id:'a'},{id:'b'}]);
 resolveRoll(game,'a',6);
 assert.equal(features(game).length,60);
 const scores=evaluate(features(game));
 assert.equal(scores.length,4);
 assert.ok(scores.every(Number.isFinite));
 assert.ok(legalMoves(game).includes(chooseMove(game)));
});

test('AI handles forced moves and empty legal lists',()=>{
 const game=newGame([{id:'a'},{id:'b'}]);
 assert.equal(chooseMove(game),null);
 resolveRoll(game,'a',6);
 assert.ok(legalMoves(game).includes(chooseMove(game)));
 assert.equal(relativePositions(game).own.length,4);
});
