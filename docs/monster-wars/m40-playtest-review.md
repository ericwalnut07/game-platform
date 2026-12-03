# M40内部試遊戦力と第一段階の検証

基準は正式版統合ブランチの `1608581` と設計PR #216。ユーザーの試遊ではM01は全難易度で容易、M02はEasyとNormalでクリア、Hardで敗北。M40は全難易度で第一段階を突破できなかった。この検証ではM01・M02の数値、M40の敵性能・配置・ラウンド制限を維持した。

## 現行試遊戦力

「使用可」は、モデルなら標準装備で出撃判定を通るもの、選択武装なら所持済みの出撃可能モデルに装備できるもの、追加装備なら標準装備または選択武装1種との組み合わせで適法な例を確認できたもの。対象指定装備は指定先まで確認した。複数装備を組み合わせる場合は枠・重複・総COSTを別途判定する。兵種Lvは全所持兵種共通。功績は全モデルの全項目がLv0。

| 難易度 | 兵種Lv | COST上限 | 所有モデル／使用可 | 選択武装／使用可 | 追加装備／使用可 |
|---|---:|---:|---:|---:|---:|
| Easy | 10 | 130 | 40／11 | 22／15 | 14／13 |
| Normal | 15 | 145 | 54／11 | 32／17 | 22／21 |
| Hard | 25 | 175 | 58／11 | 42／18 | 31／30 |

### Easy

- 所有モデル 標準歩兵（infantry）、突撃歩兵（assault）、重装歩兵（heavyInfantry）、対物狙撃兵（sniper）、機動狙撃兵（mobileSniper）、機関銃兵（machineGun）、ロケット兵（rocket）、重ミサイル兵（heavyMissile）、修理工兵（engineer）、築城工兵（fortEngineer）、特殊工作兵（specialEngineer）、標準装甲車（apc）、重装甲車（armoredCar）、火力支援装甲車（fireSupportCar）、標準戦車（tank）、重装甲戦車（heavy）、対怪獣戦車（kaijuTank）、電磁戦車（emTank）、軽自走砲（lightArt）、重自走砲（heavyArt）、長距離自走砲（longRangeArt）、対空機関砲車（aa）、短距離対空車（shortRangeAA）、長距離対空車（longRangeAA）、修理車（repair）、補給車（supply）、指揮車（commandCar）、標準攻撃ヘリ（helicopter）、軽攻撃ヘリ（lightHeli）、対怪獣攻撃ヘリ（antiMonsterHeli）、標準戦闘機（fighter）、迎撃戦闘機（interceptor）、多用途戦闘機（multirole）、軽爆撃機（lightBomber）、精密爆撃機（precisionBomber）、支援ドローン（supportDrone）、偵察ドローン（reconDrone）、超重砲撃車（superHeavyArt）、冷却兵器車（coolingCar）、防護障壁車（barrierCar）。
- 使用可モデル infantry、sniper、apc、tank、heavy、lightArt、heavyArt、aa、repair、supply、helicopter。
- Core未接続のモデル assault、heavyInfantry、mobileSniper、machineGun、rocket、heavyMissile、engineer、fortEngineer、specialEngineer、armoredCar、fireSupportCar、kaijuTank、emTank、longRangeArt、shortRangeAA、longRangeAA、commandCar、lightHeli、antiMonsterHeli、fighter、interceptor、multirole、lightBomber、precisionBomber、supportDrone、reconDrone、superHeavyArt、coolingCar、barrierCar。
- 未接続モデルの判定理由 assault、rocket、heavyMissile、kaijuTank、antiMonsterHeli（演出接続）。heavyInfantry、armoredCar（被害軽減功績・演出接続）。mobileSniper、superHeavyArt、coolingCar（固有功績・戦闘接続・戦闘演出）。machineGun（連射功績・演出接続）。engineer（演出接続・演出接続）。fortEngineer（固有功績・戦闘接続・戦闘演出・平地・道路の陣地構築と恒久軽減・演出）。specialEngineer（固有功績・戦闘接続・戦闘演出・再生抑制3R）。fireSupportCar、emTank、longRangeAA、interceptor、multirole（固有功績・戦闘接続・演出・章固有条件の接続）。longRangeArt（長距離攻撃功績・演出接続）。shortRangeAA（対空撃破功績・演出接続）。commandCar（指揮功績・指揮・演出）。lightHeli（移動距離功績・演出接続）。fighter（対空功績・演出接続）。lightBomber（爆撃功績・航空補給・爆撃起点・射線・演出）。precisionBomber（部位耐久功績・航空補給・爆撃起点・射線・演出）。supportDrone（航空支援・支援功績・航空弾薬補給・補給点・演出・航空修理・演出）。reconDrone（固有功績・戦闘接続・本体／部位解析・条件解除・演出）。barrierCar（固有功績・戦闘接続・戦闘演出・障壁・条件解除・演出）。
- 所有選択武装 高威力ライフル弾（W01）、標準徹甲弾（W09）、破片手榴弾（W18）、戦場救護装置（W45）、徹甲機関砲弾（W04）、高速対空ミサイル（W14）、応急修理装置（W46）、携行補給装置（W47）、部位破砕狙撃弾（W06）、対大型ロケット弾（W13）、拡散散弾（W02）、航空誘導爆弾（W22）、高性能榴弾（W19）、外殻破砕弾（W11）、火炎放射器（W26）、冷却弾（W30）、熱線放射砲（W29）、部位解析装置（W48）、電磁弾（W33）、EMP弾（W34）、貫通光線砲（W37）、拘束衝撃弾（W44）。
- 使用可選択武装 W01、W09、W18、W45、W04、W14、W46、W47、W06、W13、W19、W11、W26、W30、W29。
- Core未接続の選択武装 W02、W22、W48、W33、W34、W37、W44。
- 接続済みで編成に組み込めなかった選択武装 なし。
- 所有追加装備 高精度照準装置（P01）、強化外装（P09）、貫通補助装置（P02）、軽量機動装備（P17）、範囲攻撃制御装置（P05）、高性能修理装置（P35）、部位破壊照準装置（P06）、耐熱装甲（P10）、拡張弾薬庫（P23）、電磁防護装置（P12）、防御姿勢安定装置（P16）、高出力エンジン（P18）、長距離照準装置（P28）、補給効率化装置（P36）。
- 使用可追加装備 P01、P09、P02、P17、P05、P35、P06、P10、P23、P16、P18、P28、P36。
- Core未接続の追加装備 P12。
- 接続済みで編成に組み込めなかった追加装備 なし。

