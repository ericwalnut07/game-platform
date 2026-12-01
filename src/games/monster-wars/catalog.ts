import type { Equipment, Merit, Metric, Model, Weapon } from './types';

const ground = ['ground'] as const;
const air = ['air'] as const;
const both = ['ground','air'] as const;
const gun = (name: string, attribute: NonNullable<Weapon['attribute']>, power: number, hits: number, min: number, max: number, layers: readonly ('ground'|'air')[] = ground, extra: Partial<Weapon> = {}): Weapon =>
  ({name, attribute, power, hits, range:[min,max], layers:[...layers], ...extra});
const support = (name: string, kind: 'repair'|'supply'|'medic', power: number, extra: Partial<Weapon> = {}): Weapon =>
  ({name, kind, power, range:[1,2], layers:['ground'], indirect:true, ...extra});
const front = { directed:'front', origin:'front' } as const;
export const weapons: Record<string, Weapon> = {
  // Chapter-one and chapter-two specifications. Entries awaiting execution
  // support stay in the catalog but cannot be brought into a sortie.
  shotgun: gun('ショットガン','gun',60,4,1,2,ground,{overwatch:true,corePending:'演出接続'}),
  machineGun: gun('重機関銃','gun',45,6,1,5,ground,{afterMove:80,overwatch:true,corePending:'演出接続'}),
  lightHeliGun: gun('軽機首機関砲','gun',35,4,1,4,both,{corePending:'演出接続'}),
  engineerGun: gun('軽カービン','gun',40,3,1,3,ground,{overwatch:true,corePending:'演出接続'}),
  engineerRepair: support('標準修理装置','repair',250,{facility:true,corePending:'演出接続'}),
  rocketLauncher: gun('ロケットランチャー','shell',160,1,2,5,ground,{afterMove:80,corePending:'演出接続'}),
  kaijuCannon: gun('対怪獣砲','shell',210,1,3,7,ground,{...front,afterMove:70,corePending:'演出接続'}),
  velzaStrike: gun('高速打撃','impact',120,1,1,1,ground,{corePending:'加速打撃'}),
  balflareHeatShot: gun('熱弾','heat',130,1,2,4,ground,{corePending:'演出接続'}),
  balflareFlame: gun('火炎放射','heat',100,1,1,2,ground,{shape:'cone',status:'burn',cooldown:3,corePending:'演出接続'}),
  regelStrike: gun('再生怪獣打撃','impact',150,1,1,1,ground,{origin:'front',corePending:'再生抑制・演出'}),
  zelganosHorn: gun('重角打撃','impact',190,1,1,2,ground,{directed:'front',parts:['head'],corePending:'起点・射線・演出'}),
  zelganosRush: gun('破砕突進','impact',220,1,1,1,ground,{directed:'cardinal',parts:['head','forelegs'],push:2,cooldown:2,corePending:'起点・射線・演出'}),
  zelganosTail: gun('尾部薙ぎ払い','impact',130,1,1,2,air,{shape:'cone',parts:['tail'],corePending:'後方扇・起点・射線・演出'}),
  zelganosRock: gun('岩石弾','impact',140,1,2,5,both,{corePending:'起点・射線・演出'}),
  zelganosCollapse: gun('大地崩壊','impact',240,1,1,3,ground,{parts:['belly'],telegraph:true,cooldown:4,indirect:true,corePending:'占有外周・味方除外・演出'}),
  W02: gun('拡散散弾','gun',50,5,1,2,ground,{uses:4,cost:1,shape:'cone',corePending:'演出接続'}),
  W03: gun('高速連射弾','gun',40,7,1,4,ground,{uses:4,cost:2,corePending:'演出接続'}),
  W05: gun('精密狙撃弾','gun',220,1,3,8,both,{uses:4,cost:2,supplyPoints:1,corePending:'演出接続'}),
  W07: gun('広域掃射機関砲','gun',45,4,1,4,ground,{uses:3,cost:3,shape:'cone',corePending:'演出接続'}),
  W08: gun('高速対空機関砲弾','gun',50,5,1,6,air,{uses:4,cost:3,corePending:'演出接続'}),
  W10: gun('高密度徹甲弾','shell',210,1,2,6,ground,{uses:4,cost:4,pierce:40,corePending:'演出接続'}),
  W15: gun('長距離対空ミサイル','shell',220,1,3,10,air,{uses:3,cost:4,supplyPoints:2,stationary:true,corePending:'演出接続'}),
  W22: gun('航空誘導爆弾','blast',170,1,2,5,ground,{uses:4,cost:3,shape:'cross',indirect:true,corePending:'演出接続'}),
  W23: gun('大型貫通爆弾','blast',230,1,1,4,ground,{uses:3,cost:4,supplyPoints:2,pierce:30,partBonus:40,sourceLayer:'air',corePending:'航空爆撃・演出'}),
  W27: gun('焼夷榴弾','heat',100,1,2,6,ground,{uses:4,cost:3,supplyPoints:1,shape:'cross',indirect:true,status:'burn',corePending:'移動補正・演出'}),
  W29: gun('熱線放射砲','heat',180,1,2,6,ground,{uses:4,cost:4,supplyPoints:2,effectRounds:3,corePending:'再生抑制・演出'}),
  W31: gun('冷却榴弾','cold',110,1,2,6,ground,{uses:3,cost:3,supplyPoints:1,shape:'cross',indirect:true,status:'chill',effectRounds:2,corePending:'移動補正・演出'}),
  W32: gun('凍結ミサイル','cold',140,1,2,7,both,{uses:3,cost:4,supplyPoints:2,effectRounds:1,corePending:'凍結・演出'}),
  W48: {name:'部位解析装置',kind:'analysis',power:20,range:[1,5],layers:[...both],uses:4,cost:3,indirect:true,effectRounds:1,corePending:'部位解析・演出'},
  W50: {name:'飛行阻害装置',kind:'flightBlock',power:0,range:[1,5],layers:[...both],uses:3,cost:4,indirect:true,effectRounds:2,corePending:'切替型のみ対象、離陸禁止、耐性・演出'},
  W12: gun('装甲破砕弾','shell',150,1,2,6,ground,{uses:4,cost:3,supplyPoints:1,effectRounds:3,corePending:'装甲破壊・演出'}),
  W17: gun('対空装甲破砕弾','shell',150,1,2,6,air,{uses:4,cost:3,supplyPoints:1,effectRounds:3,corePending:'装甲破壊・演出'}),
  W21: gun('多連装集束弾','blast',55,4,3,7,ground,{uses:3,cost:4,supplyPoints:2,shape:'cross',indirect:true,afterMove:60,corePending:'演出接続'}),
  W24: gun('絨毯爆撃弾','blast',140,1,1,4,ground,{uses:3,cost:5,supplyPoints:2,sourceLayer:'air',corePending:'進行方向5×幅2の手前列指定・演出'}),
  W25: gun('二層拡散ミサイル','blast',130,1,3,7,both,{uses:3,cost:5,supplyPoints:2,both:true,shape:'cross',indirect:true,afterMove:80,corePending:'演出接続'}),
  W28: gun('高熱焼却弾','heat',180,1,2,5,ground,{uses:3,cost:4,supplyPoints:2,status:'burn',effectRounds:2,afterMove:80,corePending:'燃焼3Rと再生抑制2R・演出'}),
  W33: gun('電磁弾','electric',150,1,2,5,both,{uses:4,cost:2,supplyPoints:1,effectRounds:2,corePending:'電磁障害・演出'}),
  W34: gun('EMP弾','electric',80,1,1,4,both,{uses:3,cost:3,supplyPoints:2,effectRounds:1,corePending:'電子停止・演出'}),
  W35: gun('電磁榴弾','electric',110,1,2,6,ground,{uses:3,cost:4,supplyPoints:2,shape:'cross',indirect:true,afterMove:80,effectRounds:2,corePending:'電磁障害・演出'}),
  W36: gun('高出力電磁ミサイル','electric',210,1,2,7,both,{uses:3,cost:4,supplyPoints:2,corePending:'演出接続'}),
  W37: gun('貫通光線砲','beam',190,1,2,6,both,{uses:4,cost:4,supplyPoints:2,pierce:30,afterMove:80,corePending:'演出接続'}),
  W38: gun('高密度光線弾','beam',45,6,1,4,both,{uses:4,cost:3,supplyPoints:1,corePending:'演出接続'}),
  W39: gun('大型収束光線弾','beam',250,1,3,8,both,{uses:3,cost:5,supplyPoints:2,pierce:40,partBonus:30,stationary:true,corePending:'演出接続'}),
  W40: gun('広域拡散光線砲','beam',120,1,2,6,both,{uses:3,cost:4,supplyPoints:2,shape:'square',afterMove:80,corePending:'演出接続'}),
  W41: gun('二層収束光線砲','beam',200,1,2,8,both,{uses:3,cost:5,supplyPoints:2,shape:'line',both:true,pierce:20,stationary:true,corePending:'方向・遮蔽・演出'}),
  W42: gun('高圧衝撃弾','impact',220,1,1,4,ground,{uses:4,cost:3,supplyPoints:1,pierce:20,corePending:'演出接続'}),
  W43: gun('衝撃波発生装置','impact',140,1,1,2,ground,{uses:3,cost:4,supplyPoints:2,push:1,afterMove:80,corePending:'占有周囲2・遠い実体から押し出し・演出'}),
  W44: gun('拘束衝撃弾','impact',120,1,1,4,ground,{uses:4,cost:3,supplyPoints:1,effectRounds:1,corePending:'拘束・演出'}),
  W49: {name:'局所防護装置',kind:'barrier',power:20,range:[1,3],layers:[...both],uses:4,cost:3,corePending:'他味方1体、発行元の次手番までの障壁・演出'},
  heavyRifle: gun('重アサルトライフル','gun',45,3,1,3,ground,{overwatch:true,corePending:'演出接続'}),
  heavyMonsterMissile: gun('重対怪獣ミサイル','shell',200,1,3,6,ground,{afterMove:70,corePending:'演出接続'}),
  armoredCarGun: gun('車載機関砲','gun',50,3,1,4,ground,{overwatch:true,corePending:'演出接続'}),
  longRangeHowitzer: gun('長距離榴弾砲','blast',130,1,5,12,ground,{shape:'cross',indirect:true,stationary:true,corePending:'演出接続'}),
  shortRangeAAMissile: gun('短距離対空ミサイル','shell',180,1,1,5,air,{overwatch:true,corePending:'演出接続'}),
  commandSupport: {name:'指揮',kind:'command',power:15,range:[1,3],layers:[...both],maxTargets:3,corePending:'指揮・演出'},
  antiMonsterHeliMissile: gun('対怪獣ミサイル','shell',150,1,2,5,both,{corePending:'演出接続'}),
  fighterGun: gun('戦闘機機関砲','gun',40,4,1,4,both,{directed:'front',corePending:'演出接続'}),
  lightBomberBomb: gun('軽爆撃弾','blast',110,1,1,3,ground,{shape:'cross',uses:5,sourceLayer:'air',corePending:'爆撃起点・射線・演出'}),
  precisionBomberBomb: gun('精密爆撃弾','blast',190,1,2,5,ground,{pierce:20,uses:4,sourceLayer:'air',corePending:'爆撃起点・射線・演出'}),
  granshellStrike: gun('重量打撃','impact',180,1,1,2,ground,{corePending:'起点・射線・演出'}),
  aerosShot: gun('爆撃','blast',120,1,1,4,both,{sourceLayer:'air',corePending:'起点・射線・演出'}),
  aerosBomb: gun('範囲爆撃','blast',160,1,2,5,ground,{sourceLayer:'air',shape:'square',cooldown:3,corePending:'起点・射線・演出'}),
  interceptCannon: gun('高速航空機関砲','gun',45,5,1,4,air,{...front,overwatch:true}),
  interceptMissile: gun('長距離迎撃ミサイル','shell',190,1,2,7,air,{...front,overwatch:true,cooldown:2}),
  interceptBeam: gun('自衛用光線砲','beam',120,1,1,3,both,front),
  demolisherCannon: gun('大型制圧砲','shell',210,1,3,7,ground,{...front,afterMove:80}),
  demolisherRocket: gun('重爆撃ロケット','blast',150,1,3,6,ground,{...front,shape:'square',indirect:true,stationary:true,cooldown:3}),
  demolisherAutocannon: gun('多連装機関砲','gun',45,5,1,4,both,front),
  demolisherCharge: gun('重装甲突撃','impact',180,1,1,1,ground,{...front,push:1,cooldown:2}),
  regenStrike: gun('再生怪獣打撃','impact',140,1,1,2,ground),
  rifle: gun('アサルトライフル','gun',50,3,1,4,ground,{overwatch:true}),
  cannon: gun('車載機関砲','gun',45,3,1,4,ground,{overwatch:true}),
  tank: gun('戦車砲','shell',150,1,1,5,ground,{...front,overwatch:true}),
  heavy: gun('重戦車砲','shell',190,1,2,6,ground,{...front,overwatch:true}),
  helicopter: gun('機首機関砲','gun',40,4,1,4,both),
  aa: gun('対空機関砲','gun',35,5,1,5,both,{overwatch:true}),
  lightArt: gun('軽榴弾砲','blast',100,1,2,6,ground,{shape:'cross',indirect:true}),
  heavyArt: gun('重榴弾砲','blast',110,1,3,8,ground,{shape:'square',indirect:true,afterMove:80}),
  sniper: gun('対物狙撃銃','gun',170,1,3,7,both,{overwatch:true}),
  repair: support('固定修理装置','repair',350,{facility:true}),
  supply: support('固定補給装置','supply',2,{uses:5}),
  W01: gun('高威力ライフル弾','gun',70,3,1,4,ground,{uses:5,cost:2}),
  W04: gun('徹甲機関砲弾','gun',55,4,1,5,both,{uses:4,cost:4,pierce:25}),
  W06: gun('部位破砕狙撃弾','gun',180,1,3,7,both,{uses:4,cost:4,partBonus:50}),
  W09: gun('標準徹甲弾','shell',170,1,1,5,ground,{uses:5,cost:3,pierce:20}),
  W11: gun('外殻破砕弾','shell',140,1,2,5,ground,{uses:3,cost:4,status:'shellBreak'}),
  W13: gun('対大型ロケット弾','shell',200,1,2,6,ground,{uses:4,cost:4,largeBonus:20}),
  W14: gun('高速対空ミサイル','shell',190,1,2,7,air,{uses:4,cost:4}),
  W16: gun('部位破砕ミサイル','shell',180,1,2,7,both,{uses:3,cost:5,partBonus:60}),
  W18: gun('破片手榴弾','blast',100,1,1,3,ground,{uses:3,cost:2,shape:'cross',indirect:true}),
  W19: gun('高性能榴弾','blast',130,1,2,6,ground,{uses:4,cost:3,shape:'cross'}),
  W20: gun('集束榴弾','blast',100,1,3,8,ground,{uses:3,cost:4,shape:'square',indirect:true,afterMove:80}),
  W26: gun('火炎放射器','heat',45,3,1,2,ground,{uses:5,cost:3,shape:'cone',status:'burn'}),
  W30: gun('冷却弾','cold',100,1,1,4,ground,{uses:4,cost:3,status:'chill'}),
  W45: support('戦場救護装置','medic',250,{uses:5,cost:3}),
  W46: support('応急修理装置','repair',150,{uses:4,cost:3}),
  W47: support('携行補給装置','supply',1,{uses:3,cost:3}),
  claw: gun('群体打撃','impact',130,1,1,1,ground,{facility:true}),
  shellClaw: gun('硬殻打撃','impact',150,1,1,1),
  airClaw: gun('空中打撃','impact',120,1,1,1,air),
  dive: gun('急降下','impact',180,1,1,1,ground,{cooldown:2,facility:true}),
  gClaw: gun('重量打撃','impact',180,1,1,1,ground,{origin:'front',facility:true}),
  charge: gun('正面突進','impact',200,1,1,1,ground,{directed:'cardinal',origin:'front',push:1,cooldown:2,facility:true}),
  ray: gun('光線','beam',150,1,2,6,both),
  lineRay: gun('長射程光線','beam',220,1,2,8,both,{directed:'cardinal',origin:'front',shape:'line',both:true,cooldown:3}),
  stomp: gun('踏みつけ','impact',155,1,1,1,ground,{origin:'front',anyPart:['legL','legR']}),
  sweepL: gun('左腕薙ぎ','impact',115,1,1,2,air,{shape:'cone',origin:'armL',parts:['armL']}),
  sweepR: gun('右腕薙ぎ','impact',115,1,1,2,air,{shape:'cone',origin:'armR',parts:['armR']}),
  headRay: gun('頭部光線','beam',135,1,2,6,both,{origin:'head',parts:['head']}),
  warningRay: gun('予告光線','beam',250,1,2,8,both,{directed:'cardinal',origin:'head',shape:'line',both:true,cooldown:4,telegraph:true,parts:['head','chest']}),
};
const merit = (metric: Metric, threshold: number, effect: string, amount: number): Merit => ({metric, threshold, effect, amount});
const offence = (kills: number, damage: number, third: Merit) => [merit('kills',kills,'ATK',3),merit('damage',damage,'HP',4),third];
const model = (name: string, group: string, [hp,atk,def,move,cost]:[number,number,number,number,number], weapon: string[], extra: Partial<Model> = {}): Model =>
  ({name,group,hp,atk,def,move,cost,size:1,layer:'ground',weapons:weapon,...extra});
