import { expect, it } from 'vitest';
import { freshCampaign, award, level, levelUp, rosterCost, sortieError, totalXp, type Campaign } from '../../src/games/monster-wars/campaign';
import { createBattle, deploy, playerUnits, type Battle } from '../../src/games/monster-wars/battle-state';
import { autoAction, enemyAction, legalTargets, paths, type Action } from '../../src/games/monster-wars/battle';
import { planAttack, canArm } from '../../src/games/monster-wars/attack';
import { modelFor, weaponFor } from '../../src/games/monster-wars/catalog';
import { officialVariant } from '../../src/games/monster-wars/official-content';
import { settleBattle } from '../../src/games/monster-wars/battle-report';
import { decode, encode } from '../../src/games/monster-wars/save';
import { cellsOf, distance } from '../../src/games/monster-wars/grid';
import { advance, entry, formations, rosters } from './monster-wars-campaign-fixtures';

function defend(b:Battle):Action {
  const facility=b.units.find(u=>u.model==='facility'&&u.hp>0)!;
  const enemies=b.units.filter(u=>u.side==='enemy'&&u.hp>0);
  const threat=new Map(enemies.map(enemy=>{
    const targets=cellsOf(facility);
    const canHit=(v:typeof enemy)=>v.weapons.some(id=>targets.some(cell=>
      planAttack(b,v,id,cell)?.hits.some(hit=>hit.id===facility.id)));
    const immediate=canHit(enemy);
    const reach=immediate||[...paths(b,{...enemy,move:true}).values()].some(path=>
      canHit({...enemy,...path.at(-1)!,usedMovement:true}));
    return [enemy.id,(immediate?5:reach?3:1)+(cellsOf(enemy).some(c=>c.layer==='air')?2:0)];
  }));
  let best:{score:number; action:Action}|undefined;
  for(const u of playerUnits(b))for(const weapon of u.weapons)for(const {target,plan} of legalTargets(b,u,weapon)){
    const score=plan.support?.id===facility.id?plan.support.amount*3:plan.hits.reduce((sum,hit)=>{
      const hp=b.units.find(v=>v.id===hit.id)!.hp;
      return sum+(Math.min(hp,hit.damage)+Number(hit.damage>=hp)*40)*(threat.get(hit.id)??0);
    },0);
    if(score>(best?.score??0))best={score,action:{type:'attack',id:u.id,weapon,target}};
  }
  if(best)return best.action;
  const fallback=autoAction(b);
  if(fallback.type==='guard'){
    const u=b.units.find(v=>v.id===fallback.id)!;
    const weapon=u.weapons.find(id=>{
      const w=weaponFor(u.model,id);
      return w.overwatch&&canArm(b,u,id)&&enemies.some(v=>cellsOf(v).some(cell=>w.layers.includes(cell.layer)&&distance(cell.at,facility.at)<=w.range[1]+modelFor(v.model).move));
    });
    if(weapon)return {type:'watch',id:u.id,weapon};
  }
  return fallback;
}

function run(c:Campaign,mission:'M01'|'M02',difficulty:'easy'|'normal',defensive=false){
  const error=sortieError(c,mission,difficulty);
  if(error)throw Error(error);
  const i=mission==='M01'?0:1;
  let b=createBattle(c,mission,difficulty);
  const players=playerUnits(b),initial=[];
  for(const [j,u] of players.entries()){
    const at=formations[i]![j];
    if(at)b=deploy(b,u.id,{at,facing:0})??b;
  }
  initial.push(...b.units.map(u=>({id:u.id,model:u.model,at:u.at,facing:u.facing,hp:u.hp,weapons:u.weapons,ranks:u.ranks})));
  b=advance(b,{type:'configure',ids:players.map(u=>u.id),automatic:true});
  const repair=players.find(u=>u.model==='repair');
  if(repair&&i===1)b=advance(b,{type:'configure',ids:[repair.id],order:{kind:'guard',target:'facility'}});
  const trace:Record<number,{hp:number|undefined; hits:string[]; defeats:string[]; waves:string[]}>= {};
  for(let n=0;n<600&&!b.result;n++){
    const a=b.side==='enemy'?enemyAction(b):b.automation?(defensive?defend(b):autoAction(b)):{type:'auto',finish:true} as const;
    const round=b.round;
    const next=advance(b,a);
    const row=trace[round]??={hp:undefined,hits:[],defeats:[],waves:[]};
    row.hp=next.units.find(u=>u.id==='facility')?.hp;
    row.waves.push(...next.spawned.filter(id=>!b.spawned.includes(id)));
    for(const event of next.events??[]){
      if(event.kind==='damage'&&event.target==='facility'&&!event.part&&a.type==='attack'){
        const source=b.units.find(u=>u.id===a.id)!;
        const predicted=planAttack(b,source,a.weapon,a.target);
        expect(event.amount).toBe(Math.min(b.units.find(u=>u.id==='facility')!.hp,predicted!.hits.find(h=>h.id==='facility')!.damage));
        row.hits.push(source.model+'/'+source.id+'/'+a.weapon+'/'+event.amount);
      }
      if(event.kind==='defeat')row.defeats.push(event.target);
    }
    b=next;
  }
  return {b,trace,initial};
}