### Normal

- 所有モデル 標準歩兵（infantry）、突撃歩兵（assault）、重装歩兵（heavyInfantry）、特殊作戦歩兵（specialOps）、対物狙撃兵（sniper）、機動狙撃兵（mobileSniper）、特殊狙撃兵（specialSniper）、機関銃兵（machineGun）、ロケット兵（rocket）、重ミサイル兵（heavyMissile）、迫撃砲兵（mortar）、修理工兵（engineer）、築城工兵（fortEngineer）、特殊工作兵（specialEngineer）、戦闘工兵（combatEngineer）、標準装甲車（apc）、重装甲車（armoredCar）、火力支援装甲車（fireSupportCar）、偵察装甲車（scoutCar）、標準戦車（tank）、重装甲戦車（heavy）、対怪獣戦車（kaijuTank）、電磁戦車（emTank）、機動戦車（mobileTank）、軽自走砲（lightArt）、重自走砲（heavyArt）、長距離自走砲（longRangeArt）、多連装ロケット砲（rocketArt）、対空機関砲車（aa）、短距離対空車（shortRangeAA）、長距離対空車（longRangeAA）、複合対空車（combinedAA）、修理車（repair）、補給車（supply）、指揮車（commandCar）、総合支援車（combinedSupport）、標準攻撃ヘリ（helicopter）、軽攻撃ヘリ（lightHeli）、対怪獣攻撃ヘリ（antiMonsterHeli）、重攻撃ヘリ（heavyHeli）、標準戦闘機（fighter）、迎撃戦闘機（interceptor）、多用途戦闘機（multirole）、重戦闘機（heavyFighter）、軽爆撃機（lightBomber）、精密爆撃機（precisionBomber）、重爆撃機（heavyBomber）、支援ドローン（supportDrone）、偵察ドローン（reconDrone）、攻撃ドローン（attackDrone）、超重砲撃車（superHeavyArt）、大型光線砲車（heavyBeamCar）、冷却兵器車（coolingCar）、防護障壁車（barrierCar）。
- 使用可モデル infantry、sniper、apc、tank、heavy、lightArt、heavyArt、aa、repair、supply、helicopter。
- Core未接続のモデル assault、heavyInfantry、specialOps、mobileSniper、specialSniper、machineGun、rocket、heavyMissile、mortar、engineer、fortEngineer、specialEngineer、combatEngineer、armoredCar、fireSupportCar、scoutCar、kaijuTank、emTank、mobileTank、longRangeArt、rocketArt、shortRangeAA、longRangeAA、combinedAA、commandCar、combinedSupport、lightHeli、antiMonsterHeli、heavyHeli、fighter、interceptor、multirole、heavyFighter、lightBomber、precisionBomber、heavyBomber、supportDrone、reconDrone、attackDrone、superHeavyArt、heavyBeamCar、coolingCar、barrierCar。
- 未接続モデルの判定理由 assault、rocket、heavyMissile、kaijuTank、antiMonsterHeli（演出接続）。heavyInfantry、armoredCar（被害軽減功績・演出接続）。specialOps、fireSupportCar、emTank、mobileTank、rocketArt、longRangeAA、heavyHeli、interceptor、multirole、heavyBomber（固有功績・戦闘接続・演出・章固有条件の接続）。mobileSniper、specialSniper、mortar、scoutCar、heavyFighter、attackDrone、superHeavyArt、heavyBeamCar、coolingCar（固有功績・戦闘接続・戦闘演出）。machineGun（連射功績・演出接続）。engineer（演出接続・演出接続）。fortEngineer（固有功績・戦闘接続・戦闘演出・平地・道路の陣地構築と恒久軽減・演出）。specialEngineer（固有功績・戦闘接続・戦闘演出・再生抑制3R）。combatEngineer（固有功績・戦闘接続・戦闘演出・自己修理不可・演出）。longRangeArt（長距離攻撃功績・演出接続）。shortRangeAA（対空撃破功績・演出接続）。combinedAA、combinedSupport（固有功績・戦闘接続・戦闘演出・戦闘演出）。commandCar（指揮功績・指揮・演出）。lightHeli（移動距離功績・演出接続）。fighter（対空功績・演出接続）。lightBomber（爆撃功績・航空補給・爆撃起点・射線・演出）。precisionBomber（部位耐久功績・航空補給・爆撃起点・射線・演出）。supportDrone（航空支援・支援功績・航空弾薬補給・補給点・演出・航空修理・演出）。reconDrone（固有功績・戦闘接続・本体／部位解析・条件解除・演出）。barrierCar（固有功績・戦闘接続・戦闘演出・障壁・条件解除・演出）。
- 所有選択武装 高威力ライフル弾（W01）、標準徹甲弾（W09）、破片手榴弾（W18）、戦場救護装置（W45）、徹甲機関砲弾（W04）、高速対空ミサイル（W14）、応急修理装置（W46）、携行補給装置（W47）、部位破砕狙撃弾（W06）、対大型ロケット弾（W13）、拡散散弾（W02）、航空誘導爆弾（W22）、高性能榴弾（W19）、外殻破砕弾（W11）、火炎放射器（W26）、冷却弾（W30）、熱線放射砲（W29）、部位解析装置（W48）、電磁弾（W33）、EMP弾（W34）、貫通光線砲（W37）、拘束衝撃弾（W44）、高速連射弾（W03）、広域掃射機関砲（W07）、精密狙撃弾（W05）、高密度徹甲弾（W10）、飛行阻害装置（W50）、装甲破砕弾（W12）、長距離対空ミサイル（W15）、集束榴弾（W20）、大型貫通爆弾（W23）、冷却榴弾（W31）。
- 使用可選択武装 W01、W09、W18、W45、W04、W14、W46、W47、W06、W13、W19、W11、W26、W30、W29、W12、W20。
- Core未接続の選択武装 W02、W22、W48、W33、W34、W37、W44、W03、W07、W05、W10、W15、W23、W31。
- 接続済みで編成に組み込めなかった選択武装 W50。
- 所有追加装備 高精度照準装置（P01）、強化外装（P09）、貫通補助装置（P02）、軽量機動装備（P17）、範囲攻撃制御装置（P05）、高性能修理装置（P35）、部位破壊照準装置（P06）、耐熱装甲（P10）、拡張弾薬庫（P23）、電磁防護装置（P12）、防御姿勢安定装置（P16）、高出力エンジン（P18）、長距離照準装置（P28）、補給効率化装置（P36）、連射制御装置（P04）、不整地走行装置（P19）、大型敵照準装置（P03）、自動迎撃装置（P29）、旋回補助装置（P20）、高密度弾薬庫（P24）、耐寒装甲（P11）、爆圧分散装甲（P15）。
- 使用可追加装備 P01、P09、P02、P17、P05、P35、P06、P10、P23、P16、P18、P28、P36、P04、P19、P03、P29、P20、P24、P11、P15。
- Core未接続の追加装備 P12。
- 接続済みで編成に組み込めなかった追加装備 なし。

