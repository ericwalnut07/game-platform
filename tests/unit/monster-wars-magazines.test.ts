import { expect, it } from 'vitest';
import { planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { act, command } from '../../src/games/monster-wars/battle';
import { createBattle, unit, type Unit } from '../../src/games/monster-wars/battle-state';
import { settleBattle } from '../../src/games/monster-wars/battle-report';
import { availableMagazines, directCampaign, freshCampaign, validEntry } from '../../src/games/monster-wars/campaign';
import { models, weaponFor } from '../../src/games/monster-wars/catalog';
import { compatibleMagazines, magazineForWeapon, magazineIds, magazines, magazineWeapon, type MagazineId } from '../../src/games/monster-wars/magazines';
import { decode, encode } from '../../src/games/monster-wars/save';

it('covers all fixed-gun models and keeps every authorized model/magazine pair usable',()=>{
  const fixedGun=Object.entries(models).filter(([id,m])=>m.slots&&m.weapons.some(w=>weaponFor(id,w).attribute==='gun'));
  expect(fixedGun).toHaveLength(25);
  for(const [model,m] of fixedGun){
    expect(compatibleMagazines(model).length).toBeGreaterThan(0);
    for(const magazine of compatibleMagazines(model))
      expect(m.weapons.some(id=>magazineForWeapon({model,magazine},id,weaponFor(model,id))===magazine)).toBe(true);
  }
  expect(magazineIds.map(id=>fixedGun.filter(([model])=>compatibleMagazines(model).includes(id)).length)).toEqual([15,15,11,5,10,14,2,3]);
});

it('applies only authorized selected guns and preserves enemy, non-gun, and telegraph weapons',()=>{
  const allowed=['1246','12345','123456','123456','678','678','12345','123456'];
  for(const [index,list] of allowed.entries()){
    const id='W0'+(index+1);
    for(const magazine of magazineIds){
      const model=Object.keys(models).find(model=>compatibleMagazines(model).includes(magazine))!;
      expect(magazineForWeapon({model,magazine},id,weaponFor(model,id))===magazine).toBe(list.includes(magazine.slice(-1)));
    }
  }
  const gun=weaponFor('infantry','W01');
  expect(magazineWeapon({model:'infantry',magazine:'MG02',side:'enemy'},'W01',gun)).toBe(gun);
  const warning={...gun,telegraph:true};
  expect(magazineWeapon({model:'infantry',magazine:'MG02'},'W01',warning)).toBe(warning);
  const shell=weaponFor('tank','W09');
  expect(magazineWeapon({model:'tank',magazine:'MG02'},'W09',shell)).toBe(shell);
});

function fixture(model:string,magazine:MagazineId,enemyModel='R18'){
  const b=createBattle(freshCampaign('official'),'M01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model,at:[3,8],facing:0},'player',30,100);
  const enemy=unit({id:'target',model:enemyModel,at:[3,6],facing:0},'enemy',30,100);
  source.magazine=magazine;
  if(model==='sniper')source.at=[3,9];
  if(enemyModel==='R18')source.atk=150;
  else enemy.hp=enemy.maxHp=1000;
  b.units=[source,enemy];
  const fixed=models[model]!.weapons.find(id=>magazineForWeapon(source,id,weaponFor(model,id)))!;
  const plan=(u:Unit=source,r=false)=>planAttack(b,u,fixed,{at:enemy.at,layer:'ground'},{reaction:r});
  return {b,source,enemy,fixed,plan};
}

it.each([
  ['infantry','MG01'],['infantry','MG02'],['assault','MG05'],
] as const)('predicts and resolves %s with %s using the same powered hits',(model,id)=>{
  const {b,source,enemy,plan,fixed}=fixture(model,id);
  const unarmed={...source};delete unarmed.magazine;
  const base=plan(unarmed)!;const enhanced=plan()!;
  expect(enhanced.hits[0]!.damage).toBeGreaterThan(base.hits[0]!.damage);
  expect(enhanced.weapon.hits).toBe((base.weapon.hits??1)+(id==='MG05'?1:0));
  const hp=enemy.hp;
  resolveAttack(b,source,fixed,enhanced);
  expect(enemy.hp).toBe(Math.max(0,hp-enhanced.hits[0]!.damage));
  expect(b.events).toContainEqual(expect.objectContaining({kind:'attack',strikes:enhanced.weapon.hits}));
});

it.each([['combatEngineer','MG04'],['sniper','MG07']] as const)('%s with %s increases only part damage',(model,id)=>{
  const {source,plan}=fixture(model,id);
  source.equipment.push('P06');
  const unarmed={...source};delete unarmed.magazine;
  const before=plan(unarmed)!.hits[0]!,after=plan()!.hits[0]!;
  expect(after.damage).toBe(before.damage);
  expect(Object.keys(before.parts).length).toBeGreaterThan(0);
  for(const part of Object.keys(before.parts))expect(after.parts[part]!).toBeGreaterThan(before.parts[part]!);
});

it('extends MG06 maximum range for normal fire and reactions without changing the minimum',()=>{
  const {source,enemy,fixed,plan}=fixture('infantry','MG06','K03');
  const gun=weaponFor(source.model,fixed);
  enemy.at=[source.at[0],source.at[1]-gun.range[1]-1];
  const unarmed={...source};delete unarmed.magazine;
  expect(plan(unarmed)).toBeNull();
  expect(plan(source)?.weapon.range).toEqual([gun.range[0],gun.range[1]+1]);
  expect(plan(source,true)?.hits[0]?.id).toBe(enemy.id);
});

it('keeps stronger suppression on reaction refresh and clears it after the next target turn',()=>{
  const {b,source,enemy,fixed,plan}=fixture('assault','MG03','K03');
  expect(plan()?.suppression).toBe(15);
  resolveAttack(b,source,fixed,plan()!);
  expect(enemy.suppression).toEqual({percent:15,through:1});
  const sniper=fixture('sniper','MG08','K03').source;
  sniper.at=[3,9];b.units.push(sniper);b.side='enemy';enemy.hp=enemy.maxHp;
  const w=models.sniper!.weapons[0]!;
  const attack=planAttack(b,sniper,w,{at:enemy.at,layer:'ground'},{reaction:true})!;
  expect(attack.suppression).toBe(10);
  resolveAttack(b,sniper,w,attack);
  expect(enemy.suppression).toEqual({percent:15,through:2});
  const end=(state:typeof b)=>act(state,command(state,{type:'end'}))!;
  const player=end(b);
  expect(player.units.find(u=>u.id===enemy.id)?.suppression?.percent).toBe(15);
  const nextEnemy=end(player);
  expect(end(nextEnemy).units.find(u=>u.id===enemy.id)?.suppression).toBeUndefined();
});

it('grants official rights from Normal first clears, reports new rewards, and round-trips slots and status',()=>{
  const legacy=freshCampaign('official');
  expect(availableMagazines(legacy)).toEqual(['MG02']);
  expect(availableMagazines({...legacy,wins:{'hard:M04':1}})).toEqual(['MG02']);
  const c={...legacy,wins:{'normal:M01':1,'normal:M02':1,'normal:M03':1},nextBattle:2};
  const started=createBattle(c,'M04','normal');
  const settled=settleBattle(c,{...started,result:'win'});
  expect(settled.battle.report?.newItems).toContain('MG01');
  expect(availableMagazines(settled.campaign)).toEqual(['MG01','MG02']);
  const entry={model:'infantry',equipment:[],weapons:[],magazine:'MG01'} as const;
  const outfitted={...entry,weapons:[],equipment:[]};
  expect(validEntry(legacy,outfitted)).toBe(false);
  expect(validEntry(settled.campaign,outfitted)).toBe(true);
  const campaign={...settled.campaign,roster:[outfitted],favorites:[{slot:1,name:'穿甲',roster:[outfitted]}]};
  const battle=createBattle(campaign,'M01','normal');
  battle.units.find(u=>u.side==='enemy')!.suppression={percent:10,through:1};
  const save=encode({campaign:{...campaign,nextBattle:3},battle},'magazines');
  expect(decode(JSON.parse(JSON.stringify(save)),'official').payload).toEqual(save.payload);
  expect(started.units.every(u=>u.magazine===undefined)).toBe(true);
  expect(availableMagazines(directCampaign('M40','normal'))).toEqual(magazineIds);
  expect(magazineIds.map(id=>magazines[id].mission)).toEqual([4,0,8,10,6,12,14,16]);
});
