import { compatibleMagazines, directMagazineRights, ownedMagazines } from './magazines';
import { deploymentPositions, type Occupant } from './grid';
import { isThreeDifficulty, threeDifficulties } from './three-difficulty';
import { missionFortyStage } from './mission-forty';
import { designatedEquipment, designationTargets, compatible, duplicateRates, equipment, models, unlocks, modelFor, weapons, officialEquipmentCompatible, loadoutItemCost } from './catalog';
import { ceiling, debrief, missionIds, missionFor, missionTerrain, recommended } from './missions';
import type { Difficulty, Metric, Mission, RosterEntry } from './types';

import { officialStageUnlocked } from './official-campaign';
import { officialRewards, unlockedOfficialContent } from './official-unlocks';
import { officialVariant } from './official-content';
import { isOfficialMissionId, playableOfficialIds, type OfficialDifficulty } from './official-ids';

export type Stats = Partial<Record<Metric,number>>;
export type Campaign = {
  edition?: 'official';
  bestiary?: string[];
  favorites?: Favorite[];
  lastLoadout?: Record<string,RosterEntry>;
  open: string[]; wins: Record<string,number>; xp: number; levels: Record<string,number>;
  merits: Record<string,Stats>; roster: RosterEntry[]; nextBattle: number;
  receipts: Record<number,number>;
};
export const freshCampaign = (edition?:'official'):Campaign => ({
  ...(edition?{edition,favorites:[]}:{}),
  bestiary:[],open:edition?officialRewards('normal',0):[...unlocks[0]],wins:{},xp:0,levels:{},merits:{},nextBattle:1,receipts:{},
  roster:['tank','tank','apc','apc','infantry','infantry'].map(model=>({
    model,weapons:model==='tank'?['W09']:model==='infantry'?['W01']:[],equipment:[],
  })),
});
export const officialMaxLevel = 60;
const prototypeMaxLevel = 50;
export const campaignMaxLevel = (c:Pick<Campaign,'edition'>) => c.edition==='official'?officialMaxLevel:prototypeMaxLevel;
export const nextXp = (l:number) => 100+10*l+2*l*l;
export const totalXp = (l:number) => Array.from({length:l-1},(_,i)=>nextXp(i+1)).reduce((a,b)=>a+b,0);
export function level(xp:number) {
  let l=1;
  while(l<officialMaxLevel && xp>=nextXp(l)) xp-=nextXp(l++);
  return l;
}
export function allocate(c:Campaign,group:string,requested:number):Campaign {
  if(!c.open.some(id=>models[id]?.group===group) || !Number.isSafeInteger(requested) || requested<=0) return c;
  const current=c.levels[group]??0, amount=Math.min(requested,c.xp,totalXp(campaignMaxLevel(c))-current);
  return amount>0?{...c,xp:c.xp-amount,levels:{...c.levels,[group]:current+amount}}:c;
}
export const meritThreshold=(base:number,multiplier:number,official=false)=>
  official?Math.ceil(base*multiplier*4/5):base*multiplier;
export const meritLevel = (amount:number,threshold:number,official=false) =>
  [1,3,6,10,15].filter(n=>amount>=meritThreshold(threshold,n,official)).length;
export const meritRanks = (c:Campaign,id:string) => (modelFor(id).merits??[]).map(m=>
  meritLevel(c.merits[id]?.[m.metric]??0,m.threshold,c.edition==='official'));
