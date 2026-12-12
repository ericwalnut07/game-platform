import { expect, it } from 'vitest';
import { hardStages } from '../../src/games/monster-wars/hard-missions';
import { resolveThreeEnemy, threeMap } from '../../src/games/monster-wars/three-difficulty-maps';
import { missionIdsOfficial } from '../../src/games/monster-wars/official-ids';
import { available, freshCampaign } from '../../src/games/monster-wars/campaign';
import { createBattle } from '../../src/games/monster-wars/battle-state';
import { distance, inside } from '../../src/games/monster-wars/grid';
import { missionFor } from '../../src/games/monster-wars/missions';
import { decode, encode } from '../../src/games/monster-wars/save';
import { act, command } from '../../src/games/monster-wars/battle';
import { unit } from '../../src/games/monster-wars/battle-state';

it('resolves all adopted Hard layouts and their coordinate records',()=>{
  expect([...hardStages.keys()]).toEqual([...missionIdsOfficial.slice(0,-1),'M40-1','M40-2']);
  let initial=0, waves=0, alternatives=0;
  const ids=new Set<string>();
  for(const stage of hardStages.values()){
    initial+=stage.e.length;
    waves+=stage.w.length;
    for(const wave of stage.w){
      alternatives+=wave.alt.length;
      expect(wave.r).toBeLessThanOrEqual(stage.limit);
    }
    for(const entry of [...stage.e,...stage.w]){
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);
      for(const [x,y] of [[entry.x,entry.y],...('alt' in entry ? entry.alt : [])]){
        expect(x).toBeLessThan(stage.n);
        expect(y).toBeLessThan(stage.n);
      }
    }
    expect(stage.targets.every(id=>stage.e.some(enemy=>enemy.id===id))).toBe(true);
  }
  expect([initial,waves,alternatives,ids.size]).toEqual([726,264,528,990]);
});

const clearedNormal=(id:string)=>({ ...freshCampaign('official'),wins:{['normal:'+id]:1} });

it.each(['M01','M02'])('uses the canonical Hard %s layout through sortie and save restoration',id=>{
  const campaign=clearedNormal(id);
  expect(available(freshCampaign('official'),id,'hard')).toBe(false);
  expect(available(campaign,id,'hard')).toBe(true);
  const battle=createBattle(campaign,id,'hard'), mission=missionFor(id,undefined,'hard');
  const adopted=threeMap(id,'hard')!;
  expect(mission.limit).toBe(adopted.limit);
  expect(battle.units.filter(u=>u.side==='enemy').map(u=>[u.id,u.model,...u.at,u.facing]))
    .toEqual(adopted.initial.map(e=>[e.id,resolveThreeEnemy(e.k),e.x,e.y,e.d]));
  expect(mission.waves.filter(w=>adopted.reinforcements.some(old=>old.id===w.id)).map(w=>[w.id,w.round,w.at,w.alternatives]))
    .toEqual(adopted.reinforcements.map(w=>[w.id,w.r,[w.x,w.y],w.alt]));
  expect(mission.waves).toHaveLength(adopted.reinforcements.length+(id==='M01'?2:3));
  const envelope=encode({campaign:{...campaign,nextBattle:2},battle},'hard');
  expect(decode(envelope,'official').payload.battle).toEqual(battle);
});

it('delays a blocked Hard reinforcement and spawns it once at an adopted alternative',()=>{
  let battle=createBattle(clearedNormal('M01'),'M01','hard');
  const wave=missionFor('M01',undefined,'hard').waves[0]!;
  // Formal layouts may also use any free cell within two tiles of the primary slot.
  const sites=[wave.at,...wave.alternatives];
  for(let y=wave.at[1]-2;y<=wave.at[1]+2;y++)for(let x=wave.at[0]-2;x<=wave.at[0]+2;x++){
    const at:[number,number]=[x,y];
    if(inside(at,battle.size)&&distance(at,wave.at)<=2&&!sites.some(p=>String(p)===String(at)))sites.push(at);
  }
  battle.units.push(...sites.map((at,i)=>unit({id:'block'+i,model:'infantry',at,facing:0},'player',1,100)));
  battle.round=wave.round;
  battle.side='enemy';
  battle=act(battle,command(battle,{type:'end'}))!;
  expect(battle.spawned).not.toContain(wave.id);
  battle.units.find(u=>u.id==='block1')!.hp=0;
  battle.side='enemy';
  battle=act(battle,command(battle,{type:'end'}))!;
  expect(battle.units.find(u=>u.id===wave.id)?.at).toEqual(wave.alternatives[0]);
  battle.side='enemy';
  battle=act(battle,command(battle,{type:'end'}))!;
  expect(battle.spawned.filter(id=>id===wave.id)).toHaveLength(1);
});

it('preserves the adopted target, priority and stage metadata',()=>{
  const stage=(id:string)=>hardStages.get(id)!;
  const targets=(id:string)=>stage(id).targets.map(target=>stage(id).e.find(enemy=>enemy.id===target)?.k);
  const priorities=(id:string)=>[...stage(id).e,...stage(id).w].map(unit=>unit.pri).filter(Boolean);
  expect(priorities('M12')).toHaveLength(9);
  expect(targets('M16')).toEqual(['K21','K22']);
  expect(stage('M16').limit).toBe(22);
  expect(stage('M20').win).toBe('escort');
  expect(priorities('M31').sort()).toEqual(['A','A','A','A','B','B','B','B']);
  expect(stage('M37')).toMatchObject({win:'line',lineY:26});
  expect(targets('M37')).toEqual(['K26']);
  expect(targets('M39')).toEqual(['K23','R17','B03']);
  expect(stage('M39')).toMatchObject({limit:40,w:[]});
  expect(stage('M40-1').limit).toBe(18);
  expect(stage('M40-2')).toMatchObject({limit:32,w:[]});
  expect(stage('M40-2').e.map(enemy=>enemy.k)).toEqual(['B04']);
});
