import { modelFor } from './catalog';
import { cellsOf, distance } from './grid';
import type { Battle, Unit } from './battle-state';
import type { Attribute } from './types';

export const omnicronPhase=(u:Unit)=>u.omnicronPhase??1;
export const omnicronMove=(u:Unit)=>omnicronPhase(u)===3?4:3;
export const omnicronDefense=(u:Unit)=>[50,40,25][omnicronPhase(u)-1]!;
export const omnicronAttack=(u:Unit)=>[100,115,140][omnicronPhase(u)-1]!
  *(100-20*Number(!u.parts.combatCore)-20*Number(!u.parts.reactor))/100;
export const omnicronActions=(u:Unit,b:Battle,formal=false)=>({
  easy:[1,1,1],normal:[1,1,1],hard:[1,2,2],hardest:[2,2,2],inferno:[2,2,3],
})[formal?({easy:'easy',normal:'easy',hard:'normal',hardest:'hardest',inferno:'hard'} as const)[b.difficulty]:b.difficulty][omnicronPhase(u)-1]!;
export const omnicronOrgan=(id:string)=>({
  omniRail:'armR',omniSword:'armL',omniLeftBeam:'turretL',omniMissile:'turretR',
  omniAntiAir:'head',omniEmp:'head',omniFocus:'combatCore',omniStomp:'legs',
  omniPropulsion:'drive',omniBurst:'combatCore',
} as Record<string,string>)[id];
export const omnicronWarning=(id:string)=>id==='omniFocus'||id==='omniBurst';
export const omnicronOffline=(b:Battle,u:Unit)=>!!u.electronicStop?.reduced&&u.electronicStop.through>=b.round;
export function omnicronBarrier(b:Battle,u:Unit){
  return !omnicronOffline(b,u)&&omnicronPhase(u)!==3?15*(Number(!!u.parts.barrierL)+Number(!!u.parts.barrierR)):0;
}
export function omnicronCommand(b:Battle,u:Unit){
  if(modelFor(u.model).group!=='ロボット'||(modelFor(u.model).parts?.length??0)>0)return 0;
  return b.units.some(v=>v.model==='R20'&&v.id!==u.id&&v.hp>0&&v.side===u.side&&v.parts.commandCore&&
    !omnicronOffline(b,v)&&cellsOf(v).some(s=>cellsOf(u).some(t=>distance(s.at,t.at)<=6)))?25:0;
}
export function advanceOmnicron(u:Unit){
  if(u.model!=='R20'||!u.hp)return;
  const previous=omnicronPhase(u), next=u.hp*100<=u.maxHp*35?3:u.hp*100<=u.maxHp*70?2:1;
  if(next<=previous)return;
  u.omnicronPhase=next;
  if(u.omnicronAdaptation)u.omnicronAdaptation=u.omnicronAdaptation.slice(next===2?-2:-1);
}
export function adaptOmnicron(b:Battle,u:Unit,attribute:Attribute){
  if(u.model!=='R20')return;
  if(!u.parts.adaptation||!u.hp||omnicronOffline(b,u)){delete u.omnicronAdaptation;return;}
  const old=u.omnicronAdaptation??[];
  const until=b.round+2+Number(b.side===u.side);
  u.omnicronAdaptation=[...old.filter(entry=>entry.attribute!==attribute),{attribute,until}].slice(omnicronPhase(u)===2?-2:-1);
}
export function omnicronResistance(b:Battle,u:Unit,attribute:Attribute){
  return !!u.parts.adaptation&&!omnicronOffline(b,u)&&u.omnicronAdaptation?.some(a=>a.attribute===attribute&&a.until>b.round)
    ?omnicronPhase(u)===2?35:25:0;
}
