/* global BANK, study */
const $ = (id) => document.getElementById(id);
const WRONG_KEY = 'jgb_quiz_wrong_v1';
const SETTINGS_KEY = 'jgb_quiz_settings_v1';

let wrongBook = loadWrongBook();
let settings = loadSettings();
let state = null;
let bankPage = 1;
const names = {practice:'刷题模式',learn:'背题模式',exam:'模拟考试'};
const plan = [['单选',30],['多选',5],['判断',30]];
let homeMode='practice';
const favorites=savedIds(readStore('jgb_fav_v1',[]));
const drafts = new Map();
const EXAM_MS = 60 * 60 * 1000;
let examTick = null;

// 正在答题时保存截止时刻，只有主动保存退出才改存剩余时长。
// 旧版未限时的试卷首次继续时获得完整的 60 分钟。
function examRemaining(attempt, now = Date.now()) {
  const ms = Number.isFinite(attempt.deadline) ? attempt.deadline - now :
    Number.isFinite(attempt.remainingMs) ? attempt.remainingMs : EXAM_MS;
  return Math.max(0, Math.min(EXAM_MS, ms));
}
function formatDuration(ms) {
  const seconds = Math.ceil(ms / 1000);
  const pad = n => String(n).padStart(2, '0');
  return pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60);
}
function stopExamClock() {
  clearTimeout(examTick);
  examTick = null;
  if ($('examDialog').open) $('examDialog').close();
}
function examExpired() {
  if (state?.mode !== 'exam') return false;
  if (state.finished) return true;
  if (examRemaining(state) > 0) return false;
  showResult(true);
  return true;
}
function tickExam() {
  clearTimeout(examTick);
  if (state?.mode !== 'exam' || state.finished) return;
  const left = examRemaining(state);
  $('timeLeft').textContent = formatDuration(left);
  $('examTimer').classList.toggle('soon',left <= 300000);
  $('examTimer').classList.toggle('urgent',left <= 60000);
  if (left === 0) return showResult(true);
  examTick = setTimeout(tickExam, left % 1000 || 1000);
}
function enterQuiz() {
  const timed = state.mode === 'exam';
  $('quizHead').classList.toggle('timed',timed);
  $('examTimer').classList.toggle('hidden',!timed);
  $('discardExam').classList.toggle('hidden',!timed);
  if (timed) {
    const now = Date.now();
    state.deadline = now + examRemaining(state,now);
    delete state.remainingMs;
    if (examExpired()) return;
    tickExam();
  }
  showView('quiz');
  renderQuestion();
}
function resumeQuiz(d) {
  state = {...d,questions:d.ids.map(id=>byId.get(id))};
  enterQuiz();
}
function saveAndExit() {
  if (!state || state.finished) return;
  if (state.mode === 'exam') {
    const left = examRemaining(state);
    if (!left) return showResult(true);
    stopExamClock();
    state.remainingMs = left;
    delete state.deadline;
  }
  saveDraft();
  goHome();
}
function askExamAction(discard) {
  if (state?.mode !== 'exam' || examExpired() || $('examDialog').open) return;
  const missing = state.picks.filter(a=>!a.length).length;
  $('examDialogTitle').textContent = discard ? '不保存退出本次考试？' : '确认交卷？';
  $('examDialogText').textContent = discard
    ? '将删除本次试卷和已选答案，无法恢复。不计成绩，不更新错题本和今日进度。'
    : (missing ? '还有 '+missing+' 题未答，未答题不计对。' : '已完成全部 65 题。')+'交卷后不能再修改答案。';
  const button = $('confirmExam');
  button.textContent = discard ? '确认不保存退出' : '确认交卷';
  button.classList.toggle('discard',discard);
  button.onclick = () => {
    if (state?.mode !== 'exam' || examExpired()) return;
    if (!discard) return showResult();
    stopExamClock();
    saveDraft(true);
    goHome();
  };
  $('examDialog').showModal();
}

