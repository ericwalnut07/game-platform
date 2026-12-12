import { act, command, legalTargets } from '../../../src/games/monster-wars/battle';
import { layerName, name, unit, type Battle } from '../../../src/games/monster-wars/battle-state';
import { modelFor, weaponFor } from '../../../src/games/monster-wars/catalog';
import type { Cell, Direction, Layer, Side } from '../../../src/games/monster-wars/types';
import { renderBoard, type LayerView } from '../board';
import { btn, esc } from '../presentation';
import { weaponEffects } from './weapons';

type Spec={model:string;weapon:string;from:Cell;enemy:string;to:Cell;layer?:Layer;facing?:Direction;extra?:true};
const preview=(model:string,weapon:string,enemy='K03',to:Cell=[6,5],layer:Layer='ground',from:Cell=[6,8]):Spec=>
  ({model,weapon,from,enemy,to,layer,extra:true});
export const trials:readonly Spec[]=[
  {model:'infantry',weapon:'rifle',from:[6,8],enemy:'K01',to:[7,6]},
  {model:'tank',weapon:'tank',from:[6,8],enemy:'K03',to:[7,5]},
  {model:'aa',weapon:'aa',from:[6,8],enemy:'K04',to:[7,6],layer:'air'},
  {model:'helicopter',weapon:'helicopter',from:[6,8],enemy:'K03',to:[7,6]},
  {model:'helicopter',weapon:'helicopter',from:[6,8],enemy:'K04',to:[7,6],layer:'air'},
  {model:'lightArt',weapon:'lightArt',from:[5,8],enemy:'K03',to:[7,5]},
  {model:'K06',weapon:'charge',from:[6,6],enemy:'tank',to:[6,5]},
  {model:'K04',weapon:'dive',from:[6,6],enemy:'apc',to:[7,6]},
  {model:'K11',weapon:'lineRay',from:[5,7],enemy:'tank',to:[6,3]},
  {model:'K21',weapon:'headRay',from:[5,5],enemy:'helicopter',to:[6,2],layer:'air'},
  preview('heavyInfantry','heavyRifle'),
  preview('armoredCar','armoredCarGun'),
  preview('rocketArt','multiRocket','K03',[6,4]),
  preview('longRangeAA','longRangeAAMissile','K04',[6,2],'air'),
  preview('heavyHeli','heavyHeliGun','K04',[6,6],'air'),
  preview('interceptor','interceptorMissile','K04',[6,5],'air'),
  preview('multirole','multiroleGun'),
  preview('heavyBomber','heavyBomberBomb'),
  preview('mobileSniper','mobileSniperRifle'),
  preview('specialSniper','specialSniperRifle'),
  preview('combinedAA','combinedAAGun','K04',[6,5],'air'),
  preview('combinedAA','combinedAAMissile','K04',[6,4],'air'),
  preview('attackDrone','attackDroneGun'),
  preview('heavyBeamCar','largeBeam','K03',[6,3]),
  preview('superHeavyArt','superHeavyCannon'),
  preview('mortar','mortarBomb'),
  preview('heavyFighter','heavyAirBeam','K04',[6,5],'air'),
  preview('specialEngineer','specialEngineerGun'),
  preview('specialEngineer','suppressionRound','K12'),
  preview('combatEngineer','combatCarbine'),
  preview('combatEngineer','combatRepair','tank',[6,7]),
  preview('combinedSupport','combinedRepair','tank',[6,7]),
  preview('combinedSupport','combinedSupply','infantry',[6,7]),
  preview('sniper','W48','K21',[6,3],'air',[5,8]),
  preview('commandCar','W49','tank',[6,6]),
  preview('reconDrone','reconAnalysis','K03',[6,5]),
  preview('jamDrone','droneJam','R02'),
  preview('emJamCar','wideEmJam','R02'),
  preview('emJamCar','focusedEmp','R02'),
  preview('emCannonCar','largeEmCannon','R02'),
  preview('lightBomber','lightBomberBomb'),
  preview('precisionBomber','precisionBomberBomb'),
  preview('supportDrone','droneSupply','heavyBomber',[6,7],'air'),
  preview('supportDrone','droneRepair','fighter',[6,7],'air'),
  preview('coolingCar','coolingCross'),
  preview('coolingCar','W32'),
  preview('assault','W02','K03',[5,8]),
  preview('machineGun','W03'),
  preview('sniper','W05'),
  preview('apc','W07','K03',[6,5]),
  preview('aa','W08','K04',[6,5],'air'),
  preview('tank','W10'),
  preview('longRangeAA','W15','K04',[6,4],'air'),
  preview('rocketArt','W21','K03',[6,4]),
  preview('longRangeAA','W36','K04',[6,5],'air'),
  preview('emTank','W37','K03',[6,4]),
  preview('fighter','W38','K04',[6,5],'air'),
  preview('heavyBeamCar','W39','K03',[6,4]),
  preview('tank','W42'),
  preview('infantry','W01'),
  preview('apc','cannon'),
  preview('helicopter','W04','K04',[7,6],'air'),
  preview('sniper','sniper'),
  preview('sniper','W06','K21',[5,3],'air'),
  preview('heavy','heavy'),
  preview('tank','W09'),
  preview('tank','W11'),
  preview('infantry','W13','K11'),
  preview('aa','W14','K04',[7,6],'air'),
  preview('helicopter','W16','K21',[5,3],'air'),
  preview('heavyArt','heavyArt'),
  preview('infantry','W18','K03',[6,6]),
  preview('lightArt','W19'),
  preview('heavyArt','W20'),
  preview('lightBomber','W22'),
  preview('heavyBomber','W23','K21',[5,5]),
  preview('heavyBomber','W24','K03',[6,6]),
  preview('heavyArt','W25','K03',[6,4]),
  preview('heavyBeamCar','W40','K04',[6,5],'air'),
  preview('emTank','W41','K03',[6,4]),
  preview('armoredCar','W43','K03',[6,7]),
  preview('infantry','W26','K01',[6,7]),
  preview('infantry','W30'),
  preview('K01','claw','infantry',[6,7]),
  preview('K03','shellClaw','apc',[6,7]),
  preview('K04','airClaw','helicopter',[6,7],'air'),
  preview('K06','gClaw','tank',[6,7]),
  preview('K21','stomp','tank',[6,4],'ground',[5,5]),
  preview('K21','sweepL','helicopter',[4,5],'air',[5,5]),
  preview('K21','sweepR','helicopter',[8,5],'air',[5,5]),
  preview('K11','ray','tank',[6,4],'ground',[5,7]),
  preview('K21','warningRay','helicopter',[6,2],'air',[5,5]),
  preview('repair','repair','tank',[6,7]),
  preview('apc','W46','tank',[6,7]),
  preview('supply','supply','infantry',[6,7]),
  preview('apc','W47','infantry',[6,7]),
  preview('commandCar','W50','K15'),
  preview('infantry','W45','sniper',[6,7]),
  preview('commandCar','commandSupport','tank',[6,6]),
  preview('barrierCar','barrierField','helicopter',[6,6],'air'),
  preview('barrierCar','barrierGun','K03',[6,6]),
  preview('R19','carrierGunL','tank',[4,5],'ground',[5,6]),
  preview('R19','carrierGunR','tank',[9,5],'ground',[5,6]),
  preview('R19','carrierBeam','tank',[7,2],'ground',[5,6]),
  preview('R19','carrierBomb','tank',[7,3],'ground',[5,6]),
  preview('R19','carrierMissile','helicopter',[7,3],'air',[5,6]),
  preview('R19','carrierRepair','R10',[4,6],'air',[5,6]),
  preview('R19','carrierBarrier','R10',[4,6],'air',[5,6]),
  preview('R19','carrierCommand','R10',[4,6],'air',[5,6]),
  preview('R11','interceptCannon','helicopter',[6,5],'air'),
  preview('R11','interceptMissile','helicopter',[6,4],'air'),
  preview('R11','interceptBeam','tank',[6,6]),
  preview('R12','demolisherCannon','tank',[6,4]),
  preview('R12','demolisherRocket','tank',[6,4]),
  preview('R12','demolisherAutocannon','helicopter',[6,5],'air'),
  preview('R12','demolisherCharge','tank',[6,7]),
  preview('K12','regenStrike','tank',[6,7]),
  preview('R02','armSoldoGun','tank',[6,7]),
  preview('R02','armSoldoRocket','tank',[6,4]),
  preview('R04','bastionGun','tank',[6,4]),
  preview('R04','bastionCannon','tank',[6,4]),
  preview('R10','airSoldoGun','helicopter',[6,5],'air'),
  preview('R10','airSoldoMissile','helicopter',[6,4],'air'),
  preview('R10','airSoldoRocket','tank',[6,4]),
  preview('R06','pulsarGun','tank',[6, 5]),
  preview('R06','pulsarRadiator','tank',[6, 5]),
  preview('R06','pulsarEmp','tank',[6, 5]),
  preview('crystalga','crystalgaHorn','tank',[6, 7]),
  preview('crystalga','crystalgaShot','tank',[6, 5]),
  preview('crystalga','crystalgaShards','tank',[6, 5]),
  preview('R16','R16Gun','tank',[6, 5]),
  preview('R16','R16Analyze','tank',[6, 5]),
  preview('R16','R16Cutter','tank',[6, 7]),
  preview('B02','B02Rush','tank',[6, 7]),
  preview('B02','B02Cannon','tank',[6, 5]),
  preview('B02','B02Heat','tank',[6, 5]),
  preview('B02','B02Emp','tank',[6, 5]),
  preview('B02','B02Wave','tank',[6, 7]),
  preview('bioJaguar','bioJaguarClaw','tank',[6, 7]),
  preview('bioJaguar','bioJaguarCombo','tank',[6, 7]),
  preview('bioJaguar','bioJaguarGun','tank',[6, 5]),
  preview('bioJaguar','bioJaguarPiercer','tank',[6, 5]),
  preview('B04','genesionBind','tank',[5,10]),
  preview('B04','genesionRail','tank',[10,4]),
  preview('B04','genesionPiercer','tank',[7,4]),
  preview('B04','genesionNova','tank',[7,4]),
  preview('B04','genesionClaw','tank',[6,6]),
  preview('B04','genesionHeat','tank',[7,4]),
  preview('B04','genesionMachineGun','helicopter',[8,4],'air'),
  preview('B04','genesionEmp','tank',[8,4]),
  preview('B04','genesionMissile','tank',[9,6]),
  preview('B04','genesionBeam','tank',[7,4]),
  preview('B04','genesionWing','helicopter',[6,6],'air'),
  preview('B04','genesionShockwave','tank',[6,6]),
  preview('B01','B01Gun','tank',[6,6]),
  preview('B01','B01Claw','tank',[6,7]),
  preview('B01','B01Fusion','helicopter',[6,6],'air'),
  preview('B01','B01Ray','tank',[6,6]),
  preview('mobileTank','W12','R04',[6,5]),
  preview('aa','W17','R11',[6,5],'air'),
  preview('lightArt','W27','R02'),
  preview('coolingCar','W28','B01'),
  preview('heavyArt','W31','K03'),
  preview('emTank','W33','R02'),
  preview('emTank','W34','R02'),
  preview('rocketArt','W35','R02'),
  preview('bindCar','W44','K03'),
  preview('tank','W29','B01',[6,5]),
  preview('R01','soldoGun','tank',[6,6]),
  preview('R03','rapidoGun','tank',[6,6]),
  preview('R03','rapidoBlade','tank',[6,7]),
  preview('K27','velzaStrike','tank',[6,7]),
  preview('K10','granshellStrike','tank',[6,7]),
  preview('valneck','valneckLongArm','tank',[6,7]),
  preview('valneck','valneckJaw','helicopter',[6,7],'air'),
  preview('valneck','valneckBeam','tank',[6,4]),
  preview('fortEngineer','fortGun','tank',[6,6]),
  preview('fortEngineer','fortify','tank',[6,7]),
];
export function trial(spec:Spec){
  const size=12,side:Side=(/^[BKR]/.test(spec.model)||['valneck','crystalga','bioJaguar'].includes(spec.model))?'enemy':'player',other=side==='enemy'?'player':'enemy';
  const shooter=unit({id:'demo-source',model:spec.model,at:spec.from,facing:spec.facing??0},side,1,100);
  shooter.main=true;
  if(spec.weapon==='genesionNova')shooter.genesionForm='complete-fusion';
  const weapon=weaponFor(spec.model,spec.weapon);
  if(!shooter.weapons.includes(spec.weapon)){
    shooter.weapons.push(spec.weapon);
    if(weapon.uses!==undefined)shooter.ammo[spec.weapon]=shooter.capacity[spec.weapon]=weapon.uses;
  }
  const receiver=unit({id:'demo-target',model:spec.enemy,at:spec.to,facing:2},weapon.kind&&weapon.kind!=='flightBlock'&&weapon.kind!=='analysis'?side:other,1,100);
  if(weapon.kind==='repair'||weapon.kind==='medic')receiver.hp=Math.floor(receiver.hp/2);
  if(weapon.kind==='supply'){
    const ammo=spec.weapon==='droneSupply'?'heavyBomberBomb':'W01';
    if(!receiver.weapons.includes(ammo))receiver.weapons.push(ammo);
    receiver.capacity[ammo]=weaponFor(receiver.model,ammo).uses!;
    receiver.ammo[ammo]=0;
  }
  const victims=[receiver];
  if(spec.weapon==='lightArt')victims.push(unit({id:'demo-extra',model:'K03',at:[8,5],facing:2},other,1,100));
  if(['lineRay','W25','W41'].includes(spec.weapon))victims.push(unit({id:'demo-extra',model:'helicopter',at:spec.to,facing:2},other,1,100));
  const before:Battle={id:0,rules:3,mission:'MVP01',difficulty:'easy',size,terrain:Array(size*size).fill('plain'),
    units:[shooter,...victims],round:4,side,revision:0,spawned:[],log:[],stats:{}};
  const layer=spec.layer??'ground';
  const legal=spec.extra?legalTargets(before,shooter,spec.weapon).filter(c=>c.target.layer===layer):[];
  const target=legal.find(c=>String(c.target.at)===String(spec.to))?.target??legal[0]?.target??{at:spec.to,layer};
  const fire={type:'attack',id:shooter.id,weapon:spec.weapon,target} as const;
  const after=act(before,command(before,fire));
  if(after?.warning){
    let ready={...before,round:after.warning.due,warning:after.warning};
    if(spec.weapon==='genesionNova'){
      let charging=after;
      for(let i=0;i<4;i++)charging=act(charging,command(charging,{type:'end'}))!;
      ready={...charging,warning:charging.warning!};
    }
    return {before:ready,after:act(ready,command(ready,fire)),warning:{before,after}};
  }
  return {before,after};
}

