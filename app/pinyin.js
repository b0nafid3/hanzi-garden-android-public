const pinyinKey = text => text.toLowerCase().normalize('NFD')
  .replace(/u\u0308/g,'v').replace(/u:/g,'v')
  .replace(/\p{M}/gu,'').replace(/[^a-z]/g,'');

function acceptsPinyin(value, word) {
  return /^[\p{Script=Latin}\p{M}\d\s'’.,!?áü:-]+$/u.test(value) &&
    pinyinKey(value) === pinyinKey(word.py);
}

function annotated(word) {
  const characters = [...(word.display || zh(word.zh))];
  if (!state.pinyin || !word.py) return `<span lang="zh">${esc(characters.join(''))}</span>`;
  const parts = word.py.split(/\s+/);
  const sizes = word.groups || readingGroups[word.id];
  if (!sizes || sizes.length !== parts.length || sizes.reduce((a,b)=>a+b,0)!==characters.length) {
    return `<span class="hanzi-line"><span class="pinyin-line" lang="zh-Latn">${esc(word.py)}</span><span lang="zh">${esc(characters.join(''))}</span></span>`;
  }
  let offset = 0;
  return `<span class="hanzi-line" lang="zh">${parts.map((part,i)=>{
    const group = characters.slice(offset,offset+sizes[i]).join('');
    offset += sizes[i];
    return `<ruby>${esc(group)}<rt lang="zh-Latn">${esc(part)}</rt></ruby>`;
  }).join(' ')}</span>`;
}

const pinyinCandidates = new Map();
function addCandidate(pinyin, hanzi) {
  const key = pinyinKey(pinyin);
  if (!pinyinCandidates.has(key)) pinyinCandidates.set(key,new Set());
  pinyinCandidates.get(key).add(hanzi);
}
for (const word of allWords) {
  addCandidate(word.py,word.zh);
  const tokens = word.py.split(/\s+/);
  const chars = [...word.zh];
  let offset = 0;
  for (const [index,length] of readingGroups[word.id].entries()) {
    addCandidate(tokens[index],chars.slice(offset,offset+length).join(''));
    offset += length;
  }
}
Object.entries({ni:'你',hao:'好',wo:'我',ta:'他她它',ma:'吗妈马',de:'的得地',shi:'是事时',yi:'一',er:'二儿',bu:'不',
  zai:'在再',you:'有又',le:'了',hui:'会',he:'喝和',qu:'去',lai:'来',zhe:'这',na:'那哪',ren:'人',shui:'水谁',
  shuo:'说',xue:'学',wen:'问文',zhong:'中',guo:'国过',mei:'没每',ke:'可课',qi:'起七',qing:'请',xie:'谢',dui:'对',
  ting:'听',kan:'看',chi:'吃',dian:'点电',ming:'明名',tian:'天',wan:'晚',men:'们门',hen:'很',yao:'要',xiang:'想',
  shenme:'什么',weishenme:'为什么',keyi:'可以',zhongwen:'中文',buhao:'不好',
}).forEach(([key,value])=>{
  if (key.length<=4 && !['keyi'].includes(key)) [...value].forEach(char=>addCandidate(key,char));
  else addCandidate(key,value);
});

function pinyinKeyboard() {
  const key = (value,label=value,name=label) =>
    `<button type="button" class="pinyin-key" data-action="pinyin-key" data-value="${esc(value)}" aria-label="${esc(name)}">${esc(label)}</button>`;
  return `<div class="pinyin-composer">
    <button type="button" class="btn ghost small pinyin-toggle" data-action="pinyin-toggle" aria-expanded="false" aria-controls="pinyin-keys">Pinyin keyboard</button>
    <div id="pinyin-keys" class="pinyin-keys" hidden>
      <div class="pinyin-candidates" aria-label="Character suggestions"></div>
      <div class="pinyin-row pinyin-tones">${['ˉ','ˊ','ˇ','ˋ','·'].map((mark,i)=>key('tone'+i,mark,i===4?'Neutral tone':'Tone '+(i+1))).join('')}</div>
      ${['qwertyuiop','asdfghjkl','zxcvbnmü'].map(row=>`<div class="pinyin-row">${[...row].map(letter=>key(letter)).join('')}</div>`).join('')}
      <div class="pinyin-row pinyin-special">${key("'",'’','Apostrophe')}${key(' ','Space')}${key('back','⌫','Backspace')}</div>
      <small>Add a space between syllables to mark each tone. You can submit pinyin directly or pick a matching character.</small>
    </div>
  </div>`;
}

function phoneticTail(input) {
  return input.value.slice(0,input.selectionEnd).match(/[\p{Script=Latin}\p{M}0-9:'’ \-]*$/u)?.[0].trimStart() || '';
}

function refreshCandidates(input) {
  const list = document.querySelector('.pinyin-candidates');
  if (!list || list.parentElement.hidden) return;
  const tail = phoneticTail(input);
  const last = tail.trim().split(/\s+/).at(-1);
  const whole = [...(pinyinCandidates.get(pinyinKey(tail)) || [])];
  const single = tail === last ? [] : [...(pinyinCandidates.get(pinyinKey(last)) || [])];
  const items = [...whole.map(value=>({value,replace:tail.length})),...single.map(value=>({value,replace:last.length}))].slice(0,7);
  list.innerHTML = items.length ? items.map(({value,replace})=>
    `<button type="button" class="pinyin-key" lang="zh" data-action="pinyin-candidate" data-value="${esc(value)}" data-replace="${replace}">${esc(zh(value))}</button>`).join('') :
    '<small>Character matches appear as you type.</small>';
}

function togglePinyin() {
  const panel = $('pinyin-keys');
  const input = document.querySelector('[data-pinyin-input]');
  if (!panel || !input) return;
  panel.hidden = !panel.hidden;
  document.querySelector('.pinyin-toggle').setAttribute('aria-expanded',!panel.hidden);
  input.inputMode = panel.hidden ? 'text' : 'none';
  if (!panel.hidden) {
    input.focus({preventScroll:true});
    refreshCandidates(input);
  }
}

function editPinyin(value, control) {
  const input = document.querySelector('[data-pinyin-input]');
  if (!input) return;
  let start = input.selectionStart;
  let end = input.selectionEnd;
  if (control.dataset.replace) {
    start = end - Number(control.dataset.replace);
    value = zh(value);
  } else if (value === 'back') {
    if (start === end) start = Math.max(0,start-1);
    value = '';
  } else if (value.startsWith('tone')) {
    const match = input.value.slice(0,end).match(/[\p{Script=Latin}\p{M}]+$/u);
    if (!match) return;
    start = end-match[0].length;
    const syllable = match[0].normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g,'').normalize('NFC');
    const vowel = syllable.indexOf('a') >= 0 ? syllable.indexOf('a') :
      syllable.indexOf('e') >= 0 ? syllable.indexOf('e') :
      syllable.includes('ou') ? syllable.indexOf('ou') : syllable.search(/[aeiouüv](?!.*[aeiouüv])/);
    if (vowel < 0) return;
    const tone = ['\u0304','\u0301','\u030c','\u0300',''][Number(value.at(-1))];
    value = (syllable.slice(0,vowel)+syllable[vowel].replace('v','ü')+tone+syllable.slice(vowel+1)).normalize('NFC');
  }
  input.setRangeText(value,start,end,'end');
  input.setSelectionRange(start+value.length,start+value.length);
  if (control.dataset.replace) input.focus({preventScroll:true});
  input.dispatchEvent(new Event('input',{bubbles:true}));
}

// Tap keys without blurring the answer field or losing its caret position.
document.addEventListener('pointerdown',event=>{
  if (event.target.closest('.pinyin-key') && document.activeElement?.hasAttribute('data-pinyin-input')) {
    event.preventDefault();
  }
});