function storageIssue(){
  $('storageError').textContent='浏览器无法保存数据。当前页面仍可使用，关闭或刷新后可能丢失进度。';
  $('storageError').classList.remove('hidden');
  $('quitBtn').textContent='返回首页';
}
function readStore(k,fallback=null){
  try { return JSON.parse(localStorage.getItem(k)) ?? fallback } catch {storageIssue();return fallback}
}
function writeStore(k,v){
  try{if(v===null) localStorage.removeItem(k); else localStorage.setItem(k,JSON.stringify(v))}
  catch{storageIssue()}
}
function restoreDraft(d, mode) {
  if (!d || d.mode !== mode || !Array.isArray(d.ids) || !d.ids.length ||
      !Number.isInteger(d.idx) || d.idx < 0 || d.idx >= d.ids.length ||
      !Array.isArray(d.picks) || !Array.isArray(d.done) ||
      d.picks.length !== d.ids.length || d.done.length !== d.ids.length ||
      !d.picks.every(Array.isArray)) return null;
  const rows = new Map();
  for (let i = 0; i < d.ids.length; i++) {
    const id = currentId(d.ids[i]), q = byId.get(id);
    if (!q) return null;
    let picks = d.picks[i], done = d.done[i];
    // 旧版 S341 的勾选结果没有空位顺序，仅重置这一题。
    if (q.type === '特殊' && picks.length !== q.blanks.length && mode !== 'learn') {
      picks = [];
      done = false;
    }
    const old = rows.get(id);
    if (!old || (!old.done && (done || i === d.idx || !old.picks.length))) {
      rows.set(id, {picks, done});
    }
  }
  if (mode === 'exam' && rows.size !== 65) return null;
  const ids = [...rows.keys()];
  return {...d, ids, idx:ids.indexOf(currentId(d.ids[d.idx])),
    picks:[...rows.values()].map(r=>r.picks), done:[...rows.values()].map(r=>r.done)};
}
function draft(mode){
  if (!drafts.has(mode)) drafts.set(mode, restoreDraft(readStore('jgb_draft_v2_'+mode),mode));
  return drafts.get(mode);
}
function saveDraft(clear=false){
  const {mode,questions,idx,picks,done,config,source}=state;
  const d=clear?null:{mode,ids:questions.map(q=>q.id),idx,picks,done,config,source};
  if (d && mode==='exam') {
    if (Number.isFinite(state.deadline)) d.deadline=state.deadline;
    else d.remainingMs=examRemaining(state);
  }
  drafts.set(mode,d);writeStore('jgb_draft_v2_'+mode,d);
}
function updateStar(btn,q){
  const on=favorites.has(q.id);
  btn.setAttribute('aria-pressed',String(on));
  btn.querySelector('span').textContent=on?'已收藏':'收藏';
}
function starControl(q){
  const btn=$('starBtn').cloneNode(true);btn.removeAttribute('id');
  updateStar(btn,q);btn.onclick=()=>toggleStar(q,btn);return btn;
}
function toggleStar(q,btn){
  if(favorites.has(q.id)) favorites.delete(q.id); else favorites.add(q.id);
  writeStore('jgb_fav_v1',[...favorites]);
  updateStar(btn,q);$('favCount').textContent=favorites.size;
  if(!$('bankView').classList.contains('hidden')&&$('bankScopeSelect').value==='fav'){
    buildBankChapterOptions();renderBank();
  }
}
function getConfig(){
  return {scope:$('scopeSelect').value,type:$('typeSelect').value,chapter:$('chapterSelect').value,
    count:$('countSelect').value,order:$('orderSelect').value};
}
function updateHome(){
  const m=homeMode,exam=m==='exam',learn=m==='learn',d=draft(m);
  document.querySelectorAll('.mode').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===m)));
  $('studyFilters').classList.toggle('hidden',exam);
  $('chapterPanel').classList.toggle('hidden',exam);
  $('examRules').classList.toggle('hidden',!exam);
  $('examPlan').classList.toggle('hidden',!exam);
  document.querySelector('.wrong-panel').classList.toggle('hidden',exam);
  $('settingTitle').textContent=exam?'模拟试卷':learn?'背题设置':'刷题设置';
  $('modeHint').textContent=exam?'交卷前不显示答案和解析。':learn?'直接显示正确选项和解析，不计对错。':'单选和判断即时判题，多选和特殊题需确认提交。';
  const config=getConfig();
  const n=exam?65:buildQuestionList({...config,order:'seq'}).length;
  $('matchCount').textContent=exam?'65 题 · 60 分钟':'本组 '+n+' 题';
  $('startBtn').disabled=!n;
  $('startBtn').textContent=n?(d?(exam?'新建试卷':'另开一组'):'开始'+(exam?'考试':learn?'背题':'刷题'))+'  →':'当前范围暂无题目';
  document.querySelectorAll('.chip').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.chapter===config.chapter)));
  $('resumeBox').classList.toggle('hidden',!d);
  if(d){
    $('resumeTitle').textContent='上次停在第 '+(d.idx+1)+' / '+d.ids.length+' 题';
    const q=byId.get(d.ids[d.idx]);
    $('resumeMeta').textContent=(d.source==='wrong'?'错题本 · ':'')+q.chapter+' · '+q.type+'题';
    if(exam) $('resumeMeta').textContent += ' · 剩余 '+formatDuration(examRemaining(d));
    $('resumeBtn').textContent='继续'+(exam?'考试':learn?'背题':'刷题');
  }
}
function selectMode(m){
  homeMode=m;writeStore('jgb_mode',m);updateHome();
}
function goHome(){
  state=null;showView('home');study.refresh();buildChapterOptions();renderChapterStats();updateWrongUi();
  $('favCount').textContent=favorites.size;updateHome();
}
function showView(name){
  ['home','quiz','result','bank'].forEach(k=>$(k+'View').classList.toggle('hidden',k!==name));
  $('tools').classList.toggle('hidden',name==='quiz');
  $('activeLabel').classList.toggle('hidden',name!=='quiz');
  if(name==='quiz') $('activeLabel').textContent=names[state.mode];
  window.scrollTo(0,0);
}
const BANK_PAGE_SIZE = 30;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (m) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function loadWrongBook() {
  try { return savedIds(JSON.parse(localStorage.getItem(WRONG_KEY) || '[]')); }
  catch (e) { return new Set(); }
}
function loadSettings() {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; }
  catch (e) { return {}; }
}
function saveWrongBook() {
  writeStore(WRONG_KEY,[...wrongBook]);
}
function saveSettings(config) {
  settings = config;
  writeStore(SETTINGS_KEY,config);
}

