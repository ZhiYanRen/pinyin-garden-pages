import test from 'node:test';import assert from 'node:assert/strict';
import {restoreMistakes,validateBackup,updateMistake} from '../dist/core.js';
import {fresh,mergeBackup} from '../dist/storage.js';
const catalog=new Map([['old',{id:'old',text:'海洋'}],['blank',{id:'blank',text:'八'}]]);
test('old failed and unanswered results backfill once, including paused sessions',()=>{
 const s=fresh();s.history=[{key:'a',id:'old',correct:false,at:1,mode:'paper'},{key:'b',id:'old',correct:false,at:2,mode:'type',answer:'错音'}];s.session={results:[{id:'blank',correct:false,answer:'未写出',at:3}]};
 assert(restoreMistakes(s,catalog));assert.equal(s.mistakes.old.errors,2);assert.equal(s.mistakes.old.created,1);assert.equal(s.mistakes.old.last,2);assert.equal(s.mistakes.blank.answer,'未写出');assert.equal(restoreMistakes(s,catalog),false);assert.equal(s.mistakes.old.errors,2);
});
test('mastered and very old mistakes survive recovery, regrading and backup round trips',()=>{
 const s=fresh();s.mistakes.old={id:'old',errors:8,streak:3,due:1,last:2,created:0,answer:'错字'};s.history=[{key:'a',id:'old',correct:false,at:1,mode:'paper'}];
 assert.equal(restoreMistakes(s,catalog),false);assert.equal(s.mistakes.old.streak,3);assert.equal(validateBackup(s).mistakes.old.answer,'错字');assert.equal(updateMistake(s.mistakes.old,{id:'old'},true,Date.now(),false).errors,8);
 const again=mergeBackup(s,{version:1,history:[{key:'missing',id:'blank',correct:false,at:3,mode:'type',answer:'未写出'}],mistakes:{},settings:s.settings},catalog);assert.equal(again.mistakes.old.errors,8);assert.equal(again.mistakes.blank.answer,'未写出');
});
test('recovery ignores unknown IDs and successful, incomplete or malformed attempts',()=>{
 const s=fresh();s.history=[{key:'ok',id:'old',correct:true,at:1},{key:'unknown',id:'unknown',correct:false,at:2}];s.session={results:[{id:'blank',at:3},{id:'blank',correct:false,at:NaN}]};assert.equal(restoreMistakes(s,catalog),false);assert.deepEqual(s.mistakes,{});
});

test('partial old mistake counters include newer uncollected failures once',()=>{
 const s=fresh();s.mistakes.old={id:'old',errors:5,streak:3,due:1,last:10,created:1};s.history=[{key:'new-a',id:'old',correct:false,at:20,mode:'paper'},{key:'new-b',id:'old',correct:false,at:21,mode:'paper'}];assert(restoreMistakes(s,catalog));assert.equal(s.mistakes.old.errors,7);assert.equal(s.mistakes.old.streak,0);assert(!restoreMistakes(s,catalog));assert.equal(s.mistakes.old.errors,7);
});

test('merging a newer backup cannot reduce accumulated errors or lose the original date',()=>{
 const s=fresh();s.mistakes.old={id:'old',errors:9,streak:1,due:20,last:10,created:1};const imported={...fresh(),mistakes:{old:{id:'old',errors:2,streak:0,due:30,last:20,created:5}}};const next=mergeBackup(s,imported,catalog);assert.equal(next.mistakes.old.errors,9);assert.equal(next.mistakes.old.created,1);assert.equal(next.mistakes.old.last,20);assert.equal(s.mistakes.old.last,10);
});