### Hard

- 所有モデル 標準歩兵（infantry）、突撃歩兵（assault）、重装歩兵（heavyInfantry）、特殊作戦歩兵（specialOps）、対物狙撃兵（sniper）、機動狙撃兵（mobileSniper）、特殊狙撃兵（specialSniper）、機関銃兵（machineGun）、ロケット兵（rocket）、重ミサイル兵（heavyMissile）、迫撃砲兵（mortar）、修理工兵（engineer）、築城工兵（fortEngineer）、特殊工作兵（specialEngineer）、戦闘工兵（combatEngineer）、標準装甲車（apc）、重装甲車（armoredCar）、火力支援装甲車（fireSupportCar）、偵察装甲車（scoutCar）、標準戦車（tank）、重装甲戦車（heavy）、対怪獣戦車（kaijuTank）、電磁戦車（emTank）、機動戦車（mobileTank）、軽自走砲（lightArt）、重自走砲（heavyArt）、長距離自走砲（longRangeArt）、多連装ロケット砲（rocketArt）、対空機関砲車（aa）、短距離対空車（shortRangeAA）、長距離対空車（longRangeAA）、複合対空車（combinedAA）、修理車（repair）、補給車（supply）、指揮車（commandCar）、総合支援車（combinedSupport）、標準攻撃ヘリ（helicopter）、軽攻撃ヘリ（lightHeli）、対怪獣攻撃ヘリ（antiMonsterHeli）、重攻撃ヘリ（heavyHeli）、標準戦闘機（fighter）、迎撃戦闘機（interceptor）、多用途戦闘機（multirole）、重戦闘機（heavyFighter）、軽爆撃機（lightBomber）、精密爆撃機（precisionBomber）、重爆撃機（heavyBomber）、支援ドローン（supportDrone）、偵察ドローン（reconDrone）、攻撃ドローン（attackDrone）、妨害ドローン（jamDrone）、超重砲撃車（superHeavyArt）、大型光線砲車（heavyBeamCar）、電磁砲車（emCannonCar）、冷却兵器車（coolingCar）、防護障壁車（barrierCar）、拘束兵器車（bindCar）、電磁妨害車（emJamCar）。
- 使用可モデル infantry、sniper、apc、tank、heavy、lightArt、heavyArt、aa、repair、supply、helicopter。
- Core未接続のモデル assault、heavyInfantry、specialOps、mobileSniper、specialSniper、machineGun、rocket、heavyMissile、mortar、engineer、fortEngineer、specialEngineer、combatEngineer、armoredCar、fireSupportCar、scoutCar、kaijuTank、emTank、mobileTank、longRangeArt、rocketArt、shortRangeAA、longRangeAA、combinedAA、commandCar、combinedSupport、lightHeli、antiMonsterHeli、heavyHeli、fighter、interceptor、multirole、heavyFighter、lightBomber、precisionBomber、heavyBomber、supportDrone、reconDrone、attackDrone、jamDrone、superHeavyArt、heavyBeamCar、emCannonCar、coolingCar、barrierCar、bindCar、emJamCar。
- 未接続モデルの判定理由 assault、rocket、heavyMissile、kaijuTank、antiMonsterHeli（演出接続）。heavyInfantry、armoredCar（被害軽減功績・演出接続）。specialOps、fireSupportCar、emTank、mobileTank、rocketArt、longRangeAA、heavyHeli、interceptor、multirole、heavyBomber（固有功績・戦闘接続・演出・章固有条件の接続）。mobileSniper、specialSniper、mortar、scoutCar、heavyFighter、attackDrone、superHeavyArt、heavyBeamCar、coolingCar（固有功績・戦闘接続・戦闘演出）。machineGun（連射功績・演出接続）。engineer（演出接続・演出接続）。fortEngineer（固有功績・戦闘接続・戦闘演出・平地・道路の陣地構築と恒久軽減・演出）。specialEngineer（固有功績・戦闘接続・戦闘演出・再生抑制3R）。combatEngineer（固有功績・戦闘接続・戦闘演出・自己修理不可・演出）。longRangeArt（長距離攻撃功績・演出接続）。shortRangeAA（対空撃破功績・演出接続）。combinedAA、combinedSupport（固有功績・戦闘接続・戦闘演出・戦闘演出）。commandCar（指揮功績・指揮・演出）。lightHeli（移動距離功績・演出接続）。fighter（対空功績・演出接続）。lightBomber（爆撃功績・航空補給・爆撃起点・射線・演出）。precisionBomber（部位耐久功績・航空補給・爆撃起点・射線・演出）。supportDrone（航空支援・支援功績・航空弾薬補給・補給点・演出・航空修理・演出）。reconDrone（固有功績・戦闘接続・本体／部位解析・条件解除・演出）。jamDrone（固有功績・戦闘接続・電子停止1手番・再停止耐性）。emCannonCar（固有功績・戦闘接続・機械部位耐久のみ+30%）。barrierCar（固有功績・戦闘接続・戦闘演出・障壁・条件解除・演出）。bindCar（固有功績・戦闘接続・拘束1R・大型軽減）。emJamCar（固有功績・戦闘接続・電磁障害2R・実体単位状態集約・電子停止1手番・再停止耐性）。
- 所有選択武装 高威力ライフル弾（W01）、標準徹甲弾（W09）、破片手榴弾（W18）、戦場救護装置（W45）、徹甲機関砲弾（W04）、高速対空ミサイル（W14）、応急修理装置（W46）、携行補給装置（W47）、部位破砕狙撃弾（W06）、対大型ロケット弾（W13）、拡散散弾（W02）、航空誘導爆弾（W22）、高性能榴弾（W19）、外殻破砕弾（W11）、火炎放射器（W26）、冷却弾（W30）、熱線放射砲（W29）、部位解析装置（W48）、電磁弾（W33）、EMP弾（W34）、貫通光線砲（W37）、拘束衝撃弾（W44）、高速連射弾（W03）、広域掃射機関砲（W07）、精密狙撃弾（W05）、高密度徹甲弾（W10）、飛行阻害装置（W50）、装甲破砕弾（W12）、長距離対空ミサイル（W15）、集束榴弾（W20）、大型貫通爆弾（W23）、冷却榴弾（W31）、部位破砕ミサイル（W16）、焼夷榴弾（W27）、凍結ミサイル（W32）、高圧衝撃弾（W42）、電磁榴弾（W35）、高出力電磁ミサイル（W36）、高密度光線弾（W38）、対空装甲破砕弾（W17）、多連装集束弾（W21）、高速対空機関砲弾（W08）。
- 使用可選択武装 W01、W09、W18、W45、W04、W14、W46、W47、W06、W13、W19、W11、W26、W30、W29、W12、W20、W16。
- Core未接続の選択武装 W02、W22、W48、W33、W34、W37、W44、W03、W07、W05、W10、W15、W23、W31、W27、W32、W42、W35、W36、W38、W17、W21、W08。
- 接続済みで編成に組み込めなかった選択武装 W50。
- 所有追加装備 高精度照準装置（P01）、強化外装（P09）、貫通補助装置（P02）、軽量機動装備（P17）、範囲攻撃制御装置（P05）、高性能修理装置（P35）、部位破壊照準装置（P06）、耐熱装甲（P10）、拡張弾薬庫（P23）、電磁防護装置（P12）、防御姿勢安定装置（P16）、高出力エンジン（P18）、長距離照準装置（P28）、補給効率化装置（P36）、連射制御装置（P04）、不整地走行装置（P19）、大型敵照準装置（P03）、自動迎撃装置（P29）、旋回補助装置（P20）、高密度弾薬庫（P24）、耐寒装甲（P11）、爆圧分散装甲（P15）、機動攻撃制御装置（P31）、光線反射装甲（P13）、高出力航空推進装置（P21）、姿勢安定装置（P22）、固定射撃安定装置（P32）、対空戦闘管制装置（P34）、広域支援通信装置（P37）、特殊弾頭制御装置（P30）、衝撃吸収装甲（P14）。
- 使用可追加装備 P01、P09、P02、P17、P05、P35、P06、P10、P23、P16、P18、P28、P36、P04、P19、P03、P29、P20、P24、P11、P15、P31、P13、P21、P22、P32、P34、P37、P30、P14。
- Core未接続の追加装備 P12。
- 接続済みで編成に組み込めなかった追加装備 なし。

