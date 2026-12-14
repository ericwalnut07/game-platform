# オート行動の役割別評価

対象は正式キャンペーンの自軍オート。手動ユニットに勝手に行動させず、オートへの個別・全体指示や予告攻撃の回避を維持。敵側AI、各武装の数値、発動条件・免疫は変更しない。旧3作戦試作のAIは維持。

- **指揮・解析**：射撃前に指揮や解析をした場合の実際の予測ダメージと部位破壊を比較して、効果が十分なときに先行。今の位置では届かなくても、安全な合法移動で届く場合は位置取りも候補にする。手動ユニットへの解析支援は可能だが、その機体の射撃操作は行わない。
- **補給・修理・障壁**：届く層と有効な対象を考慮。負傷機や攻撃に使える弾が切れた味方に接近し、支援専用機は前線の味方から離れすぎない。障壁は防げる直撃を、築城は有効な地上範囲を引き続き評価する。
- **妨害・拘束**：電子停止、電磁障害、冷却、拘束、再生抑制、装甲破壊を、敵の次の行動や再生をどれだけ抑えられるかで評価。すでに有効な効果、免疫、撃破確定には効果点を過大に付けない。飛行阻害は着地を強制しないので、まず地上にいる敵を対象に判断する。
- **射撃と迎撃**：対応層と最小・最大射程から射撃位置を選ぶ。正面などの条件は従来の合法判定を利用。今は撃てないが接近経路に合法な迎撃機会が見込める場合、迎撃を候補にする。直撃への備えや守るべき地点から離れないことを優先できる。

スポット試験は編成と戦場を固定し、合法行動・効果・副作用を比較。全120戦の推奨編成や勝率を再計測するものではない。

### Attack and escort orders

- Free action takes an immediate, legal elimination over a higher raw-damage shot
  or a move to set up a different shot. Predicted damage from an unresolved
  telegraph or a later status tick does not count as a certain elimination.
- Focus fire takes a legal attack that actually includes the designated enemy
  before shooting another enemy. Direct shots at that enemy take priority over
  telegraphs. If no legal shot includes it, the existing movement and fallback
  scoring still apply. The outer policy for escaping serious telegraphs is unchanged.
- Guard can select a living friendly defense facility or transport, by object
  button or by map tile, in both individual and whole-auto orders. These objects
  are not order recipients. Guards can use their remaining movement after
  attacking to stay close, and prefer leaving the transport's upcoming route
  cells open rather than stopping on them.
