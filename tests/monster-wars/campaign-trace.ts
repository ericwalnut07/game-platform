/** Reapply recorded production commands without invoking either tactical decision policy. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {resolve} from 'node:path';
import {act,command,type Action} from '../../src/games/monster-wars/battle';
import {createBattle,playerUnits} from '../../src/games/monster-wars/battle-state';
import type {Campaign} from '../../src/games/monster-wars/campaign';
import type {ThreeDifficulty} from '../../src/games/monster-wars/three-difficulty';

type Phase={stage:number;round:number;reason?:string;enemyAlive:number;enemyHP:number;playersAlive:number;playerHP:number};
type Trace={id:string;difficulty:ThreeDifficulty;route:'earned'|'snapshot'|'stage2';campaign:Campaign;actions:Action[];phases:Phase[];verdict:string};
const path=resolve(process.argv[2]??'.');
const files=statSync(path).isDirectory()
  ?readdirSync(path).filter(f=>/^(earned|snapshot|stage2)-(normal|hard|inferno)-M\d{2}\.json$/.test(f)).map(f=>resolve(path,f))
  :[path];
assert.ok(files.length>0,'No campaign traces found');
for(const file of files){
  const trace:Trace=JSON.parse(readFileSync(file,'utf8'));
  const tag=trace.difficulty+':'+trace.id+':'+trace.route;
  assert.ok(trace.verdict==='win'||trace.verdict==='loss',tag+': not a completed battle');
  let b=createBattle(trace.campaign,trace.id,trace.difficulty,trace.route!=='earned',trace.route==='stage2'?2:undefined);
  let transitions=0;
  for(const [i,action] of trace.actions.entries()){
    const next=act(b,command(b,action));
    assert.ok(next,tag+': illegal command #'+(i+1));
    if(next.stage!==b.stage){
      assert.equal(b.stage,trace.phases[transitions]?.stage,tag+': transition from wrong stage');
      assert.equal(b.round,trace.phases[transitions]?.round,tag+': transition on wrong round');
      transitions++;
    }
    b=next;
  }
  const enemies=b.units.filter(u=>u.side==='enemy'&&u.hp>0);
  const players=playerUnits(b);
  const final=trace.phases.at(-1)!;
  assert.equal(trace.phases.length,transitions+1,tag+': unexpected stage count');
  assert.deepEqual([b.result,b.stage??1,b.round,b.reason,enemies.length,enemies.reduce((n,u)=>n+u.hp,0),players.length,players.reduce((n,u)=>n+u.hp,0)],
    [trace.verdict,final.stage,final.round,final.reason,final.enemyAlive,final.enemyHP,final.playersAlive,final.playerHP],tag+': divergent result');
}
console.log('Verified '+files.length+' terminal battle traces with production Core');
