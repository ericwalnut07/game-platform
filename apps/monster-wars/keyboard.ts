import { esc } from './presentation';

export const keyActions = {
  up:['上へ','w','ArrowUp'], left:['左へ','a','ArrowLeft'], down:['下へ','s','ArrowDown'], right:['右へ','d','ArrowRight'],
  decide:['選択・決定','Enter','Space'], cancel:['取消','Escape','Backspace'],
  nextReady:['次の未行動手動機','Tab'], previousReady:['前の未行動手動機','Shift+Tab'],
  previousUnit:['前の自軍機','q'], nextUnit:['次の自軍機','e'],
  move:['移動','f'], attack:['武装選択','g'], face:['向き候補','r'], guard:['防御','t'],
  previousWeapon:['前の武装','z'], nextWeapon:['次の武装','x'], wait:['行動終了','c'],
  detail:['ユニット詳細','v'], end:['自軍ターン終了','Shift+Enter'],
  cameraUp:['カメラ上','Shift+ArrowUp'], cameraLeft:['カメラ左','Shift+ArrowLeft'],
  cameraDown:['カメラ下','Shift+ArrowDown'], cameraRight:['カメラ右','Shift+ArrowRight'],
  center:['選択自軍機にカメラを合わせる','Home'], zoomIn:['拡大','+'], zoomOut:['縮小','-'],
  zoomReset:['初期拡大率','0'], focus:['戦場・パネル間の移動','p','F6','Shift+F6'],
  weapon1:['武装1','1'], weapon2:['武装2','2'], weapon3:['武装3','3'], weapon4:['武装4','4'],
  weapon5:['武装5','5'], weapon6:['武装6','6'], weapon7:['武装7','7'], weapon8:['武装8','8'], weapon9:['武装9','9'],
} as const;
export type KeyAction=keyof typeof keyActions;
type Bindings=Partial<Record<KeyAction,string>>;
export type KeyboardSettings={enabled:boolean; bindings:Bindings};
const actions=Object.keys(keyActions) as KeyAction[];
const fixedActions=new Set<KeyAction>(['decide','cancel','focus']);
const storageKey='monster-wars-keyboard-v1';
export function keyStroke(event:Pick<KeyboardEvent,'key'|'shiftKey'|'altKey'|'metaKey'|'ctrlKey'>){
  if(event.altKey||event.metaKey||event.ctrlKey)return '';
  const key=event.key===' '?'Space':event.key.length===1?event.key.toLowerCase():event.key;
  return event.shiftKey&&key!=='+'?'Shift+'+key:key;
}
export function actionForKey(stroke:string, bindings:Bindings):KeyAction|undefined {
  return actions.find(action=>bindings[action]===stroke||(!bindings[action]||fixedActions.has(action))&&
    (keyActions[action].slice(1) as string[]).includes(stroke));
}
export function canBind(action:KeyAction,stroke:string,bindings:Bindings){
  if(!/^(?:Shift\+)?(?:[a-z0-9+\-.,;:/\[\]]|Arrow(?:Up|Down|Left|Right)|Home|End|Enter|Space|Escape|Backspace|Tab|F6)$/.test(stroke))return false;
  const owner=actionForKey(stroke,bindings);
  return !owner||owner===action;
}
export function loadKeyboard(storage:Pick<Storage,'getItem'>):KeyboardSettings {
  const defaults:KeyboardSettings={enabled:true,bindings:{}};
  try{
    const raw=JSON.parse(storage.getItem(storageKey)??'null') as KeyboardSettings|null;
    if(!raw||typeof raw.enabled!=='boolean'||!raw.bindings||typeof raw.bindings!=='object')return defaults;
    for(const action of actions){
      const key=raw.bindings[action];
      if(typeof key==='string'&&canBind(action,key,defaults.bindings))defaults.bindings[action]=key;
    }
    return {...defaults,enabled:raw.enabled};
  }catch{return defaults;}
}

export function saveKeyboard(settings:KeyboardSettings,storage:Pick<Storage,'setItem'>){
  try{storage.setItem(storageKey,JSON.stringify(settings));return true;}catch{return false;}
}