function countType(t) {
  return BANK.filter((q) => q.type === t).length;
}

function init() {
  study.init();
  const keyCount = BANK.filter((q) => q.key).length;
  $('bankMeta').textContent = `共 ${BANK.length} 题 · 重点 ${keyCount} · 判断 ${countType('判断')} / 单选 ${countType('单选')} / 多选 ${countType('多选')} / 特殊 ${countType('特殊')}`;
  updateScopeLabels();
  buildTypeOptions();
  if (settings.scope === 'key') $('scopeSelect').value = 'key';
  if (settings.type && hasOption($('typeSelect'), settings.type)) $('typeSelect').value = settings.type;
  buildChapterOptions();
  if (settings.chapter && hasOption($('chapterSelect'), settings.chapter)) $('chapterSelect').value = settings.chapter;
  if (settings.count != null) {
    const v = settings.count === 'all' ? 'all' : String(settings.count);
    if (hasOption($('countSelect'), v)) $('countSelect').value = v;
  }
  if (settings.order && hasOption($('orderSelect'), settings.order)) $('orderSelect').value = settings.order;
  buildBankTypeOptions();
  buildBankChapterOptions(false);
  updateWrongUi();
  renderChapterStats();
  bindEvents();
  homeMode = ['practice','learn','exam'].includes(readStore('jgb_mode','')) ? readStore('jgb_mode') : 'practice';
  const active = homeMode==='exam' && draft('exam');
  if (Number.isFinite(active?.deadline)) resumeQuiz(active);
  else goHome();
}

function updateScopeLabels() {
  const n = BANK.filter((q) => q.key).length;
  document.querySelectorAll('#scopeSelect option[value="key"], #bankScopeSelect option[value="key"]').forEach((o) => {
    o.textContent = `重点题（${n}）`;
  });
}
function hasOption(select, value) {
  return [...select.options].some((o) => o.value === value);
}

function fillTypeOptions(sel) {
  sel.innerHTML = '';
  const all = el('option', null, `全部题型（${BANK.length}）`);
  all.value = 'all';
  sel.appendChild(all);
  ['判断', '单选', '多选', '特殊'].forEach((t) => {
    const n = countType(t);
    if (!n) return;
    const o = el('option', null, `${t}（${n}）`);
    o.value = t;
    sel.appendChild(o);
  });
}

function buildTypeOptions() {
  fillTypeOptions($('typeSelect'));
}

function buildBankTypeOptions() {
  fillTypeOptions($('bankTypeSelect'));
}

function inScope(q, scope) {
  if (scope === 'key') return !!q.key;
  if (scope === 'fav') return favorites.has(q.id);
  if (scope === 'wrong') return wrongBook.has(q.id);
  return true;
}

