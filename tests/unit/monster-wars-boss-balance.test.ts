import { expect, it } from 'vitest';
import { advanceMissionForty, createBattle, unit, type Battle, type Target, type Unit } from '../../src/games/monster-wars/battle-state';
import { act, command } from '../../src/games/monster-wars/battle';
import { planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { directCampaign, freshCampaign } from '../../src/games/monster-wars/campaign';
import { decode, encode } from '../../src/games/monster-wars/save';
import { cellsOf } from '../../src/games/monster-wars/grid';
import { weaponFor } from '../../src/games/monster-wars/catalog';
import type { GenesionForm } from '../../src/games/monster-wars/types';
import { weaponInfo } from '../../apps/monster-wars/presentation';

const trial={mission:'M40',difficulty:'inferno',stage:2} as const;
const firstStage={mission:'M40',difficulty:'inferno'} as const;
function board(mission:string,model:string):{b:Battle; boss:Unit} {
  const start=createBattle(directCampaign(mission,'inferno'),mission,'inferno',true,mission==='M40'?2:undefined);
  const b=mission==='M38'?act({...start,side:'enemy',round:6},command(start,{type:'end'}))!:start;
  const boss=b.units.find(u=>u.model===model)!;
  expect(boss,model).toBeDefined();
  boss.at=[11,11];boss.facing=0;boss.main=true;
  b.size=32;b.terrain=Array(b.size*b.size).fill('plain');b.side='enemy';b.round=6;
  return {b,boss};
}
function maxShot(b:Battle,boss:Unit,weapon:string,model:string):{damage:number; aim?:Target; victim:Unit}{
  const victim=unit({id:'fighter',model,at:[0,0],facing:0},'player',50,100);
  b.units=[boss,victim];
  const bossCells=new Set(cellsOf(boss).map(c=>String(c.at)));
  const prepare=weaponFor(boss.model,weapon).telegraph===true;
  let damage=0,aim:Target|undefined;
  for(let y=2;y<25;y++)for(let x=2;x<25;x++){
    victim.at=[x,y];
    const cells=cellsOf(victim);
    if(cells.some(c=>bossCells.has(String(c.at))))continue;
    for(const target of cells){
      const next=planAttack(b,boss,weapon,target,{prepare})?.hits.find(hit=>hit.id===victim.id)?.damage??0;
      if(next>damage){damage=next;aim={at:target.at,layer:target.layer};}
    }
  }
  if(aim)victim.at=aim.at;
  return {damage,...(aim?{aim}:{}),victim};
}

it.each([
  ['M24','R18','titanShoulder','heavyFighter'],['M24','R18','titanAntiAir','heavyFighter'],
  ['M26','R17','fortressAA','heavyFighter'],['M32','B03','nexaGun','heavyFighter'],
  ['M35','K23','K23Beam','heavyFighter'],['M37','K26','K26Heat','heavyFighter'],
  ['M37','K26','K26Tail','kaijuTank'],['M37','K26','K26Spines','heavyFighter'],
  ['M38','R20','omniSword','heavyFighter'],['M40','B04','genesionHeat','heavyFighter'],
  ['M40','B04','genesionShockwave','heavyFighter'],['M40','B04','genesionClaw','kaijuTank'],
] as const)('reduces %s %s %s through the same Core attack plan', (mission,model,weapon,target)=>{
  const {b,boss}=board(mission,model);
  const untuned={...b};delete untuned.bossBalance;
  const old=maxShot(untuned,boss,weapon,target);
  const current=maxShot(b,boss,weapon,target);
  expect(current.damage).toBeGreaterThan(0);
  expect(current.damage).toBeLessThan(old.damage);
  expect(weaponFor(model,weapon).telegraph).not.toBe(true);
});

it('resolves the approved Inferno heat and shockwave damage but leaves EMP and gun unchanged',()=>{
  const {b,boss}=board('M40','B04');
  // Hold the encounter ATK constant to isolate the existing per-weapon correction.
  boss.atk=364;
  const old={...b};delete old.bossBalance;
  const oldHeat=maxShot(old,boss,'genesionHeat','heavyFighter');
  const heat=maxShot(b,boss,'genesionHeat','heavyFighter');
  expect([oldHeat.damage,heat.damage,heat.victim.hp]).toEqual([945,609,703]);
  expect(heat.aim).toBeDefined();
  const plan=planAttack(b,boss,'genesionHeat',heat.aim!)!;
  resolveAttack(b,boss,'genesionHeat',plan);
  expect(heat.victim.hp).toBe(94);
  expect(heat.victim.burn?.remaining).toBeGreaterThan(0);
  delete boss.cooldown.genesionHeat;
  const max=(board:Battle,weapon:string)=>maxShot(board,boss,weapon,'heavyFighter').damage;
  expect([max(old,'genesionShockwave'),max(b,'genesionShockwave')]).toEqual([640,456]);
  for(const id of ['genesionEmp','genesionMachineGun']){
    expect(max(b,id)).toBe(max(old,id));
    expect(max(b,id)).toBeGreaterThan(0);
  }
});

it('leaves all complete-fusion attacks, and other forms’ telegraphs, unchanged',()=>{
  const {b,boss}=board('M40','B04');
  const old={...b};delete old.bossBalance;
  const forms:GenesionForm[]=['complete-fusion','bio-dominant','mechanical-dominant','bio-rampage','mechanical-rampage','fusion-collapse'];
  for(const form of forms){
    boss.genesionForm=form;
    for(const id of (form==='complete-fusion'?boss.weapons:['genesionNova','genesionPiercer'])){
      const values=['heavyFighter','kaijuTank'].map(model=>maxShot(old,boss,id,model).damage);
      expect(['heavyFighter','kaijuTank'].map(model=>maxShot(b,boss,id,model).damage),form+':'+id).toEqual(values);
      if(form==='complete-fusion')expect(Math.max(...values),id).toBeGreaterThan(0);
    }
  }
  const titan=board('M24','R18');const oldTitan={...titan.b};delete oldTitan.bossBalance;
  const before=maxShot(oldTitan,titan.boss,'titanChest','heavyFighter').damage;
  expect(before).toBeGreaterThan(0);
  expect(maxShot(titan.b,titan.boss,'titanChest','heavyFighter').damage).toBe(before);
});

it('limits Genesion’s adjustment to the enemy in M40 stage two',()=>{
  const {b,boss}=board('M40','B04');
  const old={...b};delete old.bossBalance;
  const before=maxShot(old,boss,'genesionHeat','heavyFighter').damage;
  expect(maxShot({...b,stage:1},boss,'genesionHeat','heavyFighter').damage).toBe(before);
  expect(maxShot({...b,mission:'M39'},boss,'genesionHeat','heavyFighter').damage).toBe(before);
});

it('starts new official battles on the tuned rules and preserves pre-existing official saves through phase transition',()=>{
  const c={...directCampaign('M40','inferno'),nextBattle:2};
  const fresh=createBattle(c,'M40','inferno',true,2);fresh.id=1;
  expect(decode(encode({campaign:c,battle:fresh},'boss-balance',undefined,trial),'official',trial).payload.battle?.bossBalance).toBe(1);
  expect(createBattle(freshCampaign(),'MVP01','easy').bossBalance).toBeUndefined();
  for(const keepNew of [true,false]){
    const before=createBattle(c,'M40','inferno',true);before.id=1;
    if(!keepNew){delete before.bossBalance;delete before.campaignBalance;}
    const resumed=decode(encode({campaign:c,battle:before},'boss-balance-resume',undefined,firstStage),'official',firstStage).payload.battle!;
    resumed.result='win';
    advanceMissionForty(resumed);
    expect(resumed.stage).toBe(2);
    expect(resumed.bossBalance).toBe(keepNew?1:undefined);
    expect(resumed.campaignBalance).toBe(keepNew?16:undefined);
    expect(resumed.units.find(u=>u.model==='B04')).toMatchObject(keepNew?{hp:11705,maxHp:11705,atk:131}:{hp:14306,maxHp:14306,atk:401});
  }
});

type EmpCase = {form:GenesionForm; center:'single'|'long'|'empty'|'destroyed'; legacy?:true};
const empCases:EmpCase[]=[
  {form:'bio-dominant',center:'single'},
  {form:'mechanical-dominant',center:'long'},
  {form:'mechanical-dominant',center:'empty'},
  {form:'mechanical-rampage',center:'destroyed'},
  {form:'complete-fusion',center:'long'},
  {form:'mechanical-dominant',center:'single',legacy:true},
];

it.each(['normal','hard','inferno'] as const)('limits the Genesion EMP disable without altering its splash damage on %s',d=>{
  for(const c of empCases){
    function resolve(adopted:boolean){
      const b=createBattle(directCampaign('M40',d),'M40',d,true,2);
      if(!adopted||c.legacy)delete b.campaignBalance;
      b.side='enemy';b.round=4;b.terrain.fill('plain');
      const boss=b.units.find(u=>u.model==='B04')!;
      Object.assign(boss,{at:[5,5],facing:2,genesionForm:c.form});
      const center=unit({id:'center',model:c.center==='long'?'kaijuTank':'armoredCar',
        at:c.center==='long'?[6,10]:[6,11],facing:0},'player',21,100);
      const side=unit({id:'side',model:'armoredCar',at:[7,11],facing:0},'player',21,100);
      const far=unit({id:'far',model:'armoredCar',at:[6,12],facing:0},'player',21,100);
      const allies=c.center==='empty'?[side,far]:[center,side,far];
      for(const u of allies)u.hp=u.maxHp=c.center==='destroyed'&&u===center?1:10_000;
      const hp=allies.map(u=>u.hp);
      b.units=[boss,...allies];
      const plan=planAttack(b,boss,'genesionEmp',{at:[6,11],layer:'ground'})!;
      expect(plan).toBeTruthy();
      if(c.center==='long')expect(plan.hits.find(h=>h.id==='center')!.at).toEqual([6,10]);
      resolveAttack(b,boss,'genesionEmp',plan);
      const damage=allies.map((u,i)=>hp[i]!-u.hp);
      expect(damage.every(n=>n>0)).toBe(true);
      return {damage,area:plan.area,cooldown:boss.cooldown.genesionEmp, stopped:allies.filter(u=>u.electronicStop).map(u=>u.id)};
    }
    const before=resolve(false), after=resolve(true);
    const stopped=c.legacy||c.form==='complete-fusion'?['center','side','far']:
      c.center==='empty'||c.center==='destroyed'?[]:['center'];
    expect(after,JSON.stringify(c)).toEqual({...before,stopped});
    const view=createBattle(directCampaign('M40',d),'M40',d,true,2);
    if(c.legacy)delete view.campaignBalance;
    const actor=view.units.find(u=>u.model==='B04')!;actor.genesionForm=c.form;
    expect(weaponInfo(actor.model,'genesionEmp',actor,view)).toContain(
      c.legacy||c.form==='complete-fusion'?'電子停止は十字範囲':'電子停止は着弾マスのみ');
    expect(before.stopped).toContain('side');
    expect(before.stopped).toContain('far');
  }
});
