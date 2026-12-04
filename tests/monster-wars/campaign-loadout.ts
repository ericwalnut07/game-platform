import { compatible,designatedEquipment,designationTargets,models,weaponFor,weapons } from '../../src/games/monster-wars/catalog';
import { rosterCost,rosterEntryReady,validEntry,type Campaign } from '../../src/games/monster-wars/campaign';
import { officialVariant } from '../../src/games/monster-wars/official-content';
import type { ThreeDifficulty } from '../../src/games/monster-wars/three-difficulty';
import type { Mission,RosterEntry,Weapon } from '../../src/games/monster-wars/types';

const scoreWeapon=(w:Weapon,air:number,defend:boolean,large:boolean,covered:readonly Weapon[])=>{
  if(w.kind==='repair')return covered.some(w=>w.kind==='repair')?0:defend?185:82;
  if(w.kind==='medic')return covered.some(w=>w.kind==='medic')?0:36;
  if(w.kind)return 0; // The replay pilot does not rank tactical buffs precisely.
  let n=w.power*(w.hits??1)*(0.7+0.04*Math.min(9,w.range[1]))*(w.stationary?.76:1)*(w.uses===undefined?1:.75);
  n*=1+(w.indirect?.25:0)+(w.shape&&w.shape!=='single'?.25:0)+(large?(w.pierce??0)/150+(w.partBonus??0)/100:0);
  if(w.status)n*=1.12;
  const need=(layer:'ground'|'air')=>covered.some(x=>!x.kind&&x.layers.includes(layer))?.62:1.6;
  return n*((w.layers.includes('air')?air*need('air'):0)+(w.layers.includes('ground')?(1-air)*need('ground'):0));
};
const weights:Record<string,number>={
  P01:4,P02:7,P03:6,P04:8,P05:7,P06:7,P07:10,P08:11,P09:5,P14:4,P15:4,
  P17:4,P18:4,P19:3,P21:4,P22:7,P24:5,P26:7,P28:7,P31:5,P32:7,P33:5,P34:7,P35:14,P36:7,P38:15,
};

export function outfitCampaignRoster(c:Campaign,id:string,d:ThreeDifficulty,initial:RosterEntry[],m:Mission|undefined,policy:string){
  const limit=officialVariant(id,d)?.cost??0;
  const enemies=[...(m?.enemies??[]),...(m?.waves??[])];
  const large=enemies.some(e=>typeof models[e.model]?.size==='number'&&Number(models[e.model]?.size)>=2);
  const air=Math.max(.13,Math.min(.72,enemies.filter(e=>models[e.model]?.layer==='air'||models[e.model]?.airCells?.length).length/(enemies.length||1)));
  const defend=m?.goal==='defend'||m?.goal==='escort';
  let roster=initial.map(entry=>({...entry,weapons:[...entry.weapons],equipment:[...entry.equipment]}));
  for(let iteration=0;iteration<roster.length*3;iteration++){
    let pick:{roster:RosterEntry[];score:number}|undefined;
    const old=rosterCost(roster,'official');
    if(old>=limit)break;
    for(let index=0;index<roster.length;index++){
      const entry=roster[index]!;
      const model=models[entry.model]!;
      const ids=[...model.weapons,...entry.weapons];
      const present=ids.map(id=>weaponFor(entry.model,id));
      const consider=(next:RosterEntry,score:number)=>{
        if(score<=0||!validEntry(c,next)||!rosterEntryReady(next))return;
        const changed=roster.map((other,i)=>i===index?next:other);
        const price=rosterCost(changed,'official');
        if(price>limit)return;
        const rank=score/Math.max(1,price-old);
        if(!pick||rank>pick.score)pick={roster:changed,score:rank};
      };
      if(!entry.weapons.length&&model.slots?.[0])for(const weapon of c.open){
        if(!/^W\d\d$/.test(weapon)||!(weapon in weapons)||!compatible(entry.model,weapon,'official'))continue;
        const w=weaponFor(entry.model,weapon);
        const base=scoreWeapon(w,air,!!defend,large,present);
        const existing=Math.max(0,...present.map(a=>scoreWeapon(a,air,!!defend,large,present)));
        const uncovered=w.layers.some(layer=>!present.some(x=>!x.kind&&x.layers.includes(layer)))&&!w.kind;
        const gain=uncovered?base:Math.max(0,base-existing*(policy==='siege'?.7:.84));
        consider({...entry,weapons:[weapon]},gain/12);
      }
      if(!entry.equipment.length&&model.slots?.[1])for(const gear of c.open){
        const weight=weights[gear];
        if(!weight)continue;
        if(gear==='P03'&&!large||gear==='P06'&&!large||gear==='P34'&&air<.25||
           gear==='P35'&&!present.some(w=>w.kind==='repair'||w.kind==='medic'))continue;
        const designation=designatedEquipment.find(x=>x===gear);
        const selected=designation?designationTargets(designation,entry.model,entry.weapons)[0]:undefined;
        if(designation&&!selected)continue;
        consider({...entry,equipment:[gear],...(designation&&selected?{equipmentTargets:{...entry.equipmentTargets,[designation]:selected}}:{})},
          weight*(gear==='P35'&&defend?1.7:1));
      }
    }
    if(!pick)break;
    roster=pick.roster;
  }
  return roster;
}
