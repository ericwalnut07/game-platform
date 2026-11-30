import type { GenesionForm } from '../../src/games/monster-wars/types';

// Name, asset stem, SE/NE aspect ratios, tile width, elevation.
export const chapterFiveModelArt=[
  ['迫撃砲兵','mortar-infantry',480/439,480/439,1.35,0],
  ['戦闘工兵','combat-engineer',480/439,480/439,1.35,0],
  ['偵察装甲車','recon-armored-car',480/399,480/399,1.5,0],
  ['重戦闘機','heavy-fighter',480/320,480/320,1.9,0.75],
  ['戦略爆撃機','strategic-bomber',480/320,480/320,2.4,0.75],
  ['妨害ドローン','jamming-drone',480/320,480/320,1.65,0.75],
  ['電磁砲車','railgun-vehicle',480/320,480/320,2.25,0],
  ['超大型ミサイル車','superheavy-missile-vehicle',480/320,480/320,2.25,0],
  ['電磁妨害車','electronic-warfare-vehicle',480/320,480/320,2.25,0],
  ['拘束兵器車','restraint-vehicle',480/320,480/320,2.25,0],
  ['レジストライカー','resist-striker',480/439,480/439,1.7,0.75],
  ['バイオジャガー','bio-jaguar',480/320,480/320,1.85,0],
  ['トライジェノス','K23',640/427,640/427,3.45,0],
  ['アポカリオン','K26',640/585,640/585,4.5,0],
  ['オムニクロン','R20',640/585,640/585,4.5,0],
] as const;

export const genesionArtAspects={
  'bio-dominant':[640/427,640/427],
  'mechanical-dominant':[640/427,640/427],
  'complete-fusion':[640/427,640/427],
  'bio-rampage':[640/427,640/427],
  'mechanical-rampage':[640/427,640/427],
  'fusion-collapse':[640/427,640/427],
} as const satisfies Record<GenesionForm,readonly [number,number]>;
