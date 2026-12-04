import { genesionForms } from './genesion-forms';
import { battleMission, genesionEvolutionGroups, stopResistance } from './battle-state';
import { equipment, models, unlocks, weapons } from './catalog';
import { available, directMission, campaignGroups, campaignMissionIds, favoriteLimit, favoriteNameLimit, freshCampaign, level, totalXp, validEntry, type Campaign, type DirectSortie } from './campaign';
import type { Battle } from './battle-state';
import { cellsOf, inside, occupied } from './grid';
import { enemyModels } from './encyclopedia';
import { meritId } from './official-ids';
import type { Cell, RulesVersion } from './types';

export type Progress = { campaign:Campaign; battle?:Battle|undefined };
export const officialSaveVersions = {schemaVersion:1,rulesVersion:1,contentVersion:2} as const;
export type SaveEdition = 'prototype'|'official';
export type Envelope = {
  gameId:'monster-wars';
  saveId:string; revision:number; payload:Progress; checksum:string; direct?:string;
} & ({edition?:never; schemaVersion:RulesVersion|4; rulesVersion:RulesVersion; contentVersion:RulesVersion}
  | ({edition:'official'} & typeof officialSaveVersions));
const checksum=(s:string)=>{
  let hash=2166136261;
  for(let i=0;i<s.length;i++)hash=Math.imul(hash^s.charCodeAt(i),16777619);
  return (hash>>>0).toString(16);
};
export function encode(payload:Progress,saveId:string,previous?:Envelope,direct?:DirectSortie):Envelope{
  const official=payload.campaign.edition==='official';
  if(previous&&(previous.edition==='official')!==official)throw Error('セーブのエディションが異なります');
  const versions=official?{edition:'official',...officialSaveVersions} as const:{schemaVersion:4,rulesVersion:3,contentVersion:3} as const;
  const envelope={gameId:'monster-wars',...versions,...(direct?{direct:directKey(direct)}:{}),
    saveId:previous?.saveId??saveId,
    revision:(previous?.revision??0)+1,payload:{...payload,campaign:{...payload.campaign,favorites:payload.campaign.favorites??[]}}} as const;
  return {...envelope,checksum:checksum(JSON.stringify(envelope))};
}
function integer(x:unknown,min=0,max=Number.MAX_SAFE_INTEGER):x is number{
  return typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
}
function numbers(x:unknown,min=0,max=Number.MAX_SAFE_INTEGER){
  return !!x&&typeof x==='object'&&!Array.isArray(x)&&Object.values(x).every(v=>integer(v,min,max));
}
function validateFavorites(value:unknown){
  return Array.isArray(value)&&value.length<=favoriteLimit&&new Set(value.map(f=>f?.slot)).size===value.length&&value.every(f=>
    f&&integer(f.slot,1,favoriteLimit)&&typeof f.name==='string'&&f.name.trim()&&Array.from(f.name).length<=favoriteNameLimit&&
    Array.isArray(f.roster)&&f.roster.every((e:unknown)=>{
      const entry=e as {model:unknown;weapons:unknown;equipment:unknown;automatic?:unknown};
      return entry&&typeof entry.model==='string'&&(entry.automatic===undefined||typeof entry.automatic==='boolean')&&Array.isArray(entry.weapons)&&entry.weapons.every(x=>typeof x==='string')&&
        Array.isArray(entry.equipment)&&entry.equipment.every(x=>typeof x==='string');
    }));
}
function validateCampaign(c:Campaign,legacy:boolean){
  return c&&(c.bestiary===undefined||Array.isArray(c.bestiary)&&new Set(c.bestiary).size===c.bestiary.length&&c.bestiary.every(id=>enemyModels.includes(id)))&&Array.isArray(c.open)&&freshCampaign().open.every(id=>legacy&&id==='W45'||c.open.includes(id))&&
    c.open.every(id=>Object.hasOwn(models,id)||Object.hasOwn(weapons,id)||Object.hasOwn(equipment,id))&&
    integer(c.xp)&&integer(c.nextBattle,1)&&numbers(c.levels,0,totalXp(50))&&numbers(c.wins)&&numbers(c.receipts)&&
    c.merits&&Object.values(c.merits).every(s=>numbers(s))&&Array.isArray(c.roster)&&c.roster.every(e=>
      e&&Array.isArray(e.weapons)&&Array.isArray(e.equipment)&&validEntry(c,e));
}
function knownIds(value:unknown,known:readonly string[]){
  return Array.isArray(value)&&new Set(value).size===value.length&&value.every(id=>known.includes(id));
}
function validateReport(b:Battle,c:Campaign){
  const report=b.report;
  if(report===undefined)return true;
  return !!b.result&&!!report&&(b.result==='win'?['first','repeat'].includes(report.clear):report.clear==='none')&&
    integer(report.xpBefore)&&integer(report.xpAfter,report.xpBefore)&&
    report.xpAfter-report.xpBefore===(c.receipts[b.id]??0)&&
    knownIds(report.newItems,c.open)&&knownIds(report.newGroups,campaignGroups(c))&&
    knownIds(report.newMissions,campaignMissionIds(c))&&knownIds(report.newEnemies,c.bestiary??[])&&
    Array.isArray(report.merits)&&new Set(report.merits.map(m=>meritId(m.model,m.index))).size===report.merits.length&&
    report.merits.every(m=>Object.hasOwn(models,m.model)&&integer(m.index,0,(models[m.model]?.merits?.length??0)-1)&&
      integer(m.before)&&integer(m.after,m.before+1));
}
function validateBattle(b:Battle,c:Campaign,rules:RulesVersion){
  const m=battleMission(b);
  if(b.stage!==undefined&&(b.mission!=='M40'||![1,2].includes(b.stage)))return false;
  const cell=(at:Cell)=>Array.isArray(at)&&at.length===2&&at.every(n=>integer(n))&&inside(at,b.size);
  return (!b.automation||(rules>=2&&b.side==='player'&&!b.result&&['run','end'].includes(b.automation)))&&integer(b.id,1,c.nextBattle-1)&&integer(b.round,1,m.limit)&&integer(b.revision)&&
    b.size===m.size&&(c.edition==='official'?['normal','hard','inferno'].includes(b.difficulty):['easy','normal'].includes(b.difficulty))&&['player','enemy'].includes(b.side)&&
    (!b.result||['win','loss','retreat'].includes(b.result))&&Array.isArray(b.terrain)&&b.terrain.length===b.size*b.size&&
    b.terrain.every(t=>['plain','road','forest','rubble','building','mountain','water','fort'].includes(t))&&Array.isArray(b.units)&&
    Array.isArray(b.spawned)&&b.spawned.every(id=>m.waves.some(w=>w.id===id))&&
    new Set(b.units.map(u=>u.id)).size===b.units.length&&b.units.every(u=>Object.hasOwn(models,u.model)&&
      (u.flightLayer===undefined||!!models[u.model]?.airMove&&['ground','air'].includes(u.flightLayer))&&
      ['player','enemy'].includes(u.side)&&cell(u.at)&&integer(u.facing,0,3)&&integer(u.hp,0,u.maxHp)&&integer(u.maxHp,1)&&integer(u.atk)&&
      (!u.bound||integer(u.bound.through,0,b.round+1)&&u.bound.immuneThrough===u.bound.through+1&&b.units.some(source=>source.id===u.bound?.source))&&
      (u.armorBreak===undefined||integer(u.armorBreak,1,4))&&(u.regenerationSuppressed===undefined||integer(u.regenerationSuppressed,1,4))&&
      Array.isArray(u.weapons)&&u.weapons.every(id=>Object.hasOwn(weapons,id))&&Array.isArray(u.equipment)&&u.equipment.every(id=>Object.hasOwn(equipment,id))&&
      numbers(u.ammo)&&numbers(u.capacity)&&Object.entries(u.ammo).every(([id,n])=>integer(n,0,u.capacity[id]))&&
      numbers(u.parts)&&numbers(u.partMax)&&Object.entries(u.parts).every(([id,n])=>integer(n,0,u.partMax[id]))&&numbers(u.cooldown)&&
      (u.escortIndex===undefined||u.model==='transport'&&b.mission==='M20'&&integer(u.escortIndex,0,(battleMission(b).escort?.route.length??0)-1))&&
      (u.automatic===undefined||u.side==='player'&&u.model!=='facility'&&typeof u.automatic==='boolean')&&
      (!u.order||u.side==='player'&&u.model!=='facility'&&
        (u.order.kind==='free'||['focus','guard'].includes(u.order.kind)&&typeof u.order.target==='string'))&&
      (u.genesionEvolution===undefined||u.model==='B04'&&genesionEvolutionGroups.includes(u.genesionEvolution))&&
      (u.genesionDamage===undefined||u.model==='B04'&&Array.isArray(u.genesionDamage)&&
        new Set(u.genesionDamage.map(entry=>entry.group)).size===u.genesionDamage.length&&
        u.genesionDamage.every(entry=>genesionEvolutionGroups.includes(entry.group)&&integer(entry.amount,1)))&&
      (u.resistAdaptations===undefined||u.model==='resistStriker'&&Array.isArray(u.resistAdaptations)&&
        u.resistAdaptations.length<=2&&new Set(u.resistAdaptations.map(e=>e?.attribute)).size===u.resistAdaptations.length&&
        u.resistAdaptations.every(e=>e&&['gun','shell','blast','heat','cold','electric','beam','impact'].includes(e.attribute)&&
          integer(e.until,b.round,b.round+3)))&&
      (u.robotAdaptation===undefined||u.model==='R16'&&['gun','shell','blast','heat','cold','electric','beam','impact'].includes(u.robotAdaptation.attribute)&&integer(u.robotAdaptation.until,1,b.round+3))&&
      (u.titanMode===undefined||u.model==='R18'&&typeof u.titanMode.melee==='boolean'&&integer(u.titanMode.since,1,b.round))&&
      (u.chimeraMode===undefined||u.model==='B02'&&typeof u.chimeraMode.biological==='boolean'&&integer(u.chimeraMode.since,1,b.round))&&
      (u.genesionAdaptation===undefined||u.model==='B04'&&Array.isArray(u.genesionAdaptation)&&
        u.genesionAdaptation.length<=(genesionForms[u.genesionForm??'bio-dominant']?.adaptationSlots??0)&&
        new Set(u.genesionAdaptation.map(e=>e.attribute)).size===u.genesionAdaptation.length&&
        u.genesionAdaptation.every(e=>['gun','shell','blast','heat','cold','electric','beam','impact'].includes(e.attribute)&&
          integer(e.until,b.round,b.round+3)))&&
      (u.genesionForm===undefined||u.model==='B04'&&Object.hasOwn(genesionForms,u.genesionForm))&&
      (u.disruptionThrough===undefined||integer(u.disruptionThrough,b.round,b.round+2))&&
      (u.electronicStop===undefined||!!u.electronicStop&&integer(u.electronicStop.through,b.round-1,b.round+1)&&
        (u.electronicStop.reduced===undefined||u.electronicStop.reduced===true&&stopResistance(u)!=='standard')&&
        u.electronicStop.immuneThrough===u.electronicStop.through+1)&&
      (u.creditedSupport===undefined||u.creditedSupport!==null&&typeof u.creditedSupport==='object'&&
        !Array.isArray(u.creditedSupport)&&Object.entries(u.creditedSupport).every(([kind,value])=>
          (kind==='analysis'||kind==='barrier')&&value===true))&&
      (!u.commands||numbers(u.commands,15,15)&&Object.keys(u.commands).every(id=>
        b.units.some(source=>source.id===id&&source.id!==u.id&&source.side===u.side&&source.model==='R15'&&source.hp>0))&&
        models[u.model]?.group==='ロボット')&&
      (!u.barriers||numbers(u.barriers,1,50)&&Object.keys(u.barriers).every(id=>b.units.some(source=>source.id===id&&source.side===u.side)))&&
      (!u.analysis||typeof u.analysis==='object'&&!Array.isArray(u.analysis)&&Object.entries(u.analysis).every(([id,effect])=>
        !!effect&&integer(effect.bonus,1,40)&&(effect.part===undefined||typeof effect.part==='string'&&Object.hasOwn(u.partMax,effect.part))&&
        b.units.some(source=>source.id===id&&source.side!==u.side)))&&
      (!u.burn||integer(u.burn.remaining,1,4)&&b.units.some(s=>s.id===u.burn?.source))&&
      (u.usedOrgans===undefined||u.model==='B04'&&Array.isArray(u.usedOrgans)&&
        new Set(u.usedOrgans).size===u.usedOrgans.length&&u.usedOrgans.every(id=>id==='wings'||Object.hasOwn(u.partMax,id)))&&
      (u.attacksLeft===undefined||(u.model==='B04'||['hard','inferno'].includes(b.difficulty))&&integer(u.attacksLeft,0,u.model==='B04'?3:models[u.model]?.hardActions??0))&&
      (!u.flightBlock||!!models[u.model]?.airMove&&integer(u.flightBlock.through,b.round-1,b.round+2)&&u.flightBlock.immuneThrough===u.flightBlock.through+1)&&
      (!u.chill||integer(u.chill.through,b.round,b.round+3)&&b.units.some(s=>s.id===u.chill?.source)))&&
    occupied(b).size===b.units.filter(u=>u.hp>0).flatMap(cellsOf).length&&
    b.units.filter(u=>u.hp>0).flatMap(cellsOf).every(m=>cell(m.at))&&
    Array.isArray(b.log)&&b.log.every(l=>typeof l==='string')&&
    (!b.warning||b.units.some(u=>u.id===b.warning?.source&&u.weapons.includes(b.warning.weapon))&&
      cell(b.warning.target.at)&&Array.isArray(b.warning.cells)&&b.warning.cells.every(cell))&&
    (b.result!=='win'||Object.hasOwn(c.receipts,b.id))&&
    (b.newBestiary===undefined||knownIds(b.newBestiary,c.bestiary??[]))&&validateReport(b,c);
}
const directKey=(direct:DirectSortie)=>direct.difficulty+':'+direct.mission+(direct.stage===undefined?'':':'+direct.stage);
export function decode(input:unknown,edition:SaveEdition='prototype',direct?:DirectSortie):Envelope {
  try{
    const e=input as Envelope;
    const version=e.schemaVersion;
    const official=edition==='official';
    if(e.direct!==(direct?directKey(direct):undefined)||direct&&(!official||!directMission(direct.mission,direct.difficulty,direct.stage)))throw Error();
    const validVersions=official?e.edition==='official'&&Object.entries(officialSaveVersions).every(([key,value])=>Reflect.get(e,key)===value):
      e.edition===undefined&&[1,2,3,4].includes(version)&&e.rulesVersion===Math.min(3,version)&&e.contentVersion===Math.min(3,version);
    if(e.gameId!=='monster-wars'||!validVersions||
      !integer(e.revision,1)||typeof e.saveId!=='string'||!e.payload)throw Error();
    const {campaign,battle:b}=e.payload;
    if(official?campaign.edition!=='official':campaign.edition!==undefined)throw Error();
    if(official&&(!Object.keys(campaign.wins).every(key=>/^(normal|hard|inferno):M(?:0[1-9]|[1-3][0-9]|40)$/.test(key))||
      b&&(b.rules!==3||b.trialStage!==direct?.stage||b.trialStage!==undefined&&b.stage!==b.trialStage||!(direct?b.mission===direct.mission&&b.difficulty===direct.difficulty:available(campaign,b.mission,b.difficulty)))))throw Error();
    if(!official&&b&&(version===1?b.rules!==undefined:b.rules!==1&&b.rules!==2&&(b.rules!==3||version<3)))throw Error();
    const {checksum:check,...body}=e;
    if((official||version>=3)&&!Array.isArray(e.payload.campaign.bestiary)||(official||version===4)&&!validateFavorites(e.payload.campaign.favorites)||check!==checksum(JSON.stringify(body))||!validateCampaign(e.payload.campaign,!official&&version===1)||
       b&&!validateBattle(b,e.payload.campaign,b.rules??1))throw Error();
    return e;
  }catch{throw Error('セーブの内容・バージョンを確認できません');}
}

