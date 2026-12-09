const $ = id => document.getElementById(id);
const initial = { best:{}, medals:{}, cards:{}, errors:{}, custom:{}, xp:0, days:[], repair:'', pinyin:true, traditional:false, endpoint:'', access:'', reports:[] };
let saved;
try { saved = JSON.parse(localStorage.getItem('hanzi-garden-v1')); } catch {}
let state = { ...initial, ...saved };
let page = 'learn', quiz, selected, feedback, result, traceWriter, timer, toastTimer;
let storyIndex = 0, scenarioIndex = 0, scenarioAnswer = '', flashIndex = 0, revealed = false;
let toneAnswer = '', toneIndex = 0, writingIndex = 0, conversation = [], busy = false, voiceMode = false, voiceTalking = false;
const writing = [...'你好我是人大小山水火木日月中天口女学习谢馬马'];
const wordMap = Object.fromEntries(allWords.map(word => [word.id, word]));
const variant = typeof OpenCC === 'object' ? OpenCC.Converter({from:'cn',to:'t'}) : text => text;
const zh = value => state.traditional ? variant(value) : value;
const today = (offset = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
};
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const button = (label, action, value = '', style = 'ghost small') => `<button type="button" class="btn ${style}" data-action="${action}" data-value="${esc(value)}">${esc(label)}</button>`;
const spoken = (value, slow = false) => button(slow ? 'Slow audio' : '▶ Audio', slow ? 'slow' : 'speak', value);
const percent = n => Math.min(100, Math.max(0, n));
const progress = n => `<div class="progress" role="progressbar" aria-valuenow="${percent(n)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${percent(n)}%"></span></div>`;
const py = value => state.pinyin ? `<small>${esc(value)}</small>` : '';
const save = () => localStorage.setItem('hanzi-garden-v1', JSON.stringify(state));
const toast = message => {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 3500);
};
const shuffle = items => {
  const values = [...items];
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i+1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
};
const allCards = () => ({ ...wordMap, ...state.custom });
const known = id => allCards()[id];
const due = () => Object.keys(state.cards).filter(id => known(id) && state.cards[id].due <= today()).sort((a,b) => (state.errors[b]?.count || 0) - (state.errors[a]?.count || 0));
const unitNext = () => course.slice(state.placement || 0).find(unit => (state.best[unit.id] || 0) < 75) || course.at(-1);
const grade = score => score >= 95 ? 'A+' : score >= 85 ? 'A' : score >= 75 ? 'B' : score >= 65 ? 'C' : 'Needs review';
const navItems = [['learn','学','Learn'],['practice','✦','Practice'],['library','册','Library'],['rebecca','◉','Rebecca'],['progress','▥','Progress']];
const activeNav = {unit:'learn',quiz:'learn',result:'learn',story:'library',scenario:'library',tones:'practice',writing:'practice',flash:'practice'};
function nav() {
  const brand = '<div class="brand"><span class="brandmark" lang="zh">汉</span><span>Hanzi Garden</span></div>';
  const buttons = navItems.map(([id, icon, label]) => `<button class="navbtn ${(activeNav[page] || page) === id ? 'active' : ''}" data-action="nav" data-value="${id}" ${(activeNav[page] || page) === id ? 'aria-current="page"' : ''}><i aria-hidden="true">${icon}</i>${label}</button>`).join('');
  $('rail').innerHTML = brand + '<nav class="railnav" aria-label="Navigation">' + buttons + '</nav>';
  $('bottom').innerHTML = buttons;
  $('top').innerHTML = `${brand}<span class="top-label">Mandarin Chinese</span><div class="stats"><span class="stat" aria-label="${streak()} day streak"><i aria-hidden="true">♨</i> ${streak()}</span><span class="stat" aria-label="${state.xp} experience points">${state.xp} XP</span><span class="stat energy" aria-label="Unlimited energy"><i aria-hidden="true">ϟ</i> ∞</span></div>`;
  $('side').innerHTML = `<section class="card sidecard rebecca"><h3>${avatar()} Rebecca</h3><p>Practice a real conversation or ask about a phrase you missed.</p>${button('Open tutor','nav','rebecca','')}</section><section class="card sidecard"><h3>Daily practice</h3><p>${due().length ? due().length + ' cards due today' : 'Your reviews are up to date.'}</p>${button('Go to practice','nav','practice')}</section>`;
}
function avatar(frame = 0, type = 'reaction') {
  return `<span class="avatar sprite ${type}" aria-hidden="true" style="--col:${frame % 4};--row:${Math.floor(frame / 4)}"></span>`;
}
function go(next, value) {
  clearInterval(timer);
  quiz = null;
  page = next;
  if (next === 'unit') selected = course[value];
  if (next === 'story') storyIndex = Number(value);
  if (next === 'scenario') { scenarioIndex = Number(value); scenarioAnswer = ''; }
  if (next === 'flash') { flashIndex = 0; revealed = false; }
  window.scrollTo(0,0);
  render();
}
function streak() {
  const days = new Set(state.days);
  if (!days.has(today()) && !days.has(today(-1))) return 0;
  let offset = days.has(today()) ? 0 : -1;
  let count = 0;
  while (days.has(today(offset))) { count++; offset--; }
  return count;
}
function award(xp) {
  state.xp += xp;
  if (!state.days.includes(today())) state.days.push(today());
  save();
}
function unitRow(unit, current) {
  const [icon] = unit.words[0].zh;
  const best = state.best[unit.id];
  return `<button class="unit ${unit.id === current ? 'current' : ''}" data-action="nav-unit" data-value="${unit.id}"><span class="unit-icon" aria-hidden="true">${esc(zh(icon))}</span><span><strong>${esc(unit.title)}</strong><small>Unit ${unit.id+1} · Grammar, recall and listening</small></span><aside>${state.medals[unit.id] ? '✦ ' : ''}${best !== undefined ? grade(best) : '›'}</aside></button>`;
}
const screens = {};
screens.learn = () => {
  const next = unitNext();
  return `<section class="hero"><img src="garden.webp" alt=""><div class="hero-content"><p class="eyebrow">Mandarin course</p><h1>${esc(next.title)}</h1><p>${esc(chapters[next.chapter])} · Unit ${next.id+1} of ${course.length}</p>${button('Open unit','nav-unit',next.id,'light')}</div></section>
  <div class="section-head"><div><h2>Learning path</h2><p class="muted">${course.length} units · ${chapters.length} chapters</p></div>${button('Placement quiz','placement')}</div>
  ${chapters.map((name, i) => `<details class="chapter" ${i === next.chapter ? 'open' : ''}><summary>${esc(name)} <span class="muted">· ${course.filter(u=>u.chapter===i && state.best[u.id]>=75).length}/${course.filter(u=>u.chapter===i).length} mastered</span></summary>${course.filter(u=>u.chapter===i).map(u=>unitRow(u,next.id)).join('')}</details>`).join('')}`;
};
screens.unit = () => `${button('‹ Course','nav','learn')}<p class="eyebrow" style="margin-top:18px">Unit ${selected.id+1} · ${esc(chapters[selected.chapter])}</p><h1>${esc(selected.title)}</h1><section class="card"><h3>Grammar</h3><p>${esc(zh(selected.grammar))}</p></section><section class="card"><h3>Key phrases</h3>${selected.words.map(word => `<div class="word"><div><span class="han" lang="zh">${esc(zh(word.zh))}</span>${py(word.py)}<small>${esc(word.en[0])}</small></div><div class="row">${spoken(word.zh)}${spoken(word.zh,true)}${button('Save card','save-card',word.id)}</div></div>`).join('')}</section><div class="row">${button('Start lesson','start',selected.id,'')}${button('Legendary','legend',selected.id)}${button('Timed drill','timed',selected.id)}</div>`;
const tile = (icon, title, detail, action, value='') => `<button class="tile" data-action="${action}" data-value="${esc(value)}"><span class="unit-icon" aria-hidden="true">${icon}</span><strong>${esc(title)}</strong><small>${esc(detail)}</small></button>`;
screens.practice = () => {
  const missed = Object.entries(state.errors).filter(([id, error]) => known(id) && error.count > 0).sort((a,b)=>b[1].count-a[1].count);
  const recommendation = missed.length ? 'Start with ' + known(missed[0][0]).en[0] + ' and the phrases you miss most.' : 'Your first graded lesson will personalize this plan.';
  return `<h1>Practice</h1><section class="card"><h3>Recommended today</h3><p>${esc(recommendation)}</p>${button(missed.length ? 'Review mistakes' : 'Start next lesson',missed.length ? 'review' : 'start', missed.length ? '' : unitNext().id,'')}</section>
  <div class="grid">${tile('↻','Mistakes',missed.length+' phrases need work','review')}${tile('卡','Flashcards & Anki',due().length+' cards due · export deck','nav','flash')}${tile('♫','Listening','Normal and slow Mandarin audio','listen')}${tile('◉','Speaking','Check the transcript of your Mandarin','speaking')}${tile('ā','Tone lab','Hear and distinguish four tones','nav','tones')}${tile('字','Handwriting','Trace characters in stroke order','nav','writing')}${tile('配','Word match','Match Mandarin and English','match')}${tile('⚡','Timed drill','90-second recall challenge','timed',unitNext().id)}</div>`;
};
screens.library = () => `<h1>Library</h1><p class="muted">Read short stories and practice real-world exchanges.</p><h2>Graded stories</h2><div class="grid">${stories.map((s,i)=>tile('读',s[0],s[1],'nav-story',i)).join('')}</div><h2>Immersive dialogues</h2><div class="grid">${scenarios.map((s,i)=>tile('说',s[0],'Listen, then respond','nav-scenario',i)).join('')}</div><section class="card"><h3>Culture notes</h3><p>In mainland China a <span lang="zh">${zh('斤')}</span> is 500 grams. At a market, <span lang="zh">${zh('多少钱一斤')}</span> asks the price per jin.</p><p>Before a meal, <span lang="zh">${zh('慢慢吃')}</span> is a friendly wish to enjoy the food and take your time.</p></section>`;
screens.story = () => {
  const [title, level, text, pinyin, translation, question, answers, terms] = stories[storyIndex];
  return `${button('‹ Library','nav','library')}<p class="eyebrow" style="margin-top:18px">${esc(level)}</p><h1>${esc(title)}</h1><section class="card"><div class="han" lang="zh">${esc(zh(text))}</div>${py(pinyin)}<div class="row">${spoken(text)}${spoken(text,true)}</div><details><summary>English translation</summary><p>${esc(translation)}</p></details></section><section class="card"><h3>Words from the story</h3>${terms.split(';').map((term,i)=>{ const [ch,p,e] = term.split('~'); return `<div class="word"><span><b lang="zh">${esc(zh(ch))}</b> ${esc(e)} ${py(p)}</span>${button('Save card','story-card',i)}</div>`; }).join('')}</section><section class="card"><h3>${esc(question)}</h3>${shuffle(answers).map(answer=>button(answer,'story-answer',answers.indexOf(answer),'ghost choice')).join('')}</section>`;
};
screens.scenario = () => {
  const [title, line, hint, answer, pinyin, english, reply, replyEnglish] = scenarios[scenarioIndex];
  return `${button('‹ Library','nav','library')}<h1 style="margin-top:16px">${esc(title)}</h1><section class="card"><div class="han" lang="zh">${esc(zh(line))}</div><p>${esc(hint)}</p>${spoken(line)} ${spoken(line,true)}</section><section class="card"><h3>Reply in Mandarin</h3><p>${esc(english)}</p><form id="scenario-form" class="chat-form"><input class="entry" name="answer" aria-label="Mandarin reply" required autocomplete="off">${button('🎙','dictate','scenario-form')}<button class="btn" type="submit">Check</button></form><details><summary>Show a model reply</summary><p>${esc(zh(answer))} · ${esc(pinyin)}</p></details>${scenarioAnswer ? `<div class="feedback ${matches(scenarioAnswer,answer)?'':'retry'}">${matches(scenarioAnswer,answer)? esc(zh(reply))+' · '+esc(replyEnglish) : 'Model reply: '+esc(zh(answer))+' · '+esc(pinyin)}</div>` : ''}</section>`;
};
screens.tones = () => {
  const [char] = tones[toneIndex];
  return `${button('‹ Practice','nav','practice')}<h1 style="margin-top:16px">Tone lab</h1><section class="card"><h3>Which tone do you hear?</h3><div class="row">${spoken(char)}${spoken(char,true)}</div>${tones.map((t,i)=>button(t[2],'tone-check',i,'ghost choice')).join('')}${toneAnswer ? `<div class="feedback">${esc(toneAnswer)}</div>${button('Next tone','tone-next')}</div>` : ''}</section><section class="card"><h3>Hear all four</h3>${tones.map(([h,p,n])=>`<div class="word"><span><b lang="zh">${esc(zh(h))}</b> · ${esc(p)}<small>${esc(n)}</small></span>${spoken(h)}</div>`).join('')}</section>`;
};
screens.writing = () => `${button('‹ Practice','nav','practice')}<h1 style="margin-top:16px">Handwriting</h1><section class="card trace"><h3>Trace ${esc(zh(writing[writingIndex]))}</h3><p class="muted">Follow the stroke prompts to trace the character.</p><div id="writing" aria-label="Character tracing area"></div><p id="writing-status" role="status" class="muted"></p><div class="row">${button('Show strokes','trace-demo')}${button('Try again','trace-try')}${button('Next','trace-next')}</div></section>`;
function mountTrace() {
  const character = zh(writing[writingIndex]);
  if (typeof HanziWriter === 'undefined' || typeof strokeData === 'undefined' || !strokeData[character]) {
    $('writing-status').textContent = 'Stroke data unavailable for this character.';
    return;
  }
  traceWriter = HanziWriter.create('writing', character, {width:200,height:200,padding:14,strokeColor:'#285740',highlightColor:'#a6503b',showCharacter:false,charDataLoader: (char, load) => load(strokeData[char])});
  traceQuiz();
}
function traceQuiz() {
  if (!traceWriter) return;
  $('writing-status').textContent = 'Draw stroke 1.';
  traceWriter.quiz({
    onCorrectStroke: data => { $('writing-status').textContent = 'Draw stroke '+(data.strokeNum+2)+'.'; },
    onMistake: data => { $('writing-status').textContent = 'Try stroke '+(data.strokeNum+1)+' again.'; },
    onComplete: data => { $('writing-status').textContent = 'Complete · '+data.totalMistakes+' mistakes'; if (data.totalMistakes < 2) {award(3);nav();} }
  });
}
function schedule(id, quality) {
  const prior = state.cards[id] || {interval:0};
  const next = quality === 0 ? 0 : quality === 1 ? Math.max(1, prior.interval) : Math.max(2, Math.ceil(prior.interval*2.1));
  state.cards[id] = { interval:next, due:today(next) };
  save();
}
function addCard(id) {
  if (!state.cards[id]) schedule(id,0);
  toast('Saved to flashcards.');
  nav();
}
function flashList() {
  const pending = due();
  const savedIds = Object.keys(state.cards).filter(known);
  return pending.length ? pending : savedIds.length ? savedIds : course[0].words.map(word=>word.id);
}
screens.flash = () => {
  const list = flashList();
  const item = known(list[flashIndex % list.length]);
  const savedCount = Object.keys(state.cards).length;
  return `${button('‹ Practice','nav','practice')}<h1 style="margin-top:16px">Flashcards & Anki</h1><p class="muted">${due().length} due · ${savedCount} saved</p><section class="card"><h2 lang="zh">${esc(zh(item.zh))}</h2><div class="row">${spoken(item.zh)}${revealed ? '' : button('Reveal','reveal','','')}</div>${revealed ? `<p>${esc(item.py)} · ${esc(item.en[0])}</p><div class="row">${button('Again','rate','0')}${button('Hard','rate','1')}${button('Good','rate','2','')}</div>` : ''}${button('Next card','flash-next')}</section><section class="card"><h3>Export to Anki</h3><p>Import the tab-separated deck into Anki with Hanzi on the front and pinyin plus English on the back.</p><div class="row">${button('Export saved cards','export','saved','')}${button('Export full course','export','all')}</div></section>`;
};
function exportDeck(which) {
  const cards = which === 'all' ? allWords : Object.keys(state.cards).map(known).filter(Boolean);
  if (!cards.length) { toast('Save a phrase or complete a lesson first.'); return; }
  const rows = cards.map(item => [zh(item.zh), item.py+' · '+item.en[0]].join('\t'));
  const contents = '#separator:tab\n#html:false\n#deck:Hanzi Garden\n#columns:Mandarin\tPinyin and English\n' + rows.join('\n') + '\n';
  const name = 'hanzi-garden-'+which+'.tsv';
  if (window.Garden) { Garden.exportDeck(name, contents); return; }
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([contents], {type:'text/tab-separated-values;charset=utf-8'}));
  link.href = url; link.download = name; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const normalize = text => String(text).normalize('NFKC').toLowerCase().replace(/[’']/g,"'").replace(/[\s\p{P}\p{S}]/gu,'');
const english = text => normalize(String(text).toLowerCase().replace(/[’']/g,"'").replace(/\b(i'm|you're|he's|she's|it's|we're|they're|i'll|we'll|don't|doesn't|didn't|can't|cannot|isn't|aren't|haven't|let's)\b/g, word => ({
  "i'm":"i am","you're":"you are","he's":"he is","she's":"she is","it's":"it is","we're":"we are","they're":"they are","i'll":"i will","we'll":"we will","don't":"do not","doesn't":"does not","didn't":"did not","can't":"can not","cannot":"can not","isn't":"is not","aren't":"are not","haven't":"have not","let's":"let us"
})[word]));
const matches = (user, answer) => normalize(user) === normalize(answer) || normalize(user) === normalize(variant(answer));
function createQuestion(word, type, pool) {
  const value = w => type === 'read' || type === 'listen' ? w.en[0] : zh(w.zh);
  const exact = type === 'read' || type === 'listen' ? word.en[0] : zh(word.zh);
  const distractors = [...new Set(shuffle(pool).filter(w=>w.id!==word.id).map(value))].filter(v=>v!==exact);
  return {word, type, options: ['read','listen','match'].includes(type) ? shuffle([exact,...distractors.slice(0,3)]) : []};
}
function start(mode, unitId) {
  const unit = course[unitId] || unitNext();
  const previous = course.slice(0,Math.max(1,unitNext().id+1)).flatMap(u=>u.words);
  const mistakes = Object.entries(state.errors).filter(([id,e])=>known(id) && e.count>0).sort((a,b)=>b[1].count-a[1].count).map(([id])=>known(id));
  let items;
  if (mode === 'review') {
    items = [...mistakes, ...due().map(known)];
    items = [...new Map(items.map(word=>[word.id,word])).values()].slice(0,8);
    if (!items.length) { toast('Your mistake queue is clear.'); return; }
  } else if (mode === 'placement') {
    items = [...new Set(course.map(u=>u.chapter))].map(chapter=>course.find(u=>u.chapter===chapter).words[1]);
  } else if (['listen','speaking','match'].includes(mode)) {
    const choices = [...mistakes,...shuffle(previous)];
    items = [...new Map(choices.map(w=>[w.id,w])).values()].slice(0,7);
  } else {
    const foundation = unit.words;
    const extra = mistakes.filter(w=>!foundation.some(f=>f.id===w.id) && +w.id.split(':')[0] <= unit.id).slice(0,2);
    items = [...foundation,...foundation,...extra];
  }
  const modes = {listen:['listen'],speaking:['speak'],match:['match'],timed:['recall','listen','read'],legend:['recall','speak','translate'],lesson:['read','listen','match','recall','translate','listen'],review:['recall','listen','translate'],placement:['translate']};
  const available = modes[mode];
  const pool = [...unit.words,...previous,...course.slice(0,3).flatMap(u=>u.words)];
  quiz = {mode, unit, questions:items.map((w,i)=>createQuestion(w,available[i%available.length],pool)), index:0, correct:0, scored:0, expires:mode==='timed'?Date.now()+90000:0, responses:[]};
  page = 'quiz'; feedback = null;
  window.scrollTo(0,0); render();
  if (quiz.expires) timer = setInterval(() => {
    if (!quiz) { clearInterval(timer); return; }
    const remaining = Math.max(0, Math.ceil((quiz.expires-Date.now())/1000));
    if ($('countdown')) $('countdown').textContent = remaining+'s';
    if (remaining === 0) complete();
  },250);
}
const questionLabels = {read:'Choose the English meaning',listen:'Listen and choose the meaning',match:'Match the English to Mandarin',recall:'Type the Mandarin',translate:'Translate into English',speak:'Say the Mandarin phrase'};
function stems(q) {
  if (q.type === 'listen') return `<div class="row">${spoken(q.word.zh)}${spoken(q.word.zh,true)}</div>`;
  if (['recall','match','speak'].includes(q.type)) return `<div class="phrase">${esc(q.word.en[0])}</div>`;
  return `<div class="phrase" lang="zh">${esc(zh(q.word.zh))}${quiz.mode === 'legend' || quiz.mode === 'placement' ? '' : py(q.word.py)}</div>`;
}
screens.quiz = () => {
  const q = quiz.questions[quiz.index];
  const answers = q.options.map((choice,i)=>button(choice,'choose',i,'ghost choice'+(feedback && feedback.value===choice ? (feedback.correct?' right':' wrong') : ''))).join('');
  const input = q.type === 'speak' ? `<div class="row">${button('Start microphone','speech-question','','')}${button('Skip microphone','skip')}</div><p class="notice">Checks the recognized words. Tone accuracy is practiced in Tone Lab.</p>` :
    `<form id="quiz-form"><input class="entry" name="answer" aria-label="Your answer" required autocomplete="off"><div class="row"><button class="btn" type="submit">Check answer</button></div></form>`;
  return `<section class="quiz"><div class="row">${button('× Exit','nav',quiz.mode==='lesson'?'learn':'practice')}<span class="tag">${quiz.index+1} / ${quiz.questions.length}</span>${quiz.expires ? '<strong id="countdown">'+Math.max(0,Math.ceil((quiz.expires-Date.now())/1000))+'s</strong>' : ''}</div>${progress(quiz.index/quiz.questions.length*100)}
  <h2>${questionLabels[q.type]}</h2>${stems(q)}
  ${feedback ? `<section class="feedback ${feedback.correct ? '' : 'retry'}">${avatar(feedback.correct ? 1 : 3)}<strong>${feedback.skipped ? 'Skipped' : feedback.correct ? 'Correct' : 'Keep practicing'}</strong><p lang="zh">${esc(zh(q.word.zh))} · ${esc(q.word.py)} · ${esc(q.word.en[0])}</p><p>${esc(zh(course[+q.word.id.split(':')[0]]?.grammar || 'Read or listen to the phrase again, then try recalling it.'))}</p>${spoken(q.word.zh)} ${button('Report this exercise','report')}</section>${button('Continue','advance','','')}` : (answers || input)}</section>`;
};
function record(value, skipped = false) {
  if (!quiz || feedback) return;
  const q = quiz.questions[quiz.index];
  const correct = !skipped && (['read','listen','translate'].includes(q.type)
    ? q.word.en.some(answer=>english(value)===english(answer))
    : matches(value,q.word.zh));
  feedback = {value,correct,skipped};
  quiz.responses.push(correct);
  if (!skipped) {
    quiz.scored++;
    if (correct) quiz.correct++;
    if (quiz.mode !== 'placement') {
      const previous = state.errors[q.word.id] || {count:0, modes:{}};
      const modes = {...previous.modes};
      modes[q.type] = Math.max(0,(modes[q.type] || 0) + (correct ? -1 : 1));
      state.errors[q.word.id] = {count:Object.values(modes).reduce((a,b)=>a+b,0),modes};
      if (!correct || !state.cards[q.word.id]) schedule(q.word.id,correct ? 1 : 0);
      save();
    }
  }
  render();
}
function complete() {
  clearInterval(timer);
  const data = quiz;
  if (!data) return;
  const attempts = data.mode === 'timed' ? data.questions.length : data.scored;
  const score = attempts ? Math.round(data.correct/attempts*100) : 0;
  const xp = attempts ? data.correct*4 : 0;
  if (data.mode === 'lesson') state.best[data.unit.id] = Math.max(score,state.best[data.unit.id] || 0);
  if (data.mode === 'legend' && score >= 90 && data.scored === data.questions.length) state.medals[data.unit.id] = true;
  let placement;
  if (data.mode === 'placement') {
    const firstMiss = data.responses.indexOf(false);
    const chapter = firstMiss < 0 ? chapters.length-1 : firstMiss;
    placement = course.find(u=>u.chapter===chapter);
    state.placement = placement.id;
  }
  if (xp) award(xp);
  else save();
  result = { data,score,xp,placement };
  go('result');
}
screens.result = () => `<section class="quiz"><div class="card"><div class="row">${avatar(result.score>=75?4:3)}<h1>${result.data.mode==='placement'?'Placement complete':'Practice complete'}</h1></div><div class="score">${result.score}%</div><p><strong>${grade(result.score)}</strong> · ${result.data.correct} correct · +${result.xp} XP</p>${result.placement ? `<p>Start with ${esc(result.placement.title)} in ${esc(chapters[result.placement.chapter])}.</p>` : due().length ? '<p>Your practice plan includes phrases due for review.</p>' : ''}</div><div class="row">${button('Course','nav','learn','')}${button('Practice hub','nav','practice')}</div></section>`;
screens.progress = () => {
  const completed = Object.values(state.best).filter(p=>p>=75).length;
  const average = Object.values(state.best).length ? Math.round(Object.values(state.best).reduce((a,b)=>a+b,0)/Object.values(state.best).length) : null;
  const canRepair = state.days.includes(today(-2)) && !state.days.includes(today(-1)) && state.repair !== today().slice(0,7);
  return `<h1>Your progress</h1><section class="card gradegrid"><div><strong>${completed}/${course.length}</strong>Mastered</div><div><strong>${average===null?'—':average+'%'}</strong>Average best</div><div><strong>${Object.keys(state.medals).length}</strong>Legendary</div></section>
  <section class="card"><h3>${streak()}-day streak</h3><p>Earn XP on a new day to extend your streak. Repair a one-day gap once per calendar month.</p>${canRepair ? button('Repair yesterday','repair') : ''}</section>
  <section class="card"><h3>Study preferences</h3><p><label><input type="checkbox" id="pinyin" ${state.pinyin?'checked':''}> Show pinyin</label></p><p><label><input type="checkbox" id="traditional" ${state.traditional?'checked':''}> Traditional characters</label></p></section>
  <section class="card"><h3>Unit grades</h3>${Object.keys(state.best).length ? `<table class="table"><thead><tr><th>Unit</th><th>Best</th><th>Grade</th></tr></thead><tbody>${Object.entries(state.best).map(([id,score])=>`<tr><td>${esc(course[id].title)}</td><td>${score}%</td><td>${grade(score)}</td></tr>`).join('')}</tbody></table>` : '<p>Complete a lesson to see its grade here.</p>'}</section>`;
};
screens.rebecca = () => {
  const opening = '你好！ I’m Rebecca. We can practice a dialogue, review a mistake, or work on more natural Mandarin.';
  return `<div class="row tutor-head">${avatar(voiceTalking ? 0 : busy ? 2 : 0, voiceTalking ? 'conversation' : 'reaction')}<h1>Rebecca</h1></div><p class="muted">${state.endpoint ? 'AI Mandarin tutor' : 'Connect a tutor server for AI chat.'}</p>
  <div class="row">${button(voiceMode ? 'End voice practice' : 'Voice practice','voice-toggle')}${voiceMode ? button('🎙 Speak a turn','voice-turn','','') : ''}</div><div class="row">${button('Start a roleplay','prompt','Roleplay a short Mandarin conversation with me. You choose a realistic situation.')}${button('Review my mistakes','prompt','Teach me a short exercise based on my latest mistakes.')}${button('Advanced conversation','prompt','Use mainly Mandarin and help me develop fluent, nuanced answers on a concrete topic.')}</div>
  <section class="card chatlog" aria-live="polite"><div class="bubble">${esc(opening)}</div>${conversation.map(msg=>`<div class="bubble ${msg.role==='user'?'user':''}">${esc(msg.content)}${msg.role==='assistant'? `<div class="bubble-tools">${spoken(msg.content)}</div>` : ''}</div>`).join('')}${busy?'<div class="bubble">Rebecca is thinking…</div>':''}</section>
  <form id="chat-form" class="chat-form"><input class="entry" name="message" aria-label="Message Rebecca" required maxlength="1200" placeholder="Write in Chinese or English"><button type="button" class="btn ghost" data-action="dictate" data-value="chat-form" aria-label="Dictate Mandarin">🎙</button><button class="btn" ${busy?'disabled':''}>Send</button></form>
  <section class="card"><details id="connection"><summary>Tutor connection</summary><form id="connection-form"><p><label>Server URL<input class="entry" name="endpoint" type="url" placeholder="https://your-tutor.example" value="${esc(state.endpoint)}"></label></p><p><label>App access code<input class="entry" type="password" name="access" value="${esc(state.access)}" autocomplete="off"></label></p><button class="btn">Save connection</button></form></details></section>`;
};
async function chat(message) {
  if (busy) return;
  if (!state.endpoint) {
    $('connection').open = true;
    $('connection-form').endpoint.focus();
    toast('Enter your Rebecca tutor server URL.');
    return;
  }
  conversation.push({role:'user',content:message});
  busy = true; render();
  try {
    const errors = Object.entries(state.errors).filter(([id,e])=>known(id) && e.count>0).sort((a,b)=>b[1].count-a[1].count).slice(0,5).map(([id,e])=>({ phrase:known(id).zh, skills:e.modes }));
    const response = await fetch(state.endpoint+'/api/rebecca', {
      method:'POST', headers:{'Content-Type':'application/json','Authorization':'Bearer '+state.access},
      body:JSON.stringify({messages:conversation.slice(-12), progress:{chapter:chapters[unitNext().chapter], unit:unitNext().title, errors, traditional:state.traditional}}),
      signal:AbortSignal.timeout ? AbortSignal.timeout(35000) : undefined
    });
    const reply = await response.json();
    if (!response.ok) throw Error(reply.error || 'Tutor request failed.');
    conversation.push({role:'assistant',content:reply.reply});
    if (voiceMode && page === 'rebecca') speak(reply.reply,false);
  } catch (error) {
    conversation.pop();
    if (page==='rebecca') toast(error instanceof TypeError ? 'Could not connect to Rebecca.' : error.message);
  } finally {
    busy = false;
    if (page==='rebecca') {
      render();
      const log = document.querySelector('.chatlog');
      log.lastElementChild?.scrollIntoView({block:'nearest'});
    }
  }
}
let speechTarget = null;
function dictate(target) {
  speechTarget = { target, quiz, index:quiz?.index, page };
  if (window.Garden) { Garden.listen(); return; }
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) { toast('Speech recognition is unavailable on this device.'); return; }
  const listener = new Recognition();
  listener.lang = 'zh-CN';
  listener.onresult = event => window.gardenSpeech(Array.from(event.results[0],alt=>alt.transcript));
  listener.onerror = () => toast('Could not recognize speech. Try again.');
  listener.start();
}
window.gardenSpeech = alternatives => {
  const pending = speechTarget;
  speechTarget = null;
  if (!pending || page !== pending.page || !alternatives.length) return;
  if (pending.target === 'quiz') {
    if (!quiz || quiz !== pending.quiz || quiz.index !== pending.index) return;
    const answer = quiz.questions[quiz.index].word.zh;
    record(alternatives.find(value=>matches(value,answer)) || alternatives[0]);
  } else if (pending.target === 'voice') {
    chat(alternatives[0]);
  } else {
    const input = $(pending.target)?.querySelector('input');
    if (input) { input.value = alternatives[0]; input.focus(); }
  }
};
window.gardenNotice = toast;
window.gardenTalking = active => {
  voiceTalking = active;
  if (page === 'rebecca') {
    const head = document.querySelector('.tutor-head .sprite');
    if (head) head.outerHTML = avatar(active ? 0 : busy ? 2 : 0, active ? 'conversation' : 'reaction');
  }
};
function speak(text, slow) {
  const segment = /\p{Script=Han}/u.test(text) ? text.replace(/[^\p{Script=Han}，。！？、；：\n ]+/gu,' ').replace(/ +/g,' ').trim() : text;
  if (window.Garden) { Garden.speak(segment, slow); return; }
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { toast('Mandarin audio is unavailable.'); return; }
  const utterance = new SpeechSynthesisUtterance(segment);
  utterance.lang = 'zh-CN'; utterance.rate = slow ? 0.65 : 0.88;
  const voice = speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith('zh'));
  if (voice) utterance.voice = voice;
  utterance.onstart = () => window.gardenTalking(true);
  utterance.onend = () => window.gardenTalking(false);
  utterance.onerror = () => {window.gardenTalking(false);toast('Mandarin audio is unavailable on this device.');};
  speechSynthesis.cancel(); speechSynthesis.speak(utterance);
}
function render() {
  traceWriter?.cancelQuiz();
  traceWriter = null;
  nav();
  $('screen').innerHTML = screens[page]();
  if (page === 'writing') mountTrace();
}
const actions = {
  nav:value=>go(value),
  'nav-unit':value=>go('unit',value),
  'nav-story':value=>go('story',value),
  'nav-scenario':value=>go('scenario',value),
  start:value=>start('lesson',value), legend:value=>start('legend',value), timed:value=>start('timed',value),
  placement:()=>start('placement'), review:()=>start('review'), listen:()=>start('listen'), speaking:()=>start('speaking'), match:()=>start('match'),
  speak:value=>speak(value,false), slow:value=>speak(value,true),
  choose:value=>record(quiz.questions[quiz.index].options[Number(value)]),
  skip:()=>record('',true),
  advance:()=>{ if (++quiz.index >= quiz.questions.length) { complete(); return; } feedback=null; render(); },
  'speech-question':()=>dictate('quiz'), dictate,
  'save-card':addCard,
  'story-card':value=>{
    const [z,p,e] = stories[storyIndex][7].split(';')[Number(value)].split('~');
    const id = 'story-'+storyIndex+'-'+value;
    state.custom[id]={id,zh:z,py:p,en:[e]}; addCard(id); save();
  },
  'story-answer':value=>toast(value==='0'?'Correct!':'Read the story once more and try again.'),
  'tone-check':value=>{
    const [char,pinyin,name] = tones[toneIndex];
    toneAnswer=(Number(value)===toneIndex?'Correct. ':'Listen again. ')+zh(char)+' '+pinyin+' · '+name;
    render();
  },
  'tone-next':()=>{ toneAnswer=''; toneIndex=(toneIndex+1+Math.floor(Math.random()*3))%tones.length; render(); },
  'trace-demo':()=>{ traceWriter?.cancelQuiz(); traceWriter?.animateCharacter(); if ($('writing-status')) $('writing-status').textContent='Watch the stroke order, then try it.'; },
  'trace-try':traceQuiz, 'trace-next':()=>{ writingIndex=(writingIndex+1)%writing.length; render(); },
  reveal:()=>{ revealed=true; render(); }, 'flash-next':()=>{ flashIndex++; revealed=false; render(); },
  rate:value=>{
    const list=flashList(), id=list[flashIndex%list.length];
    schedule(id,Number(value));
    if (value==='0' || !due().length) flashIndex++;
    revealed=false; render();
  },
  export:exportDeck, prompt:value=>chat(value),
  'voice-toggle':()=>{voiceMode=!voiceMode;render();},
  'voice-turn':()=>{if (!busy) dictate('voice');},
  repair:()=>{state.days.push(today(-1));state.repair=today().slice(0,7);save();render();},
  report:()=>{
    const q=quiz.questions[quiz.index];
    state.reports.push({id:q.word.id,type:q.type,answer:feedback.value,date:today()});
    save(); toast('Report saved on this device.');
  }
};
document.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (control) actions[control.dataset.action]?.(control.dataset.value);
});
document.addEventListener('change', event => {
  if (['pinyin','traditional'].includes(event.target.id)) {state[event.target.id]=event.target.checked;save();}
});
document.addEventListener('submit', event => {
  event.preventDefault();
  const form=event.target, values=new FormData(form);
  if (form.id==='quiz-form') {record(values.get('answer'));return;}
  if (form.id==='scenario-form') {scenarioAnswer=values.get('answer');render();return;}
  if (form.id==='chat-form') {const message=values.get('message').trim();if (message) chat(message);return;}
  if (form.id==='connection-form') {
    const endpoint=values.get('endpoint').trim();
    if (endpoint) {
      try {
        const url = new URL(endpoint);
        if (url.protocol !== 'https:' && !(url.protocol==='http:' && ['localhost','127.0.0.1'].includes(url.hostname))) throw Error();
        if (url.username || url.password || url.search || url.hash) throw Error();
      } catch { toast('Use an HTTPS tutor server URL.');return; }
    }
    state.endpoint=endpoint.replace(/\/+$/,'');state.access=values.get('access').trim();
    save();render();toast('Tutor connection saved.');
  }
});
window.gardenBack = () => {
  if (page==='learn') return false;
  go(page==='quiz' ? activeNav.quiz : activeNav[page] || 'learn');
  return true;
};
render();
