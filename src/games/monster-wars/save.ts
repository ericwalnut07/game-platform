import { hasInfernoM39Review, hasInfernoM37Review, hasInfernoFusionReview, earlyEnemyBoostFor, hasEarlyReinforcements, hasM16InfernoFormation, hasInfernoLineup, hasInfernoEscortRevision, hasM04Lineup, hasM05M08Lineup, hasM09M12Lineup, hasM15InfernoLineup, hasM13M14InfernoReview, hasM18InfernoReview, hasM20InfernoReview, hasM24InfernoReview, hasM22M23InfernoReview, hasAdvancedInfernoReview, hasMidLateInfernoReview, hasEndgameInfernoReview, hasBossSupportInfernoReview, hasLateDefendersInfernoReview, hasLateRecoveryInfernoReview, hasDefenseBossInfernoReview, hasGroupedLateInfernoReview, hasLateChapterInfernoReview, hasMidChapterInfernoReview, hasM17M19InfernoReview, hasM16InfernoReview } from './campaign-balance';
import { compatibleMagazines, magazineIds } from './magazines';
import { omnicronOrgan } from './omnicron';
import { genesionForms } from './genesion-forms';
import { battleMission, genesionEvolutionGroups, stopResistance } from './battle-state';
import { designatedEquipment, designationTargets, equipment, models, unlocks, weapons } from './catalog';
import { availableMagazines, available, directMission, campaignGroups, campaignMaxLevel, campaignMissionIds, favoriteLimit, favoriteNameLimit, freshCampaign, level, totalXp, validEntry, type Campaign, type DirectSortie } from './campaign';
import type { Battle } from './battle-state';
import { fortificationCells, legacyFortMaxHp } from './fortifications';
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
      const entry=e as {model:unknown;weapons:unknown;equipment:unknown;automatic?:unknown;magazine?:unknown};
      return entry&&typeof entry.model==='string'&&(entry.magazine===undefined||compatibleMagazines(entry.model).some(id=>id===entry.magazine))&&(entry.automatic===undefined||typeof entry.automatic==='boolean')&&Array.isArray(entry.weapons)&&entry.weapons.every(x=>typeof x==='string')&&
        Array.isArray(entry.equipment)&&entry.equipment.every(x=>typeof x==='string');
    }));
}
function validateLastLoadouts(c:Campaign){
  const memory=c.lastLoadout;
  return memory===undefined||!!memory&&typeof memory==='object'&&!Array.isArray(memory)&&
    Object.entries(memory).every(([model,entry])=>Object.hasOwn(models,model)&&entry?.model===model&&
      entry.automatic===undefined&&Array.isArray(entry.weapons)&&Array.isArray(entry.equipment)&&validEntry(c,entry)&&
      (entry.equipmentTargets===undefined||!!entry.equipmentTargets&&typeof entry.equipmentTargets==='object'&&!Array.isArray(entry.equipmentTargets)&&
        Object.entries(entry.equipmentTargets).every(([id,target])=>designatedEquipment.some(key=>key===id&&entry.equipment.includes(key)&&
          designationTargets(key,model,entry.weapons).includes(target)))));
}
function validateCampaign(c:Campaign,legacy:boolean,direct?:DirectSortie){
  return c&&(c.bestiary===undefined||Array.isArray(c.bestiary)&&new Set(c.bestiary).size===c.bestiary.length&&c.bestiary.every(id=>enemyModels.includes(id)))&&Array.isArray(c.open)&&freshCampaign().open.every(id=>legacy&&id==='W45'||c.open.includes(id))&&
    c.open.every(id=>direct&&magazineIds.some(m=>m===id)||Object.hasOwn(models,id)||Object.hasOwn(weapons,id)||Object.hasOwn(equipment,id))&&
    integer(c.xp)&&integer(c.nextBattle,1)&&numbers(c.levels,0,totalXp(campaignMaxLevel(c)))&&numbers(c.wins)&&numbers(c.receipts)&&
    c.merits&&Object.values(c.merits).every(s=>numbers(s))&&validateLastLoadouts(c)&&Array.isArray(c.roster)&&c.roster.every(e=>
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
    knownIds(report.newItems,[...c.open,...availableMagazines(c)])&&knownIds(report.newGroups,campaignGroups(c))&&
    knownIds(report.newMissions,campaignMissionIds(c))&&knownIds(report.newEnemies,c.bestiary??[])&&
    Array.isArray(report.merits)&&new Set(report.merits.map(m=>meritId(m.model,m.index))).size===report.merits.length&&
    report.merits.every(m=>Object.hasOwn(models,m.model)&&integer(m.index,0,(models[m.model]?.merits?.length??0)-1)&&
      integer(m.before)&&integer(m.after,m.before+1));
}
function validateBattle(b:Battle,c:Campaign,rules:RulesVersion){
  const m=battleMission(b);
  if(b.earlyEnemyBoost!==undefined&&(c.edition!=='official'||!m.formal||b.earlyEnemyBoost!==1||earlyEnemyBoostFor(m.number,b.difficulty)!==1))return false;
  if(b.growthCurve!==undefined&&b.growthCurve!=='B')return false;
  if(b.campaignBalance!==undefined&&((b.campaignBalance!==1&&b.campaignBalance!==2&&b.campaignBalance!==3&&b.campaignBalance!==4&&b.campaignBalance!==5&&b.campaignBalance!==6&&b.campaignBalance!==7&&b.campaignBalance!==8&&b.campaignBalance!==9&&b.campaignBalance!==10&&b.campaignBalance!==11&&b.campaignBalance!==12&&b.campaignBalance!==13&&b.campaignBalance!==14&&b.campaignBalance!==15&&b.campaignBalance!==16&&b.campaignBalance!==17&&b.campaignBalance!==18&&b.campaignBalance!==19&&b.campaignBalance!==20&&b.campaignBalance!==21&&b.campaignBalance!==22&&b.campaignBalance!==23&&b.campaignBalance!==24&&b.campaignBalance!==25&&b.campaignBalance!==26&&b.campaignBalance!==27&&b.campaignBalance!==28&&b.campaignBalance!==29&&b.campaignBalance!==30&&b.campaignBalance!==31&&b.campaignBalance!==32&&b.campaignBalance!==33&&b.campaignBalance!==34&&b.campaignBalance!==35&&b.campaignBalance!==36&&b.campaignBalance!==37&&b.campaignBalance!==38&&b.campaignBalance!==39&&b.campaignBalance!==40&&b.campaignBalance!==41&&b.campaignBalance!==42&&b.campaignBalance!==43&&b.campaignBalance!==44&&b.campaignBalance!==45&&b.campaignBalance!==46&&b.campaignBalance!==47&&b.campaignBalance!==48&&b.campaignBalance!==49&&b.campaignBalance!==50&&b.campaignBalance!==51&&b.campaignBalance!==52&&b.campaignBalance!==53&&b.campaignBalance!==54&&b.campaignBalance!==55&&b.campaignBalance!==56)||c.edition!=='official'))return false;
  if(b.campaignBalance===29&&!hasEarlyReinforcements(b.mission,b.difficulty))return false;
  if(b.campaignBalance===30&&!hasM16InfernoFormation(b.mission,b.difficulty))return false;
  if(b.campaignBalance===31&&!hasInfernoLineup(b.mission,b.difficulty))return false;
  if(b.campaignBalance===32&&!hasInfernoEscortRevision(b.mission,b.difficulty))return false;
  if(b.campaignBalance===33&&!hasM04Lineup(b.mission,b.difficulty))return false;
  if(b.campaignBalance===41&&!hasM17M19InfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===43&&!hasM22M23InfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===44&&!hasMidChapterInfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===45&&!hasLateChapterInfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===47&&!hasGroupedLateInfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===50&&!hasEndgameInfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===56&&!hasInfernoM39Review(b.mission,b.difficulty))return false;
  if(b.campaignBalance===55&&!hasInfernoM37Review(b.mission,b.difficulty))return false;
  if(b.campaignBalance===54&&!hasInfernoFusionReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===53&&!hasBossSupportInfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===52&&!hasLateDefendersInfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===51&&!hasLateRecoveryInfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===49&&!hasDefenseBossInfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===48&&!hasMidLateInfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===46&&!hasAdvancedInfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===42&&!hasM24InfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===40&&!hasM20InfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===39&&!hasM18InfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===38&&!hasM16InfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===37&&!hasM13M14InfernoReview(b.mission,b.difficulty))return false;
  if(b.campaignBalance===36&&!hasM15InfernoLineup(b.mission,b.difficulty))return false;
  if(b.campaignBalance===35&&!hasM09M12Lineup(b.mission,b.difficulty))return false;
  if(b.campaignBalance===34&&!hasM05M08Lineup(b.mission,b.difficulty))return false;
  if(b.bossBalance!==undefined&&(b.bossBalance!==1||c.edition!=='official'))return false;
  if(b.stage!==undefined&&(b.mission!=='M40'||![1,2].includes(b.stage)))return false;
  const cell=(at:Cell)=>Array.isArray(at)&&at.length===2&&at.every(n=>integer(n))&&inside(at,b.size);
  const fortCells=new Set<string>();
  return (!b.automation||(rules>=2&&b.side==='player'&&!b.result&&['run','end'].includes(b.automation)))&&integer(b.id,1,c.nextBattle-1)&&integer(b.round,1,m.limit)&&integer(b.revision)&&
    b.size===m.size&&(c.edition==='official'?['normal','hard','inferno'].includes(b.difficulty):['easy','normal'].includes(b.difficulty))&&['player','enemy'].includes(b.side)&&
    (!b.result||['win','loss','retreat'].includes(b.result))&&Array.isArray(b.terrain)&&b.terrain.length===b.size*b.size&&
    b.terrain.every(t=>['plain','road','forest','rubble','building','mountain','water','fort'].includes(t))&&Array.isArray(b.units)&&
    (b.fortifications===undefined||!!b.fortifications&&typeof b.fortifications==='object'&&!Array.isArray(b.fortifications)&&
      Object.entries(b.fortifications).every(([key,fort])=>{
        if(!/^\d+,\d+$/.test(key))return false;
        const at=key.split(',').map(Number) as Cell;
        return cell(at)&&String(at)===key&&!!fort&&(fort.size===undefined||fort.size===2)&&
          (fort.maxHp===undefined?(fort.hp===undefined?fort.size===undefined:integer(fort.hp,1,legacyFortMaxHp)):
            fort.size===2&&integer(fort.maxHp,7)&&fort.maxHp%7===0&&integer(fort.hp,1,fort.maxHp))&&
          integer(fort.percent,30,40)&&fort.percent%2===0&&b.units.some(u=>u.id===fort.source&&u.model==='fortEngineer'&&u.side===fort.side)&&
          fortificationCells(at,fort.size??1).every(p=>{
            const k=String(p);
            if(!cell(p)||fortCells.has(k)||!['plain','road'].includes(b.terrain[p[1]*b.size+p[0]]!))return false;
            fortCells.add(k);return true;
          });
      }))&&
    Array.isArray(b.spawned)&&b.spawned.every(id=>m.waves.some(w=>w.id===id))&&
    new Set(b.units.map(u=>u.id)).size===b.units.length&&b.units.every(u=>Object.hasOwn(models,u.model)&&
      (u.flightLayer===undefined||!!models[u.model]?.airMove&&['ground','air'].includes(u.flightLayer))&&
      (u.turnedInPlace===undefined||u.turnedInPlace===true&&u.usedMovement===true&&u.moved===0&&u.move===false)&&
      ['player','enemy'].includes(u.side)&&cell(u.at)&&integer(u.facing,0,3)&&integer(u.hp,0,u.maxHp)&&integer(u.maxHp,1)&&integer(u.atk)&&
      (!u.bound||(u.bound.frozen===undefined||u.bound.frozen===true)&&integer(u.bound.through,0,b.round+1)&&u.bound.immuneThrough===u.bound.through+1&&b.units.some(source=>source.id===u.bound?.source))&&
      (u.armorBreak===undefined||integer(u.armorBreak,1,4))&&(u.regenerationSuppressed===undefined||integer(u.regenerationSuppressed,1,4))&&
      (u.magazine===undefined||u.side==='player'&&compatibleMagazines(u.model).includes(u.magazine)&&availableMagazines(c).includes(u.magazine))&&
      (u.suppression===undefined||c.edition==='official'&&u.suppression!==null&&[10,15].includes(u.suppression.percent)&&integer(u.suppression.through,b.round,b.round+1))&&
      Array.isArray(u.weapons)&&u.weapons.every(id=>Object.hasOwn(weapons,id))&&Array.isArray(u.equipment)&&u.equipment.every(id=>Object.hasOwn(equipment,id))&&
      numbers(u.ammo)&&numbers(u.capacity)&&Object.entries(u.ammo).every(([id,n])=>integer(n,0,u.capacity[id]))&&
      numbers(u.parts)&&numbers(u.partMax)&&Object.entries(u.parts).every(([id,n])=>integer(n,0,u.partMax[id]))&&numbers(u.cooldown)&&
      (u.carrierRound===undefined||u.model==='R19'&&u.side==='enemy'&&!!m.carrierGeneration&&
        integer(u.carrierRound,1,b.round)&&u.carrierRound%m.carrierGeneration.interval===0)&&
      (u.carrierSource===undefined||u.side==='enemy'&&!!m.carrierGeneration&&
        m.carrierGeneration.modelByHangar.includes(u.model)&&u.id.startsWith(u.carrierSource+':launch:')&&
        b.units.some(source=>source.id===u.carrierSource&&source.model==='R19'&&source.side==='enemy'))&&
      (u.scoutDistance===undefined||u.model==='scoutCar'&&integer(u.scoutDistance,0,b.size*2))&&
      (u.escortIndex===undefined||u.model==='transport'&&b.mission==='M20'&&integer(u.escortIndex,0,(battleMission(b).escort?.route.length??0)-1))&&
      (u.automatic===undefined||u.side==='player'&&u.model!=='facility'&&typeof u.automatic==='boolean')&&
      (!u.order||u.side==='player'&&u.model!=='facility'&&
        (u.order.kind==='free'||(u.order.kind==='guardPoint'?cell(u.order.at):
          (u.order.kind==='focus'||u.order.kind==='guard')&&typeof u.order.target==='string')))&&
      (u.genesionEvolution===undefined||u.model==='B04'&&genesionEvolutionGroups.includes(u.genesionEvolution))&&
      (u.genesionDamage===undefined||u.model==='B04'&&Array.isArray(u.genesionDamage)&&
        new Set(u.genesionDamage.map(entry=>entry.group)).size===u.genesionDamage.length&&
        u.genesionDamage.every(entry=>genesionEvolutionGroups.includes(entry.group)&&integer(entry.amount,1)))&&
      (u.resistAdaptations===undefined||u.model==='resistStriker'&&Array.isArray(u.resistAdaptations)&&
        u.resistAdaptations.length<=2&&new Set(u.resistAdaptations.map(e=>e?.attribute)).size===u.resistAdaptations.length&&
        u.resistAdaptations.every(e=>e&&['gun','shell','blast','heat','cold','electric','beam','impact'].includes(e.attribute)&&
          integer(e.until,b.round,b.round+3)))&&
      (u.omnicronPhase===undefined||u.model==='R20'&&integer(u.omnicronPhase,1,3))&&
      (u.omnicronAdaptation===undefined||u.model==='R20'&&Array.isArray(u.omnicronAdaptation)&&
        u.omnicronAdaptation.length<=(u.omnicronPhase===2?2:1)&&new Set(u.omnicronAdaptation.map(a=>a.attribute)).size===u.omnicronAdaptation.length&&
        u.omnicronAdaptation.every(a=>['gun','shell','blast','heat','cold','electric','beam','impact'].includes(a.attribute)&&integer(a.until,1,b.round+3)))&&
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
      (u.commandCredits===undefined||u.model==='commandCar'&&Array.isArray(u.commandCredits)&&u.commandCredits.length<=3&&
        new Set(u.commandCredits).size===u.commandCredits.length&&u.commandCredits.every(id=>
          b.units.some(target=>target.id===id&&target.side===u.side&&target.commands?.[u.id]!==undefined)))&&
      (!u.commands||numbers(u.commands,15,30)&&Object.entries(u.commands).every(([id,power])=>
        b.units.some(source=>source.id===id&&source.id!==u.id&&source.side===u.side&&source.hp>0&&
          (source.model==='commandCar'&&u.side==='player'&&!['facility','transport'].includes(u.model)||
           models[u.model]?.group==='ロボット'&&(source.model==='R15'&&power===15||
             source.model==='R19'&&power===20&&models[u.model]?.layer==='air')))))&&
      (!u.barriers||numbers(u.barriers,1,50)&&Object.keys(u.barriers).every(id=>b.units.some(source=>source.id===id&&source.side===u.side)))&&
      (!u.analysis||typeof u.analysis==='object'&&!Array.isArray(u.analysis)&&Object.entries(u.analysis).every(([id,effect])=>
        !!effect&&integer(effect.bonus,1,40)&&(effect.part===undefined||typeof effect.part==='string'&&Object.hasOwn(u.partMax,effect.part))&&
        b.units.some(source=>source.id===id&&source.side!==u.side)))&&
      (!u.burn||integer(u.burn.remaining,1,4)&&b.units.some(s=>s.id===u.burn?.source))&&
      (u.usedOrgans===undefined||['B04','K23','K26','R17','R19','R20'].includes(u.model)&&Array.isArray(u.usedOrgans)&&
        new Set(u.usedOrgans).size===u.usedOrgans.length&&u.usedOrgans.every(id=>u.model==='R20'?u.weapons.some(w=>omnicronOrgan(w)===id):u.model==='R19'?u.weapons.includes(id):u.model==='K23'?['heatHead','coldHead','beamHead','body'].includes(id):u.model==='K26'?['headHorn','heatOrgan','legs','tailSpines'].includes(id):u.model==='R17'?['mainTurret','turretL','turretR','aaTurret','engine'].includes(id):id==='wings'||Object.hasOwn(u.partMax,id)))&&
      (u.attacksLeft===undefined||(['B04','K23','K26','R17','R20'].includes(u.model)||['hard','inferno'].includes(b.difficulty))&&integer(u.attacksLeft,0,['B04','K23','K26','R17','R20'].includes(u.model)?3:models[u.model]?.hardActions??0))&&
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
    if((official||version>=3)&&!Array.isArray(e.payload.campaign.bestiary)||(official||version===4)&&!validateFavorites(e.payload.campaign.favorites)||check!==checksum(JSON.stringify(body))||!validateCampaign(e.payload.campaign,!official&&version===1,direct)||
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
