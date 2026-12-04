import { addLog, battleEnemyGrowth, emit, reducedElectronicStop, unit, type Battle } from './battle-state';
import { modelFor } from './catalog';
import { cellsOf, inRect, occupied, placement, rotate } from './grid';
import type { Cell, Mission } from './types';

const hangars = [
  {part:'hangarL', offsets:[[-1,1],[-1,2],[-1,0],[-1,3]] as Cell[]},
  {part:'hangarR', offsets:[[4,1],[4,2],[4,0],[4,3]] as Cell[]},
] as const;

/** M28 carrier launches are not part of the mandatory scripted reinforcement ledger. */
export function launchCarrierUnits(b:Battle,m:Mission) {
  const generation=m.carrierGeneration;
  if(!generation||b.result||b.side!=='enemy'||b.round>=m.limit||b.round%generation.interval!==0)return;
  const [level,scale]=battleEnemyGrowth(m,b.difficulty,b.rules);
  const first=b.round/generation.interval%2===1?0:1;
  const carriers=b.units.filter(u=>u.model==='R19'&&u.side==='enemy'&&u.hp>0).sort((a,z)=>a.id.localeCompare(z.id));
  for(const carrier of carriers){
    if(carrier.carrierRound===b.round)continue;
    carrier.carrierRound=b.round;
    if(reducedElectronicStop(carrier,b.round))continue;
    for(let i=0;i<generation.perHangar;i++)for(const side of [first,1-first] as const){
      const hangar=hangars[side]!;
      if(!carrier.parts[hangar.part]||b.units.filter(u=>u.carrierSource===carrier.id&&u.hp>0).length>=generation.aliveCap)continue;
      const model=generation.modelByHangar[side]!;
      const id=carrier.id+':launch:'+b.round+':'+side+':'+i;
      const used=occupied(b);
      for(const offset of hangar.offsets){
        const pose={at:rotate(carrier.at,offset,carrier.facing,4),facing:carrier.facing};
        if(!placement(b,model,pose,used)||cellsOf({...pose,model,id,hp:1}).some(cell=>
          m.deployment?.zones.some(z=>z.layer!=='ground'&&inRect(cell.at,z.area))))continue;
        const spawned=unit({...pose,model,id},'enemy',level,scale,undefined,undefined,b.rules,b.growthCurve??'legacy');
        spawned.carrierSource=carrier.id;
        spawned.move=spawned.main=false;
        b.units.push(spawned);
        emit(b,{kind:'spawn',entity:id});
        addLog(b,'艦載機発進 '+modelFor(model).name);
        break;
      }
    }
  }
}