### 正式進行との差

所有品は正式解禁表を使用し、選択難易度はM39まで、下位難易度は全40面を完了した想定。実際の進行による取得・再戦・EXP配分は異なり得る。第五章Core検証計画に推奨Lv・功績0の試験条件は記載済み。正式進行でM40に達した時点のモデル別功績分布は確定資料を確認できなかった。

Easyは設計上のM40戦前累計EXPが18,528。均等配分の理論値は3兵種Lv17、5兵種Lv13、8兵種Lv10、10兵種Lv9。内部試遊の全兵種Lv10はこのうち8兵種配分相当の目安で、特定兵種への集中育成を再現しない。Normal／Hardは下位難易度からの配分・再戦を含む想定到達値を未確定として扱う。功績水準の追加や最大功績の攻略比較は未実施。

## M40 Easy第一段階の短い実戦検証

実ゲームの戦闘Coreを使い、標準配置から自軍・敵軍とも既存AIで1回ずつ操作。Lv10、全功績Lv0、追加装備なし。地図は28×28、上限16R、勝利には初期敵・必須増援の全滅が必要。以下の地上・空中の座標は0始まり。与ダメージは本体分（燃焼を含む）で、弾薬欄は残存自軍の有限弾薬・支援資材の合計。撃破数はそのラウンド中の敵撃破数。

