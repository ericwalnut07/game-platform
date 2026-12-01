import type { Attribute, GenesionForm } from './types';

type FormDefinition = {
  attack: number;
  defense: number;
  move: number;
  regeneration: number;
  barrier: number;
  affinity: Record<Attribute,number>;
  organic: number;
  mechanical: number;
  fusion: number;
  adaptationSlots: number;
  adaptationReduction: number;
};
function form([attack,defense,move,regeneration,barrier]:[number,number,number,number,number],
  [gun,shell,blast,heat,cold,electric,beam,impact]:[number,number,number,number,number,number,number,number],
  [organic,mechanical,fusion]:[number,number,number], [adaptationSlots,adaptationReduction]:[number,number]):FormDefinition {
  return {attack,defense,move,regeneration,barrier,affinity:{gun,shell,blast,heat,cold,electric,beam,impact},
    organic,mechanical,fusion,adaptationSlots,adaptationReduction};
}

// 採用済みの形態性能。戦闘遷移・器官行動権・進化と適応は工程Dで接続する。
export const genesionForms:Readonly<Record<GenesionForm,FormDefinition>> = {
  'bio-dominant': form([100,55,3,4,25],[75,100,100,125,125,75,100,100],[120,85,100],[1,25]),
  'mechanical-dominant': form([115,45,3,5,20],[50,125,75,100,100,125,100,100],[85,120,100],[2,30]),
  'complete-fusion': form([135,40,4,4,20],[75,100,100,100,100,100,125,100],[100,100,120],[2,30]),
  'bio-rampage': form([125,30,5,7,0],[100,100,125,150,150,50,100,100],[130,0,70],[0,0]),
  'mechanical-rampage': form([130,45,3,2,30],[50,125,75,75,125,150,125,100],[0,130,70],[2,40]),
  'fusion-collapse': form([110,20,3,0,0],[100,125,125,125,125,125,150,125],[80,80,0],[0,0]),
};
