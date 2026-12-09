import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const sources = ['course.js','readings.js','teaching.js','use-it.js','pinyin.js'].map(file=>
  readFileSync(new URL('../app/'+file,import.meta.url),'utf8')).join('\n');
const {course,unitTeaching,readingGroups,unitSituations,acceptsPinyin,useWordChoices} = runInNewContext(
  sources+'\n({course,unitTeaching,readingGroups,unitSituations,acceptsPinyin,useWordChoices})', {document:{addEventListener(){}}}
);

test('every course unit teaches all its phrases and maps every pinyin group', () => {
  assert.equal(course.length,75);
  assert.equal(Object.keys(unitTeaching).length,course.length);
  for (const unit of course) {
    const guide = unitTeaching[unit.title];
    assert.ok(guide?.goal,unit.title);
    assert.equal(guide.notes.length,unit.words.length,unit.title);
    for (const [index,word] of unit.words.entries()) {
      assert.ok(guide.notes[index].trim(),word.id);
      const counts = readingGroups[word.id];
      assert.equal(counts.length,word.py.split(/\s+/).length,word.id);
      assert.equal(counts.reduce((total,length)=>total+length,0),[...word.zh].length,word.id);
    }
  }
});

test('pinyin answers accept common input conventions and distinguish u from ü', () => {
  assert.ok(acceptsPinyin('ni3 hao3',{py:'nǐ hǎo'}));
  assert.ok(acceptsPinyin('nihao',{py:'nǐ hǎo'}));
  assert.ok(acceptsPinyin('NÍ HǍO',{py:'nǐ hǎo'}));
  assert.ok(acceptsPinyin('lv4',{py:'lǜ'}));
  assert.ok(acceptsPinyin('lu:4',{py:'lǜ'}));
  assert.ok(!acceptsPinyin('lu4',{py:'lǜ'}));
  assert.ok(!acceptsPinyin('ni3 ha',{py:'nǐ hǎo'}));
});

test('all situations use a taught reply and preserve aligned prompt captions', () => {
  assert.equal(Object.keys(unitSituations).length,course.length);
  for (const unit of course) {
    const situation = unitSituations[unit.title];
    assert.ok(unit.words[situation.index],unit.title);
    assert.ok(situation.instruction.trim(),unit.title);
    assert.ok(situation.prompt.en.trim(),unit.title);
    assert.equal(situation.prompt.groups.length,situation.prompt.py.split(/\s+/).length,unit.title);
    assert.equal(situation.prompt.groups.reduce((a,b)=>a+b,0),[...situation.prompt.zh].length,unit.title);
    assert.ok(unit.words.some(word=>readingGroups[word.id].length>1),unit.title);
  }
});

test('Mandarin recall starts with word choices and adds typing after chapter one', () => {
  for (const unit of course) {
    for (const word of unit.words) {
      assert.equal(useWordChoices('recall',word),unit.chapter===0,word.id);
      assert.equal(useWordChoices('build',word),false,word.id);
    }
  }
  assert.ok(useWordChoices('recall',{id:'story-0-0'}));
});