function fillChapterSelect(sel, type, scope, prev, allLabel) {
  const counts = {};
  BANK.forEach((q) => {
    if ((type === 'all' || q.type === type) && inScope(q, scope)) {
      counts[q.chapter] = (counts[q.chapter] || 0) + 1;
    }
  });
  sel.innerHTML = '';
  const all = el('option', null, allLabel);
  all.value = 'all';
  sel.appendChild(all);
  Object.entries(counts).sort((a, b) => b[1] - a[1]).forEach(([ch, n]) => {
    const o = el('option', null, `${ch}（${n}）`);
    o.value = ch;
    sel.appendChild(o);
  });
  if (prev && prev !== 'all' && counts[prev]) sel.value = prev;
  else sel.value = 'all';
}

function buildChapterOptions() {
  fillChapterSelect($('chapterSelect'), $('typeSelect').value, $('scopeSelect').value, $('chapterSelect').value, '全部章节');
}

function buildBankChapterOptions(preserve) {
  const prev = preserve === false ? 'all' : $('bankChapterSelect').value;
  fillChapterSelect($('bankChapterSelect'), $('bankTypeSelect').value, $('bankScopeSelect').value, prev, '全部章节');
}

function renderChapterStats() {
  const counts = {};
  BANK.forEach((q) => { counts[q.chapter] = (counts[q.chapter] || 0) + 1; });
  const wrap = $('chapterStats');
  wrap.innerHTML = '';
  Object.entries(counts).sort((a, b) => b[1] - a[1]).forEach(([ch, n]) => {
    const b = el('button', 'chip'); b.dataset.chapter=ch;
    b.type = 'button';
    b.appendChild(el('span', null, ch));
    b.appendChild(el('b', null, String(n)));
    b.addEventListener('click', () => {
      if(!BANK.some(q=>q.chapter===ch && inScope(q,$('scopeSelect').value))) $('scopeSelect').value='all';
      $('typeSelect').value = 'all';
      buildChapterOptions();
      if (hasOption($('chapterSelect'), ch)) $('chapterSelect').value = ch;
      updateHome(); window.scrollTo({top: 0, behavior: 'smooth'});
    });
    wrap.appendChild(b);
  });
}

function updateWrongUi() {
  const n = wrongBook.size;
  $('wrongCount').textContent = String(n);
  $('wrongCount2').textContent = String(n);
  $('startWrongBtn').disabled = n === 0;
  $('clearWrongBtn').disabled = n === 0;
  $('wrongPanelText').textContent = n ? `错题本已收进 ${n} 道题，答对后会自动移出。` : '答错的题会自动收进错题本。';
}

