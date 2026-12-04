import { expect, it } from 'vitest';
import { campaignMissionIds, freshCampaign, award, levelUp, sortieError } from '../../src/games/monster-wars/campaign';
import { createBattle, deploy, playerUnits } from '../../src/games/monster-wars/battle-state';
import { autoAction, enemyAction } from '../../src/games/monster-wars/battle';

import { rosters, formations, advance, entry } from './monster-wars-campaign-fixtures';

it.each([
  ['prototype','easy'],['prototype','normal'],
] as const)('clears all %s missions on the %s route using earned unlocks',(_edition,route)=>{
  let c=freshCampaign();
  const missions=campaignMissionIds(c);
  const stages=missions.map((mission,i)=>({mission,i,difficulty:route}));
  for(const {mission,i,difficulty} of stages){
    c.roster=i===0?rosters.MVP01:i===1?rosters[difficulty+'02']:rosters[difficulty+'03'];
    expect(sortieError(c,mission,difficulty)).toBe('');
    let b=createBattle(c,mission,difficulty);
    const ids=playerUnits(b).map(u=>u.id);
    for(const [j,id] of ids.entries()){
      const at=formations[i]?.[j];
      if(at)b=deploy(b,id,{at,facing:0})??b;
    }
    b=advance(b,{type:'configure',ids,automatic:true});
    const repair=playerUnits(b).find(u=>u.model==='repair');
    if(i===1&&repair)b=advance(b,{type:'configure',ids:[repair.id],order:{kind:'guard',target:'facility'}});
    for(let commands=0;!b.result&&commands<600;commands++){
      b=advance(b,b.side==='enemy'?enemyAction(b):b.automation?autoAction(b):{type:'auto',finish:true});
    }
    expect(b.result,mission+' R'+b.round+' '+b.reason+'\n'+b.log.slice(-5).join('\n')).toBe('win');
    c=award({...c,nextBattle:c.nextBattle+1},mission,difficulty,b.id,b.stats);
    const group=i===0?'戦車':'自走砲';
    for(let upgraded=levelUp(c,group);upgraded!==c;upgraded=levelUp(c,group))c=upgraded;
  }
  expect(c.receipts).toEqual(Object.fromEntries(stages.map(({difficulty},i)=>[i+1,difficulty==='easy'?288:489])));
},30_000);

it('uses earned Normal M01 rewards to open official M02 without legacy Easy progress',()=>{
  let c={...freshCampaign('official'),roster:rosters.MVP01};
  expect(sortieError(c,'M02','normal')).toMatch(/前のミッション/);
  expect(sortieError(c,'M01','hard')).toMatch(/前のミッション/);
  let battle=createBattle(c,'M01','normal');
  battle=advance(battle,{type:'configure',ids:playerUnits(battle).map(u=>u.id),automatic:true});
  for(let steps=0;!battle.result&&steps<600;steps++){
    battle=advance(battle,battle.side==='enemy'?enemyAction(battle):battle.automation?autoAction(battle):{type:'auto',finish:true});
  }
  expect(battle.result,battle.log.slice(-5).join('\n')).toBe('win');
  c=award({...c,nextBattle:c.nextBattle+1},'M01','normal',battle.id,battle.stats);
  expect(c.wins).toEqual({'normal:M01':1});
  expect(c.receipts).toEqual({1:750});
  const roster=[entry('tank',['W09']),entry('apc'),entry('aa',['W14']),entry('helicopter'),entry('infantry',['W01']),entry('repair')];
  expect(sortieError({...c,roster},'M02','normal')).toBe('');
  expect(sortieError(c,'M01','hard')).toBe('');
  expect(sortieError(c,'M02','hard')).toMatch(/前のミッション/);
  const m02=createBattle({...c,roster},'M02','normal');
  expect(m02.units.some(u=>u.model==='facility')).toBe(true);
  expect(playerUnits(m02).map(u=>u.model)).toEqual(roster.map(e=>e.model));
},30_000);
