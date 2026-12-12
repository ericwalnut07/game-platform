import { expect,it } from 'vitest';
import { actionForKey, canBind, keyStroke, loadKeyboard, saveKeyboard } from '../../apps/monster-wars/keyboard';

it('normalizes shared physical keyboard keys and leaves browser shortcuts alone',()=>{
  const stroke=(key:string,shiftKey=false,ctrlKey=false)=>keyStroke({key,shiftKey,ctrlKey,altKey:false,metaKey:false});
  expect(stroke('W')).toBe('w');
  expect(stroke('+',true)).toBe('+');
  expect(actionForKey(stroke('Enter',true),{})).toBe('end');
  expect(actionForKey(stroke('Tab',true),{})).toBe('previousReady');
  expect(actionForKey(stroke('ArrowDown',true),{})).toBe('cameraDown');
  expect(actionForKey(stroke(' ',false),{})).toBe('decide');
  expect(stroke('w',false,true)).toBe('');
});

it('protects recovery keys and rejects collisions and unsupported assignments',()=>{
  const bindings={cancel:'j',decide:'k',focus:'b'};
  expect(canBind('move','Backspace',bindings)).toBe(false);
  expect(canBind('guard','k',bindings)).toBe(false);
  expect(canBind('detail','F5',bindings)).toBe(false);
  expect(canBind('detail','p',bindings)).toBe(false);
  for(const key of ['Backspace','Escape','j'])expect(actionForKey(key,bindings)).toBe('cancel');
  for(const key of ['Enter','Space','k'])expect(actionForKey(key,bindings)).toBe('decide');
  for(const key of ['p','F6','Shift+F6','b'])expect(actionForKey(key,bindings)).toBe('focus');
});

it('persists settings and ignores invalid stored assignments',()=>{
  let value:string|null=null;
  const storage={getItem:()=>value,setItem:(_key:string,next:string)=>{value=next;}};
  expect(loadKeyboard(storage)).toEqual({enabled:true,bindings:{}});
  expect(saveKeyboard({enabled:false,bindings:{detail:'b'}},storage)).toBe(true);
  expect(loadKeyboard(storage)).toEqual({enabled:false,bindings:{detail:'b'}});
  value=JSON.stringify({enabled:true,bindings:{move:'Enter',guard:'F5',detail:'b'}});
  expect(loadKeyboard(storage)).toEqual({enabled:true,bindings:{detail:'b'}});
  value='{';
  expect(loadKeyboard(storage)).toEqual({enabled:true,bindings:{}});
});