export function rosterCosts(roster:RosterEntry[],edition?:Campaign['edition']){
  const groups:Record<string,number>={},copies:Record<string,number>={};
  const entries=roster.map((entry,index)=>({entry,index})).sort((a,b)=>
    modelFor(b.entry.model).cost-modelFor(a.entry.model).cost||a.entry.model.localeCompare(b.entry.model)||a.index-b.index);
  const costs=entries.map(({entry,index})=>{
    const m=modelFor(entry.model),group=groups[m.group]??0,copy=copies[entry.model]??0,[g,k]=duplicateRates[m.group]??[0,0];
    const adjusted=Math.ceil(m.cost*(100+g*group+k*copy)/100);
    groups[m.group]=group+1;copies[entry.model]=copy+1;
    const weapon=entry.weapons.reduce((s,id)=>s+loadoutItemCost(id,edition),0);
    const gear=entry.equipment.reduce((s,id)=>s+loadoutItemCost(id,edition),0);
    return {index,base:m.cost,duplicate:adjusted-m.cost,weapon,gear,total:adjusted+weapon+gear};
  });
  return costs.sort((a,b)=>a.index-b.index);
}
export const rosterCost=(roster:RosterEntry[],edition?:Campaign['edition'])=>rosterCosts(roster,edition).reduce((sum,c)=>sum+c.total,0);
export const key=(id:string,d:Difficulty)=>d+':'+id;
export const campaignMissionIds = (c:Campaign):readonly [string,...string[]] => c.edition==='official'?playableOfficialIds:missionIds;
export function available(c:Campaign,id:string,d:Difficulty){
  if(c.edition==='official')return isThreeDifficulty(d)&&!!officialVariant(id,d)&&officialStageUnlocked(c.wins,d,id);
  if(d!=='easy'&&d!=='normal')return false;
  const ids=campaignMissionIds(c);
  const i=ids.indexOf(id);
  const prior=ids[i-1];
  return i===0||!!prior&&!!c.wins[key(prior,d)];
}
export function incompatibleEquipment(e:RosterEntry):string[] {
  return e.equipment.filter(id=>!officialEquipmentCompatible(e.model,id,e.weapons));
}
export function validEntry(c:Campaign,e:RosterEntry){
  const slots=models[e.model]?.slots;
  return !!slots && (e.magazine===undefined||c.edition==='official'&&compatibleMagazines(e.model).includes(e.magazine)&&availableMagazines(c).includes(e.magazine)) && (e.automatic===undefined||typeof e.automatic==='boolean') && c.open.includes(e.model) && e.weapons.length<=slots[0] && e.equipment.length<=slots[1] &&
    new Set([...e.weapons,...e.equipment]).size===e.weapons.length+e.equipment.length &&
    e.weapons.every(id=>id.startsWith('W')&&c.open.includes(id)&&compatible(e.model,id,c.edition)) &&
    e.equipment.every(id=>Object.hasOwn(equipment,id)&&c.open.includes(id)&&compatible(e.model,id,c.edition)) &&
    (c.edition!=='official'||(incompatibleEquipment(e).length===0&&
      e.equipment.filter(id=>['P23','P24','P25','P26'].includes(id)).length<=1));
}
// Keep one loadout per model, separate from the roster and its per-unit control mode.
export function removeRosterEntry(c:Campaign,index:number):Campaign {
  const entry=c.roster[index];
  if(!entry)return c;
  const {automatic:_,...loadout}=structuredClone(entry);
  if(loadout.equipmentTargets){
    for(const id of designatedEquipment){
      const target=loadout.equipmentTargets[id];
      if(target===undefined||!loadout.equipment.includes(id)||!designationTargets(id,loadout.model,loadout.weapons).includes(target))
        delete loadout.equipmentTargets[id];
    }
    if(!Object.keys(loadout.equipmentTargets).length)delete loadout.equipmentTargets;
  }
  return {...c,roster:c.roster.filter((_,i)=>i!==index),lastLoadout:{...c.lastLoadout,[entry.model]:loadout}};
}
export function entryToAdd(c:Campaign,model:string):RosterEntry {
  const last=c.lastLoadout?.[model];
  return last?.model===model&&validEntry(c,last)?structuredClone(last):{model,weapons:[],equipment:[]};
}

