/* global BANK */
// 两版共用同一份编号映射和判分规则。原始编号只用于定位题目。
const aliases = new Map(BANK.flatMap(q => (q.aliases || []).map(id => [id, q.id])));
const currentId = id => aliases.get(id) || id;
const byId = new Map(BANK.map(q => [q.id, q]));

function savedIds(ids) {
  return new Set(Array.isArray(ids) ? ids.map(currentId).filter(id => byId.has(id)) : []);
}

function answerKeys(q) {
  return new Set(q.answer);
}

function isAnswerOption(q, key) {
  return q.answer.includes(key);
}

function canSubmit(q, selected) {
  if (q.type !== '特殊') return selected.length > 0;
  return selected.length === q.blanks.length &&
    q.blanks.every((_, i) => q.options.some(opt => opt.key === selected[i]));
}

function checkAnswer(q, selected) {
  if (q.type === '特殊') return canSubmit(q, selected) && selected.join('') === q.answer;
  if (q.type !== '多选') return selected.length === 1 && selected[0] === q.answer;
  const keys = answerKeys(q);
  return selected.length === keys.size && [...keys].every(k => selected.includes(k));
}

function displaySelection(q, selected) {
  if (!selected || !selected.length) return '未选';
  if (q.type === '判断') return selected[0] === '√' ? '√（正确）' : '×（错误）';
  if (q.type === '特殊') return q.blanks.map((name,i) => name + ' ' + (selected[i] || '未选')).join('、');
  return selected.join('、');
}

function displayCorrect(q) {
  return displaySelection(q, [...q.answer]);
}

function renderBlanks(q, selected, locked, onChange) {
  const wrap = $('options');
  wrap.replaceChildren();
  wrap.appendChild(el('div', 'quiz-hint', '按题干顺序逐空选择，同一选项可重复使用。' +
    (locked ? '' : '填完后点击「提交答案」。')));
  const picks = q.blanks.map((_, i) => selected[i] || '');
  q.blanks.forEach((name, i) => {
    const row = el('label', 'blank-row');
    row.appendChild(el('span', null, (i + 1) + '. ' + name));
    const select = el('select');
    select.setAttribute('aria-label', '第' + (i + 1) + '空 ' + name);
    select.add(new Option('请选择砂轮', ''));
    q.options.forEach(opt => select.add(new Option(opt.key + '　' + opt.text, opt.key)));
    select.value = picks[i];
    select.disabled = locked;
    select.onchange = () => {
      picks[i] = select.value;
      onChange([...picks]);
    };
    row.appendChild(select);
    if (locked) {
      const ok = picks[i] === q.answer[i];
      row.classList.add(ok ? 'right-blank' : 'wrong-blank');
      row.appendChild(el('strong', null, ok ? '✓ ' + q.answer[i] : '应选 ' + q.answer[i]));
    }
    wrap.appendChild(row);
  });
}
