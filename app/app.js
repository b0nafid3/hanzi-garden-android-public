const $ = id => document.getElementById(id);
const initial = { best:{}, medals:{}, cards:{}, errors:{}, custom:{}, xp:0, days:[], repair:'', seen:{}, assisted:{}, drafts:{}, declinedUpdate:'', pinyin:true, sounds:true, traditional:false, endpoint:'', access:'', reports:[] };
let saved;
try { saved = JSON.parse(localStorage.getItem('hanzi-garden-v1')); } catch {}
let state = { ...initial, ...saved };
if (!saved?.seen) {
  for (const unit of course) {
    if (state.best[unit.id] >= 75) {
      for (const word of unit.words) state.seen[word.id] = true;
    }
  }
}
let page = 'learn', quiz, selected, feedback, result, traceWriter, timer, toastTimer;
let chapterIndex, pickedAnswer, routeObserver, study;
let pinyinLesson;
let draftAnswer = '';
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
const icon = (name, filled = false) => `<span class="symbol${filled ? ' filled' : ''}" aria-hidden="true">${name}</span>`;
const iconButton = (label, name, action, value = '', style = 'ghost small') =>
  `<button type="button" class="btn ${style}" data-action="${action}" data-value="${esc(value)}" aria-label="${esc(label)}" title="${esc(label)}">${icon(name)}</button>`;
const spoken = (value, slow = false) => iconButton(slow ? 'Slow audio' : 'Play audio', slow ? 'graphic_eq' : 'volume_up', slow ? 'slow' : 'speak', value, 'audio-btn');
const percent = n => Math.min(100, Math.max(0, n));
const progress = n => `<div class="progress" role="progressbar" aria-valuenow="${percent(n)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${percent(n)}%"></span></div>`;
const save = () => localStorage.setItem('hanzi-garden-v1', JSON.stringify(state));
const recentDraft = () => Object.values(state.drafts).sort((a,b)=>b.updated-a.updated)[0];
function checkpointLesson() {
  if (page==='study' && study.mode==='lesson') {
    state.drafts[study.unit.id] = {study,unitId:study.unit.id,updated:Date.now()};
  } else if (page==='quiz' && quiz.mode==='lesson') {
    state.drafts[quiz.unit.id] = {quiz,feedback,pickedAnswer,draftAnswer,unitId:quiz.unit.id,updated:Date.now()};
  }
  save();
}
function resumeLesson(draft) {
  if (draft.study) {
    study = draft.study;
    go('study');
    $('study-title').focus({preventScroll:true});
  } else {
    quiz = draft.quiz;
    feedback = draft.feedback;
    pickedAnswer = draft.pickedAnswer;
    draftAnswer = draft.draftAnswer || '';
    quiz.questions = quiz.questions.map((q,index)=>{
      const unanswered = index>quiz.index || (index===quiz.index && !feedback);
      if (unanswered && useWordChoices(q.type,q.word)) {
        if (index===quiz.index) {
          draftAnswer = '';
          pickedAnswer = undefined;
        }
        return createQuestion(q.word,q.type,q.pool,q.situation);
      }
      if (['match','use'].includes(q.type)) q.options = q.choices.map(word=>zh(word.zh));
      return q;
    });
    const current = quiz.questions[quiz.index];
    if (feedback && pickedAnswer !== undefined && ['match','use'].includes(current.type)) {
      feedback.value = current.options[pickedAnswer];
    }
    page = 'quiz';
    checkpointLesson();
    window.scrollTo(0,0);
    render();
    $(feedback?'feedback-title':'question-title').focus({preventScroll:true});
  }
}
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
const hasStudied = word => Boolean(state.seen[word.id] || state.custom[word.id]);
const dailyReview = () => due().map(known).filter(hasStudied);
const phraseNote = word => unitTeaching[course[Number(word.id.split(':')[0])]?.title]?.notes[Number(word.id.split(':')[1])];
const grade = score => score >= 95 ? 'A+' : score >= 85 ? 'A' : score >= 75 ? 'B' : score >= 65 ? 'C' : 'Needs review';
const navItems = [['learn','school','Learn'],['practice','timer','Practice'],['library','auto_stories','Library'],['rebecca','record_voice_over','Rebecca'],['progress','monitoring','Progress']];
const activeNav = {unit:'learn',study:'learn',pinyin:'learn',quiz:'learn',result:'learn',story:'library',scenario:'library',tones:'practice',writing:'practice',flash:'practice'};
function nav() {
  const brand = '<div class="brand"><span class="brandmark" aria-hidden="true">汉</span><span>Hanzi Garden</span></div>';
  const current = activeNav[page] || page;
  const buttons = navItems.map(([id, name, label]) => `<button class="navbtn ${current === id ? 'active' : ''}" data-action="nav" data-value="${id}" ${current === id ? 'aria-current="page"' : ''}><span class="nav-icon">${icon(name, current===id)}</span><span>${label}</span></button>`).join('');
  const days = streak();
  $('rail').innerHTML = brand + '<nav class="railnav" aria-label="Navigation">' + buttons + '</nav>';
  $('bottom').innerHTML = buttons;
  $('top').innerHTML = `${brand}<div class="course-label"><span class="course-mark" lang="zh" aria-hidden="true">汉</span><div><strong>Mandarin</strong><small>Hanzi Garden</small></div></div>
  <div class="stats"><button class="stat streak-stat" data-action="nav" data-value="progress" aria-label="${days} day streak" title="Day streak">${icon('local_fire_department',true)} <b>${days}</b></button><button class="stat xp-stat" data-action="nav" data-value="progress" aria-label="${state.xp} experience points" title="Experience points">${icon('star',true)} <b>${state.xp}</b></button><span class="stat energy" aria-label="Unlimited energy" title="Unlimited energy">${icon('bolt',true)} <b>∞</b></span></div>`;
  const reviews = due().length;
  $('side').innerHTML = `<section class="side-tutor">${avatar(5)}<h3>Ask Rebecca</h3><p>Practice a conversation in Mandarin.</p>${button('Open tutor','nav','rebecca','ghost')}</section><section class="side-review">${icon('bookmark',true)}<div><h3>${reviews ? reviews+' cards due' : 'Flashcards'}</h3><p>${reviews ? 'Review what you’ve learned.' : 'Save phrases as you go.'}</p></div>${iconButton('Open flashcards','chevron_right','nav','flash','plain')}</section>`;
}
function avatar(frame = 0, type = 'reaction') {
  return `<span class="avatar sprite ${type}" aria-hidden="true" style="--col:${frame % 4};--row:${Math.floor(frame / 4)}"></span>`;
}
function go(next, value) {
  clearInterval(timer);
  quiz = null;
  page = next;
  if (next === 'learn') chapterIndex = value;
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
const routePositions = [69,57,34,27,44,68,73,57,34,28];
function unitStop(unit, current, index) {
  const best = state.best[unit.id];
  const active = unit.id === current;
  const mastered = best >= 75;
  const medal = state.medals[unit.id];
  const marker = [...unit.words[0].zh][0];
  const status = state.drafts[unit.id] ? 'In progress' : medal ? 'Legendary' : mastered ? 'Mastered' : active ? 'Up next' : 'Available';
  return `<li class="path-stop ${active ? 'current' : ''} ${mastered ? 'mastered' : ''}" style="--stop-x:${routePositions[index % routePositions.length]}%;--stop-order:${Math.min(index,5)}">
    <button class="unit" data-action="path-unit" data-value="${unit.id}" aria-haspopup="dialog" ${active ? 'aria-current="step"' : ''}>
      <span class="path-token" aria-hidden="true">${mastered ? icon(medal?'trophy':'check',true) : `<span lang="zh">${esc(zh(marker))}</span>`}</span>
      <span class="unit-label"><strong>${esc(unit.title)}</strong>
      ${active || mastered || state.drafts[unit.id] ? `<small>${status}</small>` : '<span class="sr-only">Available</span>'}</span>
      <span class="sr-only">Unit ${unit.id+1}</span>
    </button>${index === 0 ? `<div class="route-guide" aria-hidden="true">${avatar(0,'scene')}</div>` : ''}</li>`;
}

function mountPath() {
  const field = $('path-field');
  const canvas = $('path-track');
  const context = canvas.getContext('2d');
  if (!context) return;
  const stops = [...field.querySelectorAll('.path-stop')];
  const draw = () => {
    const bounds = field.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const scale = Math.min(devicePixelRatio || 1,2);
    canvas.width = Math.ceil(bounds.width*scale);
    canvas.height = Math.ceil(bounds.height*scale);
    context.scale(scale,scale);
    context.lineCap = 'round';
    const points = stops.map(stop=>{
      const rect = stop.querySelector('.path-token').getBoundingClientRect();
      return {x:rect.left-bounds.left+rect.width/2,y:rect.top-bounds.top+rect.height/2,mastered:stop.classList.contains('mastered')};
    });
    points.slice(1).forEach((point,i)=>{
      const from = points[i];
      const bend = (point.y-from.y)*0.67;
      context.beginPath();
      context.moveTo(from.x,from.y);
      context.bezierCurveTo(from.x,from.y+bend,point.x,point.y-bend,point.x,point.y);
      context.setLineDash([]);
      context.lineWidth = 12;
      context.strokeStyle = from.mastered ? '#b6d9d4' : '#dce4f5';
      context.stroke();
      context.setLineDash([3,9]);
      context.lineWidth = 3;
      context.strokeStyle = from.mastered ? '#467c7a' : '#9eafd1';
      context.stroke();
    });
  };
  draw();
  if (typeof ResizeObserver === 'function') {
    routeObserver = new ResizeObserver(draw);
    routeObserver.observe(field);
  }
}

function returnToPath(unit = unitNext()) {
  go('learn',unit.chapter);
  const stop = document.querySelector(`.path-stop .unit[data-value="${unit.id}"]`);
  if (!stop) return;
  stop.focus({preventScroll:true});
  const footer = $('bottom').getBoundingClientRect().height;
  if (stop.getBoundingClientRect().bottom > innerHeight - footer) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    stop.scrollIntoView({block:'center',behavior:reduce?'auto':'smooth'});
  }
}

