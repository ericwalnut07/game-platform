import { expect, it } from 'vitest';
import { campaignMissionIds, freshCampaign, award, levelUp, sortieError } from '../../src/games/monster-wars/campaign';
import { createBattle, deploy, playerUnits, type Battle } from '../../src/games/monster-wars/battle-state';
import { act, command, autoAction, enemyAction, type Action } from '../../src/games/monster-wars/battle';
import type { Cell, RosterEntry } from '../../src/games/monster-wars/types';

const entry=(model:string,weapons:string[]=[],equipment:string[]=[]):RosterEntry=>({model,weapons,equipment});
const rosters={
  MVP01:[entry('tank',['W09'],['P09']),entry('tank',['W09']),entry('apc'),entry('apc'),entry('infantry',['W01']),entry('infantry',['W45'])],
  easy02:[entry('tank'),entry('aa',['W14']),entry('helicopter'),entry('repair'),entry('apc'),entry('infantry',['W13']),entry('infantry',['W45'])],
  normal02:[entry('tank',['W09']),entry('aa',['W14']),entry('aa',['W14']),entry('repair'),entry('apc'),entry('infantry',['W13']),entry('infantry',['W45'])],
  easy03:[entry('heavyArt',[],['P03']),entry('tank',['W11']),entry('lightArt'),entry('apc',['W04']),entry('infantry',['W13']),entry('infantry',['W26'])],
  normal03:[entry('heavyArt',['W20'],['P03']),entry('tank',['W11']),entry('lightArt'),entry('repair'),entry('infantry',['W13']),entry('infantry',['W26']),entry('infantry',['W45'])],
};
const formations:Cell[][]=[
  [[7,12],[8,12],[6,12],[9,12],[5,12],[10,12]],
  [[8,14],[9,14],[10,14],[8,15],[6,14],[11,14],[10,15]],
  [[7,15],[9,15],[11,15],[14,15],[8,16],[12,16],[14,17]],
];
function advance(b:Battle,a:Action){
  const next=act(b,command(b,a));
  if(!next)throw Error(b.mission+' R'+b.round+' rejected '+JSON.stringify(a));
  return next;
}
it.each([
  ['prototype','easy'],['prototype','normal'],['official','easy'],['official','normal'],
] as const)('clears all %s missions on the %s route using earned unlocks',(edition,route)=>{
  // M01 Easy is the adopted source of anti-air models for M02.
  const mixed=edition==='official'&&route==='normal';
  let c=freshCampaign(edition==='official'?edition:undefined);
  const missions=campaignMissionIds(c);
  const stages=missions.map((mission,i)=>({mission,i,difficulty:route}));
  if(mixed)stages.unshift({mission:'M01',i:0,difficulty:'easy'});
  for(const {mission,i,difficulty} of stages){
    c.roster=i===0?rosters.MVP01:i===1?rosters[difficulty+'02']:rosters[difficulty+'03'];
    if(edition==='official'&&i===1){
      c.roster=rosters[difficulty+'02'].map(e=>({...e,weapons:e.weapons.map(id=>id==='W13'?'W01':id)}));
    }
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
    const group=mixed&&i===0&&difficulty==='easy'?'対空車両':i===0?'戦車':'自走砲';
    for(let upgraded=levelUp(c,group);upgraded!==c;upgraded=levelUp(c,group))c=upgraded;
  }
  expect(c.receipts).toEqual(Object.fromEntries(stages.map(({difficulty},i)=>[i+1,difficulty==='easy'?288:489])));
},30_000);