const player = (name: string, group: string, stats: [number,number,number,number,number], weapon: string, slots: [number,number], merits: Merit[], extra: Partial<Model> = {}) =>
  model(name,group,stats,[weapon],{slots,merits,...extra});
const infantryAffinity = {gun:100,shell:60,blast:125,heat:125,cold:100,electric:75,beam:75,impact:60};
export const models: Record<string, Model> = {
  infantry: player('標準歩兵','一般歩兵',[150,40,5,4,6],'rifle',[1,2],offence(9,900,merit('gun',900,'銃撃',4)),{affinity:infantryAffinity}),
  apc: player('標準装甲車','装甲車',[220,50,20,6,11],'cannon',[1,2],offence(9,1500,merit('gun',1200,'銃撃',4))),
  tank: player('標準戦車','戦車',[280,85,35,4,20],'tank',[2,2],offence(6,1800,merit('shell',1800,'砲撃',4)),{facing:true}),
  heavy: player('重装甲戦車','戦車',[360,85,45,3,24],'heavy',[2,2],offence(6,2100,merit('frontal',1200,'正面軽減',4)),{size:'long',facing:true,frontArmor:true}),
  helicopter: player('標準攻撃ヘリ','攻撃ヘリ',[200,75,10,7,16],'helicopter',[2,2],offence(9,1800,merit('ground',1500,'対地',4)),{layer:'air'}),
  aa: player('対空機関砲車','対空車両',[160,65,15,5,16],'aa',[2,1],offence(9,1500,merit('antiAirGun',1200,'対空銃撃',5))),
  lightArt: player('軽自走砲','自走砲',[160,85,12,5,15],'lightArt',[2,1],offence(12,2100,merit('moved',1500,'移動後',5))),
  heavyArt: player('重自走砲','自走砲',[220,110,20,3,21],'heavyArt',[2,1],offence(15,3000,merit('area',2700,'範囲',4)),{size:'long',facing:true}),
  repair: player('修理車','支援車両',[180,40,15,4,14],'repair',[1,3],[merit('healed',1500,'共通修理',3),merit('repair',9,'HP',4),merit('healed',1500,'固有修理',6)]),
  supply: player('補給車','支援車両',[160,25,12,5,12],'supply',[1,3],[merit('supplied',12,'共通補給',1),merit('supply',9,'HP',4),merit('supplied',12,'固有補給',1)]),
  sniper: player('対物狙撃兵','狙撃兵',[125,70,3,2,10],'sniper',[1,2],offence(3,1500,merit('large',1200,'対大型',6)),{affinity:infantryAffinity}),
  assault: player('突撃歩兵','一般歩兵',[135,48,4,5,7],'shotgun',[1,2],offence(12,1200,merit('moved',900,'移動後',5)),{affinity:infantryAffinity}),
  machineGun: player('機関銃兵','重火器兵',[175,55,6,3,9],'machineGun',[2,1],offence(12,1500,merit('multiHit',90,'連射',4)),{affinity:infantryAffinity,corePending:'連射功績'}),
  lightHeli: player('軽攻撃ヘリ','攻撃ヘリ',[150,65,6,9,15],'lightHeliGun',[2,2],offence(9,1500,merit('movedFour',1200,'4マス以上移動後',5)),{layer:'air',corePending:'移動距離功績'}),
  engineer: model('修理工兵','工兵',[150,35,5,4,9],['engineerGun','engineerRepair'],{slots:[1,2],affinity:infantryAffinity,
    merits:[merit('healed',900,'共通修理',3),merit('repair',9,'HP',4),merit('healed',900,'固有修理',6)]}),
  rocket: player('ロケット兵','重火器兵',[180,60,8,3,10],'rocketLauncher',[2,1],offence(6,1500,merit('shell',1200,'砲撃',4)),{affinity:infantryAffinity}),
  kaijuTank: player('対怪獣戦車','戦車',[300,110,30,3,24],'kaijuCannon',[2,2],offence(3,2400,merit('large',2100,'対大型',6)),{size:'long',facing:true}),
  heavyInfantry: player('重装歩兵','一般歩兵',[200,38,10,3,8],'heavyRifle',[1,2],offence(6,750,merit('damageTaken',450,'被害軽減',3)),{affinity:infantryAffinity,corePending:'被害軽減功績'}),
  heavyMissile: player('重ミサイル兵','重火器兵',[190,80,8,2,12],'heavyMonsterMissile',[2,1],offence(3,1800,merit('large',1500,'対大型',6)),{affinity:infantryAffinity}),
  armoredCar: player('重装甲車','装甲車',[250,50,30,4,15],'armoredCarGun',[2,2],offence(6,1200,merit('damageTaken',900,'被害軽減',3)),{corePending:'被害軽減功績'}),
  longRangeArt: player('長距離自走砲','自走砲',[170,120,12,2,23],'longRangeHowitzer',[2,2],offence(9,2400,merit('longRangeDamage',1800,'距離7以上与害',6)),{size:'long',facing:true,corePending:'長距離攻撃功績'}),
  shortRangeAA: player('短距離対空車','対空車両',[150,80,12,6,15],'shortRangeAAMissile',[2,2],offence(6,1800,merit('airKills',6,'対空',5)),{corePending:'対空撃破功績'}),
  commandCar: player('指揮車','支援車両',[150,30,10,5,14],'commandSupport',[1,2],[
    merit('commandBonusDamage',600,'共通指揮',1),merit('commandTargets',18,'HP',4),merit('commandedDamage',3000,'固有指揮',2)],{corePending:'指揮功績'}),
  antiMonsterHeli: player('対怪獣攻撃ヘリ','攻撃ヘリ',[170,100,10,6,23],'antiMonsterHeliMissile',[2,2],offence(3,2400,merit('large',2100,'対大型',6)),{layer:'air'}),
  fighter: player('標準戦闘機','戦闘機',[130,90,8,9,22],'fighterGun',[2,2],offence(9,2100,merit('airDamage',1800,'対空',4)),{layer:'air',facing:true,corePending:'対空功績'}),
  lightBomber: player('軽爆撃機','爆撃機',[160,95,8,9,22],'lightBomberBomb',[3,1],offence(12,2700,merit('blastDamage',2400,'爆撃',4)),{layer:'air',corePending:'爆撃功績・航空補給'}),
  precisionBomber: player('精密爆撃機','爆撃機',[200,125,10,7,28],'precisionBomberBomb',[3,1],offence(6,3000,merit('partDamage',1800,'部位耐久',8)),{layer:'air',corePending:'部位耐久功績・航空補給'}),
  K10: model('グランシェル','怪獣',[1500,90,45,3,0],['granshellStrike'],{size:2,facing:true,defense:50,
    affinity:{gun:50,shell:125,heat:75,beam:125,impact:75},corePending:'専用AI'}),
  K16: model('エアロス','怪獣',[1200,110,15,5,0],['aerosShot','aerosBomb'],{size:2,layer:'air',facing:true,corePending:'相性・専用AI'}),
  K27: model('ヴェルザ','怪獣',[120,45,3,8,0],['velzaStrike'],{affinity:{gun:150,blast:125,heat:125},corePending:'加速・専用AI'}),
  K28: model('バルフレア','怪獣',[200,50,8,3,0],['balflareHeatShot','balflareFlame'],{affinity:{heat:50,cold:150,electric:75},corePending:'専用AI'}),
  K29: model('レジェル','怪獣',[420,55,12,3,0],['regelStrike'],{size:'long',facing:true,regeneration:8,affinity:{blast:125,heat:150,cold:125},corePending:'再生抑制・専用AI'}),
  K22: model('ゼルガノス','怪獣',[4500,115,40,4,0],['zelganosHorn','zelganosRush','zelganosTail','zelganosRock','zelganosCollapse'],{
    size:3,facing:true,crush:true,hardActions:2,airCells:[[1,0],[1,1]],
    affinity:{gun:75,shell:125,cold:125,electric:75,impact:75},corePending:'加速B成長・ボス耐性・複数主行動・専用AI',
    parts:[
      {id:'head',label:'頭部',layer:'air',cells:[[1,0],[1,1]],hp:700},
      {id:'shell',label:'外殻',layer:'ground',cells:[[1,0],[0,1],[2,1]],hp:1200,defense:15},
      {id:'forelegs',label:'前脚',layer:'ground',cells:[[0,0],[2,0]],hp:650,movement:1},
      {id:'hindlegs',label:'後脚',layer:'ground',cells:[[0,2],[2,2]],hp:650,movement:1},
      {id:'belly',label:'腹部',layer:'ground',cells:[[1,1]],hp:900,defense:10},
      {id:'tail',label:'尾',layer:'ground',cells:[[1,2]],hp:500},
    ],
  }),
  K01: model('グラッカー','怪獣',[150,35,3,5,0],['claw'],{affinity:{gun:125,heat:125}}),
  K03: model('シェルガ','怪獣',[180,45,20,3,0],['shellClaw'],{defense:50,affinity:{gun:75,shell:125,electric:75}}),
  K04: model('フライガ','怪獣',[150,40,4,7,0],['airClaw','dive'],{layer:'air',affinity:{gun:125}}),
  K06: model('ガルドン','怪獣',[650,85,35,3,0],['gClaw','charge'],{size:'long',facing:true,affinity:{gun:75,shell:125}}),
  K11: model('レイガロン','怪獣',[1200,110,20,3,0],['ray','lineRay'],{size:2,facing:true,affinity:{beam:75}}),
  K12: model('リジェノス','怪獣',[1800,70,15,3,0],['regenStrike'],{size:2,facing:true,regeneration:5,affinity:{electric:50}}),
  K21: model('バルガンド','怪獣',[5000,125,65,2,0],['stomp','sweepL','sweepR','headRay','warningRay'],{
    size:3,facing:true,crush:true,airCells:[[1,0],[0,1],[2,1],[1,1]],affinity:{gun:75,blast:125},
    parts:[
      {id:'shell',label:'外殻',layer:'ground',cells:[[0,0],[1,0],[2,0],[1,1]],hp:1800,defense:20},
      {id:'legL',label:'左脚',layer:'ground',cells:[[0,2]],hp:650,movement:1},
      {id:'legR',label:'右脚',layer:'ground',cells:[[2,2]],hp:650,movement:1},
      {id:'head',label:'頭部',layer:'air',cells:[[1,0]],hp:650},
      {id:'armL',label:'左腕',layer:'air',cells:[[0,1]],hp:650},
      {id:'armR',label:'右腕',layer:'air',cells:[[2,1]],hp:650},
      {id:'chest',label:'胸部',layer:'air',cells:[[1,1]],hp:800},
    ],
  }),
  R11: model('インターセプト','ロボット',[260,105,10,11,0],['interceptCannon','interceptMissile','interceptBeam'],{
    layer:'air',facing:true,affinity:{gun:125,shell:75,blast:125,electric:125,beam:75},
  }),
  R12: model('デモリッシャー','ロボット',[1200,125,30,3,0],['demolisherCannon','demolisherRocket','demolisherAutocannon','demolisherCharge'],{
    size:2,facing:true,affinity:{gun:50,shell:125,blast:50,heat:75,impact:125},
  }),
  facility: model('防衛施設','施設',[600,0,35,0,0],[],{size:2}),
};
export const equipment: Record<string,Equipment> = Object.fromEntries(([
  ['P01','高精度照準装置',3,'単体ダメージ+10%'],['P02','貫通補助装置',3,'銃・砲・光線のDEF無視15%'],
  ['P03','大型敵照準装置',4,'2×2以上へのダメージ+15%'],['P05','範囲攻撃制御装置',4,'範囲ダメージ+12%'],
  ['P06','部位破壊照準装置',4,'部位耐久ダメージ+25%'],['P09','強化外装',4,'最大HP+15%'],
  ['P16','防御姿勢安定装置',4,'標準防御を45%軽減に変更'],['P20','旋回補助装置',3,'90度分の旋回費を毎R1回免除'],
  ['P17','軽量機動装備',3,'歩兵MOV+1'],
  ['P23','拡張弾薬庫',3,'選択攻撃武装の弾薬+1'],['P36','補給効率化装置',4,'補給量+1点'],
] as const).map(([id,name,cost,description])=>[id,{name,cost,description}]));
for(const [id,name,cost,description] of [
  ['P04','連射制御装置',2,'2ヒット以上の攻撃+15%'],
  ['P10','耐熱装甲',1,'熱撃被弾相性−20pt'],
  ['P11','耐寒装甲',1,'冷撃被弾相性−20pt'],
  ['P13','光線反射装甲',2,'光線被弾相性−25pt'],
  ['P14','衝撃吸収装甲',2,'衝撃被ダメージ−20%'],
  ['P15','爆圧分散装甲',2,'爆撃被ダメージ−20%'],
  ['P18','高出力エンジン',3,'地上車両・地上特殊のMOV+1'],
  ['P19','不整地走行装置',2,'森林・瓦礫の移動コスト−1、最低1、進入不可は維持'],
  ['P21','高出力航空推進装置',4,'航空MOV+2'],
  ['P22','姿勢安定装置',3,'移動後の威力低下を半減、移動射撃排他は解除しない'],
  ['P24','高密度弾薬庫',2,'指定の有限攻撃武装1つの弾薬+2、P23～26排他'],
  ['P25','大容量爆弾倉',3,'爆撃機の全有限爆撃武装に弾薬+1、P23～26排他'],
  ['P28','長距離照準装置',3,'指定攻撃武装の最大射程+1'],
  ['P29','自動迎撃装置',2,'迎撃ダメージ+20%'],
  ['P31','機動攻撃制御装置',3,'3マス以上移動後の攻撃+15%、P32と同一攻撃で併用不可'],
  ['P32','固定射撃安定装置',3,'静止攻撃+15%、発動後移動放棄、迎撃・支援を除外'],
  ['P34','対空戦闘管制装置',3,'空中セルへのダメージ+15%'],
  ['P35','高性能修理装置',2,'修理・救護+25%'],
  ['P40','精密解析補助装置',3,'部位解析の補正+10pt'],
  ["P07", "弱点攻撃補助装置", 4, "相性125%以上への攻撃+20%"],
  ["P08", "高出力武装制御装置", 5, "有限攻撃+25%、固定爆撃を含む"],
  ["P12", "電磁防護装置", 1, "電撃相性−20pt。障害のATK−10%、停止をATK−20%とMOV−1へ軽減"],
  ["P26", "特殊弾薬収納装置", 4, "指定選択攻撃弾薬+3、P23～26排他"],
  ["P27", "支援資材拡張庫", 3, "有限支援使用回数+2"],
  ["P30", "特殊弾頭制御装置", 4, "指定の燃焼・冷却・外殻破壊・装甲破壊・再生抑制の持続+1R"],
  ["P33", "連携攻撃管制装置", 4, "攻撃開始時に弱体状態の敵へのダメージ+15%、状態数にかかわらず一回"],
  ["P37", "広域支援通信装置", 2, "指定支援武装の最大射程+1"],
  ["P38", "戦術通信装置", 3, "距離2以内の両層の他味方の攻撃+5%、非重複、発生元撃破で消失"],
  ["P39", "防護障壁増幅装置", 4, "障壁+10pt"],
] as const)equipment[id]={name,cost,description,corePending:true};
export const affinities: Record<string,string[]> = {
  W44:['lightHeli'],
  W49:['commandCar','engineer','repair'],
  W17:['shortRangeAA','fighter','sniper','aa','helicopter'],
  W43:['armoredCar','heavy'],
  W42:['armoredCar','antiMonsterHeli','assault','rocket','apc','tank','heavy','kaijuTank'],
  W28:['heavyMissile','antiMonsterHeli','kaijuTank'],
  W25:['heavyMissile','longRangeArt','heavyArt'],
  W02:['assault','heavyInfantry'],W03:['apc','machineGun','armoredCar'],W05:['sniper'],W07:['apc','machineGun','armoredCar'],
  W08:['aa','helicopter','lightHeli','shortRangeAA','fighter'],W10:['tank','heavy','kaijuTank','rocket','heavyMissile','antiMonsterHeli'],W15:['aa','shortRangeAA'],
  W22:['lightHeli','lightBomber','precisionBomber'],W27:['lightArt','heavyArt','longRangeArt'],W29:['tank','kaijuTank','armoredCar'],W31:['lightArt','heavyArt','longRangeArt'],
  W32:['heavyMissile','shortRangeAA','antiMonsterHeli','fighter'],W23:['lightBomber','precisionBomber'],W48:['sniper','apc','commandCar'],W50:['shortRangeAA','commandCar','fighter'],
  W01:['infantry','heavyInfantry'],W04:['apc','helicopter','aa','machineGun','lightHeli','armoredCar','fighter'],W06:['sniper'],W09:['tank','heavy','kaijuTank','antiMonsterHeli'],W11:['tank','heavy','kaijuTank','rocket','heavyMissile'],
  W13:['infantry','rocket','heavyMissile','antiMonsterHeli'],W26:['infantry','assault','engineer','heavyInfantry'],W30:['infantry','sniper','assault','heavyInfantry'],W45:['infantry','assault','engineer','heavyInfantry'],W14:['aa','helicopter','lightHeli','rocket','heavyMissile','shortRangeAA','antiMonsterHeli','fighter'],W16:['heavy','helicopter','kaijuTank','heavyMissile','antiMonsterHeli','fighter'],W18:['infantry','sniper','assault','engineer','machineGun','rocket','heavyInfantry'],
  W19:['tank','heavy','lightArt','heavyArt','kaijuTank','longRangeArt'],W20:['heavyArt','longRangeArt'],W46:['apc','repair','supply','armoredCar','commandCar'],W47:['apc','repair','supply','engineer','armoredCar','commandCar'],
};
export function weaponFor(modelId: string, id: string): Weapon {
  const base = weapons[id];
  if(!base)throw Error('Unknown weapon: '+id);
  if (!base.cost || base.kind) return base;
  if (id === 'W04' && (modelId === 'apc'||modelId === 'machineGun'||modelId==='armoredCar')) return {...base,layers:['ground']};
  if ((modelId === 'tank' || modelId === 'heavy'||modelId==='kaijuTank') && id!=='W29') return {...base,...front};
  if (id === 'W19') return {...base,indirect:true,...(modelId==='heavyArt'?{afterMove:80}:{})};
  return base;
}
export function compatible(modelId: string, id: string): boolean {
  const model = models[modelId];
  if (!model?.slots) return false;
  const allowed=affinities[id];
  if (allowed) return allowed.includes(modelId);
  if (weapons[id]) return false;
  if (id === 'P09' || id === 'P16') return true;
  if (id === 'P17') return isInfantry(modelId);
  if (id === 'P20') return !!model.facing;
  if (id === 'P36') return (affinities.W47??[]).includes(modelId);
  const choices = Object.entries(affinities).filter(([,ids])=>ids.includes(modelId)).map(([id])=>id);
  const attacks = [...model.weapons,...choices].map(w=>weaponFor(modelId,w)).filter(w=>!w.kind);
  if (id === 'P05') return attacks.some(w=>w.shape && w.shape!=='single');
  if (id === 'P01') return attacks.some(w=>!w.shape || w.shape==='single');
  if (id === 'P02') return attacks.some(w=>['gun','shell','beam'].includes(w.attribute ?? ''));
  if (id === 'P23') return choices.some(w=>!weaponFor(modelId,w).kind && weaponFor(modelId,w).uses);
  return (id === 'P03' || id === 'P06') && attacks.length>0;
}
export const unlocks = [
  ['infantry','apc','tank','W01','W09','W18','P01','P09','W45'],
  ['helicopter','aa','repair','supply','W04','W14','W46','W47','P02','P16','P23','P36','W13','P17'],
  ['heavy','lightArt','heavyArt','sniper','W06','W11','W19','W20','W16','P03','P05','P06','P20','W26','W30'],
] as const;
export const duplicateRates: Record<string,[number,number]> = {'一般歩兵':[10,15],'装甲車':[5,15],'戦車':[10,15],'攻撃ヘリ':[10,15],'対空車両':[5,20],'自走砲':[10,20],'支援車両':[5,20],'狙撃兵':[10,15],'重火器兵':[10,15],'工兵':[10,15]};

export function modelFor(id:string):Model{
  const value=models[id];
  if(!value)throw Error('Unknown model: '+id);
  return value;
}
export function equipmentFor(id:string):Equipment{
  const value=equipment[id];
  if(!value)throw Error('Unknown equipment: '+id);
  return value;
}

export const isInfantry = (id:string) => ['一般歩兵','狙撃兵','重火器兵','工兵'].includes(modelFor(id).group);