it('reports the Normal M02 comparison scenarios and verifies terminal result persistence',()=>{
  let c={...freshCampaign('official'),roster:rosters.MVP01};
  const clear=(difficulty:'easy'|'normal')=>{
    const b=run(c,'M01',difficulty).b;
    expect(b.result).toBe('win');
    c=award({...c,nextBattle:c.nextBattle+1},'M01',difficulty,b.id,b.stats);
    const group=difficulty==='easy'?'対空車両':'戦車';
    for(let next=levelUp(c,group);next!==c;next=levelUp(c,group))c=next;
    return c;
  };
  const normal=clear('normal');
  c={...freshCampaign('official'),roster:rosters.MVP01};
  expect(normal.open).not.toEqual(expect.arrayContaining(['aa','helicopter','W14']));
  const easy=clear('easy');
  const mixed=clear('normal');
  const baseline=rosters.normal02.map(e=>({...e,weapons:e.weapons.map(id=>id==='W13'?'W01':id)}));
  const generic=[entry('tank',['W09']),entry('apc'),entry('helicopter'),entry('aa',['W14']),entry('repair'),entry('infantry',['W01'])];
  const substitute=[entry('tank',['W09']),entry('apc'),entry('apc'),entry('infantry',['W01']),entry('infantry',['W01'])];
  const recommended=officialVariant('M02','normal')!.recommended!;
  const atRecommended=(roster:typeof baseline):Campaign=>({...mixed,roster,levels:Object.fromEntries(roster.map(e=>[modelFor(e.model).group,totalXp(recommended)]))});
  const cases=[
    ['A',{...mixed,roster:baseline},false],
    ['B',{...mixed,roster:baseline},true],
    ['C-alt',{...normal,roster:substitute},true],
    ['D',{...easy,roster:baseline},true],
    ['E',atRecommended(generic),true],
    ['F',atRecommended(baseline),true],
  ] as const;
  for(const [scenario,c,defensive] of cases){
    const {b,trace,initial}=run(c,'M02','normal',defensive);
    expect(['win','loss']).toContain(b.result);
    const settled=settleBattle({...c,nextBattle:c.nextBattle+1},b);
    const saved=decode(JSON.parse(JSON.stringify(encode(settled,'m02-'+scenario))),'official').payload;
    expect(saved.battle?.result).toBe(b.result);
    expect(saved.battle?.report?.clear).toBe(b.result==='win'?'first':'none');
    expect(saved.campaign.xp-c.xp).toBe(b.result==='win'?489:0);
    if(process.env.MW_M02_TRACE==='1')console.log(JSON.stringify({scenario,result:b.result,round:b.round,reason:b.reason,
      cap:officialVariant('M02','normal')!.cost,cost:rosterCost(c.roster,'official'),open:c.open,wins:c.wins,
      levels:Object.fromEntries(c.roster.map(e=>{const group=modelFor(e.model).group;return [group,level(c.levels[group]??0)];})),
      roster:c.roster,initial,trace,remaining:b.units.filter(u=>u.hp>0).map(u=>[u.id,u.model,u.hp])}));
  }
},45_000);