export class VfxTrial {
  private index=0;
  shown:Battle|undefined;
  view:LayerView='both';
  private zoom=0;
  get scene(){return trial(trials[this.index]!);}
  select(value:string){const index=Number(value);if(trials[index]){this.index=index;this.shown=undefined;}}
  changeView(value:string){if(value==='ground'||value==='air'||value==='both')this.view=value;}
  changeZoom(value:string){this.zoom=Math.max(0,Math.min(4,this.zoom+Number(value)));}
  render(settings:string){
    const scene=this.scene,source=scene.before.units[0]!;
    const selected=trials[this.index]!;
    const fired=scene.after?.events?.find(event=>event.kind==='attack');
    const dim=Math.max(13,Math.floor(Math.min((innerWidth*.65-36)/19,(innerHeight-130)/13)))+this.zoom*8;
    const board=renderBoard(this.shown??scene.before,this.view,dim,source.id,false,{moves:new Set(),targets:new Set(),route:[],area:[]});
    const choices=trials.map((spec,i)=>{
      const attack=weaponFor(spec.model,spec.weapon).name;
      const route=spec.weapon==='helicopter'?(spec.layer==='air'?'（空対空）':'（空対地）'):'';
      const pattern=weaponEffects[spec.weapon]?.pattern??'';
      return '<option value="'+i+'" data-weapon="'+esc(spec.weapon)+'"'+(i===this.index?' selected':'')+'>'+
        esc(pattern+' '+attack+route)+'</option>';
    }).join('');
    return '<main class="battle-shell art-preview vfx-trial"><div class="battle-status"><strong>戦闘演出の試遊</strong>'+
      '<div class="actions">'+btn('−','zoom','-1',!this.zoom)+btn('＋','zoom','1',this.zoom===4)+btn('戻る','vfx-close')+'</div></div>'+
      '<section class="board-panel battle-field">'+board+'</section><aside class="intel panel"><h2>'+esc(name(source))+'</h2>'+
      settings+'<p>'+esc(weaponFor(selected.model,selected.weapon).name)+' ／ '+esc(layerName(fired?.sourceLayer??modelFor(source.model).layer))+' → '+
      esc(layerName(fired?.layer??selected.layer??'ground'))+'</p>'+btn('再生','vfx-play','',scene.after===null,'primary')+
      (scene.warning?btn('攻撃予告を再生','vfx-warning'):'')+
      (!scene.after?'<p class="error">この攻撃を確定できません。</p>':'')+'</aside>'+
      '<section class="battle-toolbar"><label class="vfx-choice">武装 <select data-vfx-trial>'+choices+'</select></label><div class="actions">'+
      btn('両層','view-layer','both')+btn('地上表示','view-layer','ground')+btn('空中表示','view-layer','air')+
      '</div></section></main>';
  }
}
