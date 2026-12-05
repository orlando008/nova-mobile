import test from 'node:test';
import assert from 'node:assert/strict';
import { FULL, count, createGame, createRoll, marks, recordRoll, resolve, rivalShot, scores, stepRoll } from '../carts/tinsel-tenpin/code.js';

function knock(g, n) {
  let mask = g.racks[g.turn];
  assert.ok(count(mask) >= n);
  for (let i = 0; i < n; i++) mask &= mask - 1;
  return recordRoll(g, mask);
}
function solo(rolls) {
  const g = createGame();
  for (const n of rolls) {
    assert.equal(g.done, false);
    knock(g, n);
  }
  return g;
}
test('ten-frame totals include the correct bonus rolls', () => {
  for (const [rolls, score] of [
    [Array(12).fill(10), 300],
    [Array(21).fill(5), 150],
    [Array.from({length:20}, (_, i) => i % 2 ? 0 : 9), 90],
    [Array(20).fill(0), 0],
    [[1,4,4,5,6,4,5,5,10,0,1,7,3,6,4,10,2,8,6], 133],
  ]) {
    const g = solo(rolls);
    assert.ok(g.done);
    assert.equal(scores(g.frames[0]).at(-1), score);
  }
  assert.deepEqual(scores([[10],[10],[4]], 3), [24,null,null]);
  assert.deepEqual(scores([[7,3],[5]], 3), [15,null,null]);
});
test('last-frame rack and notation distinguish a bonus strike from a spare', () => {
  for (const [last, expected] of [
    [[10,0,10], ['X','–','/']], [[10,7,3], ['X','7','/']],
    [[0,10,10], ['–','/','X']], [[10,10,10], ['X','X','X']],
  ]) {
    const g = solo([...Array(18).fill(0), ...last]);
    assert.ok(g.done);
    assert.deepEqual(marks(g.frames[0][9], true), expected);
  }
});
test('cup alternates complete frames, including both players’ fill balls', () => {
  const g=createGame(2);
  for(const who of [0,1,0,1,0,0,0,1,1,1]){
    assert.equal(g.turn,who);
    knock(g,10);
  }
  assert.ok(g.done);
  assert.deepEqual(g.frames.map(fs => scores(fs, 3)), [[30,60,90],[30,60,90]]);
});
test('pocket, gutter, and spare shots only score standing pins', () => {
  const shot = {aim:6,hook:0,power:.64};
  assert.equal(resolve(FULL,shot),0);
  for(const aim of [-65,65]) assert.equal(resolve(FULL,{...shot,aim}),FULL);
  const left=resolve(FULL,{...shot,aim:0});
  assert.ok(left>0 && left<FULL);
  const g=createGame();
  recordRoll(g,left);
  assert.equal(g.racks[0],left);
  assert.equal(recordRoll(g,0).mark,'/');
  assert.equal(g.racks[0],FULL);
});
test('replaying a seeded match reproduces rivals, collisions and final score', () => {
  function game(seed,rival){
    const g=createGame(rival,seed), trace=[];
    while(!g.done){
      const shot = g.turn ? rivalShot(g) : {aim:6,hook:0,power:.64};
      const roll=createRoll(g.racks[g.turn],shot);
      while(!roll.done)stepRoll(roll);
      trace.push([roll.tick,roll.remaining,recordRoll(g,roll.remaining).mark]);
    }
    return {trace, totals:g.frames.map(fs=>scores(fs,3).at(-1))};
  }
  for(let r=0;r<3;r++) {
    const result=game(814,r);assert.deepEqual(result,game(814,r));
    assert.equal(result.totals[0],90);assert.ok(result.totals[1]<=90);
  }
});