- 初期配置 M40-1-E01 K06 (6,6)、M40-1-E02 K06 (14,6)、M40-1-E03 K10 (21,6)、M40-1-E04 valneck (5,6)、M40-1-E05 valneck (13,6)、M40-1-E06 R02 (20,6)、M40-1-E07 R02 (6,9)、M40-1-E08 R04 (14,9)、M40-1-E09 R04 (21,9)、M40-1-E10 R10 (6,9)、M40-1-E11 R10 (14,9)、M40-1-E12 B01 (20,9)、M40-1-E13 B01 (6,12)、M40-1-E14 B01 (14,12)。
- 増援 R5 M40-1-W01 R02 (0,4)、R5 M40-1-W02 R02 (27,4)、R5 M40-1-W03 B01 (0,2)、R5 M40-1-W04 B01 (27,2)。

### 初期編成（COST 90）

- 出撃 tank (2,21) HP355 tank＋W09、tank (3,21) HP355 tank＋W09、apc (4,21) HP279 cannon、apc (5,21) HP279 cannon、infantry (6,21) HP190 rifle＋W01、infantry (7,21) HP190 rifle＋W01。
- 結果 第5ラウンドに自軍全滅。

| R | 自軍数／HP | 敵軍数／HP | 自軍与ダメージ | 敵軍与ダメージ | 修理量 | 補給量 | 撃破 | 残存弾薬等 |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 6／1383 | 14／5866 | 0 | 265 | 0 | 0 | 0 | 20 |
| 2 | 4／942 | 13／5650 | 230 | 441 | 0 | 0 | 1 | 14 |
| 3 | 2／535 | 12／5241 | 409 | 407 | 0 | 0 | 1 | 7 |
| 4 | 2／305 | 11／5025 | 230 | 230 | 0 | 0 | 1 | 6 |
| 5 | 0／0 | 11／4777 | 262 | 305 | 0 | 0 | 0 | 0 |