export function needsAmmoBayTarget(e:RosterEntry):boolean {
  return e.equipment.includes('P24')&&!designationTargets('P24',e.model,e.weapons).includes(e.equipmentTargets?.P24??'');
}
function missingDesignation(e:RosterEntry){
  return designatedEquipment.find(id=>e.equipment.includes(id)&&
    !designationTargets(id,e.model,e.weapons).includes(e.equipmentTargets?.[id]??''));
}
export function rosterEntryReady(e:RosterEntry):boolean {
  const model=models[e.model];
  return !!model&&!missingDesignation(e)&&!model.corePending&&[...model.weapons,...e.weapons].every(id=>weapons[id]&&!weapons[id].corePending)&&
    e.equipment.every(id=>equipment[id]&&!equipment[id].corePending);
}
export function missionFortyPendingEnemies(d:Difficulty):string[]{
  const stages=[missionFortyStage(d,1),missionFortyStage(d,2)];
  return [...new Set(stages.flatMap(stage=>[...stage.enemies,...stage.waves])
    .filter(({model})=>!rosterEntryReady({model,weapons:[],equipment:[]})).map(({model})=>model))];
}
export function missionFortySortieError(c:Campaign,d:Difficulty){
  if(!available(c,'M40',d))return '未解禁';
  return missionFortyPendingEnemies(d).length?'敵の戦闘処理を実装中':'';
}
export type DirectSortie = {mission:string; difficulty:Difficulty; stage?:1|2};
export function directMission(id:string,d:Difficulty,stage?:1|2){
  if(!isThreeDifficulty(d))return undefined;
  if(id==='M40')return missionFortyStage(d,stage??1);
  if(stage!==undefined)return undefined;
  return officialVariant(id,d)?missionFor(id,undefined,d):undefined;
}
export function directPendingEnemies(id:string,d:Difficulty,stage?:1|2){
  if(id==='M40'&&stage===undefined&&isThreeDifficulty(d))return missionFortyPendingEnemies(d);
  const m=directMission(id,d,stage);
  return [...new Set((m?[...m.enemies,...m.waves]:[]).filter(({model})=>
    !rosterEntryReady({model,weapons:[],equipment:[]})).map(({model})=>model))];
}
export function rosterLayers(roster:RosterEntry[]){
  const air=roster.filter(entry=>modelFor(entry.model).layer==='air').length;
  return {air,ground:roster.length-air};
}
export function directCampaign(id:string,d:Difficulty):Campaign{
  const m=directMission(id,d);
  if(!m)throw Error('この作戦は未実装です');
  const c=freshCampaign('official');
  const assumedWins:Record<string,number>={};
  // Prior difficulty routes include their finale. The selected route ends before this mission.
  for(const difficulty of threeDifficulties){
    const limit=difficulty===d?m.number-1:d==='hard'&&difficulty==='normal'?m.number:40;
    for(let n=1;n<=limit;n++)assumedWins[key('M'+String(n).padStart(2,'0'),difficulty)]=1;
    if(difficulty===d)break;
  }
  c.open=[...unlockedOfficialContent(assumedWins),...directMagazineRights(m.number,d)];
  c.levels=Object.fromEntries(campaignGroups(c).map(group=>[group,totalXp(recommended(m,d))]));
  if(m.deployment?.minAir||m.deployment?.minGround)c.roster=defaultDeployment(c,m,d);
  return c;
}
function deploymentFits(m:Mission,roster:RosterEntry[]){
  const units:Occupant[]=m.enemies.map(enemy=>({...enemy,hp:1}));
  if(m.goal==='defend')for(const facility of m.facilities??[{id:'facility',at:m.facilityAt??[8,11]}])
    units.push({id:facility.id,model:'facility',at:facility.at,facing:0,hp:1});
  return !!deploymentPositions({size:m.size,terrain:missionTerrain(m),units},m,roster.map(entry=>entry.model));
}