function bindEvents(){
  document.querySelectorAll('.mode').forEach(b=>b.onclick=()=>selectMode(b.dataset.mode));
  ['type','scope','chapter','order','count'].forEach(k=>$(k+'Select').onchange=()=>{
    if(k==='type'||k==='scope')buildChapterOptions();updateHome();
  });
  $('startBtn').onclick=()=>startNew(homeMode,getConfig());
  $('resumeBtn').onclick=()=>{
    const d=draft(homeMode);if(!d)return;
    resumeQuiz(d);
  };
  $('bankBtn').onclick=()=>openBank();
  $('favoriteBtn').onclick=()=>openBank('fav');
  $('bankBackBtn').onclick=goHome;
  for(const k of ['Type','Scope','Chapter']) $('bank'+k+'Select').onchange=()=>{
    if(k!=='Chapter')buildBankChapterOptions(false);
    bankPage=1;renderBank();
  };
  $('bankSearch').oninput=()=>{bankPage=1;renderBank()};
  $('bankPrevBtn').onclick=()=>{bankPage--;renderBank();window.scrollTo(0,0)};
  $('bankNextBtn').onclick=()=>{bankPage++;renderBank();window.scrollTo(0,0)};
  $('bankPageInput').onchange=jumpBankPage;
  $('bankPageInput').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();jumpBankPage()}};
  $('bankQuizBtn').onclick=()=>startBankQuiz('practice');
  $('bankLearnBtn').onclick=()=>startBankQuiz('learn');
  $('startWrongBtn').onclick=$('wrongbookBtn').onclick=()=>{
    if(!wrongBook.size)return alert('错题本还是空的，先做几道题吧。');
    begin('practice',shuffle(BANK.filter(q=>wrongBook.has(q.id))),{},'wrong');
  };
  $('clearWrongBtn').onclick=()=>{
    if(!wrongBook.size||!confirm('确定清空错题本吗？'))return;
    wrongBook.clear();saveWrongBook();updateWrongUi();buildChapterOptions();updateHome();
  };
  $('quitBtn').onclick=saveAndExit;
  $('discardExam').onclick=()=>askExamAction(true);
  $('keepWorking').onclick=()=>$('examDialog').close();
  document.addEventListener('visibilitychange',tickExam);
  window.addEventListener('pageshow',tickExam);
  window.addEventListener('storage',e=>{
    if(e.key!=='jgb_draft_v2_exam')return;
    // 其他标签页已接管、结束或放弃试卷，防止旧计时器重新写回。
    drafts.delete('exam');
    if(state?.mode==='exam'&&!state.finished){
      stopExamClock();
      goHome();
    }else if(!state && homeMode==='exam')updateHome();
  });
  $('prevBtn').onclick=()=>jump(state.idx-1);
  $('nextBtn').onclick=nextQuestion;
  $('submitBtn').onclick=submitAnswer;
  $('handIn').onclick=()=>askExamAction(false);
  $('retryWrongBtn').onclick=()=>begin('practice',state.missed,{},'review');
  $('againBtn').onclick=()=>{
    const {mode,config,source,questions}=state;
    if(source==='wrong'&&!wrongBook.size)return goHome();
    if(source==='wrong')return $('startWrongBtn').click();
    if(source==='normal')return startNew(mode,config);
    if(source==='bank'){
      const list=questions.filter(q=>inScope(q,config.scope));
      return list.length?begin(mode,shuffle(list),config,source):goHome();
    }
    begin(mode,shuffle(questions),config,source);
  };
  $('homeBtn').onclick=goHome;
  document.addEventListener('keydown',e=>{
    if(e.key!=='Enter'||$('examDialog').open||!state||$('quizView').classList.contains('hidden')||e.target.closest('button,select'))return;
    e.preventDefault();if(e.repeat)return;
    if(state.mode==='practice'&&!state.done[state.idx])submitAnswer();
    else nextQuestion();
  });
}
function buildQuestionList(config) {
  const scope = config.scope || 'all';
  let arr = BANK.filter((q) =>
    (config.type === 'all' || q.type === config.type) &&
    (config.chapter === 'all' || q.chapter === config.chapter) &&
    inScope(q, scope)
  );
  if (config.order === 'random') arr = shuffle(arr);
  if (config.count !== 'all') arr = arr.slice(0, Number(config.count));
  return arr;
}

function openBank(scope='all') {
  $('bankScopeSelect').value=scope; $('bankTypeSelect').value='all'; $('bankSearch').value=''; $('bankChapterSelect').value='all';
  buildBankChapterOptions();
  bankPage = 1;
  showView('bank');
  renderBank();
}