### 対空・修理編成（COST 108）

- 出撃 tank (2,21) HP355 tank、tank (3,21) HP355 tank、aa (4,21) HP203 aa、aa (5,21) HP203 aa、repair (6,21) HP228 repair、supply (7,21) HP203 supply。
- 結果 第9ラウンドに自軍全滅。

| R | 自軍数／HP | 敵軍数／HP | 自軍与ダメージ | 敵軍与ダメージ | 修理量 | 補給量 | 撃破 | 残存弾薬等 |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 6／1356 | 14／5866 | 0 | 191 | 0 | 0 | 0 | 5 |
| 2 | 6／1105 | 13／5559 | 307 | 332 | 81 | 0 | 1 | 5 |
| 3 | 6／987 | 11／5279 | 280 | 198 | 80 | 0 | 2 | 5 |
| 4 | 4／766 | 10／4879 | 400 | 379 | 158 | 0 | 1 | 5 |
| 5 | 4／588 | 13／5444 | 327 | 178 | 0 | 0 | 1 | 5 |
| 6 | 2／285 | 13／5086 | 358 | 303 | 0 | 0 | 0 | 5 |
| 7 | 2／235 | 12／4950 | 136 | 50 | 0 | 0 | 1 | 5 |
| 8 | 1／83 | 11／4824 | 126 | 152 | 0 | 0 | 1 | 5 |
| 9 | 0／0 | 11／4824 | 0 | 83 | 0 | 0 | 0 | 0 |

