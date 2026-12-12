/**
 * Deterministic campaign replay using the production Monster Wars Core, not a substitute rules engine.
 * Recommended invocation: esbuild this file with --bundle --platform=node --format=esm,
 * then node campaign.mjs mode difficulty first last outputDirectory; three-wide shards are independent.
 */
import { existsSync,mkdirSync,readFileSync,renameSync,writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act,command,enemyAction,legalTargets,paths,type Action } from '../../src/games/monster-wars/battle';
import { battleMission,createBattle,playerUnits,type Battle,type Unit } from '../../src/games/monster-wars/battle-state';
import { available,campaignGroups,directCampaign,directMission,freshCampaign,level,levelUp,rosterCost,rosterEntryReady,sortieError,type Campaign } from '../../src/games/monster-wars/campaign';
import { settleBattle } from '../../src/games/monster-wars/battle-report';
import { models,weaponFor } from '../../src/games/monster-wars/catalog';
import { cellsOf,distance } from '../../src/games/monster-wars/grid';
import { decode,encode } from '../../src/games/monster-wars/save';
import type { Cell,RosterEntry } from '../../src/games/monster-wars/types';
import type { ThreeDifficulty } from '../../src/games/monster-wars/three-difficulty';
import { ceiling } from '../../src/games/monster-wars/missions';
import { missionFortyStage } from '../../src/games/monster-wars/mission-forty';
import { officialVariant } from '../../src/games/monster-wars/official-content';
import { outfitCampaignRoster } from './campaign-loadout';
import { chooseCounterRoster } from './campaign-counter';

const [mode='snapshot',difficulty='normal',firstS='1',lastS='40',dir='/tmp/mw-campaign-results',prior]=process.argv.slice(2);
if(!['snapshot','earned','stage2'].includes(mode)||!['normal','hard','inferno'].includes(difficulty))throw Error('expected snapshot|earned|stage2 normal|hard|inferno');
const d=difficulty as ThreeDifficulty, lo=Number(firstS),hi=Number(lastS),trialStage=mode==='stage2'?2:undefined;
if(trialStage&&(lo!==40||hi!==40))throw Error('stage2 accepts M40 only');
if(!Number.isInteger(lo)||!Number.isInteger(hi)||lo<1||hi>40||lo>hi)throw Error('expected range within 1–40');
const out=resolve(dir),revision=process.env.MW_REVISION??'unspecified';mkdirSync(out,{recursive:true});
const commandsMax=Number(process.env.MW_CAMPAIGN_STEPS??2600);
const wallMax=Number(process.env.MW_CAMPAIGN_MS??90_000);
const policy=process.env.MW_CAMPAIGN_POLICY??'balanced';
const reserveLoadout=process.env.MW_CAMPAIGN_LOADOUT==='1';
const useCounters=process.env.MW_CAMPAIGN_COUNTER==='1';
const jointForty=process.env.MW_CAMPAIGN_COUNTER_JOINT==='1';
const audit=process.env.MW_CAMPAIGN_COUNTER_AUDIT==='1';
const strictEarned=process.env.MW_CAMPAIGN_STRICT_EARNED==='1';
if(strictEarned&&mode!=='earned')throw Error('MW_CAMPAIGN_STRICT_EARNED requires earned mode');
const forceWeapons=process.env.MW_CAMPAIGN_COUNTER_FIRE==='1';
const fixedDirectory=process.env.MW_CAMPAIGN_COUNTER_MATCH_DIR;
if(!Number.isSafeInteger(commandsMax)||commandsMax<1||!Number.isSafeInteger(wallMax)||wallMax<1)throw Error('command and wall budgets must be positive integers');