function bankFiltered() {
  const type = $('bankTypeSelect').value;
  const chapter = $('bankChapterSelect').value;
  const scope = $('bankScopeSelect').value;
  const kw = $('bankSearch').value.trim().toLowerCase();
  return BANK.filter((q) => {
    if (type !== 'all' && q.type !== type) return false;
    if (chapter !== 'all' && q.chapter !== chapter) return false;
    if (!inScope(q, scope)) return false;
    if (kw) {
      const hay = ([q.id, ...(q.aliases || [])].join(' ') + ' ' + q.stem + ' ' + q.options.map((o) => o.key + ' ' + o.text).join(' ')).toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });
}

function startBankQuiz(mode) {
  const list = bankFiltered();
  if (!list.length) {
    alert('当前筛选没有题目。');
    return;
  }
  const config = {
    scope: $('bankScopeSelect').value,
    type: $('bankTypeSelect').value,
    chapter: $('bankChapterSelect').value,
    count: 'all',
    order: 'random'
  };
  begin(mode,shuffle(list),config,'bank');
}

function renderBankItem(q) {
  const item = el('div', 'bank-item');
  const meta = el('div', 'q-meta');
  meta.appendChild(el('span', 'tag', q.type + '题'));
  meta.appendChild(el('span', 'tag light', q.chapter));
  if (q.key) meta.appendChild(el('span', 'tag key', '重点'));
  meta.appendChild(el('span', 'q-number', q.id));
  meta.appendChild(starControl(q)); item.appendChild(meta);
  item.appendChild(el('h3', 'stem', q.stem));
  const opts = el('div', 'bank-options');
  q.options.forEach((opt) => {
    const line = el('div', 'bank-opt' + (isAnswerOption(q, opt.key) ? ' correct' : ''));
    if (q.type !== '判断') line.appendChild(el('span', 'bank-opt-key', opt.key + '.'));
    line.appendChild(el('span', null, opt.text));
    opts.appendChild(line);
  });
  item.appendChild(opts);
  const ans = el('div', 'bank-answer');
  ans.appendChild(el('span', null, '正确答案：'));
  ans.appendChild(el('strong', null, displayCorrect(q)));
  item.appendChild(ans);
  item.appendChild(el('div', 'bank-explain', q.explain || '（无解析）'));
  return item;
}

function jumpBankPage() {
  const pages = Math.max(1, Math.ceil(bankFiltered().length / BANK_PAGE_SIZE));
  let p = parseInt($('bankPageInput').value, 10);
  if (!Number.isFinite(p)) p = bankPage;
  bankPage = Math.min(pages, Math.max(1, p));
  renderBank();
}

function renderBank() {
  $('bankTitle').textContent=({fav:'我的收藏',wrong:'错题本'})[$('bankScopeSelect').value]||'看题库';
  const list = bankFiltered();
  const pages = Math.max(1, Math.ceil(list.length / BANK_PAGE_SIZE));
  $('bankLearnBtn').disabled=$('bankQuizBtn').disabled=!list.length;
  if (bankPage > pages) bankPage = pages;
  if (bankPage < 1) bankPage = 1;
  $('bankViewMeta').textContent = `筛选结果 ${list.length} 题 · 共 ${BANK.length} 题`;
  $('bankPageTotal').textContent = String(pages);
  $('bankPageInput').max = String(pages);
  $('bankPageInput').value = String(bankPage);
  $('bankPrevBtn').disabled = bankPage <= 1;
  $('bankNextBtn').disabled = bankPage >= pages;
  const wrap = $('bankList');
  wrap.innerHTML = '';
  if (!list.length) {
    wrap.appendChild(el('div', 'panel', '没有符合条件的题目。'));
    return;
  }
  const start = (bankPage - 1) * BANK_PAGE_SIZE;
  list.slice(start, start + BANK_PAGE_SIZE).forEach((q) => wrap.appendChild(renderBankItem(q)));
}

function makeExam(){
  const used=new Set(),paper=[];
  for(const [type,count] of plan){
    const pool=shuffle(BANK.filter(q=>q.type===type && (type==='多选'?answerKeys(q).size>1:q.answer.length===1)));
    let n=0;
    for(const q of pool){
      const stem=q.stem.normalize('NFKC').replace(/[\s_，。,.、？?]/g,'');
      if(used.has(stem))continue;
      used.add(stem);paper.push(q);
      if(++n===count)break;
    }
    if(n!==count)return [];
  }
  return paper;
}
function startNew(mode,config){
  const qs=mode==='exam'?makeExam():buildQuestionList(config);
  begin(mode,qs,config,'normal');
}
function begin(mode,questions,config,source){
  if(!questions.length)return alert('没有足够的题目，请调整练习范围。');
  if(draft(mode)&&!confirm('开始新的一组会替换「'+names[mode]+'」的上次进度，确定继续吗？'))return;
  if(source==='normal'&&mode!=='exam')saveSettings(config);
  homeMode=mode;writeStore('jgb_mode',mode);
  state={mode,questions,idx:0,picks:questions.map(()=>[]),done:questions.map(()=>false),config,source};
  enterQuiz();
}
function drawSheet(){
  const {idx,questions,picks}=state;
  const root=$('numbers');root.replaceChildren();
  let offset=0;
  plan.forEach(([type,n])=>{
    root.appendChild(el('h3',null,type+'题'));
    const grid=el('div','numGrid');
    for(let j=0;j<n;j++){
      const i=offset+j,b=el('button','num',String(i+1));
      b.onclick=()=>jump(i);b.classList.toggle('picked',picks[i].length>0);
      b.setAttribute('aria-current',i===idx?'step':'false');
      b.setAttribute('aria-label','第'+(i+1)+'题，'+(picks[i].length?'已答':'未答'));
      grid.appendChild(b);
    }
    root.appendChild(grid);offset+=n;
  });
  $('leftCount').textContent='未答 '+picks.filter(a=>!a.length).length+' 题';
}
function updateHeader(){
  const {idx,questions,picks,done,mode}=state;
  const total=questions.length;
  const count=mode==='exam'?picks.filter(a=>a.length).length:done.filter(Boolean).length;
  $('progressText').textContent=(idx+1)+' / '+total;
  $('progressFill').style.width=(count/total*100)+'%';
  if(mode==='exam'){
    $('scoreText').textContent='已答 '+count+' 题';drawSheet();
  }else if(mode==='learn')$('scoreText').textContent='已看 '+count+' 题';
  else $('scoreText').textContent=count?'答对 '+done.filter((v,i)=>v&&checkAnswer(questions[i],picks[i])).length+' / '+count:'未作答';
}
function jump(i){
  if(!state||state.finished||examExpired()||i<0||i>=state.questions.length)return;
  state.idx=i;renderQuestion();window.scrollTo(0,0);
}
function applyAnswerStyles(q) {
  [...$('options').querySelectorAll('label.option')].forEach((lab, i) => {
    const inp = lab.querySelector('input');
    const opt = q.options[i];
    const isAns = isAnswerOption(q, opt.key);
    if (isAns && inp.checked) lab.classList.add('correct');
    else if (isAns) lab.classList.add('correct-answer');
    else if (inp.checked) lab.classList.add('wrong');
  });
}
function fillResultBox(q, selected, correct) {
  const box = $('resultBox');
  box.className = 'result ' + (correct ? 'ok' : 'no');
  box.innerHTML = '';
  box.appendChild(el('div', 'verdict', correct ? '✓ 回答正确' : '✗ 回答错误'));
  const line = el('div', 'ans-line');
  line.innerHTML = `你的答案：<strong>${escapeHtml(displaySelection(q, selected))}</strong>　正确答案：<strong>${escapeHtml(displayCorrect(q))}</strong>`;
  box.appendChild(line);
  box.appendChild(el('div', 'explain', q.explain || '（无解析）'));
  box.classList.remove('hidden');
}

function renderQuestion(){
  const {idx,mode,questions,picks,done}=state,q=questions[idx];
  const exam=mode==='exam',learn=mode==='learn',multi=q.type==='多选',special=q.type==='特殊';
  if(learn)done[idx]=true;
  const locked=done[idx],last=idx===questions.length-1;
  $('quizLayout').classList.toggle('testing',exam);
  $('sheet').classList.toggle('hidden',!exam);
  $('qType').textContent=special?'特殊题 · 顺序填空':q.type+'题';
  $('qChapter').textContent=q.chapter;
  $('qKey').style.display=q.key?'':'none';
  $('qNumber').textContent=exam?'第 '+(idx+1)+' 题':'原题 '+q.id;
  $('qStem').textContent=q.stem;
  updateStar($('starBtn'),q);
  $('starBtn').onclick=()=>toggleStar(q,$('starBtn'));
  $('multiHint').classList.toggle('hidden',!multi||locked||exam);
  const wrap=$('options'),box=$('resultBox');
  wrap.replaceChildren();box.replaceChildren();box.className='result hidden';
  if(special){
    renderBlanks(q,learn?[...q.answer]:picks[idx],locked,values=>{
      picks[idx]=values;
      $('submitBtn').disabled=!canSubmit(q,values);
      saveDraft();
    });
  }else q.options.forEach(opt=>{
    const label=el('label','option'),inp=el('input');
    inp.type=multi?'checkbox':'radio';
    inp.name='answer';inp.value=opt.key;
    inp.checked=learn?isAnswerOption(q,opt.key):picks[idx].includes(opt.key);
    inp.disabled=locked;
    if(inp.checked&&!learn)label.classList.add('selected');
    inp.onchange=()=>{
      if(!state||state.finished||state.idx!==idx||done[idx]||examExpired())return;
      picks[idx]=findSelected();
      wrap.querySelectorAll('label').forEach(l=>l.classList.toggle('selected',l.querySelector('input').checked));
      if(!exam&&!multi)return submitAnswer();
      $('submitBtn').disabled=!picks[idx].length;
      saveDraft();updateHeader();
    };
    label.appendChild(inp);
    if(q.type!=='判断')label.appendChild(el('span','opt-key',opt.key));
    label.appendChild(el('span','opt-text',opt.text));wrap.appendChild(label);
  });
  if(locked){
    applyAnswerStyles(q);
    if(learn){
      box.className='result ok';
      box.append(el('div','verdict','正确答案　'+displayCorrect(q)),el('div','explain',q.explain||'暂无解析'));
    }else fillResultBox(q,picks[idx],checkAnswer(q,picks[idx]));
  }
  $('prevBtn').disabled=idx===0;
  $('submitBtn').classList.toggle('hidden',exam||locked||(!multi&&!special));
  $('submitBtn').disabled=!canSubmit(q,picks[idx]);
  $('nextBtn').classList.toggle('hidden',!exam&&!locked);
  $('nextBtn').textContent=last?(exam?'交卷':learn?'完成背题':'查看结果'):'下一题 →';
  updateHeader();saveDraft();
}
function findSelected() {
  return [...$('options').querySelectorAll('input:checked')].map((i) => i.value);
}

function mark(q,correct){
  if(correct)wrongBook.delete(q.id);else wrongBook.add(q.id);
}
function submitAnswer(){
  const {mode,idx,questions,picks,done}=state;
  if(mode!=='practice'||done[idx]||!canSubmit(questions[idx],picks[idx]))return;
  study.record([questions[idx]]);
  done[idx]=true;mark(questions[idx],checkAnswer(questions[idx],picks[idx]));
  saveWrongBook();updateWrongUi();renderQuestion();
}
function nextQuestion(){
  if(!state||state.finished||examExpired())return;
  if(state.mode==='practice'&&!state.done[state.idx])return;
  if(state.mode==='learn')study.record([state.questions[state.idx]]);
  if(state.idx<state.questions.length-1)return jump(state.idx+1);
  if(state.mode==='exam')askExamAction(false);else showResult();
}
function showResult(timedOut=false){
  if(!state || state.finished)return;
  const {mode,questions,picks}=state,learn=mode==='learn',exam=mode==='exam';
  state.finished=true;
  $('examOutcome').classList.toggle('hidden',!exam);
  if(exam){
    stopExamClock();
    const left = examRemaining(state);
    $('examOutcome').textContent = timedOut || !left
      ? '60 分钟已到，试卷已自动提交'
      : '已交卷 · 用时 '+formatDuration(EXAM_MS-left);
  }
  saveDraft(true);
  const total=questions.length,wrap=$('resultWrongList');
  wrap.replaceChildren();state.missed=[];
  $('againBtn').textContent=exam?'再考一次':learn?'再背一组':'再刷一组';
  $('retryWrongBtn').classList.add('hidden');
  if(learn){
    $('resultTitle').textContent='背题完成';
    $('resultScore').textContent=total+' 题';
    $('resultStats').textContent='已看完本组全部题目';
  }else{
    const records=questions.map((q,i)=>({q,i,selected:picks[i],correct:checkAnswer(q,picks[i])}));
    const missed=records.filter(r=>!r.correct);
    const right=total-missed.length,blank=picks.filter(a=>!a.length).length;
    state.missed=missed.map(r=>r.q);
    if(exam){
      const answered=records.filter(r=>r.selected.length);
      if(answered.length)study.record(answered.map(r=>r.q));
      answered.forEach(r=>mark(r.q,r.correct));
      saveWrongBook();updateWrongUi();
    }
    $('resultTitle').textContent=exam?'模拟考试 · 正确率':right===total?'全部答对！':'刷题完成 · 正确率';
    $('resultScore').textContent=Number((100*right/total).toFixed(2))+'%';
    $('resultStats').textContent='答对 '+right+' / '+total+' 题'+(blank?'　未答 '+blank+' 题':'');
    if(missed.length){
      $('retryWrongBtn').classList.remove('hidden');
      $('retryWrongBtn').textContent=(blank?'练习错题和未答题':'只刷本次错题')+'（'+missed.length+'）';
    }
    const review=exam?records:missed;
    if(review.length)wrap.appendChild(el('h3',null,exam?'逐题回顾':'本次错题'));
    review.forEach(({q,i,selected,correct})=>{
      const item=el('details','wrong-item'),title=el('summary');
      title.append(el('span','status '+(correct?'good':'bad'),correct?'正确':selected.length?'错误':'未答'),
        document.createTextNode('  '+(i+1)+'. '+q.stem));
      const body=renderBankItem(q);
      body.querySelector('.bank-answer').prepend(el('span',null,'你的答案：'+displaySelection(q,selected)+'　'));
      item.append(title,body);wrap.appendChild(item);
    });
  }
  study.showResult();
  showView('result');
}
init();