両試行の敗因は時間切れでなく全滅。初期編成は通常出撃の既定ロスターで、M40の対策編成ではない。対空・修理編成では修理319と敵7体撃破まで改善したが、敵11体が残った。補給量は0であり、対空・修理編成は有限攻撃弾を積んでいないため、補給車が火力継続を支える構成ではなかった。撃破時の弾薬消失も合計値に含むため、弾薬欄の減少を発射数とみなさない。

出撃可能モデル・武装の制約は編成の選択肢を減らす。上の比較だけでは、個々の未接続機能が勝敗を変えたか、手動操作やCOST上限近くの対策編成で攻略できるかは未確定。初期編成のみの敗戦から敵性能の過大さを判断しない。

## 01担当確認事項

- M40到達時の難易度別のEXP配分、代表編成、各モデル・各項目の功績水準。推奨Lv・功績Lv0は共通検証条件として維持する。
- Easyの次回手動検証で用いる対空・間接火力・補給／修理の役割分担。使用候補の未接続を解消してから、推奨水準と到達想定を比較する。
- 第一段階通しクリア時の生存・消耗分布。現行の第二段階のみ試遊は全員健在・HP／弾薬満タンで、勝利時引継ぎに含まれる消耗・撃破済み部隊を再現しない。

## 段階別試遊

内部試遊に通し・第一段階のみ・第二段階のみを各難易度で追加。第二段階のみは既存の第2段階の敵・地形・出撃区画を使い、味方は北向き配置、移動・主行動可、状態異常・予告・クールダウンなし、第1ラウンドから開始。ジェネシオンの武装・形態・器官・予告・演出は既存戦闘Coreを使用する。全機能の手動一巡とAndroid実機試遊は未実施。試遊のモードごとに保存を分離し、通常進行には報酬や記録を送らない。