function defaultDeployment(c:Campaign,m:Mission,d:Difficulty){
  const {minAir,minGround}=m.deployment!;
  const empty=(model:string):RosterEntry=>({model,weapons:[],equipment:[]});
  const legal=(roster:RosterEntry[])=>{
    const counts=rosterLayers(roster);
    return counts.air>=minAir&&counts.ground>=minGround&&roster.every(entry=>validEntry(c,entry)&&rosterEntryReady(entry))&&
      rosterCost(roster,c.edition)<=ceiling(m,d)&&deploymentFits(m,roster);
  };
  if(m.number===5&&d==='normal'){
    const recommended=['tank','tank','apc','infantry','infantry','helicopter','helicopter'].map(empty);
    if(legal(recommended))return recommended;
  }
  if(legal(c.roster))return c.roster;
  const eligible=c.open.filter(model=>models[model]?.slots).map(empty)
    .filter(entry=>validEntry(c,entry)&&rosterEntryReady(entry))
    .sort((a,b)=>modelFor(a.model).cost-modelFor(b.model).cost);
  const air=eligible.filter(entry=>modelFor(entry.model).layer==='air');
  const ground=eligible.filter(entry=>modelFor(entry.model).layer==='ground');
  const base=c.roster.filter(entry=>modelFor(entry.model).layer==='ground');
  for(const entry of air){
    const aircraft=Array.from({length:minAir},()=>empty(entry.model));
    for(let count=Math.max(minGround,base.length-minAir);count>=minGround;count--){
      const roster=[...base.slice(0,count),...aircraft];
      if(legal(roster))return roster;
    }
    for(const unit of ground){
      const roster=[...Array.from({length:minGround},()=>empty(unit.model)),...aircraft];
      if(legal(roster))return roster;
    }
  }
  return c.roster;
}

export function sortieError(c:Campaign, id:string, d:Difficulty,direct=false,stage?:1|2){
  if(!direct&&!available(c,id,d))return '前のミッションをクリアしてください';
  const trial=c.edition==='official'?directMission(id,d,stage):undefined;
  if(c.edition==='official'){
    if(!trial)return 'この作戦は未実装です';
  }
  if(!c.roster.length)return '出撃部隊を編成してください';
  if(!c.roster.every(e=>validEntry(c,e)))return '編成または装備に使用できない項目があります';
  const missing=c.roster.map(missingDesignation).find(Boolean);
  if(missing)return equipment[missing]!.name+'の対象武装を指定してください';
  if(c.roster.some(e=>!rosterEntryReady(e)))return '未接続のモデル・武装・追加装備が編成されています';
  if(trial?.deployment){
    const {air,ground}=rosterLayers(c.roster);
    if(air<trial.deployment.minAir||ground<trial.deployment.minGround)
      return '最低出撃数を満たしていません（地上 '+ground+'/'+trial.deployment.minGround+'、空中 '+air+'/'+trial.deployment.minAir+'）';
  }
  const cap=trial?ceiling(trial,d):c.edition==='official'?officialVariant(id,d)!.cost!:ceiling(missionFor(id),d);
  if(rosterCost(c.roster,c.edition)>cap)return '編成COSTが上限を超えています';
  if(trial?.deployment&&!deploymentFits(trial,c.roster))return '編成を配置できる出撃区画に空きがありません';
  if(trial?.corePending)return '未接続：'+trial.corePending;
  const pending=trial?directPendingEnemies(id,d,stage):[];
  return pending.length?'敵の戦闘処理を実装中：'+pending.map(id=>models[id]?.name??id).join('、'):'';

}
export function award(c:Campaign,id:string,d:Difficulty,battle:number,merits:Record<string,Stats>,stage?:1|2):Campaign {
  if(Object.hasOwn(c.receipts,battle))return c;
  const finalMission=id==='M40';
  if(finalMission){
    if(c.edition!=='official'||stage!==2||!available(c,id,d))return c;
  }else if((c.edition==='official'||isOfficialMissionId(id))&&!available(c,id,d))return c;
  const k=key(id,d),wins=c.wins[k]??0,i=campaignMissionIds(c).indexOf(id);
  const reward=c.edition==='official'?officialVariant(id,d)?.reward:undefined;
  const xp=reward?(wins?reward.repeat:reward.first):debrief(d,!wins);
  const next:Campaign={...c,open:[...new Set([...c.open,...(reward?.unlocks??unlocks[i+1]??[])])],wins:{...c.wins,[k]:wins+1},xp:c.xp+xp,merits:{...c.merits},receipts:{...c.receipts,[battle]:xp}};
  for(const [model,stats] of Object.entries(merits)){
    const earned={...next.merits[model]};
    for(const [metric,value] of Object.entries(stats) as [Metric,number][])earned[metric]=(earned[metric]??0)+value;
    next.merits[model]=earned;
  }
  return next;
}

