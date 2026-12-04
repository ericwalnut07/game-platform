import { officialWeaponAllowed } from './official-compatibility';
import { genesionForms } from './genesion-forms';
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
  shotgun: gun('ショットガン','gun',60,4,1,2,ground,{overwatch:true}),
  machineGun: gun('重機関銃','gun',45,6,1,5,ground,{afterMove:80,overwatch:true}),
  lightHeliGun: gun('軽機首機関砲','gun',35,4,1,4,both),
  engineerGun: gun('軽カービン','gun',40,3,1,3,ground,{overwatch:true}),
  engineerRepair: support('標準修理装置','repair',250,{facility:true}),
  rocketLauncher: gun('ロケットランチャー','shell',160,1,2,5,ground,{afterMove:80}),
  kaijuCannon: gun('対怪獣砲','shell',210,1,3,7,ground,{...front,afterMove:70}),
  velzaStrike: gun('高速打撃','impact',120,1,1,1,ground),
  balflareHeatShot: gun('熱弾','heat',130,1,2,4,ground),
  balflareFlame: gun('火炎放射','heat',100,1,1,2,ground,{shape:'cone',status:'burn',cooldown:3}),
  regelStrike: gun('再生怪獣打撃','impact',150,1,1,1,ground,{origin:'front'}),
  wingRay: gun('光線','beam',150,1,2,5,both),
  wingBlade: gun('翼刃','impact',180,1,1,2,ground,{sourceLayer:'air',shape:'cone',cooldown:3}),
  frozelCold: gun('通常冷撃','cold',120,1,1,3,both,{origin:'front',groundSight:true}),
  frozelLine: gun('特殊冷撃','cold',140,1,2,4,both,{origin:'front',directed:'cardinal',groundSight:true,shape:'line',status:'chill',cooldown:3}),
  destronStrike: gun('破砕打撃','impact',180,1,1,2,ground,{...front,facility:true}),
  destronSweep: gun('周囲攻撃','impact',150,1,1,2,ground,{shape:'perimeter',indirect:true,cooldown:3}),
  zelganosHorn: gun('重角打撃','impact',190,1,1,2,ground,{directed:'front',originCell:{at:[1,0],layer:'air'},groundSight:true,parts:['head']}),
  zelganosRush: gun('破砕突進','impact',220,1,1,1,ground,{directed:'cardinal',originCell:{at:[1,0],layer:'air'},groundSight:true,parts:['head','forelegs'],push:2,cooldown:2}),
  zelganosTail: gun('尾部薙ぎ払い','impact',130,1,1,2,air,{shape:'cone',directed:'rearCone',originCell:{at:[1,2],layer:'ground'},indirect:true,parts:['tail']}),
  zelganosRock: gun('岩石弾','impact',140,1,2,5,both,{indirect:true}),
  zelganosCollapse: gun('大地崩壊','impact',240,1,1,3,ground,{parts:['belly'],telegraph:true,cooldown:4,indirect:true,shape:'perimeter'}),
  W02: gun('拡散散弾','gun',50,5,1,2,ground,{uses:4,cost:1,shape:'cone',aimCone:true}),
  W03: gun('高速連射弾','gun',40,7,1,4,ground,{uses:4,cost:2}),
  W05: gun('精密狙撃弾','gun',220,1,3,8,both,{uses:4,cost:2,supplyPoints:1}),
  W07: gun('広域掃射機関砲','gun',45,4,1,4,ground,{uses:3,cost:3,shape:'cone',aimCone:true}),
  W08: gun('高速対空機関砲弾','gun',50,5,1,6,air,{uses:4,cost:3}),
  W10: gun('高密度徹甲弾','shell',210,1,2,6,ground,{uses:4,cost:4,pierce:40}),
  W15: gun('長距離対空ミサイル','shell',220,1,3,10,air,{uses:3,cost:4,supplyPoints:2,stationary:true}),
  W22: gun('航空誘導爆弾','blast',170,1,2,5,ground,{uses:4,cost:3,shape:'cross',indirect:true,sourceLayer:'air'}),
  W23: gun('大型貫通爆弾','blast',230,1,1,4,ground,{uses:3,cost:4,supplyPoints:2,pierce:30,partBonus:40,sourceLayer:'air'}),
  W27: gun('焼夷榴弾','heat',100,1,2,6,ground,{uses:4,cost:3,supplyPoints:1,shape:'cross',indirect:true,status:'burn'}),
  W29: gun('熱線放射砲','heat',180,1,2,6,ground,{uses:4,cost:4,supplyPoints:2,suppressionRounds:3}),
  W31: gun('冷却榴弾','cold',110,1,2,6,ground,{uses:3,cost:3,supplyPoints:1,shape:'cross',indirect:true,status:'chill',effectRounds:2}),
  W32: gun('凍結ミサイル','cold',140,1,2,7,both,{uses:3,cost:4,supplyPoints:2,effectRounds:1,status:'bound',freeze:true}),
  W48: {name:'部位解析装置',kind:'analysis',power:20,range:[1,5],layers:[...both],uses:4,cost:3,indirect:true,effectRounds:1},
  W50: {name:'飛行阻害装置',kind:'flightBlock',power:0,range:[1,5],layers:[...both],uses:3,cost:4,indirect:true,effectRounds:2},
  W12: gun('装甲破砕弾','shell',150,1,2,6,ground,{uses:4,cost:3,supplyPoints:1,status:'armorBreak',effectRounds:3}),
  W17: gun('対空装甲破砕弾','shell',150,1,2,6,air,{uses:4,cost:3,supplyPoints:1,status:'armorBreak',effectRounds:3}),
  W21: gun('多連装集束弾','blast',55,4,3,7,ground,{uses:3,cost:4,supplyPoints:2,shape:'cross',indirect:true,afterMove:60}),
  W24: gun('絨毯爆撃弾','blast',140,1,1,4,ground,{uses:3,cost:5,supplyPoints:2,sourceLayer:'air',shape:'bombStrip'}),
  W25: gun('二層拡散ミサイル','blast',130,1,3,7,both,{uses:3,cost:5,supplyPoints:2,both:true,shape:'cross',indirect:true,afterMove:80}),
  W28: gun('高熱焼却弾','heat',180,1,2,5,ground,{uses:3,cost:4,supplyPoints:2,status:'burn',suppressionRounds:2,afterMove:80}),
  W33: gun('電磁弾','electric',150,1,2,5,both,{electronicEffect:'disruption',uses:4,cost:2,supplyPoints:1,effectRounds:2}),
  W34: gun('EMP弾','electric',80,1,1,4,both,{electronicEffect:'stop',uses:3,cost:3,supplyPoints:2,effectRounds:1}),
  W35: gun('電磁榴弾','electric',110,1,2,6,ground,{electronicEffect:'disruption',uses:3,cost:4,supplyPoints:2,shape:'cross',indirect:true,afterMove:80,effectRounds:2}),
  W36: gun('高出力電磁ミサイル','electric',210,1,2,7,both,{uses:3,cost:4,supplyPoints:2}),
  W37: gun('貫通光線砲','beam',190,1,2,6,both,{uses:4,cost:4,supplyPoints:2,pierce:30,afterMove:80}),
  W38: gun('高密度光線弾','beam',45,6,1,4,both,{uses:4,cost:3,supplyPoints:1}),
  W39: gun('大型収束光線弾','beam',250,1,3,8,both,{uses:3,cost:5,supplyPoints:2,pierce:40,partBonus:30,stationary:true}),
  W40: gun('広域拡散光線砲','beam',120,1,2,6,both,{uses:3,cost:4,supplyPoints:2,shape:'square',afterMove:80}),
  W41: gun('二層収束光線砲','beam',200,1,2,8,both,{uses:3,cost:5,supplyPoints:2,shape:'line',both:true,pierce:20,stationary:true,directed:'cardinal',origin:'front'}),
  W42: gun('高圧衝撃弾','impact',220,1,1,4,ground,{uses:4,cost:3,supplyPoints:1,pierce:20}),
  W43: gun('衝撃波発生装置','impact',140,1,1,2,ground,{uses:3,cost:4,supplyPoints:2,push:1,afterMove:80,shape:'perimeter'}),
  W44: gun('拘束衝撃弾','impact',120,1,1,4,ground,{uses:4,cost:3,supplyPoints:1,status:'bound',effectRounds:1}),
  W49: {name:'局所防護装置',kind:'barrier',power:20,range:[1,3],layers:[...both],uses:4,cost:3,indirect:true},
  heavyRifle: gun('重アサルトライフル','gun',45,3,1,3,ground,{overwatch:true}),
  heavyMonsterMissile: gun('重対怪獣ミサイル','shell',200,1,3,6,ground,{afterMove:70}),
  armoredCarGun: gun('車載機関砲','gun',50,3,1,4,ground,{overwatch:true}),
  longRangeHowitzer: gun('長距離榴弾砲','blast',130,1,5,12,ground,{shape:'cross',indirect:true,stationary:true}),
  shortRangeAAMissile: gun('短距離対空ミサイル','shell',180,1,1,5,air,{overwatch:true}),
  commandSupport: {name:'指揮',kind:'command',power:15,range:[1,3],layers:[...both],maxTargets:3,indirect:true},
  antiMonsterHeliMissile: gun('対怪獣ミサイル','shell',150,1,2,5,both,{}),
  fighterGun: gun('戦闘機機関砲','gun',40,4,1,4,both,{directed:'front'}),
  lightBomberBomb: gun('軽爆撃弾','blast',110,1,1,3,ground,{shape:'cross',uses:5,sourceLayer:'air'}),
  precisionBomberBomb: gun('精密爆撃弾','blast',190,1,2,5,ground,{pierce:20,uses:4,sourceLayer:'air'}),
  granshellStrike: gun('重量打撃','impact',180,1,1,2,ground),
  aerosShot: gun('爆撃','blast',120,1,1,4,both,{sourceLayer:'air'}),
  aerosBomb: gun('範囲爆撃','blast',160,1,2,5,ground,{sourceLayer:'air',shape:'square',cooldown:3}),
  specialCarbine: gun('特殊カービン','gun',45,4,1,4,ground,{overwatch:true}),
  heavyAutocannon: gun('大口径機関砲','gun',40,5,1,5,ground,{afterMove:80,overwatch:true}),
  mobileTankGun: gun('機動戦車砲','shell',175,1,2,5,ground,{...front}),
  emPulseGun: gun('電磁パルス砲','electric',150,1,2,5,ground,{...front,afterMove:80,electronicEffect:'disruption',effectRounds:2}),
  multiRocket: gun('多連装ロケット砲','blast',40,4,3,7,ground,{...front,shape:'cross',indirect:true,afterMove:60}),
  longRangeAAMissile: gun('長距離対空ミサイル','shell',190,1,4,10,air,{stationary:true}),
  heavyHeliGun: gun('重機首機関砲','gun',45,6,1,4,both),
  interceptorMissile: gun('迎撃ミサイル','shell',170,1,2,6,air,{...front,overwatch:true}),
  multiroleGun: gun('航空機関砲','gun',45,4,1,4,both,{...front}),
  heavyBomberBomb: gun('重爆撃弾','blast',160,1,1,3,ground,{...front,shape:'square',uses:4,sourceLayer:'air'}),
  droneSupply: support('航空補給','supply',1,{uses:5,layers:['air']}),
  droneRepair: support('航空修理','repair',200,{layers:['air']}),
  soldoGun: gun('小型機関銃','gun',45,3,1,3,ground,{overwatch:true}),
  armSoldoGun: gun('戦闘用機関砲','gun',50,3,1,4,ground,{overwatch:true}),
  armSoldoRocket: gun('小型ロケット砲','shell',140,1,2,5,ground,{cooldown:2,afterMove:80}),
  rapidoBlade: gun('高速ブレード','impact',160,1,1,1,ground),
  rapidoGun: gun('軽機関砲','gun',40,3,1,3,ground),
  bastionGun: gun('重機関砲','gun',55,4,1,4,ground,{...front,overwatch:true}),
  bastionCannon: gun('重装甲砲','shell',180,1,2,6,ground,{...front,cooldown:2,afterMove:70}),
  balestCannon: gun('長距離主砲','shell',200,1,4,10,ground,{...front,stationary:true}),
  balestHowitzer: gun('拡散榴弾砲','blast',130,1,3,8,ground,{...front,shape:'cross',indirect:true,cooldown:3,stationary:true}),
  balestGun: gun('近接防御機銃','gun',35,4,1,3,ground,{...front}),
  airSoldoGun: gun('航空機関砲','gun',45,4,1,4,both,{...front}),
  airSoldoMissile: gun('誘導ミサイル','shell',180,1,2,6,air,{...front,cooldown:2}),
  airSoldoRocket: gun('対地ロケット','blast',120,1,2,5,ground,{...front,shape:'cross',cooldown:3}),
  pulsarGun: gun('防御用機関銃','gun',35,3,1,3,ground),
  pulsarRadiator: gun('電磁放射砲','electric',140,1,2,5,both,{electronicEffect:'disruption',effectRounds:2}),
  pulsarEmp: gun('EMPパルス','electric',80,1,1,4,both,{electronicEffect:'stop',cooldown:3,effectRounds:1}),
  repairedGun: gun('自衛機関銃','gun',35,3,1,3,ground),
  commanderGun: gun('防衛機関砲','gun',45,4,1,4,ground,{...front}),
  commanderMissile: gun('指揮機用ミサイル','shell',160,1,2,6,both,{...front,cooldown:2}),
  mucusShot: gun('粘液弾','impact',120,1,2,5,ground),
  tentacleStrike: gun('触手打撃','impact',150,1,1,2,ground),
  mucusSpread: gun('粘液拡散','impact',90,1,1,2,ground,{shape:'perimeter',indirect:true,status:'bound',cooldown:3,effectRounds:1}),
  blastgalCharge: gun('外殻突進','impact',180,1,1,1,ground,{cooldown:2,push:1}),
  blastgalShot: gun('衝撃弾','impact',140,1,2,4,ground),
  blastgalShards: gun('外殻破片散布','gun',45,4,1,3,both,{directed:'front',shape:'cone',cooldown:3}),
  repairedRepair: support('標準修理装置','repair',250,{range:[1,3]}),
  commanderSupport: {name:'戦術指揮装置',kind:'command',power:15,range:[1,4],layers:['ground','air'],maxTargets:3,indirect:true},
  mobileSniperRifle: gun('軽量狙撃銃','gun',180,1,2,6,both,{overwatch:true}),
  specialSniperRifle: gun('特殊精密狙撃銃','gun',190,1,3,7,both,{partBonus:25,afterMove:70}),
  fortGun: gun('軽火器','gun',40,3,1,3,ground),
  specialEngineerGun: gun('特殊火器','gun',45,3,1,3,ground),
  suppressionRound: gun('生体機能妨害弾','heat',100,1,1,3,ground,{suppressionRounds:3,uses:4,supplyPoints:1}),
  combinedAAGun: gun('対空機関砲','gun',45,5,1,5,air,{overwatch:true}),
  combinedAAMissile: gun('対空ミサイル','shell',180,1,3,7,air,{overwatch:true,afterMove:80}),
  attackDroneGun: gun('機関砲','gun',40,4,1,4,both),
  largeBeam: gun('大型光線砲','beam',240,1,4,9,both,{...front,pierce:35,stationary:true,uses:5,supplyPoints:2}),
  superHeavyCannon: gun('超重砲','shell',260,1,3,8,ground,{...front,pierce:20,partBonus:20,stationary:true,uses:5,supplyPoints:2}),
  coolingCross: gun('冷撃砲','cold',145,1,2,5,ground,{...front,shape:'cross',status:'chill',effectRounds:2,afterMove:80}),
  barrierGun: gun('自衛銃','gun',40,3,1,3,ground),
  mortarBomb: gun('迫撃砲','blast',130,1,3,6,ground,{shape:'cross',afterMove:70,indirect:true}),
  combatCarbine: gun('カービン銃','gun',65,3,1,4,ground),
  scoutAutocannon: gun('軽量機関砲','gun',45,4,1,4,ground,{overwatch:true}),
  heavyAirBeam: gun('重航空光線砲','beam',210,1,2,6,air,{...front,pierce:20,partBonus:20,afterMove:80}),
  strategicBomb: gun('戦略絨毯爆撃','blast',110,1,1,3,ground,{...front,indirect:true,uses:3,supplyPoints:2,shape:'carpet'}),
  droneJam: gun('指向性電磁妨害装置','electric',90,1,1,4,both,{uses:4,supplyPoints:1,electronicEffect:'stop',effectRounds:1}),
  largeEmCannon: gun('大型電磁収束砲','electric',260,1,3,8,both,{...front,stationary:true,pierce:25,uses:5,supplyPoints:2}),
  superMissile: gun('超大型制圧ミサイル','blast',190,1,5,12,ground,{...front,indirect:true,stationary:true,uses:3,supplyPoints:3,shape:'diamond'}),
  wideEmJam: gun('広域電磁障害装置','electric',80,1,2,5,both,{electronicEffect:'disruption',shape:'cross',both:true,effectRounds:2}),
  focusedEmp: gun('指向性電子停止装置','electric',100,1,2,5,both,{uses:4,supplyPoints:1,afterMove:80,electronicEffect:'stop',effectRounds:1}),
  bindingLauncher: gun('大型拘束弾発射装置','impact',140,1,2,6,ground,{...front,uses:5,supplyPoints:1,afterMove:80,effectRounds:1,status:'bound'}),
  fortify: {name:'陣地構築',kind:'fortify',power:30,range:[0,1],layers:['ground'],uses:3},
  combinedRepair: support('修理装置','repair',250),
  combinedSupply: support('補給装置','supply',2,{uses:5}),
  reconAnalysis: {name:'高精度解析',kind:'analysis',power:15,range:[1,4],layers:['ground','air']},
  barrierField: {name:'防護障壁',kind:'barrier',power:25,range:[1,3],layers:['ground','air'],maxTargets:3,indirect:true},
  combatRepair: support('簡易修理','repair',180,{facility:true}),
  titanStomp: gun('重踏みつけ','impact',170,1,1,1,ground,{anyPart:['legL','legR']}),
  titanRail: gun('電磁加速砲','shell',180,1,3,7,ground,{parts:['armR'],pierce:20}),
  titanSword: gun('高出力光線剣','beam',210,1,1,2,ground,{parts:['armL']}),
  titanShoulder: gun('肩部ミサイル','shell',50,4,2,6,both,{anyPart:['shoulderL','shoulderR'],cooldown:2}),
  titanAntiAir: gun('対空光線砲','beam',180,1,2,6,air,{parts:['head']}),
  titanChest: gun('胸部収束砲','beam',300,1,2,8,both,{parts:['chest','core'],both:true,telegraph:true,shape:'line',originCell:{at:[1,0],layer:'ground'},cooldown:4}),
  titanEmp: gun('広域電磁波','electric',150,1,1,2,both,{electronicEffect:'disruption',parts:['core'],both:true,shape:'perimeter',indirect:true,effectRounds:2,cooldown:3}),
  titanSweep: gun('大型薙ぎ払い','impact',180,1,1,2,both,{parts:['armL'],shape:'cone',directed:'front',cooldown:2}),
  genesionClaw: gun('超生体強襲爪','impact',240,1,1,2,ground,{operation:'biological',parts:['bioArm'],pierce:20,directed:'front',origin:'bioArm'}),
  genesionHeat: gun('原始灼熱線','heat',220,1,2,7,both,{operation:'biological',parts:['bioHead'],afterMove:80,cooldown:2,status:'burn',directed:'front',origin:'bioHead'}),
  genesionBind: gun('再生拘束触腕','impact',150,1,1,3,ground,{operation:'biological',parts:['bioTail'],cooldown:3,effectRounds:1,status:'bound',origin:'bioTail'}),
  genesionWing: gun('生体翼衝撃波','impact',150,1,1,2,both,{operation:'biological',anyPart:['wingL','wingR'],cooldown:3,both:true,indirect:true,shape:'perimeter'}),
  genesionRail: gun('極限電磁加速砲','shell',250,1,3,9,both,{operation:'mechanical',parts:['mechArm'],afterMove:80,pierce:30,directed:'frontRight',origin:'mechArm'}),
  genesionMachineGun: gun('高密度連装機関砲','gun',55,6,1,6,both,{operation:'mechanical',parts:['mechHead'],directed:'front',origin:'mechHead'}),
  genesionEmp: gun('広域電子停止砲','electric',140,1,2,6,both,{operation:'mechanical',electronicEffect:'stop',parts:['mechHead'],afterMove:80,cooldown:4,effectRounds:1,shape:'cross',directed:'front',origin:'mechHead'}),
  genesionMissile: gun('重拡散誘導弾','blast',170,1,3,8,ground,{operation:'mechanical',parts:['mechTail'],afterMove:80,cooldown:3,shape:'square',indirect:true,origin:'mechTail'}),
  genesionBeam: gun('融合制圧光線','beam',230,1,2,8,both,{operation:'fusion',parts:['chest'],afterMove:80,cooldown:2,pierce:25,directed:'front',origin:'chest'}),
  genesionShockwave: gun('超融合衝撃波','impact',180,1,1,3,both,{operation:'fusion',parts:['chest'],cooldown:3,both:true,indirect:true,shape:'perimeter'}),
  genesionPiercer: gun('極大融合貫通砲','beam',320,1,3,12,both,{operation:'fusion',parts:['chest','fusionCore'],both:true,shape:'line',telegraph:true,stationary:true, cooldown:4,pierce:35,directed:'cardinal',origin:'chest'}),
  genesionNova: gun('ジェネシス・ノヴァ','beam',380,1,1,5,both,{operation:'fusion',parts:['chest','evolutionCore','adaptationCore','fusionCore'],shape:'perimeter',both:true,indirect:true,telegraph:true,stationary:true,pierce:40,uses:1}),
  valneckLongArm: gun('長腕打撃','impact',150,1,1,2,ground),
  valneckJaw: gun('捕食顎撃','impact',170,1,1,2,air),
  valneckBeam: gun('生体光線','beam',130,1,2,5,both,{cooldown:2}),
  crystalgaHorn: gun('結晶角突撃','impact',180,1,1,1,ground,{...front}),
  crystalgaShot: gun('結晶弾','impact',140,1,2,5,both,{...front}),
  crystalgaShards: gun('結晶破片放射','gun',40,5,1,3,ground,{...front,shape:'cone',cooldown:3}),
  airMedullaTentacle: gun('浮遊触手打撃','impact',150,1,1,2,both),
  airMedullaSlime: gun('冷却粘液弾','cold',120,1,2,5,both,{status:'chill',effectRounds:2}),
  airMedullaCold: gun('広域冷気放射','cold',100,1,1,2,air,{shape:'perimeter',indirect:true,status:'chill',effectRounds:2,cooldown:3}),
  spinosSpines: gun('棘射出','gun',50,4,1,3,both,{overwatch:true}),
  spinosCharge: gun('針状突撃','impact',160,1,1,1,ground),
  spinosSpread: gun('全周棘散布','gun',35,4,1,2,ground,{shape:'perimeter',indirect:true,cooldown:3}),
  R16Gun: gun('適応型機関砲','gun',45,4,1,4,ground,{}),
  R16Analyze: gun('電磁解析弾','electric',140,1,2,5,both,{electronicEffect:'disruption',effectRounds:2,cooldown:3}),
  R16Cutter: gun('光線カッター','beam',170,1,1,2,ground,{}),
  shieldronGun: gun('自衛用機関銃','gun',40,3,1,3,ground),
  shieldronBarrier: {name:'防護障壁展開',kind:'barrier',power:20,range:[1,3],layers:['ground','air'],maxTargets:3,indirect:true},
  B01Gun: gun('生体機関銃','gun',50,3,1,4,ground,{operation:'mechanical'}),
  B01Claw: gun('強化爪撃','impact',180,1,1,1,ground,{operation:'biological'}),
  B01Fusion: gun('電磁融合弾','electric',180,1,1,4,both,{electronicEffect:'disruption',operation:'fusion',effectRounds:2,cooldown:2}),
  B01Ray: gun('装甲溶解熱線','heat',130,1,2,4,ground,{operation:'biological',status:'armorBreak',effectRounds:3,cooldown:3}),
  B02Rush: gun('生体強襲撃','impact',190,1,1,2,ground,{operation:'biological',...front}),
  B02Cannon: gun('機械重砲','shell',190,1,2,6,ground,{operation:'mechanical',...front}),
  B02Heat: gun('高熱生体線','heat',180,1,2,5,ground,{operation:'biological',...front,status:'burn',cooldown:3}),
  B02Emp: gun('電磁停止砲','electric',160,1,1,5,both,{electronicEffect:'stop',operation:'mechanical',...front,effectRounds:1,cooldown:3}),
  B02Wave: gun('融合衝撃波','impact',150,1,1,2,ground,{operation:'fusion',shape:'perimeter',indirect:true,cooldown:3}),
  cyberWyvernClaw: gun('飛翔爪撃','impact',180,1,1,2,both,{operation:'biological',...front}),
  cyberWyvernMissile: gun('航空誘導弾','shell',180,1,2,6,air,{operation:'mechanical',...front,cooldown:2}),
  cyberWyvernBeam: gun('高出力融合光線','beam',200,1,2,5,both,{operation:'fusion',...front,cooldown:3}),
  cyberWyvernBreath: gun('高熱吐息','heat',140,1,1,3,ground,{operation:'biological',...front,shape:'cone',status:'burn',cooldown:3}),
  bioPillarTentacle: gun('生体触腕打撃','impact',160,1,1,2,ground,{operation:'biological'}),
  bioPillarBeam: gun('機械上部光線砲','beam',180,1,2,5,air,{operation:'mechanical',originCell:{at:[0,0],layer:'air'}}),
  bioPillarShot: gun('電磁放射弾','electric',130,1,2,4,both,{electronicEffect:'disruption',operation:'mechanical',effectRounds:2,cooldown:2}),
  bioPillarWave: gun('融合衝撃放射','impact',120,1,1,1,both,{operation:'fusion',shape:'perimeter',indirect:true,both:true,cooldown:3}),
  resistStrikerGun: gun('重航空機関砲','gun',45,6,1,4,air,{...front,overwatch:true}),
  resistStrikerMissile: gun('高性能迎撃誘導弾','shell',210,1,2,7,air,{...front,pierce:20,cooldown:2,overwatch:true}),
  resistStrikerBeam: gun('拡散光線砲','beam',140,1,2,5,both,{...front,shape:'cross',afterMove:80,cooldown:3}),
  resistStrikerCold: gun('冷却誘導弾','cold',120,1,2,5,air,{...front,status:'chill',effectRounds:2,cooldown:3}),
  bioJaguarClaw: gun('高速強襲爪','impact',190,1,1,1,ground,{operation:'biological',...front}),
  bioJaguarCombo: gun('生体連続爪撃','impact',70,3,1,1,ground,{operation:'biological',...front}),
  bioJaguarGun: gun('機械背部機関砲','gun',45,4,1,4,both,{operation:'mechanical'}),
  bioJaguarPiercer: gun('融合貫通弾','beam',200,1,2,5,ground,{operation:'fusion',...front,pierce:25,cooldown:2}),
  K23Heat: gun('灼熱火炎弾','heat',200,1,2,6,both,{parts:['heatHead'],origin:'heatHead',directed:'frontLeft',status:'burn'}),
  K23HeatArea: gun('広域灼熱放射','heat',150,1,2,6,ground,{parts:['heatHead'],origin:'heatHead',directed:'frontLeft',shape:'square',indirect:true,stationary:true,cooldown:3,status:'burn',telegraph:true}),
  K23Cold: gun('極低温冷却弾','cold',180,1,2,6,both,{parts:['coldHead'],origin:'coldHead',directed:'frontRight',status:'chill',effectRounds:2}),
  K23Frost: gun('広域凍結吐息','cold',130,1,1,4,both,{parts:['coldHead'],origin:'coldHead',directed:'frontRightCone',shape:'cone',status:'chill',effectRounds:2,cooldown:3,afterMove:80,freeze:true}),
  K23Beam: gun('高出力生体光線','beam',230,1,3,8,both,{parts:['beamHead'],origin:'beamHead',directed:'front',pierce:25,afterMove:80}),
  K23BeamLine: gun('極大収束光線','beam',310,1,2,10,both,{parts:['beamHead'],origin:'beamHead',shape:'line',both:true,directed:'cardinal',telegraph:true,stationary:true,cooldown:4,pierce:35}),
  K23Bite: gun('三首捕食撃','impact',180,1,1,2,both,{anyPart:['heatHead','coldHead','beamHead']}),
  K23Stomp: gun('巨大踏みつけ','impact',200,1,1,1,ground,{anyPart:['foreL','foreR']}),
  K23Tail: gun('大型尾部薙ぎ払い','impact',150,1,1,2,ground,{parts:['tail'],origin:'tail',directed:'rear',cooldown:2}),
  K26Horn: gun('巨大角突撃','impact',240,1,1,2,ground,{parts:['horn'],origin:'horn',directed:'frontCone',push:1,cooldown:2}),
  K26Bite: gun('超重粉砕咬撃','impact',210,1,1,1,both,{parts:['head'],origin:'head',directed:'front',pierce:20}),
  K26Heat: gun('高出力灼熱線','heat',230,1,2,8,both,{parts:['heatOrgan'],origin:'heatOrgan',directed:'front',afterMove:80,status:'burn'}),
  K26FinalHeat: gun('終末熱線','heat',320,1,3,12,both,{parts:['heatOrgan'],origin:'heatOrgan',shape:'line',both:true,directed:'cardinal',telegraph:true,stationary:true,cooldown:4,pierce:30,status:'burn'}),
  K26Stomp: gun('超重踏みつけ','impact',230,1,1,1,ground,{anyPart:['foreL','foreR','hindL','hindR']}),
  K26Quake: gun('大地震撼','impact',150,1,1,2,ground,{shape:'perimeter',indirect:true,telegraph:true,stationary:true,cooldown:4}),
  K26Tail: gun('巨大尾撃','impact',210,1,1,3,ground,{parts:['tail'],origin:'tail',directed:'rearCone',shape:'cone',cooldown:2}),
  K26Spines: gun('外殻棘散布','gun',45,5,1,5,both,{anyPart:['spineL','spineR'],directed:'rear'}),
  fortressMain: gun('超重主砲','shell',220,1,4,10,ground,{directed:'front',origin:'mainTurret',parts:['mainTurret'],afterMove:80}),
  fortressLeft: gun('左副砲','gun',45,5,1,5,ground,{directed:'left',origin:'turretL',parts:['turretL']}),
  fortressRight: gun('右副砲','gun',45,5,1,5,ground,{directed:'right',origin:'turretR',parts:['turretR']}),
  fortressAA: gun('対空機関砲','gun',45,6,1,6,air,{origin:'aaTurret',parts:['aaTurret']}),
  fortressMissile: gun('長距離誘導弾','shell',190,1,3,8,both,{origin:'engine',parts:['engine'],cooldown:2}),
  fortressPiercer: gun('要塞貫通砲','shell',320,1,4,12,ground,{origin:'mainTurret',parts:['mainTurret'],pierce:40,shape:'line',directed:'cardinal',stationary:true,telegraph:true,cooldown:4}),
  fortressSuppression: gun('広域制圧砲','blast',180,1,3,9,ground,{directed:'front',origin:'mainTurret',parts:['mainTurret'],shape:'square',indirect:true,stationary:true,telegraph:true,cooldown:3}),
  fortressDefenseGun: gun('全周防衛機銃','gun',40,5,1,2,both,{anyPart:['turretL','turretR'],shape:'perimeter',both:true,cooldown:2}),
  carrierGunL: gun('左艦載防衛機関砲','gun',45,4,1,5,both,{directed:'left',origin:'gunL',parts:['gunL']}),
  carrierGunR: gun('右艦載防衛機関砲','gun',45,4,1,5,both,{directed:'right',origin:'gunR',parts:['gunR']}),
  carrierBeam: gun('艦首主光線砲','beam',220,1,3,9,both,{...front,origin:'beam',parts:['beam'],afterMove:80}),
  carrierBomb: gun('広域航空爆撃','blast',160,1,2,7,ground,{...front,origin:'bomb',parts:['bomb'],shape:'square',indirect:true,telegraph:true,stationary:true,cooldown:4}),
  carrierMissile: gun('艦載対空誘導弾','shell',150,1,2,7,air,{anyPart:['gunL','gunR'],cooldown:2}),
  carrierRepair: {name:'航空修理',kind:'repair',power:300,range:[1,3],layers:['air'],maxTargets:3,parts:['repair']},
  carrierBarrier: {name:'航空障壁',kind:'barrier',power:25,range:[1,4],layers:['air'],maxTargets:4,parts:['barrier']},
  carrierCommand: {name:'航空指揮',kind:'command',power:20,range:[1,5],layers:['air'],maxTargets:4,parts:['bridge']},
  nexaClaw: gun('生体強襲爪','impact',190,1,1,2,ground,{operation:'biological',...front,parts:['bioArm'],origin:'bioArm'}),
  nexaHeat: gun('生体灼熱線','heat',180,1,2,6,both,{operation:'biological',...front,parts:['bioHead'],origin:'bioHead',status:'burn',cooldown:2}),
  nexaTentacle: gun('再生組織触手','impact',150,1,1,3,ground,{operation:'biological',parts:['bioArm'],origin:'bioArm',status:'bound',effectRounds:1,cooldown:3}),
  nexaGun: gun('高出力機関砲','gun',50,5,1,5,both,{operation:'mechanical',parts:['mechArm'],origin:'mechArm',directed:'right'}),
  nexaBeam: gun('機械頭部光線砲','beam',210,1,2,7,both,{operation:'mechanical',...front,parts:['mechHead'],origin:'mechHead',pierce:20,cooldown:2}),
  nexaEmp: gun('電磁制圧砲','electric',140,1,2,5,both,{electronicEffect:'disruption',operation:'mechanical',parts:['mechArm'],origin:'mechArm',directed:'right',shape:'cross',effectRounds:2,cooldown:3}),
  nexaWave: gun('融合衝撃波','impact',170,1,1,2,both,{operation:'fusion',parts:['chest'],shape:'perimeter',indirect:true,both:true,cooldown:3}),
  nexaFusion: gun('超融合光線','beam',300,1,2,9,both,{operation:'fusion',parts:['chest'],origin:'chest',directed:'cardinal',shape:'line',both:true,pierce:30,telegraph:true,stationary:true,cooldown:4}),
  omniRail: gun('超高出力電磁加速砲','shell',240,1,3,9,both,{parts:['armR'],origin:'armR',directed:'frontRight',pierce:30,afterMove:80,groundSight:true}),
  omniSword: gun('超振動光線剣','beam',250,1,1,2,both,{parts:['armL'],origin:'armL',directed:'frontLeft',pierce:25}),
  omniLeftBeam: gun('左連装光線砲','beam',180,1,2,7,both,{parts:['turretL'],origin:'turretL',directed:'left'}),
  omniMissile: gun('右多連装誘導弾','blast',150,1,3,8,ground,{parts:['turretR'],origin:'turretR',directed:'right',indirect:true,shape:'square',afterMove:80,cooldown:3}),
  omniAntiAir: gun('高精度対空光線','beam',190,1,1,8,air,{parts:['head'],origin:'head'}),
  omniEmp: gun('広域電磁妨害波','electric',120,1,1,3,both,{parts:['head'],shape:'perimeter',both:true,indirect:true,afterMove:80,cooldown:3,electronicEffect:'disruption',effectRounds:2}),
  omniFocus: gun('統合収束光線','beam',300,1,3,11,both,{parts:['combatCore'],origin:'combatCore',both:true,shape:'line',directed:'cardinal',stationary:true,pierce:35,telegraph:true,cooldown:4}),
  omniStomp: gun('超重踏みつけ','impact',220,1,1,1,ground,{anyPart:['legL','legR']}),
  omniPropulsion: gun('推進衝撃放射','impact',140,1,1,2,ground,{anyPart:['driveL','driveR'],shape:'perimeter',indirect:true,push:1,cooldown:3}),
  omniBurst: gun('オムニバースト','beam',350,1,1,4,both,{parts:['combatCore','reactor'],shape:'perimeter',both:true,stationary:true,indirect:true,telegraph:true,uses:1,pierce:30}),
  skyraWing: gun('翼撃','impact',150,1,1,2,both,{sameLayer:true}),
  skyraDive: gun('急降下','impact',200,1,1,1,ground,{sourceLayer:'air',cooldown:2}),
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
  W30: gun('冷却弾','cold',100,1,1,4,ground,{uses:4,cost:3,supplyPoints:1,status:'chill',effectRounds:2}),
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
const genesionInitial=genesionForms['bio-dominant'];
const infantryAffinity = {gun:100,shell:60,blast:125,heat:125,cold:100,electric:75,beam:75,impact:60};
const chimeraParts:NonNullable<Model['parts']>=[
  {id:'bioShell',label:'生体外殻',layer:'ground',cells:[[0,0]],hp:650,defense:15},
  {id:'mechArmor',label:'機械装甲',layer:'ground',cells:[[1,0]],hp:650,defense:20},
  {id:'regenOrgan',label:'再生器官',layer:'ground',cells:[[0,1]],hp:450},
  {id:'reactor',label:'動力炉',layer:'ground',cells:[[1,1]],hp:450,movement:1},
];
const trigenosParts:NonNullable<Model['parts']>=[
  {id:'heatHead',label:'熱頭',layer:'air',hp:850,cells:[[0, 0]]},
  {id:'beamHead',label:'光頭',layer:'air',hp:1000,cells:[[1, 0]]},
  {id:'coldHead',label:'冷頭',layer:'air',hp:850,cells:[[2, 0]]},
  {id:'foreL',label:'左前脚',layer:'ground',hp:850,cells:[[0, 0]],movement:1},
  {id:'chest',label:'胸',layer:'ground',hp:1400,cells:[[1, 0]]},
  {id:'foreR',label:'右前脚',layer:'ground',hp:850,cells:[[2, 0]],movement:1},
  {id:'bodyL',label:'左胴',layer:'ground',hp:1000,cells:[[0, 1]],defense:5},
  {id:'shell',label:'背部外殻',layer:'ground',hp:1200,cells:[[1, 1]],defense:15},
  {id:'bodyR',label:'右胴',layer:'ground',hp:1000,cells:[[2, 1]],defense:5},
  {id:'hindL',label:'左後脚',layer:'ground',hp:750,cells:[[0, 2]],movement:1},
  {id:'tail',label:'尾',layer:'ground',hp:900,cells:[[1, 2]]},
  {id:'hindR',label:'右後脚',layer:'ground',hp:750,cells:[[2, 2]],movement:1},
];
const apocalypseParts:NonNullable<Model['parts']>=[
  {id:'horn',label:'角',layer:'air',hp:1000,cells:[[1, 0]]},
  {id:'head',label:'頭',layer:'air',hp:1500,cells:[[2, 0]]},
  {id:'heatOrgan',label:'熱線器官',layer:'air',hp:1600,cells:[[1, 1], [2, 1]]},
  {id:'spineL',label:'左背棘',layer:'air',hp:800,cells:[[0, 1]]},
  {id:'spineR',label:'右背棘',layer:'air',hp:800,cells:[[3, 1]]},
  {id:'backShell',label:'背部外殻',layer:'air',hp:2000,cells:[[1, 2], [2, 2]],defense:20},
  {id:'foreL',label:'左前脚',layer:'ground',hp:1200,cells:[[0, 0], [0, 1]],movement:1},
  {id:'foreR',label:'右前脚',layer:'ground',hp:1200,cells:[[3, 0], [3, 1]],movement:1},
  {id:'hindL',label:'左後脚',layer:'ground',hp:1100,cells:[[0, 2], [0, 3]],movement:1},
  {id:'hindR',label:'右後脚',layer:'ground',hp:1100,cells:[[3, 2], [3, 3]],movement:1},
  {id:'chest',label:'胸',layer:'ground',hp:1800,cells:[[1, 0], [2, 0]]},
  {id:'belly',label:'腹',layer:'ground',hp:1600,cells:[[1, 2], [2, 2]]},
  {id:'shellL',label:'左外殻',layer:'ground',hp:1400,cells:[[1, 1]],defense:5},
  {id:'shellR',label:'右外殻',layer:'ground',hp:1400,cells:[[2, 1]],defense:5},
  {id:'tail',label:'尾',layer:'ground',hp:1300,cells:[[1, 3], [2, 3]]},
];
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
  machineGun: player('機関銃兵','重火器兵',[175,55,6,3,9],'machineGun',[2,1],offence(12,1500,merit('multiHit',90,'連射',4)),{affinity:infantryAffinity}),
  lightHeli: player('軽攻撃ヘリ','攻撃ヘリ',[150,65,6,9,15],'lightHeliGun',[2,2],offence(9,1500,merit('movedFour',1200,'4マス以上移動後',5)),{layer:'air'}),
  engineer: model('修理工兵','工兵',[150,35,5,4,9],['engineerGun','engineerRepair'],{slots:[1,2],affinity:infantryAffinity,
    merits:[merit('healed',900,'共通修理',3),merit('repair',9,'HP',4),merit('healed',900,'固有修理',6)]}),
  rocket: player('ロケット兵','重火器兵',[180,60,8,3,10],'rocketLauncher',[2,1],offence(6,1500,merit('shell',1200,'砲撃',4)),{affinity:infantryAffinity}),
  kaijuTank: player('対怪獣戦車','戦車',[300,110,30,3,24],'kaijuCannon',[2,2],offence(3,2400,merit('large',2100,'対大型',6)),{size:'long',facing:true}),
  heavyInfantry: player('重装歩兵','一般歩兵',[200,38,10,3,8],'heavyRifle',[1,2],offence(6,750,merit('damageTaken',450,'被害軽減',3)),{affinity:infantryAffinity}),
  heavyMissile: player('重ミサイル兵','重火器兵',[190,80,8,2,12],'heavyMonsterMissile',[2,1],offence(3,1800,merit('large',1500,'対大型',6)),{affinity:infantryAffinity}),
  armoredCar: player('重装甲車','装甲車',[250,50,30,4,15],'armoredCarGun',[2,2],offence(6,1200,merit('damageTaken',900,'被害軽減',3))),
  longRangeArt: player('長距離自走砲','自走砲',[170,120,12,2,23],'longRangeHowitzer',[2,2],offence(9,2400,merit('longRangeDamage',1800,'距離7以上与害',6)),{size:'long',facing:true}),
  shortRangeAA: player('短距離対空車','対空車両',[150,80,12,6,15],'shortRangeAAMissile',[2,2],offence(6,1800,merit('airKills',6,'対空',5))),
  commandCar: player('指揮車','支援車両',[150,30,10,5,14],'commandSupport',[1,2],[
    merit('commandBonusDamage',600,'共通指揮',1),merit('commandTargets',18,'HP',4),merit('commandedDamage',3000,'固有指揮',2)]),
  antiMonsterHeli: player('対怪獣攻撃ヘリ','攻撃ヘリ',[170,100,10,6,23],'antiMonsterHeliMissile',[2,2],offence(3,2400,merit('large',2100,'対大型',6)),{layer:'air'}),
  fighter: player('標準戦闘機','戦闘機',[130,90,8,9,22],'fighterGun',[2,2],offence(9,2100,merit('airDamage',1800,'対空',4)),{layer:'air',facing:true}),
  lightBomber: player('軽爆撃機','爆撃機',[160,95,8,9,22],'lightBomberBomb',[3,1],offence(12,2700,merit('blastDamage',2400,'爆撃',4)),{layer:'air'}),
  precisionBomber: player('精密爆撃機','爆撃機',[200,125,10,7,28],'precisionBomberBomb',[3,1],offence(6,3000,merit('partDamage',1800,'部位耐久',8)),{layer:'air'}),
  K10: model('グランシェル','怪獣',[1500,90,45,3,0],['granshellStrike'],{size:2,facing:true,defense:50,
    affinity:{gun:50,shell:125,heat:75,beam:125,impact:75}}),
  K16: model('エアロス','怪獣',[1200,110,15,5,0],['aerosShot','aerosBomb'],{size:2,layer:'air',facing:true}),
  specialOps: player('特殊作戦歩兵','一般歩兵',[145, 45, 5, 6, 9],'specialCarbine',[2, 2],offence(9,1000,merit('flankDamage',600,'側背',6)),{affinity:infantryAffinity}),
  fireSupportCar: player('火力支援装甲車','装甲車',[200, 75, 15, 5, 16],'heavyAutocannon',[3, 2],offence(6,1800,merit('shell',1500,'砲撃',4))),
  mobileTank: player('機動戦車','戦車',[240, 90, 25, 6, 21],'mobileTankGun',[2, 2],offence(6,1800,merit('movedThree',1200,'3マス移動後',5)),{size:'long',facing:true}),
  emTank: player('電磁戦車','戦車',[260, 95, 25, 4, 25],'emPulseGun',[2, 2],offence(6,2100,merit('robotElectric',1800,'対ロボ電撃',5)),{size:'long',facing:true}),
  rocketArt: player('多連装ロケット砲','自走砲',[180, 100, 12, 3, 24],'multiRocket',[2, 2],offence(15,3000,merit('multiHit',120,'連射',4)),{size:'long',facing:true}),
  longRangeAA: player('長距離対空車','対空車両',[180, 105, 15, 3, 22],'longRangeAAMissile',[2, 2],offence(6,2100,merit('longRangeAir',1500,'長距離対空',6)),{size:'long',facing:true}),
  heavyHeli: player('重攻撃ヘリ','攻撃ヘリ',[220, 95, 15, 5, 24],'heavyHeliGun',[2, 2],offence(9,2100,merit('damageTaken',750,'被害軽減',3)),{layer:'air'}),
  interceptor: player('迎撃戦闘機','戦闘機',[140, 105, 8, 11, 24],'interceptorMissile',[2, 1],offence(9,1800,merit('airKills',9,'対空',5)),{layer:'air',facing:true}),
  multirole: player('多用途戦闘機','戦闘機',[170, 95, 10, 8, 25],'multiroleGun',[3, 2],offence(9,2400,merit('selectedDamage',1800,'選択攻撃',4)),{layer:'air',facing:true}),
  heavyBomber: player('重爆撃機','爆撃機',[250, 135, 12, 5, 32],'heavyBomberBomb',[3, 2],offence(18,3600,merit('largeBlast',3000,'対大型爆撃',5)),{size:'long',layer:'air',facing:true}),
  supportDrone: model('支援ドローン','ドローン',[120,40,5,7,18],['droneSupply','droneRepair'],{layer:'air',slots:[1,2],merits:[merit('effectiveSupport',12,'共通修理',3),merit('effectiveSupport',12,'HP',4),merit('effectiveSupport',12,'固有修理',5)]}),
  R01: model('ソルド','ロボット',[160, 55, 8, 5, 0],['soldoGun'],{affinity:{gun:75,heat:75,electric:150}}),
  R02: model('アームソルド','ロボット',[260, 75, 18, 4, 0],['armSoldoGun', 'armSoldoRocket'],{affinity:{gun:75,heat:75,electric:150}}),
  R03: model('ラピド','ロボット',[190, 70, 10, 8, 0],['rapidoBlade', 'rapidoGun'],{affinity:{shell:75,blast:125,cold:125,electric:150}}),
  R04: model('バスティオン','ロボット',[420, 90, 40, 3, 0],['bastionGun', 'bastionCannon'],{affinity:{gun:50,shell:125,blast:75,heat:75,electric:150,beam:125,impact:75},facing:true,defense:40}),
  R05: model('バレスト','ロボット',[480, 110, 20, 2, 0],['balestCannon', 'balestHowitzer', 'balestGun'],{affinity:{shell:50,heat:125,electric:125,beam:125},size:'long',facing:true}),
  R10: model('エアソルド','ロボット',[220, 80, 12, 8, 0],['airSoldoGun', 'airSoldoMissile', 'airSoldoRocket'],{affinity:{shell:75,blast:125,cold:125,electric:150},facing:true,layer:'air'}),
  R06: model('パルサー','ロボット',[230, 65, 15, 4, 0],['pulsarGun', 'pulsarRadiator', 'pulsarEmp'],{affinity:{gun:75,electric:75}}),
  R07: model('リペアード','ロボット',[200, 50, 12, 5, 0],['repairedGun', 'repairedRepair'],{affinity:{gun:75,heat:75,electric:150}}),
  R15: model('コマンダリオン','ロボット',[550, 85, 25, 3, 0],['commanderGun', 'commanderMissile', 'commanderSupport'],{affinity:{blast:50,heat:125,electric:125},size:'long',facing:true}),
  K30: model('ミュコラス','怪獣',[1600, 80, 5, 3, 0],['mucusShot', 'tentacleStrike', 'mucusSpread'],{affinity:{gun:150,shell:50,blast:75,heat:125,cold:125,impact:75},size:2}),
  K31: model('ブラストガル','怪獣',[700, 95, 15, 4, 0],['blastgalCharge', 'blastgalShot', 'blastgalShards'],{affinity:{gun:125,blast:50,electric:75,beam:125},size:'long',facing:true}),
  mobileSniper: model('機動狙撃兵','狙撃兵',[75, 48, 3, 5, 9],['mobileSniperRifle'],{slots:[2, 2],merits:[merit('kills',6,'ATK',3),merit('damage',1000,'HP',4),merit('moved',800,'移動後',5)],affinity:infantryAffinity}),
  specialSniper: model('特殊狙撃兵','狙撃兵',[80, 58, 4, 3, 10],['specialSniperRifle'],{slots:[2, 2],merits:[merit('kills',6,'ATK',3),merit('damage',1200,'HP',4),merit('weakenedDamage',800,'弱体敵',6)],affinity:infantryAffinity}),
  fortEngineer: model('築城工兵','工兵',[130, 25, 8, 3, 9],['fortGun', 'fortify'],{slots:[1, 2],merits:[merit('fortUses',6,'HP',4),merit('fortReduction',450,'被害軽減',2),merit('fortReduction',450,'陣地',2)],affinity:infantryAffinity}),
  specialEngineer: model('特殊工作兵','工兵',[95, 40, 4, 5, 10],['specialEngineerGun', 'suppressionRound'],{slots:[2, 2],merits:[merit('effectiveDisruption',9,'ATK',3),merit('damage',900,'HP',4),merit('weakenedDamage',600,'弱体敵',5)],affinity:infantryAffinity}),
  combinedAA: model('複合対空車','対空車両',[190, 95, 18, 4, 23],['combinedAAGun', 'combinedAAMissile'],{slots:[2, 2],merits:[merit('kills',9,'ATK',3),merit('damage',2100,'HP',4),merit('aaReactionDamage',900,'対空迎撃',6)],size:'long',facing:true}),
  combinedSupport: model('総合支援車','支援車両',[200, 55, 15, 4, 21],['combinedRepair', 'combinedSupply'],{slots:[1, 2],merits:[merit('effectiveSupport',12,'共通修理',3),merit('effectiveSupport',12,'HP',4),merit('effectiveSupport',12,'固有修理',4)]}),
  reconDrone: model('偵察ドローン','ドローン',[90, 35, 3, 9, 14],['reconAnalysis'],{slots:[1, 2],merits:[merit('analysisCount',9,'共通解析',1),merit('analysisBonus',600,'HP',4),merit('analysedDamage',2400,'固有解析',2)],layer:'air'}),
  attackDrone: model('攻撃ドローン','ドローン',[110, 70, 5, 8, 17],['attackDroneGun'],{slots:[2, 1],merits:[merit('kills',9,'ATK',3),merit('damage',1200,'HP',4),merit('kills',9,'固定攻撃',4)],layer:'air'}),
  heavyBeamCar: model('大型光線砲車','大型特殊兵器',[300, 150, 20, 2, 34],['largeBeam'],{slots:[2, 2],merits:[merit('kills',9,'ATK',3),merit('damage',3600,'HP',4),merit('piercingDamage',3000,'光線',4)],size:'long',facing:true}),
  superHeavyArt: model('超重砲撃車','大型特殊兵器',[420, 165, 40, 2, 38],['superHeavyCannon'],{slots:[2, 2],merits:[merit('kills',3,'ATK',3),merit('damage',4200,'HP',4),merit('large',3600,'対大型',6)],size:'long',facing:true}),
  coolingCar: model('冷却兵器車','特殊支援車両',[220, 80, 18, 4, 23],['coolingCross'],{slots:[2, 2],merits:[merit('effectiveChill',12,'ATK',3),merit('damage',2100,'HP',4),merit('effectiveChillFreeze',12,'冷撃',5)],size:'long',facing:true}),
  barrierCar: model('防護障壁車','特殊支援車両',[250, 45, 25, 3, 24],['barrierGun', 'barrierField'],{slots:[1, 2],merits:[merit('effectiveBarrier',18,'共通障壁',1),merit('barrierReduction',1800,'HP',4),merit('barrierReduction',1800,'固有障壁',2)],size:'long',facing:true}),
  mortar: model('迫撃砲兵','重火器兵',[160, 60, 4, 3, 10],['mortarBomb'],{slots:[2, 1],merits:[merit('kills',12,'ATK',3),merit('damage',1800,'HP',4),merit('area',1500,'範囲',4)],affinity:infantryAffinity}),
  combatEngineer: model('戦闘工兵','工兵',[170, 30, 5, 4, 8],['combatCarbine', 'combatRepair'],{slots:[1, 2],merits:[merit('kills',6,'ATK',3),merit('healed',600,'HP',4),merit('healed',600,'修理',4)],affinity:infantryAffinity}),
  scoutCar: model('偵察装甲車','装甲車',[140, 45, 8, 8, 11],['scoutAutocannon'],{slots:[2, 2],merits:[merit('kills',6,'ATK',3),merit('damage',1000,'HP',4),merit('effectiveMovement',90,'4マス以上移動後',6)]}),
  heavyFighter: model('重戦闘機','戦闘機',[230, 130, 15, 7, 28],['heavyAirBeam'],{slots:[2, 2],merits:[merit('kills',6,'ATK',3),merit('damage',2400,'HP',4),merit('airPartBodyDamage',1500,'空中部位',6)],layer:'air',facing:true}),
  strategicBomber: model('戦略爆撃機','爆撃機',[280, 120, 14, 4, 35],['strategicBomb'],{slots:[3, 2],merits:[merit('kills',24,'ATK',3),merit('damage',4500,'HP',4),merit('multiEntityDamage',3600,'範囲',4)],size:'long',layer:'air',facing:true}),
  jamDrone: model('妨害ドローン','ドローン',[100, 45, 4, 10, 16],['droneJam'],{slots:[1, 2],merits:[merit('effectiveDisruption',9,'ATK',3),merit('effectiveDisruption',9,'HP',4),merit('effectiveDisruption',9,'電撃',5)],layer:'air'}),
  emCannonCar: model('電磁砲車','大型特殊兵器',[320, 155, 25, 2, 36],['largeEmCannon'],{slots:[2, 2],merits:[merit('kills',6,'ATK',3),merit('damage',3000,'HP',4),merit('robotElectric',2400,'電撃',5)],size:'long',facing:true}),
  superMissileCar: model('超大型ミサイル車','大型特殊兵器',[280, 145, 18, 2, 40],['superMissile'],{slots:[3, 2],merits:[merit('kills',24,'ATK',3),merit('damage',4500,'HP',4),merit('blastCells',90,'爆撃',4)],size:'long',facing:true}),
  emJamCar: model('電磁妨害車','特殊支援車両',[230, 55, 18, 4, 25],['wideEmJam', 'focusedEmp'],{slots:[1, 2],merits:[merit('effectiveDisruption',12,'ATK',3),merit('damage',1800,'HP',4),merit('effectiveDisruption',12,'電撃',5)],size:'long',facing:true}),
  bindCar: model('拘束兵器車','特殊支援車両',[260, 65, 22, 3, 24],['bindingLauncher'],{slots:[2, 2],merits:[merit('effectiveBind',9,'HP',4),merit('blockedMovement',30,'被害軽減',2),merit('effectiveBind',9,'固定拘束弾',1)],size:'long',facing:true}),
  R18: model('ティタノイド','ロボット',[4800, 180, 45, 3, 0],['titanStomp', 'titanRail', 'titanSword', 'titanShoulder', 'titanAntiAir', 'titanChest', 'titanEmp', 'titanSweep'],{
    size:3,facing:true,crush:true,airCells:[[0, 0], [1, 0], [2, 0], [1, 1]],affinity:{gun:75,shell:75,blast:75,electric:150,beam:125},
    parts:[
      {id:'head',label:'頭',layer:'air',hp:800,cells:[[1, 0]]},
      {id:'shoulderL',label:'左肩',layer:'air',hp:750,cells:[[0, 0]]},
      {id:'shoulderR',label:'右肩',layer:'air',hp:750,cells:[[2, 0]]},
      {id:'armL',label:'左腕',layer:'ground',hp:1000,cells:[[0, 0]]},
      {id:'armR',label:'右腕',layer:'ground',hp:1000,cells:[[2, 0]]},
      {id:'chest',label:'胸',layer:'ground',hp:1400,cells:[[1, 0]],airCells:[[1,1]]},
      {id:'back',label:'背',layer:'ground',hp:900,cells:[[0, 2], [2, 2]],defense:10},
      {id:'belly',label:'腹',layer:'ground',hp:1000,cells:[[1, 1]],defense:15},
      {id:'waist',label:'腰',layer:'ground',hp:800,cells:[[1, 1]]},
      {id:'legL',label:'左脚',layer:'ground',hp:900,cells:[[0, 1]],movement:1},
      {id:'legR',label:'右脚',layer:'ground',hp:900,cells:[[2, 1]],movement:1},
      {id:'core',label:'動力炉',layer:'ground',hp:1200,cells:[[1, 2]]},
    ],
  }),
  B04: model('ジェネシオン','融合',[7000,210,genesionInitial.defense,genesionInitial.move,0],['genesionClaw', 'genesionHeat', 'genesionBind', 'genesionWing', 'genesionRail', 'genesionMachineGun', 'genesionEmp', 'genesionMissile', 'genesionBeam', 'genesionShockwave', 'genesionPiercer', 'genesionNova'],{
    size:4,facing:true,crush:true,airCells:[[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2], [2, 2], [1, 3], [2, 3]],affinity:genesionInitial.affinity,
    parts:[
      {id:'bioHead',label:'生体頭',layer:'air',hp:1200,cells:[[1, 0]]},
      {id:'mechHead',label:'機械頭',layer:'air',hp:1200,cells:[[2, 0]]},
      {id:'bioArm',label:'生体腕',layer:'ground',hp:1400,cells:[[0, 0]]},
      {id:'mechArm',label:'機械腕',layer:'ground',hp:1400,cells:[[3, 0]]},
      {id:'wingL',label:'左翼',layer:'air',hp:1000,cells:[[0, 0], [0, 1]],movement:1},
      {id:'wingR',label:'右翼',layer:'air',hp:1000,cells:[[3, 0], [3, 1]],movement:1},
      {id:'evolutionCore',label:'進化核',layer:'air',hp:1600,cells:[[1, 1]]},
      {id:'adaptationCore',label:'適応核',layer:'air',hp:1600,cells:[[2, 1]]},
      {id:'fusionCore',label:'融合核',layer:'air',hp:2000,cells:[[1, 2], [2, 2]]},
      {id:'chest',label:'胸',layer:'ground',hp:1800,cells:[[1, 0], [2, 0]]},
      {id:'bioShell',label:'生体外殻',layer:'ground',hp:1500,cells:[[1, 1]],defense:15},
      {id:'mechArmor',label:'機械装甲',layer:'ground',hp:1500,cells:[[2, 1]],defense:15},
      {id:'regenOrgan',label:'再生器官',layer:'ground',hp:1600,cells:[[1, 3]],airCells:[[1,3]]},
      {id:'reactor',label:'炉',layer:'ground',hp:1600,cells:[[2, 3]],airCells:[[2,3]]},
      {id:'belly',label:'腹',layer:'ground',hp:1400,cells:[[1, 2], [2, 2]]},
      {id:'legL',label:'左脚',layer:'ground',hp:1200,cells:[[0, 1], [0, 2]],movement:1},
      {id:'legR',label:'右脚',layer:'ground',hp:1200,cells:[[3, 1], [3, 2]],movement:1},
      {id:'bioTail',label:'生体尾',layer:'ground',hp:1000,cells:[[0, 3]]},
      {id:'mechTail',label:'機械尾',layer:'ground',hp:1000,cells:[[3, 3]]},
    ],
  }),
  valneck: model('ヴァルネック','怪獣',[320, 85, 10, 4, 0],['valneckLongArm', 'valneckJaw', 'valneckBeam'],{affinity:{gun:125,beam:75,impact:125},airCells:[[0,0]]}),
  crystalga: model('クリスタルガ','怪獣',[780, 100, 35, 3, 0],['crystalgaHorn', 'crystalgaShot', 'crystalgaShards'],{affinity:{gun:50,cold:50,electric:50,beam:50,impact:150},size:'long',facing:true}),
  airMedulla: model('エアメデュラ','怪獣',[1400, 90, 5, 4, 0],['airMedullaTentacle', 'airMedullaSlime', 'airMedullaCold'],{affinity:{gun:150,shell:75,heat:125,cold:75,electric:75},size:2,layer:'air'}),
  spinos: model('スパイノス','怪獣',[280, 75, 15, 3, 0],['spinosSpines', 'spinosCharge', 'spinosSpread'],{affinity:{shell:125,blast:75,impact:125}}),
  R16: model('アダプトロン','ロボット',[360, 85, 20, 5, 0],['R16Gun', 'R16Analyze', 'R16Cutter'],{affinity:{}}),
  shieldron: model('シールドロン','ロボット',[300, 60, 15, 4, 0],['shieldronGun', 'shieldronBarrier'],{affinity:{heat:125,electric:75,beam:50,impact:150}}),
  B01: model('バイオレイダー','融合',[180, 75, 15, 6, 0],['B01Gun', 'B01Claw', 'B01Fusion', 'B01Ray'],{affinity:{gun:125,heat:125,electric:125},regeneration:8}),
  B02: model('キメラギア','融合',[1900, 135, 40, 3, 0],['B02Rush', 'B02Cannon', 'B02Heat', 'B02Emp', 'B02Wave'],{affinity:{gun:75,blast:75,heat:125,beam:125},size:2,facing:true,parts:chimeraParts}),
  cyberWyvern: model('サイバーワイバー','融合',[680, 110, 15, 8, 0],['cyberWyvernClaw', 'cyberWyvernMissile', 'cyberWyvernBeam', 'cyberWyvernBreath'],{affinity:{gun:125,shell:75,cold:125,electric:75},size:'long',layer:'air',facing:true}),
  bioPillar: model('バイオピラー','融合',[440, 95, 18, 4, 0],['bioPillarTentacle', 'bioPillarBeam', 'bioPillarShot', 'bioPillarWave'],{affinity:{heat:75,cold:75,beam:125,impact:150},airCells:[[0,0]]}),
  resistStriker: model('レジストライカー','ロボット',[620, 120, 18, 9, 0],['resistStrikerGun', 'resistStrikerMissile', 'resistStrikerBeam', 'resistStrikerCold'],{affinity:{blast:125,cold:125,electric:75,beam:75},size:'long',layer:'air',facing:true}),
  bioJaguar: model('バイオジャガー','融合',[540, 110, 12, 8, 0],['bioJaguarClaw', 'bioJaguarCombo', 'bioJaguarGun', 'bioJaguarPiercer'],{affinity:{gun:125,heat:125,electric:125,beam:75,impact:75},size:'long',facing:true,regeneration:6}),
  K23: model('トライジェノス','怪獣',[5500, 175, 35, 4, 0],['K23Heat', 'K23HeatArea', 'K23Cold', 'K23Frost', 'K23Beam', 'K23BeamLine', 'K23Bite', 'K23Stomp', 'K23Tail'],{affinity:{gun:75,heat:75,cold:75,electric:75,impact:125},size:3,facing:true,crush:true,hardActions:2,airCells:[[0,0],[1,0],[2,0]],parts:trigenosParts}),
  K26: model('アポカリオン','怪獣',[6000, 190, 50, 3, 0],['K26Horn', 'K26Bite', 'K26Heat', 'K26FinalHeat', 'K26Stomp', 'K26Quake', 'K26Tail', 'K26Spines'],{affinity:{gun:50,shell:125,heat:75,cold:125,electric:50},size:4,facing:true,crush:true,hardActions:2,airCells:[[1,0],[2,0],[0,1],[1,1],[2,1],[3,1],[1,2],[2,2]],parts:apocalypseParts}),
  R17: model('フォートレクス','ロボット',[6500, 160, 70, 2, 0],['fortressMain', 'fortressLeft', 'fortressRight', 'fortressAA', 'fortressMissile', 'fortressPiercer', 'fortressSuppression', 'fortressDefenseGun'],{size:4,facing:true,crush:true,hardActions:2,defense:50,affinity:{gun:50,blast:75,heat:75,electric:125,beam:125},parts:[
      {id:'mainTurret',label:'主砲塔',layer:'ground',cells:[[1, 0], [2, 0]],hp:1600},
      {id:'turretL',label:'左副砲塔',layer:'ground',cells:[[1, 1]],hp:900},
      {id:'turretR',label:'右副砲塔',layer:'ground',cells:[[2, 1]],hp:900},
      {id:'aaTurret',label:'対空砲塔',layer:'ground',cells:[[2, 2]],hp:1100},
      {id:'frontL',label:'左前面装甲',layer:'ground',cells:[[0, 0]],hp:1000},
      {id:'frontR',label:'右前面装甲',layer:'ground',cells:[[3, 0]],hp:1000},
      {id:'armor',label:'中央装甲',layer:'ground',cells:[[1, 2]],hp:2000,defense:25},
      {id:'trackL',label:'左履帯',layer:'ground',cells:[[0, 1], [0, 2], [0, 3]],hp:1200,movement:1},
      {id:'trackR',label:'右履帯',layer:'ground',cells:[[3, 1], [3, 2], [3, 3]],hp:1200,movement:1},
      {id:'engine',label:'動力機関',layer:'ground',cells:[[1, 3], [2, 3]],hp:1500},
  ]}),
  R19: model('アークキャリア','ロボット',[5200, 140, 30, 4, 0],['carrierGunL', 'carrierGunR', 'carrierBeam', 'carrierBomb', 'carrierMissile', 'carrierRepair', 'carrierBarrier', 'carrierCommand'],{size:4,facing:true,layer:'air',affinity:{gun:125,blast:75,cold:125,beam:75,impact:125},parts:[
      {id:'gunL',label:'左防衛砲',layer:'air',cells:[[0, 0]],hp:700},
      {id:'gunR',label:'右防衛砲',layer:'air',cells:[[3, 0]],hp:700},
      {id:'beam',label:'艦首主砲',layer:'air',cells:[[1, 0], [2, 0]],hp:1300},
      {id:'hangarL',label:'左格納庫',layer:'air',cells:[[0, 1], [0, 2]],hp:1200},
      {id:'hangarR',label:'右格納庫',layer:'air',cells:[[3, 1], [3, 2]],hp:1200},
      {id:'bridge',label:'艦橋',layer:'air',cells:[[1, 1]],hp:1000},
      {id:'barrier',label:'障壁装置',layer:'air',cells:[[2, 1]],hp:1100},
      {id:'repair',label:'修理装置',layer:'air',cells:[[1, 2]],hp:1000},
      {id:'bomb',label:'爆撃装置',layer:'air',cells:[[2, 2]],hp:1000},
      {id:'propulsionL',label:'左推進機',layer:'air',cells:[[0, 3]],hp:900,movement:2},
      {id:'propulsionR',label:'右推進機',layer:'air',cells:[[3, 3]],hp:900,movement:2},
      {id:'reactor',label:'動力炉',layer:'air',cells:[[1, 3], [2, 3]],hp:1500},
  ]}),
  B03: model('ネクサビースト','融合',[5500, 185, 45, 3, 0],['nexaClaw', 'nexaHeat', 'nexaTentacle', 'nexaGun', 'nexaBeam', 'nexaEmp', 'nexaWave', 'nexaFusion'],{size:3,facing:true,crush:true,hardActions:2,airCells:[[0,0],[1,0],[2,0],[1,1]],affinity:{gun:75,heat:125,cold:125,beam:125},parts:[
      {id:'bioArm',label:'生体腕',layer:'ground',cells:[[0, 0]],hp:1100},
      {id:'chest',label:'胸',layer:'ground',cells:[[1, 0]],hp:1500,airCells:[[1,1]]},
      {id:'mechArm',label:'機械腕',layer:'ground',cells:[[2, 0]],hp:1100},
      {id:'legL',label:'左脚',layer:'ground',cells:[[0, 1]],hp:1000,movement:1},
      {id:'belly',label:'腹装',layer:'ground',cells:[[1, 1]],hp:1200,defense:15},
      {id:'legR',label:'右脚',layer:'ground',cells:[[2, 1]],hp:1000,movement:1},
      {id:'shell',label:'生体外殻',layer:'ground',cells:[[0, 2]],hp:1000,defense:15},
      {id:'regeneration',label:'再生器官',layer:'ground',cells:[[1, 2]],hp:1200},
      {id:'reactor',label:'動力炉',layer:'ground',cells:[[2, 2]],hp:1400},
      {id:'bioHead',label:'生体頭',layer:'air',cells:[[0, 0]],hp:900},
      {id:'control',label:'制御核',layer:'air',cells:[[1, 0]],hp:1300},
      {id:'mechHead',label:'機械頭',layer:'air',cells:[[2, 0]],hp:900},
  ]}),
  R20: model('オムニクロン','ロボット',[6000,190,50,3,0],['omniRail', 'omniSword', 'omniLeftBeam', 'omniMissile', 'omniAntiAir', 'omniEmp', 'omniFocus', 'omniStomp', 'omniPropulsion', 'omniBurst'],{
    size:4,facing:true,crush:true,airCells:[[0,0],[1,0],[2,0],[3,0],[0,1],[1,1],[2,1],[3,1],[1,2],[2,2],[1,3],[2,3]],
    affinity:{gun:50,blast:75,cold:125,beam:125},
    parts:[
      {id:'head',label:'頭',layer:'air',hp:1200,cells:[[1, 0], [2, 0]]},
      {id:'turretL',label:'左砲塔',layer:'air',hp:900,cells:[[0, 0]]},
      {id:'turretR',label:'右砲塔',layer:'air',hp:900,cells:[[3, 0]]},
      {id:'armL',label:'左腕',layer:'ground',hp:1100,cells:[[0, 0]]},
      {id:'armR',label:'右腕',layer:'ground',hp:1100,cells:[[3, 0]]},
      {id:'commandCore',label:'指揮核',layer:'air',hp:1600,cells:[[1, 1]]},
      {id:'combatCore',label:'戦闘核',layer:'air',hp:1800,cells:[[2, 1]]},
      {id:'barrierL',label:'左障壁',layer:'air',hp:900,cells:[[0, 1]]},
      {id:'barrierR',label:'右障壁',layer:'air',hp:900,cells:[[3, 1]]},
      {id:'adaptation',label:'適応装置',layer:'air',hp:1300,cells:[[1, 2], [2, 2]]},
      {id:'frontArmor',label:'前面装甲',layer:'ground',hp:1500,cells:[[1, 0], [2, 0]],defense:15},
      {id:'rearArmor',label:'後部装甲',layer:'ground',hp:1000,cells:[[1, 3], [2, 3]],defense:10},
      {id:'reactor',label:'核炉',layer:'ground',hp:1800,cells:[[1, 2], [2, 2]],airCells:[[1,3],[2,3]]},
      {id:'waist',label:'腰',layer:'ground',hp:1000,cells:[[1, 1], [2, 1]],movement:1},
      {id:'legL',label:'左脚',layer:'ground',hp:1100,cells:[[0, 1], [0, 2]],movement:1},
      {id:'legR',label:'右脚',layer:'ground',hp:1100,cells:[[3, 1], [3, 2]],movement:1},
      {id:'driveL',label:'左推進',layer:'ground',hp:800,cells:[[0, 3]],movement:1},
      {id:'driveR',label:'右推進',layer:'ground',hp:800,cells:[[3, 3]],movement:1},
    ],
  }),
  K08: model('フロゼル','怪獣',[500,75,18,3,0],['frozelCold','frozelLine'],{
    size:'long',facing:true,affinity:{heat:150,cold:50},
  }),
  K13: model('デストロン','怪獣',[1600,120,25,3,0],['destronStrike','destronSweep'],{
    size:2,facing:true,
  }),
  K15: model('ヴァルウィング','怪獣',[1400,100,20,3,0],['wingRay','wingBlade'],{
    size:2,facing:true,airMove:6,flightParts:['wingL','wingR'],
    parts:[
      {id:'wingL',label:'左翼',layer:'ground',followsFlight:true,cells:[[0,0],[0,1]],hp:400},
      {id:'wingR',label:'右翼',layer:'ground',followsFlight:true,cells:[[1,0],[1,1]],hp:400},
    ],
  }),
  K14: model('スカイラ','怪獣',[400,75,10,3,0],['skyraWing','skyraDive'],{
    size:'long',facing:true,airMove:7,affinity:{gun:125,cold:125},
  }),
  K27: model('ヴェルザ','怪獣',[120,45,3,8,0],['velzaStrike'],{affinity:{gun:150,blast:125,heat:125}}),
  K28: model('バルフレア','怪獣',[200,50,8,3,0],['balflareHeatShot','balflareFlame'],{affinity:{heat:50,cold:150,electric:75}}),
  K29: model('レジェル','怪獣',[420,55,12,3,0],['regelStrike'],{size:'long',facing:true,regeneration:8,affinity:{blast:125,heat:150,cold:125}}),
  K22: model('ゼルガノス','怪獣',[4500,115,40,4,0],['zelganosHorn','zelganosRush','zelganosTail','zelganosRock','zelganosCollapse'],{
    size:3,facing:true,crush:true,hardActions:2,airCells:[[1,0],[1,1]],
    affinity:{gun:75,shell:125,cold:125,electric:75,impact:75},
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
  transport: model('輸送車','護衛対象',[600,0,20,3,0],[],{size:'long',facing:true}),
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
] as const)equipment[id]={name,cost,description,...(['P04','P10','P11','P12','P13','P14','P15','P35','P18','P19','P21','P22','P29','P31','P34','P07','P08','P32','P33','P25','P27','P24','P28','P26','P37','P30','P38','P39','P40'].includes(id)?{}:{corePending:true})};
export const affinities: Record<string,string[]> = {
  W24:['heavyBomber'],
  W21:['rocketArt'],
  W41:['emTank'],
  W36:['emTank','longRangeAA','heavyHeli','interceptor','multirole'],
  W37:['mobileTank','emTank','multirole'],
  W40:['fireSupportCar','emTank','heavyHeli','multirole'],
  W38:['fireSupportCar','heavyHeli','interceptor','multirole'],
  W35:['fireSupportCar','emTank','rocketArt'],
  W12:['fireSupportCar','mobileTank','emTank'],
  W34:['specialOps','emTank','multirole','supportDrone'],
  W33:['specialOps','fireSupportCar','mobileTank','emTank','heavyHeli','multirole','supportDrone'],
  W44:['lightHeli','specialOps','mobileTank'],
  W49:['commandCar','engineer','repair','supportDrone'],
  W17:['shortRangeAA','fighter','sniper','aa','helicopter','longRangeAA','heavyHeli','interceptor','multirole'],
  W43:['armoredCar','heavy'],
  W42:['armoredCar','antiMonsterHeli','assault','rocket','apc','tank','heavy','kaijuTank','specialOps','mobileTank'],
  W28:['heavyMissile','antiMonsterHeli','kaijuTank','specialOps','fireSupportCar'],
  W25:['heavyMissile','longRangeArt','heavyArt','rocketArt','multirole'],
  W02:['assault','heavyInfantry','specialOps'],W03:['apc','machineGun','armoredCar','fireSupportCar','heavyHeli'],W05:['sniper'],W07:['apc','machineGun','armoredCar','fireSupportCar'],
  W08:['aa','helicopter','lightHeli','shortRangeAA','fighter','longRangeAA','heavyHeli','interceptor','multirole'],W10:['tank','heavy','kaijuTank','rocket','heavyMissile','antiMonsterHeli','fireSupportCar','mobileTank','emTank'],W15:['aa','shortRangeAA','longRangeAA'],
  W22:['lightHeli','lightBomber','precisionBomber','heavyHeli','multirole','heavyBomber'],W27:['lightArt','heavyArt','longRangeArt','rocketArt'],W29:['tank','kaijuTank','armoredCar','fireSupportCar','mobileTank','emTank'],W31:['lightArt','heavyArt','longRangeArt','rocketArt'],
  W32:['heavyMissile','shortRangeAA','antiMonsterHeli','fighter','emTank','longRangeAA','interceptor','multirole'],W23:['lightBomber','precisionBomber','heavyBomber'],W48:['sniper','apc','commandCar','supportDrone'],W50:['shortRangeAA','commandCar','fighter','longRangeAA','interceptor','multirole','supportDrone'],
  W01:['infantry','heavyInfantry','specialOps'],W04:['apc','helicopter','aa','machineGun','lightHeli','armoredCar','fighter','fireSupportCar','heavyHeli','multirole'],W06:['sniper'],W09:['tank','heavy','kaijuTank','antiMonsterHeli','mobileTank','emTank'],W11:['tank','heavy','kaijuTank','rocket','heavyMissile','mobileTank'],
  W13:['infantry','rocket','heavyMissile','antiMonsterHeli','fireSupportCar'],W26:['infantry','assault','engineer','heavyInfantry','specialOps'],W30:['infantry','sniper','assault','heavyInfantry','specialOps'],W45:['infantry','assault','engineer','heavyInfantry','specialOps'],W14:['aa','helicopter','lightHeli','rocket','heavyMissile','shortRangeAA','antiMonsterHeli','fighter','longRangeAA','heavyHeli','interceptor','multirole'],W16:['heavy','helicopter','kaijuTank','heavyMissile','antiMonsterHeli','fighter','mobileTank','emTank','heavyHeli','interceptor','multirole'],W18:['infantry','sniper','assault','engineer','machineGun','rocket','heavyInfantry','specialOps'],
  W19:['tank','heavy','lightArt','heavyArt','kaijuTank','longRangeArt','mobileTank','rocketArt'],W20:['heavyArt','longRangeArt','rocketArt'],W46:['apc','repair','supply','armoredCar','commandCar','fireSupportCar','supportDrone'],W47:['apc','repair','supply','engineer','armoredCar','commandCar','fireSupportCar','supportDrone'],
};
const modelFacingStatusWeapons=new Set(['W12','W17','W28','W29','W30','W32','W33','W34','W35','W44']);
export function weaponFor(modelId: string, id: string): Weapon {
  const base = weapons[id];
  if(!base)throw Error('Unknown weapon: '+id);
  if (!base.cost || base.kind) return base;
  if(id==='W36'&&modelId==='longRangeAA')return {...base,layers:['air']};
  const group=models[modelId]?.group;
  if(group==='戦車'&&['W10','W36','W37','W39','W42'].includes(id)||
    group==='戦闘機'&&['W08','W36','W37','W38','W39'].includes(id))return {...base,...front};
  if (id === 'W04' && (modelId === 'apc'||modelId === 'machineGun'||modelId==='armoredCar')) return {...base,layers:['ground']};
  if ((modelId === 'tank' || modelId === 'heavy'||modelId==='kaijuTank') && id!=='W29') return {...base,...front};
  if(id==='W27'||id==='W31'){
    if(modelId==='longRangeArt')return {...base,stationary:true};
    if(modelId==='heavyArt')return {...base,afterMove:80};
  }
  if(modelFacingStatusWeapons.has(id)&&['戦車','戦闘機'].includes(models[modelId]?.group??''))return {...base,...front};
  if (id === 'W19') return {...base,indirect:true,...(modelId==='heavyArt'?{afterMove:80}:{})};
  return base;
}
const bombingWeapons=new Set(['lightBomberBomb','precisionBomberBomb','heavyBomberBomb','strategicBomb','W22','W23','W24']);
export const isBombingWeapon=(id:string)=>bombingWeapons.has(id);

