import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import vm from 'node:vm'
import { root, read, bank, versions } from './shared.mjs'

const ids = new Set(), aliases = new Set(), seen = new Set()
function identity({id,num,aliases,...rest}) {
  // 仅统一排版差异，保留空的位置、标点含义及所有选项的顺序。
  rest.stem = rest.stem.replaceAll('\u00a0',' ').replaceAll('，',',').replace(/ *_{2,} */g,'________')
  return JSON.stringify(rest)
}
for (const q of bank) {
  assert(q.id && !ids.has(q.id), '重复或缺失编号 ' + q.id)
  ids.add(q.id)
  assert(!seen.has(identity(q)), '整题重复 ' + q.id)
  seen.add(identity(q))
  for (const old of q.aliases || []) {
    assert(!aliases.has(old))
    aliases.add(old)
  }
  assert(q.stem && q.chapter && q.answer && ['单选','多选','判断','特殊'].includes(q.type), q.id)
  const keys = q.options.map(o => o.key)
  assert(keys.length >= 2 && new Set(keys).size === keys.length, q.id)
  assert([...q.answer].every(k => keys.includes(k)), '找不到答案选项 ' + q.id)
  if (q.type === '特殊') {
    assert.equal(q.id,'S341')
    assert.equal(q.answer,'AAD')
    assert.equal(q.blanks.length, q.answer.length)
    assert.equal(q.stem.match(/_+/g).length, q.blanks.length)
  } else if (q.type === '多选') {
    assert(q.answer.length > 1 && new Set(q.answer).size === q.answer.length, q.id)
  } else assert.equal(q.answer.length, 1, q.id)
  if (q.type !== '判断') assert.equal(q.multi, q.type === '多选', q.id)
}
assert.equal(aliases.size,16)
for (const old of aliases) assert(!ids.has(old))
const counts = ['单选','多选','判断','特殊'].map(t => bank.filter(q => q.type === t).length)
assert.deepEqual(counts, [350,212,401,1], '请核对题量和文档')
assert.equal(bank.filter(q => q.key).length,214)
assert.equal(new Set(bank.map(q => q.chapter)).size,14)
console.log('题库通过检查，共', bank.length,'题。未发现题型异常或完整重复记录。')