export const availableMagazines=(c:Campaign)=>c.edition==='official'?ownedMagazines(c.wins,c.open):[];

export const campaignGroups=(c:Campaign)=>[...new Set(c.open.filter(id=>models[id]?.slots).map(id=>modelFor(id).group))];
export function levelUpCost(c:Campaign,group:string):number|undefined {
  if(!campaignGroups(c).includes(group))return;
  const xp=c.levels[group]??0,l=level(xp);
  if(l<campaignMaxLevel(c))return totalXp(l+1)-xp;
}
export function levelUp(c:Campaign,group:string):Campaign {
  const cost=levelUpCost(c,group);
  return cost===undefined||cost>c.xp?c:allocate(c,group,cost);
}

export const favoriteLimit=10;
export const favoriteNameLimit=20;
export type Favorite={slot:number;name:string;roster:RosterEntry[]};
type FavoriteAction={kind:'save'|'rename';slot:number;name:string}|{kind:'delete'|'load';slot:number};
export function favoriteError(c:Campaign,roster:RosterEntry[]):string {
  for(const [i,e] of roster.entries()){
    const m=Object.hasOwn(models,e.model)?models[e.model]:undefined;
    if(!m?.slots||!c.open.includes(e.model))return (i+1)+'番：モデル '+(m?.name??e.model)+' は使用できません';
    for(const id of [...e.weapons,...e.equipment]){
      if(!c.open.includes(id)||!compatible(e.model,id,c.edition))return (i+1)+'番 '+m.name+'：装備 '+id+' は未解禁または非対応です';
    }
    if(!validEntry(c,e))return (i+1)+'番 '+m.name+'：装備枠・装備種別または重複を確認してください';
  }
  return '';
}
export function changeFavorite(c:Campaign,action:FavoriteAction):{campaign:Campaign;error?:string} {
  const {slot,kind}=action;
  const rejected=(error:string)=>({campaign:c,error});
  if(!Number.isInteger(slot)||slot<1||slot>favoriteLimit)return rejected('登録枠を確認してください');
  const favorites=c.favorites??[],old=favorites.find(f=>f.slot===slot);
  if(kind!=='save'&&!old)return rejected('この枠は空いています');
  if(kind==='load'){
    const error=favoriteError(c,old!.roster);
    return error?rejected(error):{campaign:{...c,roster:structuredClone(old!.roster)}};
  }
  const remaining=favorites.filter(f=>f.slot!==slot);
  if(kind==='delete')return {campaign:{...c,favorites:remaining}};
  if(!('name' in action))return rejected('操作を確認してください');
  const name=Array.from(action.name.trim()).slice(0,favoriteNameLimit).join('')||'編成'+slot;
  const roster=kind==='rename'?old!.roster:c.roster;
  if(kind==='save'){
    const error=favoriteError(c,roster);
    if(error)return rejected(error);
  }
  return {campaign:{...c,favorites:[...remaining,{slot,name,roster:structuredClone(roster)}].sort((a,b)=>a.slot-b.slot)}};
}
