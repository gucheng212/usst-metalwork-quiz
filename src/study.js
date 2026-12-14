/* global $, el, BANK, byId, readStore, writeStore */
const study = (() => {
  const goalKey = 'jgb_goal_v1', examKey = 'jgb_exam_v1', logKey = 'jgb_checkins_v1';
  const pad = n => String(n).padStart(2, '0');
  const day = d => d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate());
  const offset = (d,n) => new Date(d.getFullYear(), d.getMonth(), d.getDate()+n, 12);
  const midnightUTC = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const validGoal = v => Number.isInteger(v) && v >= 1 && v <= BANK.length;
  // 仅保留当日题号用于去重。历史打卡只需保留日期。
  let today = '', ids = new Set(), dates = new Set(), goal = 10, exam = null;
  let editingGoal = false, timer;

  function streak(checked, now) {
    let n = 0, cursor = checked.has(day(now)) ? now : offset(now,-1);
    while (checked.has(day(cursor))) {
      n++;
      cursor = offset(cursor,-1);
    }
    return n;
  }
  function countdown(target, now) {
    if (!target || !/^\d{4}-\d{2}-\d{2}$/.test(target.date)) return null;
    const time = target.time || '00:00';
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
    const end = new Date(target.date + 'T' + time);
    if (day(end) !== target.date || pad(end.getHours())+':'+pad(end.getMinutes()) !== time) return null;
    if (!target.time) return {days:(midnightUTC(end)-midnightUTC(now))/86400000};
    const seconds = Math.ceil((end-now)/1000);
    return {seconds, days:Math.floor(seconds/86400), hours:Math.floor(seconds/3600)%24,
      minutes:Math.floor(seconds/60)%60, rest:seconds%60};
  }
  function sync(now) {
    const key = day(now);
    const record = readStore(logKey,{});
    dates = new Set([...dates, ...(Array.isArray(record.dates) ? record.dates.filter(d=>typeof d==='string') : [])]);
    if (key !== today) {
      today = key;
      ids = new Set();
    }
    if (record.day === today && Array.isArray(record.ids)) {
      for (const id of record.ids) if (byId.has(id)) ids.add(id);
    }
  }
  function record(questions = [], now = new Date()) {
    sync(now);
    const previous = ids.size, checked = dates.has(today);
    questions.forEach(q => { if (byId.has(q.id)) ids.add(q.id); });
    if (checked && previous === ids.size) return;
    dates.add(today);
    writeStore(logKey,{dates:[...dates],day:today,ids:[...ids]});
  }
  function summary() {
    return '今日已学 ' + ids.size + ' 题 · ' + (ids.size>=goal?'目标达成':'距离目标还差 '+(goal-ids.size)+' 题');
  }
  function drawWeek(now) {
    const checked = dates.has(today);
    $('checkIn').disabled = checked;
    $('checkIn').textContent = checked ? '✓ 已打卡' : '今日打卡';
    $('streak').textContent = '连续 ' + streak(dates,now) + ' 天';
    const week = $('studyWeek');
    week.replaceChildren();
    for (let i=-6; i<=0; i++) {
      const d = offset(now,i), key = day(d), done = dates.has(key);
      const item = el('li', done?'checked':'', i===0?'今天':'日一二三四五六'[d.getDay()]);
      item.title = key + (done?' 已打卡':' 未打卡');
      item.setAttribute('aria-label',item.title);
      if (i===0) item.setAttribute('aria-current','date');
      item.appendChild(el('span',null,done?'✓':d.getDate()));
      week.appendChild(item);
    }
    $('goalText').textContent = ids.size + ' / ' + goal + ' 题';
    $('goalProgress').max = goal;
    $('goalProgress').value = Math.min(ids.size,goal);
    $('editGoal').setAttribute('aria-label','调整每日目标，'+summary());
  }
  function drawClock(now) {
    const t = countdown(exam,now), panel = $('remaining');
    panel.parentElement.classList.toggle('unset',!t);
    $('editExam').textContent = t ? '修改时间' : '设置考试';
    $('examLabel').textContent = t ? exam.date + (exam.time?'　'+exam.time:'') + ' · 本地时间' : '选择考试日期，开考时间可选';
    if (!t) { panel.textContent='离考试还有多久？'; return; }
    if (t.days < 0 || (exam.time && t.seconds <= 0)) { panel.textContent='已到考试时间'; return; }
    if (t.days === 0 && !exam.time) { panel.textContent='今天考试'; return; }
    panel.replaceChildren();
    const unit = (value,label) => panel.append(el('b',null,value),el('small',null,label));
    if (t.days) unit(t.days,'天');
    if (exam.time) {
      unit(pad(t.hours),'时');
      unit(pad(t.minutes),'分');
      unit(pad(t.rest),'秒');
    }
  }
  function refresh() {
    clearTimeout(timer);
    if ($('homeView').classList.contains('hidden') || document.hidden) return;
    const now = new Date();
    sync(now);
    const saved = readStore(goalKey,goal);
    goal = validGoal(saved) ? saved : 10;
    exam = readStore(examKey,exam);
    drawWeek(now);
    function tick() {
      if ($('homeView').classList.contains('hidden') || document.hidden) return;
      const date = new Date();
      if (day(date) !== today) return refresh();
      drawClock(date);
      const period = exam?.time ? 1000 : 60000;
      timer = setTimeout(tick, period - date.getTime() % period);
    }
    tick();
  }
  function openDialog(forGoal) {
    editingGoal = forGoal;
    $('studyTitle').textContent = forGoal?'每日学习目标':'设置考试倒计时';
    $('goalFields').hidden = !forGoal;
    $('examFields').hidden = forGoal;
    $('goalInput').disabled = !forGoal;
    $('examDate').disabled = $('examTime').disabled = forGoal;
    $('removeExam').hidden = forGoal || !exam;
    $('planError').textContent = '';
    $('goalInput').max = BANK.length;
    $('goalInput').value = goal;
    $('goalHelp').textContent = '可设置 1 至 '+BANK.length+' 题，修改目标不会清空进度。';
    $('examDate').min = day(new Date());
    $('examDate').value = exam?.date || '';
    $('examTime').value = exam?.time || '';
    $('studyDialog').showModal();
  }
  function save(e) {
    e.preventDefault();
    if (editingGoal) {
      const n = Number($('goalInput').value);
      if (!validGoal(n)) return;
      goal = n;
      writeStore(goalKey,goal);
    } else {
      const target = {date:$('examDate').value,time:$('examTime').value};
      const t = countdown(target,new Date());
      if (!t || t.days < 0 || t.seconds <= 0) {
        $('planError').textContent = '请选择有效日期和未来的开考时间，也可以留空时间。';
        return;
      }
      exam = target;
      writeStore(examKey,exam);
    }
    $('studyDialog').close();
    refresh();
  }
  function init() {
    $('checkIn').onclick = () => {record();refresh();};
    $('editGoal').onclick = () => openDialog(true);
    $('editExam').onclick = () => openDialog(false);
    $('cancelPlan').onclick = () => $('studyDialog').close();
    $('studyForm').onsubmit = save;
    $('removeExam').onclick = () => {
      exam = null;
      writeStore(examKey,null);
      $('studyDialog').close();
      refresh();
    };
    window.addEventListener('pageshow',refresh);
    window.addEventListener('storage',e => {
      if (![null,goalKey,examKey,logKey].includes(e.key)) return;
      if (!e.key || e.key===examKey) exam=null;
      if (!e.key || e.key===goalKey) goal=10;
      if (!e.key || (e.key===logKey && !e.newValue)) {dates.clear();ids.clear();}
      refresh();
    });
    document.addEventListener('visibilitychange',refresh);
  }
  function showResult() {
    sync(new Date());
    $('dailyResult').textContent = summary() + (dates.has(today)?' · 已打卡':'');
  }
  return {init,record,refresh,showResult,countdown,streak};
})();