export const designatedEquipment=['P24','P26','P28','P30','P37'] as const;
const extendableStatuses={burn:'燃焼',chill:'冷却',shellBreak:'外殻破壊',armorBreak:'装甲破壊',regenerationSuppressed:'再生抑制'} as const;
type ExtendableStatus=keyof typeof extendableStatuses;
function extensionOptions(w:Weapon):ExtendableStatus[]{
  const options:ExtendableStatus[]=[];
  if(w.status&&w.status!=='bound')options.push(w.status);
  if(w.suppressionRounds)options.push('regenerationSuppressed');
  return options;
}
export function extensionDesignation(id:string,w:Weapon,status:ExtendableStatus){
  return extensionOptions(w).length===1?id:id+':'+status;
}
export function designationTargetLabel(modelId:string,value:string){
  const [id,status]=value.split(':');
  const label=weaponFor(modelId,id!).name;
  return status&&Object.hasOwn(extendableStatuses,status)?label+'（'+extendableStatuses[status as ExtendableStatus]+'）':label;
}
export function designationTargets(equipmentId:typeof designatedEquipment[number],modelId:string,selected:readonly string[]):string[] {
  const candidates=equipmentId==='P26'?selected:[...(models[modelId]?.weapons??[]),...selected];
  return candidates.flatMap(id=>{
    const weapon=weapons[id];
    if(!weapon)return [];
    if(equipmentId==='P30')return extensionOptions(weapon).map(status=>extensionDesignation(id,weapon,status));
    if(equipmentId==='P37')return weapon.kind?[id]:[];
    return !weapon.kind&&(equipmentId==='P28'||weapon.uses!==undefined)?[id]:[];
  });
}
export function officialEquipmentCompatible(modelId:string,id:string,selectedIds:readonly string[]):boolean {
  const model=models[modelId];
  if(!model?.slots||!Object.hasOwn(equipment,id))return false;
  const selected=selectedIds.filter(key=>Object.hasOwn(weapons,key)).map(key=>weaponFor(modelId,key));
  const equipped=[...model.weapons.map(key=>weaponFor(modelId,key)),...selected];
  const attacks=equipped.filter(w=>!w.kind);
  const finite=(w:Weapon)=>w.uses!==undefined;
  const groundVehicle=model.layer==='ground'&&!isInfantry(modelId);
  const tags:Record<string,boolean>={
    P01:attacks.some(w=>!w.shape||w.shape==='single'),
    P02:attacks.some(w=>w.attribute==='gun'||w.attribute==='shell'||w.attribute==='beam'),
    P03:attacks.length>0,
    P04:attacks.some(w=>(w.hits??1)>=2),
    P05:attacks.some(w=>!!w.shape&&w.shape!=='single'),
    P06:attacks.length>0,P07:attacks.length>0,
    P08:attacks.some(finite),
    P17:isInfantry(modelId),P18:groundVehicle,P19:groundVehicle,P20:!!model.facing,P21:model.layer==='air',
    P22:attacks.some(w=>w.afterMove!==undefined&&w.afterMove<100),
    P23:selected.some(w=>!w.kind&&finite(w)),P24:designationTargets('P24',modelId,selectedIds).length>0,
    P25:model.group==='爆撃機'&&[...model.weapons,...selectedIds].some(id=>isBombingWeapon(id)&&weapons[id]?.uses!==undefined),
    P26:designationTargets('P26',modelId,selectedIds).length>0,P27:equipped.some(w=>!!w.kind&&finite(w)),
    P28:attacks.length>0,P29:attacks.some(w=>!!w.overwatch),P30:designationTargets('P30',modelId,selectedIds).length>0,
    P31:attacks.length>0,P32:attacks.length>0,P33:attacks.length>0,
    P34:attacks.some(w=>w.layers.includes('air')),P35:equipped.some(w=>w.kind==='repair'||w.kind==='medic'),
    P36:equipped.some(w=>w.kind==='supply'),P37:designationTargets('P37',modelId,selectedIds).length>0,
    P39:equipped.some(w=>w.kind==='barrier'),P40:equipped.some(w=>w.kind==='analysis'),
  };
  return tags[id]??true;
}
export function compatible(modelId: string, id: string, edition?:'official'): boolean {
  const model = models[modelId];
  if (!model?.slots) return false;
  if(edition==='official'){
    if(Object.hasOwn(weapons,id))return officialWeaponAllowed(modelId,id);
    return officialEquipmentCompatible(modelId,id,Object.keys(weapons).filter(key=>officialWeaponAllowed(modelId,key)));
  }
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
export const duplicateRates: Record<string,[number,number]> = {'一般歩兵':[10,15],'装甲車':[5,15],'戦車':[10,15],'攻撃ヘリ':[10,15],'対空車両':[5,20],'自走砲':[10,20],'支援車両':[5,20],'狙撃兵':[10,15],'重火器兵':[10,15],'工兵':[10,15],'大型特殊兵器':[10,25],'特殊支援車両':[10,20]};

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

// 第五章の採用済み統合COST。試遊版の基礎データは旧COSTを保持する。
const officialCosts:Readonly<Record<string,number>> = Object.fromEntries([
  [1,1,2,3,2,3,3,3,2,4,3,3,3,3,4,4,3,1,2,3,4,3,4,5,5,2,3,4,4,2,3,4,2,3,4,4,4,3,5,4,5,3,4,3,2,2,2,3,3,4].map((cost,index)=>['W'+String(index+1).padStart(2,'0'),cost] as const),
  [2,2,3,2,3,3,4,5,3,1,1,1,2,2,2,3,2,3,2,2,4,3,2,2,3,4,3,3,2,4,3,3,4,3,2,3,2,3,4,3].map((cost,index)=>['P'+String(index+1).padStart(2,'0'),cost] as const),
].flat());
export function loadoutItemCost(id:string,edition?:'official'):number {
  const cost=weapons[id]?.cost??equipment[id]?.cost??0;
  return edition==='official'?(officialCosts[id]??cost):cost;
}