function previewUnit(value) {
  const unit = course[value];
  const dialog = $('path-preview');
  if (!unit || !dialog || dialog.open) return;
  const best = state.best[unit.id];
  dialog.innerHTML = `<div class="path-preview-inner">
    ${iconButton('Close unit preview','close','close-path-preview','','plain preview-close')}
    <div class="path-preview-top">
      <div><p class="eyebrow">Unit ${unit.id+1} · ${esc(chapters[unit.chapter])}</p><h2 id="path-preview-title">${esc(unit.title)}</h2>
      <p>${unit.words.length} key phrases${best !== undefined ? ' · Best '+best+'%' : ''}</p></div>
      <div class="preview-art">${avatar(1,'scene wave')}</div>
    </div>
    <div class="path-preview-actions">${button('Study phrases','nav-unit',unit.id,'ghost')}${button(state.drafts[unit.id]?'Resume lesson':best>=75?'Replay lesson':'Start lesson','start',unit.id,'primary')}</div>
  </div>`;
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else go('unit',value);
}
const screens = {};
const needsPinyinIntro = () => !state.pinyinIntroDone && !state.placement && !Object.values(state.best).some(score=>score>=75);
function openPinyinIntro(value = '') {
  const fromPractice = value==='practice';
  pinyinLesson = {
    index:state.pinyinIntroDone ? 0 : state.pinyinIntroStep ?? 0,
    correct:false,
    fromPractice,
    unitId:value==='' || fromPractice ? null : Number(value),
  };
  go('pinyin');
  $('pinyin-title').focus({preventScroll:true});
}
function leavePinyinIntro() {
  if (pinyinLesson.unitId!==null) go('unit',pinyinLesson.unitId);
  else go(pinyinLesson.fromPractice?'practice':'learn');
}
screens.pinyin = () => {
  const {index,correct} = pinyinLesson;
  const step = pinyinIntro[index];
  const last = index===pinyinIntro.length-1;
  const model = ([word,reading,label]) => `<div class="pinyin-model"><div><ruby lang="zh">${esc(zh(word))}<rt lang="zh-Latn">${esc(reading)}</rt></ruby><small>${esc(label)}</small></div>${iconButton('Play '+reading,'volume_up','speak',word,'audio-btn')}</div>`;
  return `<section class="quiz study-lesson">
    <header class="quiz-header">${iconButton('Exit pinyin lesson','close','pinyin-exit','','plain')}${progress((index+1)/pinyinIntro.length*100)}
      <span class="question-count">${index+1}<span> / </span>${pinyinIntro.length}</span></header>
    <div class="quiz-body"><p class="eyebrow">Pinyin basics</p><h1 id="pinyin-title" tabindex="-1">${esc(step.title)}</h1>
      ${step.note ? `<p class="unit-goal">${esc(step.note)}</p>` : ''}
      ${step.examples ? `<div class="pinyin-models">${step.examples.map(model).join('')}${step.phrase ? model(step.phrase) : ''}</div>` : ''}
      ${step.sample ? button('Play audio','speak',step.sample,'ghost') : ''}
      ${step.tip ? `<details class="study-tip"><summary>${step.sample ? 'Show pitch hint' : 'Why does the tone change?'}</summary><p>${esc(step.tip)}</p></details>` : ''}
      ${step.choices ? `<div class="answer-list pinyin-answers" role="group" aria-label="Pinyin choices">${step.choices.map((choice,i)=>
        `<button type="button" class="answer ${correct && i===step.answer?'right':''}" data-action="pinyin-choose" data-value="${i}" ${correct?'disabled':''}><span lang="zh-Latn">${esc(choice)}</span></button>`).join('')}</div>
        <p id="pinyin-feedback" class="pinyin-feedback" role="status">${correct ? esc(step.explanation) : ''}</p>` : ''}
    </div><div class="quiz-dock"><div class="dock-inner">
      <button type="button" class="btn primary" id="pinyin-next" data-action="pinyin-next" ${step.choices && !correct?'disabled':''}>${last ? 'Finish pinyin basics' : 'Continue'}</button>
    </div></div></section>`;
};
screens.learn = () => {
  const next = unitNext();
  const chapter = chapterIndex ?? next.chapter;
  const units = course.filter(unit=>unit.chapter===chapter);
  const mastered = units.filter(unit=>state.best[unit.id]>=75).length;
  const allMastered = course.every(unit=>state.best[unit.id]>=75);
  const isCurrentChapter = chapter === next.chapter && !allMastered;
  const pending = recentDraft();
  const dueCount = dailyReview().length;
  const showPinyin = needsPinyinIntro() && chapter===0;
  const chapterAction = showPinyin ? button(state.pinyinIntroStep?'Resume pinyin':'Start pinyin','pinyin-intro','','light lead-btn') : allMastered ? button('Review phrases','nav','practice','light lead-btn') : isCurrentChapter ? button('Open unit','nav-unit',next.id,'light lead-btn') : button('Return to current unit','my-chapter','','light lead-btn');
  return `<section class="chapter-hero">
    <div class="chapter-copy"><p class="eyebrow">Chapter ${chapter+1} of ${chapters.length}</p><h1>${esc(chapters[chapter])}</h1><p>${showPinyin ? 'Up next · Pinyin basics' : isCurrentChapter ? 'Up next · '+esc(next.title) : mastered+' of '+units.length+' units mastered'}</p></div>
    ${chapterAction}
  </section>
  ${pending ? `<section class="resume-lesson" aria-label="Lesson in progress"><span class="resume-icon">${icon('play_arrow',true)}</span>
    <div><small>Lesson in progress</small><h2>${esc(course[pending.unitId].title)}</h2></div>
    ${button('Resume','start',pending.unitId,'primary')}</section>` : ''}
  ${dueCount ? `<button class="due-row" data-action="daily-review"><span>${icon('refresh',true)} Daily review</span><strong>${dueCount} due ${icon('chevron_right')}</strong></button>` : ''}
  <section class="chapter-map"><div class="map-heading"><div><h2>Lesson map</h2><p>${mastered}/${units.length} mastered</p></div><label class="chapter-select"><span class="sr-only">Select chapter</span><select id="chapter-picker">${chapters.map((name,i)=>`<option value="${i}" ${i===chapter?'selected':''}>${i+1}. ${esc(name)}</option>`).join('')}</select></label></div>
  <div id="path-field" class="path-field"><canvas id="path-track" aria-hidden="true"></canvas><ol class="path">${units.map((unit,index)=>unitStop(unit,allMastered ? null : next.id,index)).join('')}</ol></div>
  <dialog id="path-preview" class="path-preview" aria-labelledby="path-preview-title"></dialog></section>
  <section class="placement-row"><div><h3>Know some Mandarin?</h3><p>${course.length} units across ${chapters.length} chapters</p></div>${button('Placement quiz','placement','','ghost')}</section>`;
};
screens.unit = () => `<div class="unit-view">
  ${iconButton('Back to course','arrow_back','back-to-map','','plain back-btn')}
  <header class="subpage-title"><p class="eyebrow">Unit ${selected.id+1} · ${esc(chapters[selected.chapter])}</p><h1>${esc(selected.title)}</h1><p class="unit-goal">${esc(unitTeaching[selected.title].goal)}</p></header>
  <ol class="unit-plan" aria-label="Lesson order"><li>${icon('menu_book')} Learn the phrases</li><li>${icon('headphones')} Listen and build</li><li>${icon('record_voice_over')} Use it in context</li></ol>
  <section class="grammar-note">${icon('menu_book')}<div><h3>Pattern to notice</h3><p>${esc(zh(selected.grammar))}</p></div></section>
  <section class="key-phrases"><h2>Key phrases</h2>${selected.words.map(word => `<div class="word"><div><span class="han">${annotated(word)}</span><small>${esc(word.en[0])}</small></div><div class="word-actions">${spoken(word.zh)}${spoken(word.zh,true)}${iconButton('Save card','bookmark','save-card',word.id,'plain')}</div></div>`).join('')}</section>
  <div class="row unit-extras">${button('Legendary','legend',selected.id)}${button('Timed drill','timed',selected.id)}${state.drafts[selected.id] ? button('Restart lesson','restart-lesson',selected.id,'plain small') : ''}</div>
  <div class="unit-dock">${button(state.drafts[selected.id]?'Resume lesson':'Start lesson','start',selected.id,'primary')}</div></div>`;

