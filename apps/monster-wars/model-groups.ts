import { modelFor, weaponFor } from '../../src/games/monster-wars/catalog';
import type { Unit } from '../../src/games/monster-wars/battle-state';
import { attributes, esc } from './presentation';

const categories={group:'兵種',cost:'COST',attribute:'固定武装の攻撃属性',role:'固定武装の役割',hp:'HP',atk:'ATK',def:'DEF',move:'MOV'};
type Category=keyof typeof categories;
type Settings={category:Category; descending:boolean; open:Partial<Record<Category,string[]>>};
const key='monster-wars-model-groups-v1';
const settings:Settings={category:'group',descending:false,open:{}};
try{
  const stored=JSON.parse(localStorage.getItem(key)??'null');
  if(stored&&Object.hasOwn(categories,stored.category)){
    settings.category=stored.category;
    settings.descending=stored.descending===true;
    for(const category of Object.keys(categories) as Category[])
      if(Array.isArray(stored.open?.[category]))settings.open[category]=stored.open[category].filter((value:unknown)=>typeof value==='string');
  }
}catch{/* Use defaults when storage is unavailable. */}
function save(){try{localStorage.setItem(key,JSON.stringify(settings));}catch{/* Keep session settings. */}}
const support={repair:'修理',medic:'救護',supply:'補給',flightBlock:'飛行阻害',analysis:'解析',barrier:'障壁',command:'指揮',fortify:'築城'};

export function modelGroups(ids:string[],stats:(id:string)=>Unit,row:(id:string)=>string){
  const groups=new Map<string,string[]>();
  for(const id of [...new Set(ids)].sort((a,b)=>modelFor(a).group.localeCompare(modelFor(b).group,'ja')||a.localeCompare(b))){
    const model=modelFor(id),fixed=model.weapons.map(weapon=>weaponFor(id,weapon));
    const category=settings.category;
    const unit=category==='hp'||category==='atk'?stats(id):undefined;
    const labels=category==='attribute'?fixed.map(w=>w.attribute?attributes[w.attribute]:'支援'):
      category==='role'?fixed.flatMap(w=>w.kind?[support[w.kind]]:[w.indirect?'間接':'直接',
        ...(w.layers.includes('air')?[w.layers.includes('ground')?'両層':'対空']:[])]):
      [String(category==='group'?model.group:category==='hp'?unit!.maxHp:category==='atk'?unit!.atk:model[category])];
    for(const label of new Set(labels.length?labels:['固定武装なし'])){
      if(!groups.has(label))groups.set(label,[]);
      groups.get(label)!.push(id);
    }
  }
  const selector='<label>分類 <select data-change="model-category">'+Object.entries(categories).map(([id,label])=>
    '<option value="'+id+'"'+(id===settings.category?' selected':'')+'>'+label+'</option>').join('')+'</select></label>';
  const controls='<div class="model-group-controls">'+selector+'<label>順序 <select data-change="model-direction">'+
    '<option value="asc"'+(!settings.descending?' selected':'')+'>昇順</option><option value="desc"'+(settings.descending?' selected':'')+'>降順</option></select></label>'+
    '<button type="button" data-model-expand="all">全展開</button><button type="button" data-model-expand="none">全折りたたみ</button></div>';
  return controls+[...groups].sort(([a],[b])=>a.localeCompare(b,'ja',{numeric:true})*(settings.descending?-1:1)).map(([label,entries])=>
    '<details class="model-group" data-model-label="'+esc(label)+'"'+(settings.open[settings.category]?.includes(label)?' open':'')+'>'+
    '<summary>'+esc(label)+'（'+entries.length+'件）</summary>'+entries.map(row).join('')+'</details>').join('');
}
export function changeModelGrouping(change:string|undefined,value:string){
  if(change==='model-category'&&Object.hasOwn(categories,value))settings.category=value as Category;
  else if(change==='model-direction')settings.descending=value==='desc';
  else return false;
  save();
  return true;
}
export function rememberModelGroups(root:HTMLElement){
  settings.open[settings.category]=[...root.querySelectorAll<HTMLElement>('details[data-model-label][open]')].map(el=>el.dataset.modelLabel!);
  save();
}