for (const {entry,dir} of versions) {
  const html=read(entry)
  const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1])
  assert.equal(scripts.length,dir?3:4)
  assert.equal(read(dir+scripts[0]),read('data/questions.js'))
  const shared=read(dir+scripts[1])
  assert.equal(shared,read('src/questions-ui.js'))
  const planner=dir?'':read(scripts[2])
  const app=read(dir+scripts.at(-1))
  const css=html.match(/<link rel="stylesheet" href="([^"]+)">/)[1]
  assert(read(dir+css).length>0)
  const elements=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
  assert.equal(new Set(elements).size,elements.length)
  for(const [,id] of (shared + planner + app).matchAll(/\$\('([\w-]+)'\)/g))assert(elements.includes(id),entry+' 缺少 '+id)
  assert.match(app,/\ninit\(\);\s*$/)
  const cache=new Map()
  const context=vm.createContext({
    localStorage:{
      getItem:k=>cache.get(k)??null, setItem:(k,v)=>cache.set(k,v), removeItem:k=>cache.delete(k)
    },
    assert
  })
  vm.runInContext(read('data/questions.js'),context)
  vm.runInContext(shared,context)
  if (planner) vm.runInContext(planner,context)
  vm.runInContext(app.replace(/\ninit\(\);\s*$/,''),context)
  const test = s=>vm.runInContext(s,context,{timeout:15000})
  test("for(const q of BANK){assert(checkAnswer(q,[...q.answer]),q.id);assert(!checkAnswer(q,[]),q.id)}")
  test(`
    const special = byId.get('S341')
    for (const picks of ['AD','ADA','DAA','AAA','AAD','AADD']) {
      assert.equal(checkAnswer(special,[...picks]),picks==='AAD')
    }
    assert(!canSubmit(special,['A','','D']))
    assert.equal(displayCorrect(special),'钢件 A、铸件 A、硬质合金 D')
    assert.equal([...savedIds(['S164','S180','S369'])].join(','),'S164,S361')
    for (const id of ['M103','M158']) assert.equal(byId.get(id).type,'单选')
    for (const id of ['S132','S189','S164']) assert.equal(byId.get(id).type,'多选')
    assert.equal(buildQuestionList({type:'特殊',chapter:'all',count:'all'})[0],special)
  `)
  if(!dir) {
    test(`
      const eve = new Date(2026,11,31,23,59,59);
      const jan = new Date(2027,0,1,0,0,0);
      const checked = new Set(['2026-12-30','2026-12-31']);
      assert.equal(study.streak(checked,jan),2);
      checked.add('2027-01-01');
      assert.equal(study.streak(checked,jan),3);
      assert.equal(study.streak(checked,new Date(2027,0,3)),0);
      const target = {date:'2027-01-01',time:'00:00'};
      assert.equal(study.countdown(target,eve).seconds,1);
      assert.equal(study.countdown(target,jan).seconds,0);
      assert.equal(study.countdown({date:'2027-01-01'},eve).days,1);
      assert.equal(study.countdown({date:'2027-01-01'},jan).days,0);
      assert.equal(study.countdown({date:'2028-03-01'},new Date(2028,1,28,18)).days,2);
      assert.equal(study.countdown({date:'2027-02-29'},jan),null);
      assert.equal(study.countdown({date:'2027-01-01',time:'24:00'},jan),null);
      study.record([],eve);
      study.record([],eve);
      const log = () => readStore('jgb_checkins_v1');
      assert.equal(log().dates.length,1);
      assert.equal(log().ids.length,0);
      study.record([BANK[0],BANK[1],BANK[0]],eve);
      study.record([BANK[1]],eve);
      assert.equal(log().ids.length,2);
      study.record([BANK[0]],jan);
      assert.equal(log().ids.length,1);
      assert.equal(log().dates.length,2);
    `)
    console.log('每日打卡、连续天数、题号去重、跨年和闰日倒计时通过检查。')
    test(`
      const old = restoreDraft({mode:'practice',ids:['S180','S341','S164','M103'],idx:1,
        picks:[['A'],['A','D'],[],['C']],done:[true,true,false,true]},'practice')
      assert.equal(old.ids.join(','),'S164,S341,M103')
      assert.equal(old.idx,1)
      assert.equal(old.done.join(','),'true,false,true')
      assert.equal(old.picks[1].length,0)
      old.picks[1]=['A','','D']
      assert.equal(restoreDraft(old,'practice').picks[1].join(','),'A,,D')
    `)
    test("for (let i=0;i<1000;i++){const a=makeExam();assert.equal(a.length,65);assert.equal(new Set(a.map(q=>q.stem.normalize('NFKC').replace(/[\\s_，。,.、？?]/g,''))).size,65);assert(a.slice(0,30).every(q=>q.type==='单选'&&q.answer.length===1));assert(a.slice(30,35).every(q=>q.type==='多选'&&answerKeys(q).size>1));assert(a.slice(35).every(q=>q.type==='判断'))}")
    test("const multi=BANK.find(q=>q.type==='多选'&&q.answer==='AB');assert(!checkAnswer(multi,['A']));assert(!checkAnswer(multi,['A','B','C']));assert(checkAnswer(multi,['B','A']))")
    test("for(const mode of ['practice','exam','learn']){let questions=makeExam();state={mode,questions,idx:30,picks:questions.map(()=>[]),done:questions.map(()=>false),config:{},source:'normal'};state.picks[30]=['A'];saveDraft()}drafts.clear();for(const mode of ['practice','exam','learn']){assert.equal(draft(mode).idx,30);assert.equal(draft(mode).picks[30][0],'A')}saveDraft(true);assert(!draft('learn')&&draft('exam')&&draft('practice'))")
    test(`
      const full = 3600000, start = 10000000
      assert.equal(EXAM_MS, full)
      assert.equal(formatDuration(full),'60:00')
      assert.equal(formatDuration(1),'00:01')
      assert.equal(formatDuration(0),'00:00')
      assert.equal(examRemaining({},start),full)
      const end = start+full
      const attempt = {deadline:end}
      assert.equal(examRemaining(attempt,end+1),0)
      assert.equal(examRemaining(attempt,end),0)
      assert.equal(examRemaining(attempt,end-123),123)
      state = {mode:'exam',questions:makeExam(),idx:3,config:{},source:'normal',
        picks:Array.from({length:65},()=>[]),done:Array(65).fill(false),deadline:end}
      for (const mode of ['practice','learn']) {
        state.mode = mode
        saveDraft()
      }
      state.mode = 'exam'
      state.picks[3] = ['A']
      saveDraft()
      drafts.clear()
      const activePaper = draft('exam')
      assert.equal(examRemaining(activePaper,start+90000),full-90000)
      assert.equal(activePaper.picks[3][0],'A')
      state.remainingMs = examRemaining(activePaper,start+90000)
      delete state.deadline
      saveDraft()
      drafts.clear()
      const pausedPaper = draft('exam')
      assert.equal(formatDuration(examRemaining(pausedPaper,end+full)),'58:30')
      assert.equal(pausedPaper.idx,3)
      saveDraft(true)
      drafts.clear()
      assert.equal(draft('exam'),null)
      assert(draft('practice') && draft('learn'))
    `)
    console.log('模考 60 分钟计时、截止边界、暂停续考和清除单卷存档通过检查。')
    console.log('1,000 套试卷、全选判定和三种模式的独立存档通过检查。')
  }
  console.log(entry,'资源路径、元素编号和判题逻辑通过检查。')
}

for(const file of ['README.md','legacy/README.md','data/README.md','CONTRIBUTING.md','CHANGELOG.md','docs/publish.md']){
  for(const [,target] of read(file).matchAll(/\]\(([^)#]+)(?:#[^)]+)?\)/g)){
    if(!target.startsWith('https://'))assert(existsSync(new URL(target,new URL(file,root))),file+' 找不到 '+target)
  }
}
process.argv.push('--check')
await import('./maps.mjs')
console.log('文档链接与概念图通过检查。')
