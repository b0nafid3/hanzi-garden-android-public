import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

test('button activations get a tap cue and dedicated cues stay distinct', async ()=>{
  const handlers = {};
  const notes = [];
  const state = {sounds:true};
  class AudioContext {
    state = 'running';
    currentTime = 0;
    createOscillator() {
      return {frequency:{value:0},connect(){},start(){notes.push(this.frequency.value);},stop(){}};
    }
    createGain() {
      return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};
    }
  }
  const source = readFileSync(new URL('../app/sounds.js',import.meta.url),'utf8');
  const playCue = runInNewContext(source+'\nplayCue',{
    state,window:{AudioContext},document:{addEventListener(name,handler){handlers[name]=handler;}},
  });
  const click = async (action, options={})=>{
    const control = {dataset:{action},matches:()=>Boolean(options.disabled),...options};
    handlers.click({target:{closest:()=>control}});
    await Promise.resolve();
  };
  await click('nav');
  await click('pinyin-key');
  await click('accept-update');
  await click('speak');
  await click('check-choice');
  await click('continue-result');
  await click('nav',{disabled:true});
  assert.deepEqual(notes,[530,530,530,530]);
  await playCue('correct');
  await playCue('continue');
  assert.deepEqual(notes,[530,530,530,530,440,660,587,784,988]);
  state.sounds=false;
  await click('nav');
  assert.equal(notes.length,9);
});
