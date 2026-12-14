/* global BANK */
const $ = (id) => document.getElementById(id);
const WRONG_KEY = 'jgb_quiz_wrong_v1';
const SETTINGS_KEY = 'jgb_quiz_settings_v1';

let wrongBook = loadWrongBook();
let settings = loadSettings();
let state = null;
let bankPage = 1;
let multiTimer = null;
const MULTI_SUBMIT_DELAY = 900;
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
  try { return new Set(JSON.parse(localStorage.getItem(WRONG_KEY) || '[]')); }
  catch (e) { return new Set(); }
}
function loadSettings() {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; }
  catch (e) { return {}; }
}
function saveWrongBook() {
  try { localStorage.setItem(WRONG_KEY, JSON.stringify([...wrongBook])); } catch (e) {}
}
function saveSettings(config) {
  settings = config;
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(config)); } catch (e) {}
}

function countType(t) {
  return BANK.filter((q) => q.type === t).length;
}

function init() {
  const keyCount = BANK.filter((q) => q.key).length;
  $('bankMeta').textContent = `共 ${BANK.length} 题 · 重点 ${keyCount} · 判断 ${countType('判断')} / 单选 ${countType('单选')} / 多选 ${countType('多选')}`;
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
  showView('home');
}

function updateScopeLabels() {
  const n = BANK.filter((q) => q.key).length;
  document.querySelectorAll('#scopeSelect option[value="key"], #bankScopeSelect option[value="key"]').forEach((o) => {
    o.textContent = `重点题（与习题册相似，${n}）`;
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
  ['判断', '单选', '多选'].forEach((t) => {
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
    const b = el('button', 'chip');
    b.type = 'button';
    b.appendChild(el('span', null, ch));
    b.appendChild(el('b', null, String(n)));
    b.addEventListener('click', () => {
      $('typeSelect').value = 'all';
      buildChapterOptions();
      if (hasOption($('chapterSelect'), ch)) $('chapterSelect').value = ch;
      window.scrollTo({top: 0, behavior: 'smooth'});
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

function bindEvents() {
  $('typeSelect').addEventListener('change', buildChapterOptions);
  $('scopeSelect').addEventListener('change', buildChapterOptions);
  $('startBtn').addEventListener('click', () => {
    const config = {
      scope: $('scopeSelect').value,
      type: $('typeSelect').value,
      chapter: $('chapterSelect').value,
      count: $('countSelect').value === 'all' ? 'all' : Number($('countSelect').value),
      order: $('orderSelect').value
    };
    startQuiz(config);
  });
  $('bankBtn').addEventListener('click', openBank);
  $('bankBackBtn').addEventListener('click', goHome);
  $('bankTypeSelect').addEventListener('change', () => {
    buildBankChapterOptions(false);
    bankPage = 1;
    renderBank();
  });
  $('bankScopeSelect').addEventListener('change', () => {
    buildBankChapterOptions(false);
    bankPage = 1;
    renderBank();
  });
  $('bankChapterSelect').addEventListener('change', () => {
    bankPage = 1;
    renderBank();
  });
  $('bankSearch').addEventListener('input', () => {
    bankPage = 1;
    renderBank();
  });
  $('bankPrevBtn').addEventListener('click', () => {
    bankPage = Math.max(1, bankPage - 1);
    renderBank();
  });
  $('bankNextBtn').addEventListener('click', () => {
    bankPage = bankPage + 1;
    renderBank();
  });
  $('bankPageInput').addEventListener('change', jumpBankPage);
  $('bankPageInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      jumpBankPage();
    }
  });
  $('bankQuizBtn').addEventListener('click', startBankQuiz);
  $('startWrongBtn').addEventListener('click', openWrongBook);
  $('wrongbookBtn').addEventListener('click', openWrongBook);
  $('clearWrongBtn').addEventListener('click', () => {
    if (!wrongBook.size) return;
    if (!confirm('确定清空错题本吗？')) return;
    wrongBook.clear();
    saveWrongBook();
    updateWrongUi();
  });
  $('quitBtn').addEventListener('click', () => {
    if (!confirm('确定退出本次练习吗？')) return;
    clearAutoSubmit();
    state = null;
    goHome();
  });
  $('prevBtn').addEventListener('click', prevQuestion);
  $('nextBtn').addEventListener('click', nextQuestion);
  $('retryWrongBtn').addEventListener('click', retrySessionWrong);
  $('againBtn').addEventListener('click', again);
  $('homeBtn').addEventListener('click', goHome);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    if ($('quizView').classList.contains('hidden')) return;
    e.preventDefault();
    if (state && state.answered) nextQuestion();
    else if (state && findSelected().length) submitAnswer();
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

function openBank() {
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
      const hay = (q.stem + ' ' + q.options.map((o) => o.key + ' ' + o.text).join(' ')).toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });
}

function startBankQuiz() {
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
  beginQuiz(shuffle(list), config, {persist: false, mode: 'normal'});
}

function renderBankItem(q) {
  const item = el('div', 'bank-item');
  const meta = el('div', 'q-meta');
  meta.appendChild(el('span', 'tag', q.type + (q.type === '单选' && q.multi ? '·多答案' : '')));
  meta.appendChild(el('span', 'tag light', q.chapter));
  if (q.key) meta.appendChild(el('span', 'tag key', '重点'));
  meta.appendChild(el('span', 'q-number', `第 ${q.num} 题`));
  item.appendChild(meta);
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
  const list = bankFiltered();
  const pages = Math.max(1, Math.ceil(list.length / BANK_PAGE_SIZE));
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

function startQuiz(config) {
  const qs = buildQuestionList(config);
  if (!qs.length) {
    alert('没有符合条件的题目，请换一下筛选条件。');
    return;
  }
  beginQuiz(qs, config, {persist: true, mode: 'normal'});
}

function openWrongBook() {
  if (!wrongBook.size) {
    alert('错题本还是空的，先做几道题吧。');
    return;
  }
  const list = BANK.filter((q) => wrongBook.has(q.id));
  if (!list.length) {
    alert('错题本里的题在当前题库中找不到了。');
    return;
  }
  beginQuiz(shuffle(list), {type: 'all', chapter: 'all', count: 'all', order: 'random'}, {persist: false, mode: 'wrong'});
}

function retrySessionWrong() {
  if (!state) return;
  const qs = state.results.filter((r) => !r.correct).map((r) => r.q);
  if (!qs.length) return;
  beginQuiz(qs, state.config, {persist: false, mode: 'review'});
}

function again() {
  if (!state) return;
  if (state.mode === 'review') {
    const qs = state.questions.slice();
    beginQuiz(shuffle(qs), state.config, {persist: false, mode: 'review'});
  } else if (state.mode === 'wrong') {
    if (!wrongBook.size) { state = null; goHome(); return; }
    openWrongBook();
  } else {
    startQuiz(state.config);
  }
}

function beginQuiz(questions, config, opts) {
  clearAutoSubmit();
  state = {
    questions,
    idx: 0,
    results: [],
    records: [],
    answered: false,
    config,
    mode: (opts && opts.mode) || 'normal'
  };
  if (!opts || opts.persist !== false) saveSettings(config);
  showView('quiz');
  renderQuestion();
}

function showView(name) {
  if (name !== 'quiz') clearAutoSubmit();
  ['homeView', 'quizView', 'resultView', 'bankView'].forEach((id) => {
    $(id).classList.toggle('hidden', id !== name + 'View');
  });
  window.scrollTo(0, 0);
}

function goHome() {
  showView('home');
  buildChapterOptions();
  renderChapterStats();
  updateWrongUi();
}

function updateHeader() {
  if (!state) return;
  const total = state.questions.length;
  $('progressText').textContent = `${state.idx + 1} / ${total}`;
  const answered = state.records.filter(Boolean);
  $('progressFill').style.width = `${total ? (answered.length / total) * 100 : 0}%`;
  const correct = answered.filter((r) => r.correct).length;
  $('scoreText').textContent = answered.length ? `正确 ${correct} / ${answered.length}` : '未作答';
}

function clearAutoSubmit() {
  if (multiTimer) { clearTimeout(multiTimer); multiTimer = null; }
}
function isMultiAnswer(q) {
  return q.type === '多选' || (q.type === '单选' && q.multi);
}
function scheduleMultiSubmit() {
  clearAutoSubmit();
  if (!state || state.answered) return;
  const q = state.questions[state.idx];
  if (!isMultiAnswer(q) || !findSelected().length) return;
  multiTimer = setTimeout(() => {
    multiTimer = null;
    if (!state || state.answered) return;
    if (findSelected().length) submitAnswer();
  }, MULTI_SUBMIT_DELAY);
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

function renderQuestion() {
  clearAutoSubmit();
  const q = state.questions[state.idx];
  const rec = state.records[state.idx];
  state.answered = !!rec;
  const multi = isMultiAnswer(q);
  $('qType').textContent = q.type + (q.type === '单选' && q.multi ? '·多答案' : '');
  $('qChapter').textContent = q.chapter;
  $('qKey').style.display = q.key ? '' : 'none';
  $('qNumber').textContent = `第 ${q.num} 题`;
  $('qStem').textContent = q.stem;
  $('multiHint').classList.toggle('hidden', !multi || state.answered);

  const optionsEl = $('options');
  optionsEl.innerHTML = '';
  q.options.forEach((opt) => {
    const label = el('label', 'option');
    const input = document.createElement('input');
    input.type = multi ? 'checkbox' : 'radio';
    input.name = 'answer';
    input.value = opt.key;
    if (rec && rec.selected.includes(opt.key)) {
      input.checked = true;
      label.classList.add('selected');
    }
    if (state.answered) input.disabled = true;
    input.addEventListener('change', () => {
      if (!state || state.answered) return;
      optionsEl.querySelectorAll('label.option').forEach((l) => l.classList.remove('selected'));
      optionsEl.querySelectorAll('input:checked').forEach((inp) => inp.closest('label').classList.add('selected'));
      if (isMultiAnswer(q)) {
        $('multiHint').classList.remove('hidden');
        scheduleMultiSubmit();
      } else {
        submitAnswer();
      }
    });
    label.appendChild(input);
    if (q.type !== '判断') label.appendChild(el('span', 'opt-key', opt.key));
    label.appendChild(el('span', 'opt-text', opt.text));
    optionsEl.appendChild(label);
  });

  const box = $('resultBox');
  box.className = 'result hidden';
  box.innerHTML = '';
  const next = $('nextBtn');
  $('prevBtn').disabled = state.idx === 0;
  if (rec) {
    applyAnswerStyles(q);
    fillResultBox(q, rec.selected, rec.correct);
    next.classList.remove('hidden');
    next.textContent = state.idx === state.questions.length - 1 ? '查看结果 →' : '下一题 →';
  } else {
    next.classList.add('hidden');
  }
  updateHeader();
}

function findSelected() {
  return [...$('options').querySelectorAll('input:checked')].map((i) => i.value);
}
function answerKeys(q) {
  return new Set(String(q.answer).split(''));
}
function isAnswerOption(q, key) {
  if (q.type === '判断') return key === q.answer;
  return answerKeys(q).has(key);
}
function checkAnswer(q, selected) {
  if (q.type === '判断') return selected.length === 1 && selected[0] === q.answer;
  const ans = answerKeys(q);
  const sel = new Set(selected);
  return ans.size === sel.size && [...ans].every((k) => sel.has(k));
}
function displayCorrect(q) {
  if (q.type === '判断') return q.answer === '√' ? '√（正确）' : '×（错误）';
  return String(q.answer).split('').join('、');
}
function displaySelection(q, selected) {
  if (!selected || !selected.length) return '未选';
  if (q.type === '判断') return selected[0] === '√' ? '√（正确）' : '×（错误）';
  return selected.join('、');
}

function submitAnswer() {
  if (!state || state.answered) return;
  clearAutoSubmit();
  const q = state.questions[state.idx];
  const selected = findSelected();
  if (!selected.length) return;
  const correct = checkAnswer(q, selected);
  const rec = {q, selected, correct};
  state.answered = true;
  state.records[state.idx] = rec;
  state.results.push(rec);
  if (correct) wrongBook.delete(q.id);
  else wrongBook.add(q.id);
  saveWrongBook();
  updateWrongUi();

  [...$('options').querySelectorAll('input')].forEach((inp) => { inp.disabled = true; });
  applyAnswerStyles(q);
  fillResultBox(q, selected, correct);
  $('multiHint').classList.add('hidden');

  const next = $('nextBtn');
  next.classList.remove('hidden');
  next.textContent = state.idx === state.questions.length - 1 ? '查看结果 →' : '下一题 →';
  updateHeader();
}

function nextQuestion() {
  if (!state || !state.answered) return;
  clearAutoSubmit();
  state.idx++;
  if (state.idx >= state.questions.length) {
    showResult();
    return;
  }
  renderQuestion();
}

function prevQuestion() {
  if (!state || state.idx <= 0) return;
  clearAutoSubmit();
  state.idx--;
  renderQuestion();
}

function showResult() {
  const total = state.results.length;
  const correct = state.results.filter((r) => r.correct).length;
  const wrong = state.results.filter((r) => !r.correct);
  const pct = total ? Math.round((correct / total) * 100) : 0;
  $('resultTitle').textContent = total && correct === total ? '全部答对！' : '练习完成';
  $('resultScore').textContent = pct + '%';
  $('resultStats').textContent = `共 ${total} 题 · 正确 ${correct} 题 · 错误 ${wrong.length} 题`;

  const retry = $('retryWrongBtn');
  if (wrong.length) {
    retry.classList.remove('hidden');
    retry.textContent = `只刷本次错题（${wrong.length}）`;
  } else {
    retry.classList.add('hidden');
  }

  const wrap = $('resultWrongList');
  wrap.innerHTML = '';
  if (wrong.length) {
    wrap.appendChild(el('h3', null, '本次错题'));
    wrong.forEach(({q, selected}) => {
      const item = el('details', 'wrong-item');
      item.appendChild(el('summary', null, `[${q.type}] 第${q.num}题  ${q.stem}`));
      const body = el('div', 'wrong-body');
      const line = el('div', 'ans-line');
      line.innerHTML = `你的答案：<strong>${escapeHtml(displaySelection(q, selected))}</strong>　正确答案：<strong>${escapeHtml(displayCorrect(q))}</strong>`;
      body.appendChild(line);
      body.appendChild(el('div', 'explain', q.explain || '（无解析）'));
      item.appendChild(body);
      wrap.appendChild(item);
    });
  }
  showView('result');
}

init();