const idOf=(n:number)=>'M'+String(n).padStart(2,'0');
const write=(file:string,value:unknown)=>{const tmp=file+'.tmp';writeFileSync(tmp,JSON.stringify(value,null,2));renameSync(tmp,file);};
const dist=(a:Unit,p:Cell)=>Math.min(...cellsOf(a).map(c=>distance(c.at,p)));
const modelEntry=(model:string):RosterEntry=>({model,weapons:[],equipment:[]});
function train(c:Campaign){
  // Round-robin real class upgrades from earned shared EXP, using actual Core spend.
  const preferred=['戦車','装甲車','攻撃ヘリ','対空車両','支援車両','自走砲','一般歩兵','戦闘機','狙撃兵','大型特殊兵器','爆撃機','工兵','特殊支援車両','重火器兵','ドローン'];
  const groups=campaignGroups(c).sort((a,z)=>preferred.indexOf(a)-preferred.indexOf(z));
  while(true){
    const current=c;
    for(const group of groups)c=levelUp(c,group);
    if(c===current)return c;
  }
}
function loadout(c:Campaign,id:string,dirCampaign:Campaign,trial:boolean):Campaign{
  const m=id==='M40'?missionFortyStage(d,trialStage??1):null;
  const canonical=m??createBattleIfPossible(dirCampaign,id);
  const recipe=(canonical&&'goal' in canonical)?canonical:undefined;
  const variant=officialVariant(id,d)!;
  const cap=variant.cost!;
  const aim=recipe?.goal??(id==='M40'?'clear':([2,6,8,12,31].includes(Number(id.slice(1)))?'defend':id==='M20'?'escort':'clear'));
  const needsAA=recipe?Math.max(...recipe.enemies.map(e=>Number(models[e.model]?.layer==='air')+Number(!!models[e.model]?.airCells?.length)),0):1;
  const aaRatio=recipe?[...recipe.enemies,...recipe.waves].filter(e=>models[e.model]?.layer==='air').length/Math.max(1,recipe.enemies.length+recipe.waves.length):0.25;
  const minAir=recipe?.deployment?.minAir??(id==='M05'?1:id==='M34'?2:0);
  const minGround=recipe?.deployment?.minGround??(id==='M05'||id==='M34'?2:0);
  const eligible=c.open.filter(model=>models[model]?.slots).map(modelEntry).filter(rosterEntryReady);
  const ensure=(roster:RosterEntry[])=>!sortieError({...c,roster},id,d,trial,trialStage);
  const air=(e:RosterEntry)=>models[e.model]!.layer==='air';
  const self=(e:RosterEntry)=>models[e.model]!.weapons.some(k=>weaponFor(e.model,k).kind==='repair');
  const dominance=(e:RosterEntry,countAA:number,countGround:number,countAir:number)=>{
    const m=models[e.model]!, melee=m.weapons.map(k=>weaponFor(e.model,k)).filter(w=>!w.kind);
    const power=(layer:'ground'|'air')=>Math.max(0,...melee.filter(w=>w.layers.includes(layer))
      .map(w=>w.power*(w.hits??1)*(Math.min(5,w.range[1])+.6)*(w.indirect?1.18:1)*(w.uses!==undefined?.85:1)));
    const gr=power('ground'),ar=power('air'),lv=level(c.levels[m.group]??0);
    let score=(gr*(1-aaRatio)+ar*(aaRatio+.10))*m.atk*(1+.03*(lv-1))/1600+(m.hp+m.def*3)*.11;
    if(needsAA&&ar&&countAA<Math.max(1,aaRatio*7))score+=25;
    if(countGround<minGround&&!air(e)||countAir<minAir&&air(e))score+=900;
    if((aim==='defend'||aim==='escort')&&self(e))score+=75;
    if(policy==='fast')score+=m.move*7;
    else if(policy==='siege'&&melee.some(w=>w.indirect))score+=35;
    else score+=m.move*3;
    if(air(e)&&countAir>=Math.max(minAir,aaRatio>.4?3:2))score*=.60;
    return score;
  };
  let roster:RosterEntry[]=[];
  const profiles=[false,true];
  for(const conservative of profiles){
    const pickCap=reserveLoadout&&!conservative?Math.floor(cap*.88):cap;
    roster=[];
    while(roster.length<12){
      const before=rosterCost(roster,'official');
      const airCount=roster.filter(air).length, groundCount=roster.length-airCount;
      const aaCount=roster.filter(e=>models[e.model]!.weapons.some(id=>{const w=weaponFor(e.model,id);return !w.kind&&w.layers.includes('air');})).length;
      const ranked=eligible.map(e=>{
        const count=roster.filter(r=>r.model===e.model).length;
        const cost=rosterCost([...roster,e],'official');
        const role=dominance(e,aaCount,groundCount,airCount);
        const balance=(self(e)&&roster.some(self)?.30:1)*Math.pow(conservative?.67:.82,count);
        return {e,cost,score:role*balance/Math.max(8,cost-before)**(conservative?.83:.57)};
      }).filter(x=>x.cost<=pickCap).sort((a,z)=>z.score-a.score||a.e.model.localeCompare(z.e.model));
      const item=ranked.find(x=>airCount<minAir?air(x.e):groundCount<minGround?!air(x.e):true);
      if(!item)break;
      roster=[...roster,item.e];
    }
    while(roster.length){
      if(ensure(roster)){
        const fitted=reserveLoadout?outfitCampaignRoster(c,id,d,roster,recipe,policy):roster;
        return {...c,roster:ensure(fitted)?fitted:roster};
      }
      roster=roster.slice(0,-1);
    }
  }
  const allowed=(roster:RosterEntry[])=>roster.every(e=>c.open.includes(e.model)&&e.weapons.every(id=>c.open.includes(id))&&e.equipment.every(id=>c.open.includes(id)));
  for(const fallback of [c.roster,dirCampaign.roster])if(allowed(fallback)&&ensure(fallback))return {...c,roster:fallback};
  return c;
}
// Mission metadata comes from a legal internal construction, not from a reimplemented map.
function createBattleIfPossible(c:Campaign,id:string){
  try{return battleMission(createBattle(c,id,d,true));}
  catch{return undefined;}
}
function playerAction(b:Battle,alreadyFired:ReadonlySet<string>=new Set()):Action{
  const ready=playerUnits(b).filter(u=>u.main||u.move);
  const alive=b.units.filter(u=>u.side==='enemy'&&u.hp>0);
  const ally=playerUnits(b);
  const objectives=b.units.filter(u=>u.side==='player'&&u.hp>0&&['facility','transport'].includes(u.model));
  const m=battleMission(b);
  const missionTarget=(u:Unit)=>m.defeatTargets?.includes(u.id)||m.defenseLine?.target===u.id;
  const defenders=m.goal==='defend'||m.goal==='escort';
  const unitsById=new Map(b.units.map(u=>[u.id,u]));
  if(forceWeapons&&b.mission==='M40'&&b.stage===2){
    for(const weapon of ['W29','W34']){
      if(alreadyFired.has(weapon))continue;
      for(const unit of ready.filter(u=>u.main&&u.weapons.includes(weapon))){
        const aim=legalTargets(b,unit,weapon).filter(t=>t.plan.hits.some(h=>unitsById.get(h.id)?.model==='B04'))
          .sort((a,z)=>z.plan.hits.reduce((sum,h)=>sum+h.damage,0)-a.plan.hits.reduce((sum,h)=>sum+h.damage,0))[0];
        if(aim)return {type:'attack',id:unit.id,weapon,target:aim.target};
      }
    }
  }
  const antiThreat=(u:Unit)=>objectives.length?Math.min(...objectives.map(v=>distance(v.at,u.at))):99;
  const objectivePressure=(v:Unit)=>objectives.some(o=>v.priorityFacility!==undefined?v.priorityFacility===o.id:!!v.priority);
  const warning=(u:Unit)=>!!b.warning&&cellsOf(u).some(c=>b.warning!.cells.some(a=>String(a)===String(c.at)));
  const strikes=(u:Unit,board:Battle=b)=>{
    let best:{action:Action;score:number}|undefined;
    if(u.main)for(const weapon of u.weapons)for(const {target,plan} of legalTargets(board,u,weapon)){
      let score=0;
      for(const hit of plan.hits){
        const victim=(board===b?unitsById.get(hit.id):board.units.find(x=>x.id===hit.id))!;
        const base=Math.min(hit.damage,victim.hp),kill=hit.damage>=victim.hp;
        const dist=antiThreat(victim);
        score+=(base+(kill?45+victim.atk*.25:0)+Object.entries(hit.parts).reduce((n,[key,damage])=>{
          const left=victim.parts[key]??0;
          return n+Math.min(left,damage)*.12+(left>0&&damage>=left?15:0);
        },0))*(useCounters?(m.defenseLine?.target===victim.id?3:missionTarget(victim)?2.2:objectivePressure(victim)?2.55:dist<4?1.45:1):
          (missionTarget(victim)?1.55:dist<4?1.35:1));
        if(useCounters&&victim.model==='B04'&&!kill){
          if(weapon==='W29'&&!victim.regenerationSuppressed)score+=Math.max(25,76-hit.damage*.10);
          if(weapon==='W34'&&(victim.electronicStop?.immuneThrough??0)<board.round)score+=65;
        }
        if(!kill&&plan.weapon.status==='chill'&&!victim.chill)score+=12;
        else if(!kill&&plan.weapon.electronicEffect==='stop'&&!victim.electronicStop)score+=15;
      }
      if(plan.support){
        const recipient=unitsById.get(plan.support.id)!;
        score+=plan.support.amount*(plan.support.ammo?14:(objectives.includes(recipient)?2.7:1.12));
      }
      if(plan.tactic?.kind==='analysis')score+=policy==='siege'?18:8;
      if(plan.flightBlock)score+=8;
      if(plan.construct&&objectives.some(o=>distance(o.at,plan.construct!.at)<=2)&&ally.some(a=>distance(a.at,plan.construct!.at)===0))score+=14;
      if(score>(best?.score??0))best={action:{type:'attack',id:u.id,weapon,target},score};
    }
    return best;
  };
  // Fixed per-unit ordering with a preference for support only where it can make a difference.
  const active=ready.find(u=>u.main)||ready[0];
  if(!active)return {type:'end'};
  const attack=strikes(active);
  if(attack&&(!useCounters||!active.move)&&attack.score>=10)return attack.action;
  if(active.move){
    const weapons=active.weapons.map(id=>weaponFor(active.model,id));
    const repair=weapons.some(w=>w.kind==='repair'||w.kind==='medic');
    const attackWeapons=weapons.filter(w=>!w.kind);
    const groundAttack=attackWeapons.some(w=>w.layers.includes('ground'));
    const airAttack=attackWeapons.some(w=>w.layers.includes('air'));
    const availableOpponents=alive.filter(o=>cellsOf(o).some(c=>c.layer==='air'?airAttack:groundAttack));
    const priority=availableOpponents.filter(v=>missionTarget(v)||useCounters&&objectivePressure(v));
    const opponents=priority.length?priority:availableOpponents;
    const support=repair?(objectives.length?objectives:ally.filter(a=>a.id!==active.id&&a.hp<a.maxHp)):[];
    // Once primary action has been spent, allow cover/positioning only if threatened.
    if(!active.main&&!defenders&&!(useCounters&&warning(active)))return {type:'wait',id:active.id};
    const targets=support.length?support:opponents;
    const optimal=support.length?2:Math.min(4,Math.max(1,...attackWeapons.map(w=>w.range[0]+1)));
    const shape=(a:Unit)=>{
      if(!targets.length)return 0;
      const gap=Math.min(...targets.map(v=>dist(a,v.at)));
      return gap>optimal?gap-optimal:gap<optimal-1?(optimal-1-gap)*0.33:0;
    };
    const threatAt=(end:Cell)=>alive.reduce((sum,v)=>{
      if(distance(v.at,end)>8)return sum;
      const threat=v.weapons.some(id=>{const w=weaponFor(v.model,id);return !w.kind&&w.layers.includes(models[active.model]!.layer)&&distance(v.at,end)<=w.range[1];});
      return sum+(threat?1+v.atk/100:0);
    },0);
    const atBaseline=shape(active),baseRisk=threatAt(active.at);
    let choice:{score:number;action:Action}|undefined;
    const candidates:{score:number;action:Action}[]=[];
    for(const path of paths(b,active).values()){
      const end=path.at(-1)!;
      const moved={...active,at:end.at,facing:end.facing,flightLayer:end.flightLayer};
      const progress=(atBaseline-shape(moved))*(active.main?6:2.6);
      const newRisk=threatAt(end.at)-baseRisk;
      const riskFactor=policy==='fast'?.35:active.hp<active.maxHp/2?1.6:0.9;
      const keepsRoadOpen=m.escort?.route.some(r=>String(r.at)===String(end.at))?7:0;
      const nearObjective=defenders&&!repair&&objectives.some(o=>distance(o.at,end.at)<2)?1:0;
      const warningRisk=useCounters?60*(Number(warning(moved))-Number(warning(active))):0;
      const score=progress-newRisk*riskFactor-end.cost*.18-keepsRoadOpen-nearObjective-warningRisk;
      const action={type:'move',id:active.id,pose:{at:end.at,facing:end.facing,flightLayer:end.flightLayer}} as const;
      if(score>(choice?.score??0))choice={score,action};
      if(useCounters&&active.main&&score>-8)candidates.push({score,action});
    }
    if(useCounters&&active.main){
      if(warning(active)&&choice&&choice.score>25)return choice.action;
      let better:{score:number;action:Action}|undefined;
      for(const candidate of candidates.sort((a,z)=>z.score-a.score).slice(0,3)){
        const preview=act(b,command(b,candidate.action));
        const unit=preview?.units.find(u=>u.id===active.id&&u.hp>0&&u.main);
        if(!preview||!unit||preview.result)continue;
        const hit=strikes(unit,preview);
        if(!hit)continue;
        const value=hit.score+Math.max(-6,Math.min(7,candidate.score))-(active.hp-unit.hp)*1.1;
        if(value>(better?.score??(attack?.score??0)+7))better={score:value,action:candidate.action};
      }
      if(better)return better.action;
      if(attack&&attack.score>=10)return attack.action;
    }
    if(choice)return choice.action;
  }
  if(attack)return attack.action;
  return active.main?{type:'guard',id:active.id}:{type:'wait',id:active.id};
}
function summary(b:Battle){
  const m=battleMission(b),remaining=b.units.filter(u=>u.side==='enemy'&&u.hp>0);
  return {stage:b.stage??1,round:b.round,limit:m.limit,missionResult:b.result,reason:b.reason,
    enemyAlive:remaining.length,enemyHP:remaining.reduce((n,u)=>n+u.hp,0),
    playersAlive:playerUnits(b).length,playerHP:playerUnits(b).reduce((n,u)=>n+u.hp,0),
    requiredReinforcementsRemaining:m.waves.filter(w=>w.required&&!b.spawned.includes(w.id)).map(w=>w.id),
    spawned:b.spawned.length,carrierGenerated:b.units.filter(u=>u.carrierSource).length,
    assets:b.units.filter(u=>u.model==='facility'||u.model==='transport').map(u=>({id:u.id,hp:u.hp,at:u.at})),
    targets:remaining.filter(u=>m.defeatTargets?.includes(u.id)||m.defenseLine?.target===u.id).map(u=>({id:u.id,model:u.model,hp:u.hp,parts:u.parts}))};
}
let campaign:Campaign=prior?JSON.parse(readFileSync(prior,'utf8')):freshCampaign('official');
const campaignPath=resolve(out,d+'-campaign.json');
if(mode==='earned'&&existsSync(campaignPath))campaign=JSON.parse(readFileSync(campaignPath,'utf8'));
for(let n=lo;n<=hi;n++){
  const id=idOf(n), file=resolve(out,[mode,d,id].join('-')+'.json');
  if(existsSync(file))continue;
  const isEarned=mode==='earned'&&available(campaign,id,d);
  if(strictEarned&&!isEarned){
    const record={revision,id,difficulty:d,mode,route:'locked',verdict:'blocked',error:'previous campaign progress has not unlocked this mission',actions:[],phases:[]};
    write(file,record);
    console.log(JSON.stringify(record));
    continue;
  }
  const route=isEarned?'earned':trialStage?'stage2':'snapshot';
  const snapshot=directCampaign(id,d);
  const initial=isEarned?train(campaign):snapshot;
  const mission=directMission(id,d,trialStage);
  const finale=jointForty&&id==='M40'&&!trialStage?missionFortyStage(d,2):undefined;
  // Compose a demand profile only. Actual battle data and transition are unchanged.
  const enemyProfile=mission&&finale?{...mission,enemies:[...mission.enemies,...finale.enemies],...(finale.defeatTargets?{defeatTargets:finale.defeatTargets}:{})}:mission;
  const counter=useCounters&&enemyProfile&&!fixedDirectory?chooseCounterRoster(initial,enemyProfile,d,
    roster=>!sortieError({...initial,roster},id,d,!isEarned,trialStage)):undefined;
  const fixedFile=fixedDirectory?resolve(fixedDirectory,[mode,d,id].join('-')+'.json'):undefined;
  const fixed=fixedFile?(JSON.parse(readFileSync(fixedFile,'utf8')).campaign.roster as RosterEntry[]):undefined;
  const c=fixed?{...initial,roster:fixed}:useCounters?{...initial,roster:counter?.roster??[]}:loadout(initial,id,snapshot,!isEarned);
  const actions:Action[]=[];
  const elapsedStart=Date.now();
  const record={revision,policy,id,difficulty:d,mode,route,engine:'production-core',campaign:c,
    counters:counter?.diagnostics??null,fixedRoster:!!fixed,jointRoster:!!finale,
    roundAudit:[] as (ReturnType<typeof summary>&{newSpawn:string[]})[],
    specialShots:[] as {weapon:string;stage:number;round:number;unit:string}[],
    transitions:[] as {from:number;to:number;round:number;survivors:number}[],
    formationCost:rosterCost(c.roster,'official'),recommendedLevel:officialVariant(id,d)?.recommended,
    phases:[] as ReturnType<typeof summary>[],actions, elapsedMs:0, verdict:'unknown', error:''};
  let b:Battle|undefined;
  try{
    const error=useCounters&&!counter&&!fixed?'対敵編成で合法な出撃編成を組めません':sortieError(c,id,d,!isEarned,trialStage);
    if(error){record.verdict='blocked';record.error=error;}
    else{
      b=createBattle(c,id,d,!isEarned,trialStage);
      const fired=new Set<string>();
      for(let i=0;!b.result&&i<commandsMax&&Date.now()-elapsedStart<wallMax;i++){
        const a:Action=b.side==='enemy'?enemyAction(b):playerAction(b,fired);
        const next=act(b,command(b,a));
        if(!next){record.verdict='rejected';record.error=JSON.stringify(a);break;}
        actions.push(a);
        if(b.side==='player')for(const event of next.events??[]){
          if(event.kind==='attack'&&['W29','W34'].includes(event.weapon)){
            fired.add(event.weapon);
            record.specialShots.push({weapon:event.weapon,stage:b.stage??1,round:b.round,unit:event.source});
          }
        }
        if(next.stage!==b.stage){
          record.phases.push(summary(b));
          record.transitions.push({from:b.stage??1,to:next.stage??1,round:b.round,survivors:playerUnits(next).length});
        }
        if(audit&&(next.round!==b.round||next.stage!==b.stage||next.result||next.spawned.length!==b.spawned.length))
          record.roundAudit.push({...summary(next),newSpawn:next.spawned.filter(id=>!b!.spawned.includes(id))});
        b=next;
      }
      record.phases.push(summary(b));
      if(b.result){
        record.verdict=b.result;
        if(isEarned){
          const settled=settleBattle({...c,nextBattle:c.nextBattle+1},b);
          const restored=decode(encode(settled,'campaign-check-'+d+'-'+id),'official');
          campaign=restored.payload.campaign;
          write(campaignPath,campaign);
        }
      }else if(record.verdict==='unknown'){
        record.verdict='timeout';record.error=actions.length>=commandsMax?'command budget':'wall budget';
      }
    }
  }catch(e){record.verdict='error';record.error=String(e);if(b)record.phases.push(summary(b));}
  record.elapsedMs=Date.now()-elapsedStart;
  write(file,record);
  console.log(JSON.stringify({id,d,route,result:record.verdict,error:record.error,actions:actions.length,ms:record.elapsedMs,phases:record.phases}));
}
