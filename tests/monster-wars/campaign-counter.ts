/** Mission-specific counter formations. Selects from real ownership and invokes Core legality for every selected roster. */
import { compatible, designatedEquipment, designationTargets, models, weaponFor } from '../../src/games/monster-wars/catalog';
import { level, rosterCost, rosterEntryReady, rosterLayers, validEntry, type Campaign } from '../../src/games/monster-wars/campaign';
import { ceiling } from '../../src/games/monster-wars/missions';
import type { ThreeDifficulty } from '../../src/games/monster-wars/three-difficulty';
import type { Mission, RosterEntry, Weapon } from '../../src/games/monster-wars/types';

type Enemy={model:string;count:number;weight:number;air:boolean;large:boolean;armor:number};
type Card={entry:RosterEntry;perThreat:number[];raw:number;repair:number;facilityRepair:number;move:number;group:string;air:boolean};
const attack=(w:Weapon)=>!w.kind&&w.power>0;
const supportEnemies=new Set(['R07','R15','shieldron','R19']);
const disruptible=(model:string)=>['ロボット','融合'].includes(models[model]?.group??'');
const entryOf=(model:string,weapons:string[]=[]):RosterEntry=>({model,weapons,equipment:[]});
const large=(model:string)=>typeof models[model]?.size==='number'&&Number(models[model]?.size)>1;
export function enemyCounters(m:Mission):Enemy[]{
  const table=new Map<string,Enemy>();
  for(const e of [...m.enemies,...m.waves]){
    const v=models[e.model];if(!v)continue;
    let row=table.get(e.model);
    if(!row){
      row={model:e.model,count:0,weight:0,air:v.layer==='air'||!!v.airCells?.length,large:large(e.model),armor:v.def};
      table.set(e.model,row);
    }
    row.count++;
    const designated=m.defeatTargets?.includes(e.id)||m.defenseLine?.target===e.id;
    row.weight+=(designated?4:1)*(e.priority||e.priorityFacility?1.7:1)*(supportEnemies.has(e.model)?1.22:1);
  }
  const rows=[...table.values()];
  const total=rows.reduce((s,e)=>s+e.weight,0)||1;
  return rows.map(e=>({...e,weight:e.weight/total})).sort((a,b)=>b.weight-a.weight||a.model.localeCompare(b.model));
}

