export const threeDifficulties=['normal','hard','inferno'] as const;
export type ThreeDifficulty=typeof threeDifficulties[number];
export const isThreeDifficulty=(value:string):value is ThreeDifficulty=>threeDifficulties.some(d=>d===value);

const growth={
  normal:{player:1,span:20,enemy:1,scale:80,replay:30,xp:[750,1550,2450,3500,4050]},
  hard:{player:21,span:19,enemy:6,scale:100,replay:40,xp:[3600,4320,5130,6120,8280]},
  inferno:{player:41,span:19,enemy:16,scale:110,replay:60,xp:[12150,14400,16830,19800,23670]},
} as const;
export const officialRecommended=(n:number,d:ThreeDifficulty)=>growth[d].player+Math.floor(growth[d].span*(n-1)/39);
export const officialCost=(n:number,d:ThreeDifficulty)=>100+3*officialRecommended(n,d);
export const officialEnemyLevel=(n:number,d:ThreeDifficulty)=>growth[d].enemy+Math.floor(9*(n-1)/39);
export const officialEnemyScale=(d:ThreeDifficulty)=>growth[d].scale;
export function officialExp(n:number,d:ThreeDifficulty,first:boolean){
  const xp=growth[d].xp[Math.floor((n-1)/8)]!;
  return first?xp:Math.floor(xp*growth[d].replay/100);
}