export function keyboardDialog(settings:KeyboardSettings,trigger:HTMLElement){
  const dialog=document.createElement('dialog');
  dialog.className='keyboard-settings';
  dialog.setAttribute('aria-label','キーボード設定');
  let pending:KeyAction|undefined;
  const render=()=>{
    dialog.innerHTML='<h2>キーボード設定</h2><p>戦場ではPキーで操作パネルと行き来できます。地上・空中や支援の詳細はパネルから選べます。</p>'+
      '<label><input type="checkbox" data-enabled'+(settings.enabled?' checked':'')+'> 戦場ショートカットを有効にする</label>'+
      '<p class="keyboard-status" role="status"></p><div class="keyboard-bindings">'+actions.map(action=>{
        const [label,...keys]=keyActions[action];
        const custom=settings.bindings[action];
        return '<div><span>'+esc(label)+'</span><button type="button" data-bind="'+action+'">'+
          esc((custom?[custom,...(fixedActions.has(action)?keys.filter(key=>key!==custom):[])]:keys).join(' / '))+'</button></div>';
      }).join('')+'</div><div class="actions"><button type="button" data-reset>初期設定へ戻す</button>'+
      '<form method="dialog"><button>閉じる</button></form></div>';
  };
  const status=(message:string)=>{dialog.querySelector('.keyboard-status')!.textContent=message;};
  const persist=()=>{if(!saveKeyboard(settings,localStorage))status('設定を端末に保存できませんでした');};
  dialog.addEventListener('click',event=>{
    const button=(event.target as HTMLElement).closest<HTMLButtonElement>('button');
    if(button?.dataset.bind){
      pending=button.dataset.bind as KeyAction;
      status(keyActions[pending][0]+'のキーを押してください。Backspaceで取り消せます。');
    }
    if(button?.hasAttribute('data-reset')){
      pending=undefined;settings.enabled=true;settings.bindings={};render();persist();
      dialog.querySelector<HTMLElement>('[data-reset]')?.focus();
    }
  });
  dialog.addEventListener('change',event=>{
    const input=event.target as HTMLInputElement;
    if(input.hasAttribute('data-enabled')){settings.enabled=input.checked;persist();}
  });
  dialog.addEventListener('keydown',event=>{
    if(event.isComposing||event.keyCode===229||event.ctrlKey||event.altKey||event.metaKey)return;
    if(event.key==='Backspace'||event.key==='Escape'){
      event.preventDefault();
      if(event.repeat)return;
      if(pending){pending=undefined;status('割り当ての変更を取り消しました');}else dialog.close();
      return;
    }
    if(!pending)return;
    event.preventDefault();
    if(event.repeat||['Shift','Control','Alt','Meta'].includes(event.key))return;
    const stroke=keyStroke(event),action=pending;
    if(!canBind(action,stroke,settings.bindings)){status('使用できないキーか、別の操作に割り当て済みです');return;}
    settings.bindings[action]=stroke;pending=undefined;render();persist();
    dialog.querySelector<HTMLElement>('[data-bind="'+action+'"]')?.focus();
  });
  dialog.addEventListener('close',()=>{dialog.remove();if(trigger.isConnected)trigger.focus();},{once:true});
  render();document.body.append(dialog);dialog.showModal();
}

export function confirmKeyboard(message:string,trigger:HTMLElement):Promise<boolean>{
  const dialog=document.createElement('dialog');
  dialog.className='keyboard-confirm';
  dialog.setAttribute('aria-labelledby','keyboard-confirm-title');
  dialog.innerHTML='<form method="dialog"><h2 id="keyboard-confirm-title">'+esc(message)+'</h2>'+
    '<div class="actions"><button value="cancel" autofocus>取り消す</button><button value="confirm">実行する</button></div></form>';
  document.body.append(dialog);
  return new Promise(resolve=>{
    dialog.addEventListener('close',()=>{dialog.remove();if(trigger.isConnected)trigger.focus();resolve(dialog.returnValue==='confirm');},{once:true});
    dialog.showModal();
  });
}

export function availableFocus(root:ParentNode){
  return [...root.querySelectorAll<HTMLElement>('button,summary,input,select,textarea,a[href]')]
    .filter(el=>el.tabIndex>=0&&!el.matches(':disabled')&&el.getClientRects().length>0);
}