export function chooseCounterRoster(c:Campaign,m:Mission,d:ThreeDifficulty,legal:(roster:RosterEntry[])=>boolean){
  const threats=enemyCounters(m),cap=ceiling(m,d);
  const needAir=m.deployment?.minAir??0,needGround=m.deployment?.minGround??0;
  const defend=m.goal==='defend',escort=m.goal==='escort',fort=defend||escort;
  const genesis=m.enemies.some(e=>e.model==='B04');
  const reserved=defend&&m.limit>=12?2:fort?1:0;
  const evaluate=(entry:RosterEntry):Card=>{
    const model=models[entry.model]!;
    const power=model.atk*(1+.024*(level(c.levels[model.group]??0)-1));
    const ws=[...model.weapons,...entry.weapons].map(id=>weaponFor(entry.model,id));
    const offensives=ws.filter(attack);
    const score=(e:Enemy,w:Weapon)=>{
      const target=models[e.model]!;
      if(!w.layers.includes(target.layer)&&!(target.airCells?.length&&w.layers.includes('air')))return 0;
      const affinity=w.attribute?(target.affinity?.[w.attribute]??100):100;
      const piercing=Math.min(100,(w.pierce??0)+(entry.equipment.includes('P02')?12:0));
      const targetArmor=e.armor*(1-piercing/100);
      const preHit=Math.max(1,power*w.power/100-targetArmor);
      const antiLargeBonus=e.large?1+(w.largeBonus??0)/100+(w.partBonus??0)/210:1;
      const geometry=1+(w.indirect?.23:0)+(w.shape==='cross'||w.shape==='square'?.20:0)+(Math.min(9,w.range[1])-3)*.046;
      const reach=w.stationary?.83:1;
      const staying=w.uses===undefined?1:Math.max(.61,Math.min(.92,.55+w.uses*.06));
      const special=(w.status==='chill'&&target.move>=4?9:0)+
        (w.electronicEffect==='stop'&&disruptible(e.model)?19:0)+(w.electronicEffect==='disruption'&&disruptible(e.model)?10:0)
        +(w.suppressionRounds&&(target.regeneration??0)>0?13:0);
      return preHit*(w.hits??1)*affinity/100*antiLargeBonus*geometry*reach*staying+special;
    };
    const perThreat=threats.map(e=>Math.max(0,...offensives.map(w=>score(e,w))));
    const repair=Math.max(0,...ws.filter(w=>w.kind==='repair').map(w=>power*w.power/100));
    const facilityRepair=Math.max(0,...ws.filter(w=>w.kind==='repair'&&w.facility).map(w=>power*w.power/100));
    const raw=threats.reduce((sum,e,i)=>sum+e.weight*perThreat[i]!,0);
    return {entry,perThreat,raw,repair,facilityRepair,move:model.move,group:model.group,air:model.layer==='air'};
  };
  const opened=c.open.filter(id=>models[id]?.slots);
  const unlockedWeapons=c.open.filter(i=>/^W\d\d$/.test(i));
  const pool=opened.flatMap(model=>{
    const plain=entryOf(model);
    const variants=[plain,...unlockedWeapons.filter(w=>compatible(model,w,'official')).map(w=>entryOf(model,[w]))]
      .filter(e=>validEntry(c,e)&&rosterEntryReady(e)).map(evaluate)
      .sort((a,b)=>b.raw-a.raw||(b.facilityRepair-a.facilityRepair)*.1);
    const candidate=variants.filter(v=>!v.entry.weapons.length);
    for(const v of variants){
      if(candidate.length>=4&&!v.entry.weapons.some(id=>genesis&&(id==='W29'||id==='W34')))continue;
      if(v.entry.weapons.length&&(v.entry.weapons.some(id=>genesis&&(id==='W29'||id==='W34'))||!candidate.some(x=>x.perThreat.every((v2,i)=>Math.abs(v2-v.perThreat[i]!)<4)&&x.repair===v.repair)))candidate.push(v);
    }
    return candidate;
  });
  const lowGround=Math.min(Infinity,...pool.filter(x=>!x.air).map(x=>models[x.entry.model]!.cost));
  const lowAir=Math.min(Infinity,...pool.filter(x=>x.air).map(x=>models[x.entry.model]!.cost));
  const minCost=(n:number,v:number)=>n===0?0:n*v;
  const variants:{roster:RosterEntry[];score:number}[]=[];
  const compile=(flavor:number)=>{
    let picks:Card[]=[];
    if(genesis)for(const key of ['W29','W34']){
      const valid=pool.filter(p=>p.entry.weapons.includes(key)&&rosterCost([...picks.map(x=>x.entry),p.entry],'official')<=cap);
      const best=valid.sort((a,b)=>b.raw+b.move*13-a.raw-a.move*13)[0];
      if(best)picks.push(best);
    }
    for(let i=0;i<14;i++){
      const roster=picks.map(p=>p.entry),counts=rosterLayers(roster),prev=rosterCost(roster,'official');
      const rolesNeeded={air:Math.max(0,needAir-counts.air),ground:Math.max(0,needGround-counts.ground)};
      const supportCount=picks.filter(x=>(defend?x.facilityRepair:x.repair)>0).length;
      const coverage=threats.map((_,i)=>picks.reduce((sum,p)=>sum+p.perThreat[i]!,0));
      const candidate=pool.filter(p=>rolesNeeded.air?p.air:rolesNeeded.ground?!p.air:true)
        .flatMap(p=>{
          const model=models[p.entry.model]!;
          const dup=picks.filter(x=>x.entry.model===p.entry.model).length;
          if(dup>=3)return [];
          const next=[...roster,p.entry],price=rosterCost(next,'official');
          if(price+minCost(Math.max(0,rolesNeeded.air-Number(p.air)),lowAir)+minCost(Math.max(0,rolesNeeded.ground-Number(!p.air)),lowGround)>cap)return [];
          const gain=threats.reduce((sum,t,i)=>sum+t.weight*p.perThreat[i]!*(.36+.64/(1+coverage[i]!/200)),0);
          const sustain=defend?p.facilityRepair:escort?p.repair:0;
          const support=supportCount<reserved?sustain*(defend?.83:.44):sustain*.10;
          const survival=(model.hp+model.def*5)*.092+(escort?p.move*5:p.move*2.4);
          const artillery=flavor===1&&model.weapons.some(id=>{const w=weaponFor(p.entry.model,id);return w.indirect&&attack(w);})?28:0;
          const sort=(gain+support+survival+artillery)*(picks.some(x=>x.group===p.group)?.88:1)*Math.pow(.85,dup)/Math.max(7,price-prev)**(flavor===1?.57:.74);
          return [{p,sort}];
        }).sort((a,z)=>z.sort-a.sort||a.p.entry.model.localeCompare(z.p.entry.model));
      if(!candidate[0])break;
      picks.push(candidate[0].p);
    }
    while(picks.length){
      let roster=picks.map(p=>p.entry);
      if(!legal(roster)){picks.pop();continue;}
      // Spend remaining COST on mission-relevant upgrades, retaining adopted designation rules.
      const gearPriority=defend?['P35','P05','P02','P09','P14','P07']:escort?['P17','P09','P02','P35','P05']:['P05','P02','P07','P06','P34','P09','P17'];
      for(const key of gearPriority.filter(k=>c.open.includes(k))){
        const eligible=roster.map((e,i)=>({e,i,card:evaluate(e)})).filter(x=>!x.e.equipment.length).sort((a,z)=>
          key==='P35'?z.card.repair-a.card.repair:z.card.raw-a.card.raw);
        for(const x of eligible){
          if(key==='P35'&&!x.card.repair)continue;
          const target=designatedEquipment.find(k=>k===key);
          const weapon=target?designationTargets(target,x.e.model,x.e.weapons)[0]:undefined;
          if(target&&!weapon)continue;
          const gear={...x.e,equipment:[key],...(target&&weapon?{equipmentTargets:{[target]:weapon}}:{})};
          if(!validEntry(c,gear)||!rosterEntryReady(gear))continue;
          const next=roster.map((r,i)=>x.i===i?gear:r);
          if(rosterCost(next,'official')<=cap&&legal(next)){roster=next;break;}
        }
      }
      const total=picks.reduce((sum,r)=>sum+r.raw+(defend?r.facilityRepair*.7:escort?r.repair*.38:0)+models[r.entry.model]!.hp*.05,0);
      return {roster,score:total};
    }
  };
  for(const i of [0,1]){const built=compile(i);if(built)variants.push(built);}
  const drafted=variants.sort((a,b)=>b.score-a.score)[0];
  if(drafted)return {roster:drafted.roster,diagnostics:{
    threats,cost:rosterCost(drafted.roster,'official'),cap,air:rosterLayers(drafted.roster).air,
    repair:drafted.roster.filter(r=>evaluate(r).repair>0).length,
    coveredThreats:threats.filter((_,i)=>drafted.roster.some(r=>evaluate(r).perThreat[i]!>8)).map(e=>e.model),
  }};
  return undefined;
}
