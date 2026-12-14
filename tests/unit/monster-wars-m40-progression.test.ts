import {expect,it} from 'vitest';
import {directPickerView,missionsView} from '../../apps/monster-wars/command-view';
import {resultView} from '../../apps/monster-wars/result-view';
import {act,command,legalTargets} from '../../src/games/monster-wars/battle';
import {settleBattle} from '../../src/games/monster-wars/battle-report';
import {battleMission,createBattle} from '../../src/games/monster-wars/battle-state';
import {available,freshCampaign,key} from '../../src/games/monster-wars/campaign';
import {inside,occupied,placement} from '../../src/games/monster-wars/grid';
import {decode,encode} from '../../src/games/monster-wars/save';
import {campaignMissionIds,reconcileOfficialOwnership} from '../../src/games/monster-wars/official-campaign';

const mission='M40';
const winsBefore=(d:'normal'|'hard',count:number)=>Object.fromEntries(campaignMissionIds.slice(0,count).map(id=>[key(id,d),1]));
function stageRow(html:string){
  return html.match(/<button[^>]*data-value="M40"[^>]*>.*?<\/button>/)?.[0]??'';
}

it.each([['normal',4050],['hard',8280]] as const)('records exactly one %s clear after actual final blow in phase two', (difficulty,reward)=>{
  const c=reconcileOfficialOwnership({...freshCampaign('official'),nextBattle:2, wins:{...winsBefore('normal',difficulty==='normal'?39:40),...winsBefore('hard',difficulty==='normal'?0:39)},
    roster:[{model:'infantry',weapons:[],equipment:[]}]});
  expect(available(c,'M01','inferno')).toBe(difficulty==='hard');
  const stageOne=createBattle(c,mission,difficulty);
  stageOne.id=1;
  for(const enemy of stageOne.units.filter(u=>u.side==='enemy'))enemy.hp=0;
  stageOne.spawned=battleMission(stageOne).waves.map(w=>w.id);
  stageOne.side='enemy';
  const stageTwo=act(stageOne,command(stageOne,{type:'end'}))!;
  expect(stageTwo).toMatchObject({mission,stage:2});
  expect(settleBattle(c,stageTwo).campaign.xp).toBe(0);
  expect(settleBattle(c,{...stageOne,result:'win'}).campaign.wins[key(mission,difficulty)]).toBeUndefined();

  const attacker=stageTwo.units.find(u=>u.side==='player')!,boss=stageTwo.units.find(u=>u.model==='B04')!;
  stageTwo.terrain.fill('plain');boss.hp=1;attacker.main=true;
  const blockers=occupied(stageTwo,attacker.id);
  const positions=Array.from({length:49},(_,i)=>[boss.at[0]+(i%7)-3,boss.at[1]+Math.floor(i/7)-3] as [number,number]);
  const aim=positions.flatMap(at=>{
    if(!inside(at,stageTwo.size)||!placement(stageTwo,attacker.model,{...attacker,at},blockers))return [];
    attacker.at=at;
    const target=legalTargets(stageTwo,attacker,'rifle').find(({plan})=>plan.hits.some(h=>h.id===boss.id&&h.damage>=boss.hp))?.target;
    return target?[{at,target}]:[];
  })[0]!;
  expect(aim).toBeDefined();
  attacker.at=aim.at;
  const victory=act(stageTwo,command(stageTwo,{type:'attack',id:attacker.id,weapon:'rifle',target:aim.target}))!;
  expect(victory).toMatchObject({stage:2,result:'win'});
  const settled=settleBattle(c,victory);
  expect(settled.campaign.wins[key(mission,difficulty)]).toBe(1);
  expect(settled.campaign.receipts[1]).toBe(reward);
  expect(settled.campaign.xp).toBe(reward);
  expect(settleBattle(settled.campaign,settled.battle)).toEqual(settled);
  const save=decode(encode(settled,'forty'),'official').payload;
  expect(save.campaign.wins[key(mission,difficulty)]).toBe(1);
  expect(available(save.campaign,mission,'hard')).toBe(true);
  expect(available(save.campaign,'M01','inferno')).toBe(true);
  expect(available(save.campaign,'M40','inferno')).toBe(true);
  const detail=missionsView(save.campaign,mission,difficulty);
  expect(stageRow(detail)).toContain('クリア済・再戦');
  const result=resultView(save.battle!,save.campaign);
  if(difficulty==='normal'){
    expect(result).toContain('Hard M40 最終作戦');
    expect(result).toContain('Normal全40作戦クリア。Inferno');
  }else expect(result).not.toContain('Normal全40作戦クリア。Inferno');
  expect(result).toContain('＋'+reward);
});

it('shows M40 recommended level and experience for unplayed and locked difficulties',()=>{
  const c={...freshCampaign('official'),wins:{...winsBefore('normal',40),...winsBefore('hard',7)}};
  const normal=missionsView(c,'M01','normal'),hard=missionsView(c,'M01','hard'),inferno=missionsView({...c,wins:winsBefore('normal',39)},'M01','inferno');
  expect(stageRow(normal)).toContain('推奨Lv 21 ／ クリア済・再戦 ／ 1215 EXP');
  expect(stageRow(hard)).toContain('推奨Lv 40 ／ 初回 ／ 8280 EXP');
  expect(stageRow(inferno)).toContain('disabled');
  expect(stageRow(inferno)).toContain('推奨Lv 60 ／ 未解禁 ／ 23670 EXP');
  expect(inferno).toContain('Normalクリア数 39 / 40');
  expect(directPickerView()).toContain('内部試遊の勝利は通常進行のクリア記録・解禁に反映されません。');
});