function upgradeRules(e:Envelope):Progress {
  if(e.schemaVersion===3)return e.payload;
  if(e.schemaVersion===2)return {...e.payload,campaign:{...e.payload.campaign,bestiary:[]}};
  const {campaign,battle}=e.payload;
  const unlocked=new Set([...campaign.open,...unlocks[0]]);
  for(const [index,mission] of ['MVP01','MVP02'].entries()){
    if(campaign.wins['easy:'+mission]||campaign.wins['normal:'+mission]){
      for(const id of unlocks[index+1]??[])unlocked.add(id);
    }
  }
  return {campaign:{...campaign,open:[...unlocked],bestiary:[]},...(battle?{battle:{...battle,rules:1 as const}}:{})};
}

export function upgradeSave(e:Envelope):Progress {
  if(e.edition==='official'||e.schemaVersion===4)return e.payload;
  const progress=upgradeRules(e),c=progress.campaign;
  let xp=c.xp;
  const levels=Object.fromEntries(Object.entries(c.levels).map(([group,assigned])=>{
    const spent=totalXp(level(assigned));
    xp+=assigned-spent;
    return [group,spent];
  }));
  if(!Number.isSafeInteger(xp))throw Error('経験値を安全に移行できません');
  return {...progress,campaign:{...c,xp,levels,favorites:[]}};
}