function teach(unit, mode) {
  study = {unit,mode,index:0};
  go('study');
  checkpointLesson();
  $('study-title').focus({preventScroll:true});
}
screens.study = () => {
  const {unit,index,mode} = study;
  const guide = unitTeaching[unit.title];
  const word = unit.words[index];
  const finalPhrase = index===unit.words.length-1;
  const label = !finalPhrase ? 'Next phrase' : mode==='lesson' ? 'Start guided practice' : mode==='timed' ? 'Start timed drill' : 'Start Legendary';
  return `<section class="quiz study-lesson">
    <header class="quiz-header">${iconButton('Back to unit','arrow_back','study-exit','','plain')}${progress((index+1)/unit.words.length*100)}
      <span class="question-count">${index+1}<span> / </span>${unit.words.length}</span></header>
    <div class="quiz-body"><p class="eyebrow">Learn the phrases</p><h1 id="study-title" tabindex="-1">${esc(unit.title)}</h1><p class="unit-goal">${esc(guide.goal)}</p>
      <div class="study-model"><div class="study-character">${annotated(word)}</div><strong>${esc(word.en[0])}</strong>
        <div class="study-audio">${button('Play phrase','speak',word.zh,'primary')}${button('Play slowly','slow',word.zh,'ghost')}</div></div>
      <section class="study-note"><h2>How it works</h2><p>${esc(zh(guide.notes[index]))}</p></section>
      ${finalPhrase ? `<details class="study-tip"><summary>Pattern to notice</summary><p>${esc(zh(unit.grammar))}</p></details>` : ''}
    </div><div class="quiz-dock"><div class="dock-inner study-actions">${index ? iconButton('Previous phrase','arrow_back','study-previous','','ghost') : ''}${button(label,'study-next','','primary')}</div></div>
  </section>`;
};
const tile = (name, title, detail, action, value='', tone='blue') => `<button class="tile ${tone}" data-action="${action}" data-value="${esc(value)}"><span class="tile-icon">${icon(name,true)}</span><span><strong>${esc(title)}</strong><small>${esc(detail)}</small></span>${icon('chevron_right')}</button>`;
screens.practice = () => {
  const missed = Object.entries(state.errors).filter(([id, error]) => known(id) && hasStudied(known(id)) && error.count > 0).sort((a,b)=>b[1].count-a[1].count);
  const pending = recentDraft();
  const dueCount = dailyReview().length;
  const recommendation = missed.length ? 'Start with '+known(missed[0][0]).en[0]+' and the phrases you miss most.' :
    dueCount ? dueCount+' '+(dueCount===1?'phrase is':'phrases are')+' ready to review.' :
    pending ? course[pending.unitId].title : 'Finish a lesson to see which phrases need more review.';
  return `<header class="subpage-title"><h1>Practice</h1></header><section class="practice-lead"><div><h2>${missed.length?'Review your mistakes':dueCount?'Daily review':pending?'Continue your lesson':'Your next lesson'}</h2><p>${esc(recommendation)}</p>${missed.length ? button('Review mistakes','review','','primary') : dueCount ? button('Study due phrases','daily-review','','primary') : pending ? button('Resume lesson','start',pending.unitId,'primary') : button('Open unit','nav-unit',unitNext().id,'primary')}</div>${avatar(2)}</section>
  <section class="study-section"><h2>Review</h2><div class="tile-list">${tile('refresh','Daily review',dueCount+' phrases due','daily-review','','mint')}${tile('refresh','Mistakes',missed.length+' to revisit','review')}${tile('bookmark','Flashcards & Anki',due().length+' cards due','nav','flash','gold')}${tile('timer','Timed drill','90-second recall','timed',unitNext().id,'gold')}</div></section>
  <section class="study-section"><h2>Skills</h2><div class="tile-list">${tile('spellcheck','Pinyin basics','Read syllables and hear the tones','pinyin-intro','practice','blue')}${tile('headphones','Listening with captions','Hear and read phrases you’ve studied','listen','','mint')}
  ${tile('volume_up','Audio-only listening','Try phrases you’ve matched in guided listening','audio','','blue')}${tile('mic','Speaking','Check what your device hears','speaking','','mint')}${tile('graphic_eq','Tone lab','Distinguish the four tones','nav','tones','mint')}${tile('stylus','Handwriting','Practice stroke order','nav','writing','peach')}${tile('menu_book','Word match','Pair Mandarin and English','match','','peach')}</div></section>`;
};
screens.library = () => `<header class="subpage-title"><h1>Library</h1></header><section class="study-section"><h2>Short stories</h2><div class="tile-list story-list">${stories.map((s,i)=>tile('auto_stories',s[0],s[1],'nav-story',i,i%2?'gold':'blue')).join('')}</div></section><section class="study-section"><h2>Immersive dialogues</h2><div class="tile-list">${scenarios.map((s,i)=>tile('record_voice_over',s[0],'Listen, then respond','nav-scenario',i,'mint')).join('')}</div></section><section class="card"><h3>Culture notes</h3><p>In mainland China a <span lang="zh">${zh('斤')}</span> is 500 grams. At a market, <span lang="zh">${zh('多少钱一斤')}</span> asks the price per jin.</p><p>Before a meal, <span lang="zh">${zh('慢慢吃')}</span> is a friendly wish to enjoy the food and take your time.</p></section>`;
screens.story = () => {
  const [title, level, text, pinyin, translation, question, answers, terms] = stories[storyIndex];
  return `${button('‹ Library','nav','library')}<p class="eyebrow" style="margin-top:18px">${esc(level)}</p><h1>${esc(title)}</h1><section class="card reading-panel"><div class="han story-hanzi">${annotated({zh:text,py:pinyin})}</div><div class="row">${spoken(text)}${spoken(text,true)}</div><details><summary>English translation</summary><p>${esc(translation)}</p></details></section><section class="card"><h3>Words from the story</h3>${terms.split(';').map((term,i)=>{ const [ch,p,e] = term.split('~'); return `<div class="word"><span><b>${annotated({zh:ch,py:p})}</b> ${esc(e)}</span>${button('Save card','story-card',i)}</div>`; }).join('')}</section><section class="card"><h3>${esc(question)}</h3>${shuffle(answers).map(answer=>button(answer,'story-answer',answers.indexOf(answer),'ghost choice')).join('')}</section>`;
};
screens.scenario = () => {
  const [title,line,hint,answer,pinyin,english,reply,replyEnglish,linePinyin,replyPinyin] = scenarios[scenarioIndex];
  const correct = scenarioAnswer && (matches(scenarioAnswer,answer) || acceptsPinyin(scenarioAnswer,{py:pinyin}));
  return `${button('‹ Library','nav','library')}<h1 style="margin-top:16px">${esc(title)}</h1><section class="card"><div class="han">${annotated({zh:line,py:linePinyin})}</div><p>${esc(hint)}</p>${spoken(line)} ${spoken(line,true)}</section><section class="card"><h3>Reply in Mandarin</h3><p>${esc(english)}</p><form id="scenario-form" class="chat-form"><input class="entry" name="answer" aria-label="Mandarin reply" placeholder="Hanzi or pinyin" required autocomplete="off" data-pinyin-input autocapitalize="none">${iconButton('Dictate Mandarin','mic','dictate','scenario-form','ghost')}<button class="btn" type="submit">Check</button></form>${pinyinKeyboard()}<details><summary>Show a model reply</summary><p>${annotated({zh:answer,py:pinyin})}</p></details>${scenarioAnswer ? `<div class="feedback ${correct?'':'retry'}">${correct ? annotated({zh:reply,py:replyPinyin})+' · '+esc(replyEnglish) : 'Model reply: '+annotated({zh:answer,py:pinyin})}</div>` : ''}</section>`;
};
screens.tones = () => {
  const [char] = tones[toneIndex];
  return `${button('‹ Practice','nav','practice')}<h1 style="margin-top:16px">Tone lab</h1><section class="card tone-panel"><h3>Which tone do you hear?</h3><div class="row">${spoken(char)}${spoken(char,true)}</div>${tones.map((t,i)=>button(t[2],'tone-check',i,'ghost choice')).join('')}${toneAnswer ? `<div class="feedback">${esc(toneAnswer)}</div>${button('Next tone','tone-next')}` : ''}</section><section class="card"><h3>Hear all four</h3>${tones.map(([h,p,n])=>`<div class="word"><span><b>${annotated({zh:h,py:p})}</b><small>${esc(n)}</small></span>${spoken(h)}</div>`).join('')}</section>`;
};
screens.writing = () => `${button('‹ Practice','nav','practice')}<h1 style="margin-top:16px">Handwriting</h1><section class="card trace"><h3>Trace ${esc(zh(writing[writingIndex]))}</h3><p class="muted">Follow the stroke prompts to trace the character.</p><div id="writing" aria-label="Character tracing area"></div><p id="writing-status" role="status" class="muted"></p><div class="row">${button('Show strokes','trace-demo')}${button('Try again','trace-try')}${button('Next','trace-next')}</div></section>`;
function mountTrace() {
  const character = zh(writing[writingIndex]);
  if (typeof HanziWriter === 'undefined' || typeof strokeData === 'undefined' || !strokeData[character]) {
    $('writing-status').textContent = 'Stroke data unavailable for this character.';
    return;
  }
  traceWriter = HanziWriter.create('writing', character, {width:200,height:200,padding:14,strokeColor:'#244dc8',highlightColor:'#bc491f',showCharacter:false,charDataLoader: (char, load) => load(strokeData[char])});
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
}
function addCard(id) {
  if (!state.cards[id]) { schedule(id,0); save(); }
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
  return `${button('‹ Practice','nav','practice')}<h1 style="margin-top:16px">Flashcards & Anki</h1><p class="muted">${due().length} due · ${savedCount} saved</p><section class="flashcard"><div class="flash-top">${icon('bookmark',true)}${spoken(item.zh)}</div><h2>${annotated(item)}</h2>${revealed ? `<p>${esc(item.en[0])}</p><div class="row">${button('Again','rate','0')}${button('Hard','rate','1')}${button('Good','rate','2','primary')}</div>` : button('Reveal','reveal','','primary')}${button('Next card','flash-next','','plain')}</section><section class="card"><h3>Export to Anki</h3><p>Import the tab-separated deck into Anki with Hanzi on the front and pinyin plus English on the back.</p><div class="row">${button('Export saved cards','export','saved','')}${button('Export full course','export','all')}</div></section>`;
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
function questionOptions(word, type, pool) {
  const value = item => ['match','use'].includes(type) ? zh(item.zh) : item.en[0];
  const choices = new Map([[value(word),word]]);
  for (const item of shuffle(pool)) {
    if (!choices.has(value(item))) choices.set(value(item),item);
    if (choices.size===4) break;
  }
  return shuffle([...choices.values()]);
}
function createQuestion(word, type, pool, situation) {
  if (useWordChoices(type,word)) type = 'match';
  if (type==='build') {
    const characters = [...word.zh];
    const groups = readingGroups[word.id];
    if (groups?.length > 1) {
      const readings = word.py.split(/\s+/);
      let offset = 0;
      const tiles = groups.map((length,index)=>{
        const part = {zh:characters.slice(offset,offset+length).join(''),py:readings[index],offset,length};
        offset += length;
        return part;
      });
      const original = [...tiles];
      const shuffled = shuffle(tiles);
      if (shuffled.every((part,i)=>part.zh===original[i].zh)) shuffled.push(shuffled.shift());
      return {word,type,options:[],choices:[],pool,tiles:shuffled,assembled:[]};
    }
    type = 'match';
  }
  const choices = ['read','listen','match','use'].includes(type) ? questionOptions(word,type,pool) : [];
  const options = choices.map(item=>['match','use'].includes(type) ? zh(item.zh) : item.en[0]);
  return {word,type,options,choices,pool,situation};
}
function start(mode, unitId, taught = false) {
  const unit = course[unitId] || unitNext();
  if (!taught && mode==='lesson' && state.drafts[unit.id]) { resumeLesson(state.drafts[unit.id]); return; }
  if (!taught && mode==='lesson' && unit.chapter===0 && needsPinyinIntro()) { openPinyinIntro(String(unit.id)); return; }
  if (!taught && (mode==='lesson' || (['legend','timed'].includes(mode) && unit.words.some(word=>!hasStudied(word))))) {
    teach(unit,mode);
    return;
  }
  const studied = allWords.filter(hasStudied);
  const mistakes = Object.entries(state.errors)
    .filter(([id,error])=>known(id) && hasStudied(known(id)) && error.count>0)
    .sort((a,b)=>b[1].count-a[1].count).map(([id])=>known(id));
  const distinct = items => [...new Map(items.map(word=>[word.id,word])).values()];
  let items;
  if (mode==='daily') {
    items = dailyReview().slice(0,8);
    if (!items.length) {toast('You’ve reviewed all phrases due today.');return;}
  } else if (mode==='review') {
    items = distinct([...mistakes,...due().map(known).filter(hasStudied)]).slice(0,8);
    if (!items.length) {toast('Your mistake queue is clear.');return;}
  } else if (mode==='placement') {
    items = chapters.map((_,index)=>course.find(u=>u.chapter===index).words[1]);
  } else if (mode==='audio') {
    items = shuffle(studied.filter(word=>state.assisted[word.id])).slice(0,7);
    if (!items.length) {toast('Complete a guided listening question before trying audio-only.');return;}
  } else if (['listen','speaking','match'].includes(mode)) {
    items = distinct([...mistakes,...shuffle(studied)]).slice(0,7);
    if (!items.length) {start('lesson',unit.id);return;}
  } else {
    const practice = shuffle(unit.words);
    const buildable = practice.findIndex(word=>readingGroups[word.id]?.length>1);
    if (mode==='lesson' && buildable>0) [practice[0],practice[buildable]] = [practice[buildable],practice[0]];
    items = [...unit.words,...practice];
  }

  const previous = mistakes.filter(word=>Number(word.id.split(':')[0])<unit.id).slice(0,2);
  const modes = {
    listen:['listen'],audio:['listen'],speaking:['speak'],match:['match'],timed:['recall','listen','read'],
    legend:['recall','speak','translate'],daily:['read','listen','recall'],review:['read','listen','recall'],placement:['translate'],
    lesson:unit.chapter===0
      ? ['listen','listen','listen','build','read','match']
      : ['listen','listen','listen','build','recall','read'],
  };
  const types = modes[mode];
  const unitBased = ['lesson','legend','timed'].includes(mode);
  const pool = unitBased ? unit.words : distinct([...items,...studied]);
  const questions = items.map((word,i)=>createQuestion(word,types[i%types.length],pool));
  if (mode==='lesson') {
    const situation = unitSituations[unit.title];
    questions.push(createQuestion(unit.words[situation.index],'use',unit.words,situation));
    for (const word of previous) {
      const pastUnit = course[Number(word.id.split(':')[0])];
      questions.push(createQuestion(word,'listen',pastUnit.words.filter(hasStudied)));
    }
  }
  quiz = {mode,unit,questions,index:0,correct:0,scored:0,expires:mode==='timed'?Date.now()+90000:0,responses:[],showCaption:mode!=='audio',firstPassCount:questions.length,misses:[],recovered:0};
  page = 'quiz'; feedback = null; pickedAnswer = undefined; draftAnswer = '';
  checkpointLesson();
  window.scrollTo(0,0); render();
  $('question-title').focus({preventScroll:true});
  if (quiz.expires) timer = setInterval(() => {
    if (!quiz) { clearInterval(timer); return; }
    const remaining = Math.max(0, Math.ceil((quiz.expires-Date.now())/1000));
    if ($('countdown')) $('countdown').textContent = remaining+'s';
    if (remaining === 0) complete();
  },250);
}
const questionLabels = {read:'Choose the English meaning',listen:'Listen and choose the meaning',match:'Match the English to Mandarin',recall:'Type Hanzi or pinyin',translate:'Translate into English',speak:'Say the Mandarin phrase',use:'What would you say?',build:'Build the Mandarin phrase'};
function stems(q) {
  if (q.type==='use') {
    const {title,instruction,prompt} = q.situation;
    return `<section class="situation-prompt"><h2>${esc(title)}</h2><p>${esc(instruction)}</p>
      <div class="situation-line"><div><span class="situation-hanzi">${annotated(prompt)}</span><small>${esc(prompt.en)}</small></div>${spoken(prompt.zh)}</div></section>`;
  }
  if (q.type==='listen') {
    return `<div class="prompt listening listening-captioned">
      <div class="listening-text" id="listening-caption" ${!quiz.showCaption && !feedback ? 'hidden' : ''}>${annotated(q.word)}</div>
      <div class="listening-controls">${button('Play audio','speak',q.word.zh,'audio-btn audio-normal')}${button('Play slowly','slow',q.word.zh,'audio-btn audio-slow')}</div>
      ${quiz.mode==='audio' && !feedback ? `<button type="button" class="btn ghost small" data-action="caption-toggle" aria-controls="listening-caption" aria-expanded="${quiz.showCaption}">${quiz.showCaption?'Hide caption':'Show caption'}</button>` : ''}</div>`;
  }
  if (['recall','match','speak','build'].includes(q.type)) return `<div class="prompt phrase">${esc(q.word.en[0])}</div>`;
  const phrase = quiz.mode==='legend' || quiz.mode==='placement' ? `<span lang="zh">${esc(zh(q.word.zh))}</span>` : annotated(q.word);
  return `<div class="prompt character-prompt"><div class="phrase hanzi-prompt">${phrase}</div>${spoken(q.word.zh)}</div>`;
}
function questionChoices(q) {
  const expected = ['match','use'].includes(q.type) ? zh(q.word.zh) : q.word.en[0];
  return `<div class="answer-list" role="group" aria-label="Answer choices">${q.options.map((choice,i)=>{
    const chosen = feedback ? feedback.value === choice : pickedAnswer === i;
    const right = feedback && choice === expected;
    const wrong = feedback && chosen && !right;
    return `<button type="button" class="answer ${chosen ? 'chosen' : ''} ${right ? 'right' : ''} ${wrong ? 'wrong' : ''}" data-action="choose" data-value="${i}" aria-pressed="${chosen}" ${feedback?'disabled':''}>
      <span class="answer-letter">${right ? icon('check') : wrong ? icon('close') : 'ABCD'[i]}</span><span>${['match','use'].includes(q.type)?annotated(q.choices[i]):esc(choice)}</span></button>`;
  }).join('')}</div>`;
}
function sentenceBuilder(q) {
  const display = [...zh(q.word.zh)];
  const tile = (part,index,remove) => `<button type="button" class="builder-tile" data-action="${remove?'remove-piece':'add-piece'}" data-value="${index}"
    aria-label="${remove?'Remove':'Add'} ${esc(display.slice(part.offset,part.offset+part.length).join(''))}" ${feedback?'disabled':''}>${annotated({...part,display:display.slice(part.offset,part.offset+part.length).join('')})}</button>`;
  const placed = q.assembled.map(index=>tile(q.tiles[index],index,true)).join('');
  const remaining = q.tiles.map((part,index)=>q.assembled.includes(index)?'':tile(part,index,false)).join('');
  return `<div class="builder" id="builder"><p class="builder-title">Your phrase</p>
    <div class="builder-tray" aria-label="Your phrase">${placed || '<span class="muted">Tap the pieces in order.</span>'}</div>
    <div class="builder-options" aria-label="Available pieces">${remaining}</div></div>`;
}
screens.quiz = () => {
  const q = quiz.questions[quiz.index];
  const questionType = {read:'Reading',listen:'Listening',match:'Word match',recall:'Recall',translate:'Translation',speak:'Speaking',use:'In conversation',build:'Sentence building'}[q.type];
  const retry = quiz.index>=quiz.firstPassCount;
  const stageStart = retry ? quiz.firstPassCount : 0;
  const stageCount = retry ? quiz.questions.length-stageStart : quiz.firstPassCount;
  const learning = ['lesson','placement','legend','timed'].includes(quiz.mode);
  const explanation = phraseNote(q.word);
  let input = '';
  if (q.type==='build') input = sentenceBuilder(q);
  else if (q.options.length) input = questionChoices(q);
  else if (q.type === 'speak' && !feedback) input = `<div class="speaking-input">${iconButton('Start microphone','mic','speech-question','','primary')}<div><strong>Tap the microphone to speak</strong><small>We check the words your device recognizes.</small></div></div>`;
  else if (!feedback) {
    const recall = q.type==='recall';
    input = `<form id="quiz-form"><label class="sr-only" for="quiz-input">Your answer</label><input id="quiz-input" class="entry answer-input" name="answer" placeholder="${recall?'Hanzi or pinyin':'Type your answer'}" required autocomplete="off" value="${esc(draftAnswer)}" ${recall?'data-pinyin-input autocapitalize="none"':''}></form>
      ${recall ? `<details class="study-tip"><summary>How to type pinyin</summary><p>For <span lang="zh">你好</span>, you can submit <b lang="zh-Latn">ni hao</b>, <b lang="zh-Latn">ni3 hao3</b>, or <b lang="zh-Latn">nǐ hǎo</b>. To add a mark, open the pinyin keyboard, type a syllable, and tap its tone key.</p></details>${pinyinKeyboard()}` : ''}
      ${recall && quiz.mode!=='legend' ? button('Use word choices','word-choices','','plain small') : ''}`;
  }
  else if (!feedback.skipped) input = `<p class="submitted-answer">${icon(feedback.correct?'check':'close')}<span>${esc(feedback.value)}</span></p>`;
  let dock;
  if (feedback) {
    dock = `<div class="answer-feedback"><span class="feedback-icon">${icon(feedback.correct?'check':'flag',true)}</span><div>
      <h2 id="feedback-title" tabindex="-1">${feedback.skipped?'Answer revealed':feedback.correct?'Correct':'Keep practicing'}</h2>
      <p><b>${annotated(q.word)}</b> · ${esc(q.word.en[0])}</p>
      ${(!feedback.correct || q.type==='use') && explanation ? `<small>${esc(zh(explanation))}</small>` : ''}</div>${iconButton('Report this exercise','flag','report','','plain report-btn')}</div>${button('Continue','advance','','primary')}`;
  } else if (q.type === 'speak') {
    dock = button('Skip microphone','skip','','ghost');
  } else if (q.type==='build') {
    dock = `<button type="button" id="check-choice" class="btn primary" data-action="check-built" ${q.assembled.length===q.tiles.length?'':'disabled'}>Check answer</button>`;
  } else if (q.options.length) {
    dock = `<button type="button" id="check-choice" class="btn primary" data-action="check-choice" ${pickedAnswer===undefined?'disabled':''}>Check answer</button>`;
  } else {
    dock = '<button type="submit" form="quiz-form" class="btn primary">Check answer</button>';
  }
  return `<section class="quiz">
    <header class="quiz-header">${iconButton('Exit lesson','close','nav',learning?'learn':'practice','plain')}${progress((quiz.index-stageStart+(feedback?1:0))/stageCount*100)}
      <span class="question-count">${quiz.index-stageStart+1}<span> / </span>${stageCount}</span>
      ${quiz.expires ? '<strong id="countdown">'+Math.max(0,Math.ceil((quiz.expires-Date.now())/1000))+'s</strong>' : ''}</header>
    <div class="quiz-body"><p class="eyebrow">${retry ? 'Try it again · '+questionType : quiz.mode==='audio' ? 'Audio-only listening' : questionType}</p><h1 id="question-title" tabindex="-1">${questionLabels[q.type]}</h1>${stems(q)}${input}</div>
    <div class="quiz-dock ${feedback ? feedback.correct?'success':'retry' : ''}"><div class="dock-inner">${dock}</div></div></section>`;
};
function record(value, skipped = false) {
  if (!quiz || feedback) return;
  const q = quiz.questions[quiz.index];
  const correct = !skipped && (['read','listen','translate'].includes(q.type)
    ? q.word.en.some(answer=>english(value)===english(answer))
    : matches(value,q.word.zh) || (q.type==='recall' && acceptsPinyin(value,q.word)));
  feedback = {value,correct,skipped};
  const retry = quiz.index>=quiz.firstPassCount;
  if (!retry) {
    quiz.responses.push(correct);
    if (!skipped) quiz.scored++;
    if (correct) quiz.correct++;
    if (!correct && !skipped && quiz.mode==='lesson') {
      if (!quiz.misses.some(miss=>miss.word.id===q.word.id)) quiz.misses.push(q);
    }
  } else if (correct) {
    quiz.recovered++;
  }
  if (!skipped) {
    if (correct && q.type==='listen' && quiz.mode!=='audio' && hasStudied(q.word)) state.assisted[q.word.id] = true;
    if (quiz.mode !== 'placement') {
      const previous = state.errors[q.word.id] || {count:0, modes:{}};
      const modes = {...previous.modes};
      modes[q.type] = Math.max(0,(modes[q.type] || 0) + (correct ? -1 : 1));
      state.errors[q.word.id] = {count:Object.values(modes).reduce((a,b)=>a+b,0),modes};
      if (!correct || !state.cards[q.word.id]) schedule(q.word.id,correct ? 1 : 0);
      else if (['daily','review'].includes(quiz.mode) && state.cards[q.word.id].due<=today()) schedule(q.word.id,2);
    }
  }
  checkpointLesson();
  if (!skipped) playCue(correct?'correct':'retry');
  render();
  $('feedback-title')?.focus({preventScroll:true});
}
function movePiece(value, remove) {
  const question = quiz.questions[quiz.index];
  const index = Number(value);
  if (feedback || question.type!=='build' || !question.tiles[index]) return;
  const position = question.assembled.indexOf(index);
  if (remove && position>=0) question.assembled.splice(position,1);
  else if (!remove && position<0) question.assembled.push(index);
  checkpointLesson();
  $('builder').outerHTML = sentenceBuilder(question);
  $('check-choice').disabled = question.assembled.length!==question.tiles.length;
  const next = document.querySelector(`.builder button[data-action="${remove?'add-piece':'remove-piece'}"][data-value="${index}"]`);
  next?.focus({preventScroll:true});
}
function advanceQuestion() {
  const next = quiz.index+1;
  if (next===quiz.firstPassCount && quiz.mode==='lesson' && quiz.misses.length) {
    quiz.questions.push(...quiz.misses.slice(0,3).map(q=>createQuestion(q.word,q.type,q.pool,q.situation)));
  }
  if (next>=quiz.questions.length) { complete(); return; }
  quiz.index = next;
  quiz.showCaption = quiz.mode!=='audio';
  feedback = null;
  pickedAnswer = undefined;
  draftAnswer = '';
  checkpointLesson();
  window.scrollTo(0,0);
  render();
  $('question-title').focus({preventScroll:true});
}
function complete() {
  clearInterval(timer);
  const data = quiz;
  if (!data) return;
  const attempts = data.mode === 'timed' ? data.questions.length : data.scored;
  const score = attempts ? Math.round(data.correct/attempts*100) : 0;
  const xp = attempts ? data.correct*4 : 0;
  if (data.mode === 'lesson') {
    state.best[data.unit.id] = Math.max(score,state.best[data.unit.id] || 0);
    delete state.drafts[data.unit.id];
  }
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
  if (data.mode==='lesson') playCue('complete');
  go('result');
  $('result-title').focus({preventScroll:true});
}
function nextAfterResult(completed) {
  const next = unitNext();
  return completed.score>=75 && next.id!==completed.data.unit.id ? next : null;
}
function continueResult(_value,control) {
  if (page!=='result' || control.disabled) return;
  const completed = result;
  const next = nextAfterResult(completed);
  const proceed = () => {
    if (page!=='result' || result!==completed) return;
    if (next) start('lesson',next.id);
    else if (completed.score<75) go('unit',completed.data.unit.id);
    else returnToPath();
  };
  playCue('continue');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { proceed(); return; }
  control.disabled = true;
  control.closest('.lesson-result').classList.add('leaving');
  setTimeout(proceed,325);
}
screens.result = () => {
  const {data,score,xp,placement} = result;
  const lesson = data.mode==='lesson';
  const title = data.mode==='placement' ? 'Placement complete' : lesson ? 'Lesson complete' : 'Practice complete';
  const showUnit = ['lesson','legend','timed'].includes(data.mode);
  const retries = data.questions.length-data.firstPassCount;
  const next = lesson ? nextAfterResult(result) : null;
  const destination = next ? 'Next: '+next.title : score<75 ? 'Review this unit' : 'Back to the course';
  return `<section class="lesson-result">
    <div class="result-art">${icon(score>=75?'trophy':'star',true)}${score>=75 ? avatar(7,'scene celebrate') : avatar(3)}
      <span class="continue-sparks" aria-hidden="true"><i></i><i></i><i></i><i></i></span></div>
    <h1 id="result-title" tabindex="-1">${title}</h1>${placement ? `<p>Start with ${esc(placement.title)} in ${esc(chapters[placement.chapter])}.</p>` : showUnit ? `<p>${esc(data.unit.title)}</p>` : ''}
    <div class="result-stats"><div><strong>${score}%</strong><small>${retries ? 'First-pass accuracy' : 'Accuracy'}</small></div><div><strong>${xp}</strong><small>XP earned</small></div><div><strong>${esc(grade(score))}</strong><small>Grade</small></div></div>
    ${retries ? `<div class="retry-summary"><strong>${data.recovered} of ${retries} recovered</strong><p>${data.recovered===retries?'You got the missed phrases on the second try.':'Phrases that still need practice are in your mistake queue.'}</p></div>` : ''}
    <div class="result-actions">${lesson ? button('Continue','continue-result','','primary') : button('Course','resume-path','','primary')}
    ${button(lesson?'Course':'Practice hub',lesson?'resume-path':'nav',lesson?'':'practice','ghost')}</div>
    ${lesson ? `<p class="continue-destination">${esc(destination)}</p>` : ''}</section>`;
};
screens.progress = () => {
  const completed = Object.values(state.best).filter(p=>p>=75).length;
  const average = Object.values(state.best).length ? Math.round(Object.values(state.best).reduce((a,b)=>a+b,0)/Object.values(state.best).length) : null;
  const canRepair = state.days.includes(today(-2)) && !state.days.includes(today(-1)) && state.repair !== today().slice(0,7);
  const dayLabel = new Intl.DateTimeFormat('en', {weekday:'short',timeZone:'UTC'});
  const week = Array.from({length:7},(_,i)=>today(i-6));
  return `<header class="subpage-title"><h1>Your progress</h1></header>
  <section class="streak-panel"><div class="streak-heading"><span class="streak-icon">${icon('local_fire_department',true)}</span><div><h2>${streak()}-day streak</h2><p>Activity over the last 7 days</p></div></div>
  <ol class="streak-week">${week.map(day=>`<li><span>${dayLabel.format(new Date(day))}</span><span class="day-mark ${state.days.includes(day)?'done':''} ${day===today()?'today':''}" aria-label="${state.days.includes(day)?'Studied':'No activity'}">${state.days.includes(day)?icon('check'):'·'}</span></li>`).join('')}</ol>
  ${canRepair ? button('Repair yesterday','repair') : ''}</section>
  <section class="gradegrid"><div><strong>${completed}/${course.length}</strong>Mastered</div><div><strong>${average===null?'—':average+'%'}</strong>Average best</div><div><strong>${Object.keys(state.medals).length}</strong>Legendary</div></section>
  <section class="study-section"><h2>Study preferences</h2><div class="preferences"><label>Show pinyin<input type="checkbox" id="pinyin" ${state.pinyin?'checked':''}></label><label>Traditional characters<input type="checkbox" id="traditional" ${state.traditional?'checked':''}></label><label>Sound effects<input type="checkbox" id="sounds" ${state.sounds?'checked':''}></label></div></section>
  ${window.Garden?.versionName ? `<section class="study-section updates-section"><div><h2>App updates</h2><p class="muted">Installed version ${esc(Garden.versionName())}</p></div>${button('Check for updates','check-update','','ghost')}</section>` : ''}
  <section class="study-section"><h2>Unit grades</h2>${Object.keys(state.best).length ? `<table class="table"><thead><tr><th>Unit</th><th>Best</th><th>Grade</th></tr></thead><tbody>${Object.entries(state.best).map(([id,score])=>`<tr><td>${esc(course[id].title)}</td><td>${score}%</td><td>${grade(score)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Complete a lesson to see its grade here.</p>'}</section>`;
};
screens.rebecca = () => {
  const opening = '你好！ What would you like to practice today?';
  return `<header class="tutor-head">
    <div><p class="eyebrow">AI Mandarin tutor</p><h1>Rebecca</h1><p>${state.endpoint ? 'Practice a conversation or review a mistake.' : 'Set up your tutor connection to start a conversation.'}</p></div>
    ${avatar(voiceTalking ? 0 : busy ? 2 : 0, voiceTalking ? 'conversation' : 'reaction')}</header>
  <details class="connection-panel" id="connection"><summary>Tutor connection</summary><form id="connection-form"><p><label>Server URL<input class="entry" name="endpoint" type="url" placeholder="https://your-tutor.example" value="${esc(state.endpoint)}"></label></p><p><label>App access code<input class="entry" type="password" name="access" value="${esc(state.access)}" autocomplete="off"></label></p><button class="btn primary">Save connection</button></form></details>
  <div class="tutor-prompts" aria-label="Conversation starters">${button('Start a roleplay','prompt','Roleplay a short Mandarin conversation with me. You choose a realistic situation.')}${button('Review my mistakes','prompt','Teach me a short exercise based on my latest mistakes.')}${button('Advanced conversation','prompt','Use mainly Mandarin and help me develop fluent, nuanced answers on a concrete topic.')}${button(voiceMode ? 'End voice practice' : 'Voice practice','voice-toggle')}${voiceMode ? button('Speak a turn','voice-turn','','primary') : ''}</div>
  <section class="chatlog" aria-live="polite"><div class="bubble">${esc(opening)}</div>${conversation.map(msg=>`<div class="bubble ${msg.role==='user'?'user':''}">${esc(msg.content)}${msg.role==='assistant'? `<div class="bubble-tools">${spoken(msg.content)}</div>` : ''}</div>`).join('')}${busy?'<div class="bubble pending">Rebecca is thinking…</div>':''}</section>
  <form id="chat-form" class="chat-form"><input class="entry" name="message" aria-label="Message Rebecca" required maxlength="1200" placeholder="Write to Rebecca" data-pinyin-input autocapitalize="none">${iconButton('Dictate Mandarin','mic','dictate','chat-form','ghost')}<button class="btn primary" ${busy?'disabled':''}>Send</button></form>${pinyinKeyboard()}`;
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
  document.body.dataset.page = page;
  routeObserver?.disconnect();
  routeObserver = null;
  traceWriter?.cancelQuiz();
  traceWriter = null;
  nav();
  $('screen').innerHTML = screens[page]();
  if (page === 'writing') mountTrace();
  if (page === 'learn') mountPath();
  presentUpdate();
}
const actions = {
  'check-update':()=>checkForUpdate(true),
  'decline-update':declineUpdate,
  'accept-update':acceptUpdate,
  nav:value=>go(value),
  'nav-unit':value=>go('unit',value),
  'path-unit':previewUnit,
  'resume-path':()=>returnToPath(),
  'continue-result':continueResult,
  'close-path-preview':()=>$('path-preview')?.close(),
  'nav-story':value=>go('story',value),
  'nav-scenario':value=>go('scenario',value),
  start:value=>start('lesson',value),
  'restart-lesson':value=>{delete state.drafts[value]; start('lesson',value);},
  legend:value=>start('legend',value), timed:value=>start('timed',value),
  placement:()=>start('placement'), review:()=>start('review'), 'daily-review':()=>start('daily'), listen:()=>start('listen'), audio:()=>start('audio'), speaking:()=>start('speaking'), match:()=>start('match'),
  speak:value=>speak(value,false), slow:value=>speak(value,true),
  'caption-toggle':(_value,control)=>{
    quiz.showCaption = !quiz.showCaption;
    $('listening-caption').hidden = !quiz.showCaption;
    control.textContent = quiz.showCaption ? 'Hide caption' : 'Show caption';
    control.setAttribute('aria-expanded',quiz.showCaption);
  },
  'pinyin-toggle':togglePinyin,
  'pinyin-intro':openPinyinIntro,
  'pinyin-exit':leavePinyinIntro,
  'pinyin-choose':(value,control)=>{
    if (pinyinLesson.correct) return;
    const step = pinyinIntro[pinyinLesson.index];
    pinyinLesson.correct = Number(value)===step.answer;
    playCue(pinyinLesson.correct?'correct':'retry');
    if (!pinyinLesson.correct) {
      $('pinyin-feedback').textContent = 'Try another answer. '+(step.tip || 'Look at the tone mark.');
      return;
    }
    control.classList.add('right');
    document.querySelectorAll('.pinyin-answers button').forEach(choice=>choice.disabled=true);
    $('pinyin-feedback').textContent = step.explanation;
    $('pinyin-next').disabled = false;
    $('pinyin-next').focus({preventScroll:true});
  },
  'pinyin-next':()=>{
    const {index,correct,unitId,fromPractice} = pinyinLesson;
    if (pinyinIntro[index].choices && !correct) return;
    if (index===pinyinIntro.length-1) {
      state.pinyinIntroDone = true;
      delete state.pinyinIntroStep;
      save();
      if (unitId!==null) start('lesson',unitId);
      else if (fromPractice) go('practice');
      else go('unit',0);
      return;
    }
    pinyinLesson.index++;
    pinyinLesson.correct = false;
    if (!state.pinyinIntroDone) {
      state.pinyinIntroStep = pinyinLesson.index;
      save();
    }
    window.scrollTo(0,0);
    render();
    $('pinyin-title').focus({preventScroll:true});
  },
  'pinyin-key':editPinyin,
  'pinyin-candidate':editPinyin,
  'word-choices':()=>{
    const q = quiz.questions[quiz.index];
    quiz.questions[quiz.index] = createQuestion(q.word,'match',q.pool);
    draftAnswer = '';
    checkpointLesson();
    render();
    $('question-title').focus({preventScroll:true});
  },
  'study-exit':()=>go('unit',study.unit.id),
  'study-previous':()=>{study.index--;checkpointLesson();window.scrollTo(0,0);render();$('study-title').focus({preventScroll:true});},
  'study-next':()=>{
    const {unit,mode,index} = study;
    state.seen[unit.words[index].id] = true;
    if (index===unit.words.length-1) {start(mode,unit.id,true);return;}
    study.index++;
    checkpointLesson();
    window.scrollTo(0,0);
    render();
    $('study-title').focus({preventScroll:true});
  },
  'my-chapter':()=>go('learn'),
  'back-to-map':()=>returnToPath(selected),
  choose:value=>{
    if (feedback) return;
    pickedAnswer = Number(value);
    checkpointLesson();
    document.querySelectorAll('.answer').forEach(answer=>{
      const chosen = answer.dataset.value===value;
      answer.classList.toggle('chosen', chosen);
      answer.setAttribute('aria-pressed', chosen);
    });
    $('check-choice').disabled = false;
  },
  'add-piece':value=>movePiece(value,false),
  'remove-piece':value=>movePiece(value,true),
  'check-built':()=>{
    const question = quiz.questions[quiz.index];
    if (question.assembled.length===question.tiles.length) {
      record(question.assembled.map(index=>question.tiles[index].zh).join(''));
    }
  },
  'check-choice':()=>{
    if (pickedAnswer !== undefined) record(quiz.questions[quiz.index].options[pickedAnswer]);
  },
  skip:()=>record('',true),
  advance:advanceQuestion,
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
    save();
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
  if (event.target.id==='path-preview') event.target.close();
  const control = event.target.closest('[data-action]');
  if (control) actions[control.dataset.action]?.(control.dataset.value,control);
});
document.addEventListener('input',event=>{
  if (event.target.hasAttribute('data-pinyin-input')) refreshCandidates(event.target);
  if (event.target.id==='quiz-input') {
    draftAnswer = event.target.value;
    if (quiz?.mode==='lesson') checkpointLesson();
  }
});
document.addEventListener('change', event => {
  if (event.target.id==='chapter-picker') {
    chapterIndex = Number(event.target.value);
    render();
    $('chapter-picker').focus({preventScroll:true});
  }
  if (['pinyin','traditional','sounds'].includes(event.target.id)) {
    state[event.target.id]=event.target.checked;
    save();
    if (event.target.id==='sounds' && event.target.checked) playCue('correct');
  }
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
  if ($('update-dialog').open) {declineUpdate();return true;}
  const preview = $('path-preview');
  if (preview?.open) {
    preview.close();
    return true;
  }
  if (page==='learn') return false;
  if (page==='unit') returnToPath(selected);
  else if (page==='study') go('unit',study.unit.id);
  else if (page==='pinyin') leavePinyinIntro();
  else if (page==='quiz') go(['lesson','placement','legend','timed'].includes(quiz.mode)?'learn':'practice');
  else go(activeNav[page] || 'learn');
  return true;
};
render();
