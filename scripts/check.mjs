import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import vm from 'node:vm'
import { root, read, bank, versions } from './shared.mjs'

const ids = new Set()
const exceptions = []
for (const q of bank) {
  assert(q.id && !ids.has(q.id), '重复或缺失编号 ' + q.id)
  ids.add(q.id)
  assert(q.stem && q.chapter && q.answer && ['单选','多选','判断'].includes(q.type), q.id)
  const keys = q.options.map(o => o.key)
  assert(keys.length >= 2 && new Set(keys).size === keys.length, q.id)
  assert([...q.answer].every(k => keys.includes(k)), '找不到答案选项 ' + q.id)
  if ((q.type === '多选') !== (new Set(q.answer).size > 1)) exceptions.push(q.id)
}
const counts = ['单选','多选','判断'].map(t => bank.filter(q => q.type === t).length)
assert.deepEqual(counts, [380,199,401], '请核对题量和文档')
assert.equal(bank.filter(q => q.key).length,214)
assert.equal(new Set(bank.map(q => q.chapter)).size,14)
assert.equal(exceptions.length,19,'请核对题型异常清单')
for (const id of exceptions) assert(read('data/README.md').includes(id),id)
console.log('题库通过检查，共', bank.length,'题。已登记的题型异常',exceptions.length,'道。')

for (const {entry,dir} of versions) {
  const html=read(entry)
  const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1])
  assert.equal(scripts.length,2)
  assert.equal(read(dir+scripts[0]),read('data/questions.js'))
  const app=read(dir+scripts[1])
  const css=html.match(/<link rel="stylesheet" href="([^"]+)">/)[1]
  assert(read(dir+css).length>0)
  const elements=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
  assert.equal(new Set(elements).size,elements.length)
  for(const [,id] of app.matchAll(/\$\('([\w-]+)'\)/g))assert(elements.includes(id),entry+' 缺少 '+id)
  assert.match(app,/\ninit\(\);\s*$/)
  const cache=new Map()
  const context=vm.createContext({
    localStorage:{
      getItem:k=>cache.get(k)??null, setItem:(k,v)=>cache.set(k,v), removeItem:k=>cache.delete(k)
    },
    assert
  })
  vm.runInContext(read('data/questions.js'),context)
  vm.runInContext(app.replace(/\ninit\(\);\s*$/,''),context)
  const test = s=>vm.runInContext(s,context,{timeout:15000})
  test("for(const q of BANK){assert(checkAnswer(q,q.options.filter(o=>isAnswerOption(q,o.key)).map(o=>o.key)),q.id);assert(!checkAnswer(q,[]),q.id)}")
  if(!dir) {
    test("for (let i=0;i<1000;i++){const a=makeExam();assert.equal(a.length,65);assert.equal(new Set(a.map(q=>q.stem)).size,65);assert(a.slice(0,30).every(q=>q.type==='单选'&&q.answer.length===1));assert(a.slice(30,35).every(q=>q.type==='多选'&&answerKeys(q).size>1));assert(a.slice(35).every(q=>q.type==='判断'))}")
    test("const multi=BANK.find(q=>q.type==='多选'&&q.answer==='AB');assert(!checkAnswer(multi,['A']));assert(!checkAnswer(multi,['A','B','C']));assert(checkAnswer(multi,['B','A']))")
    test("for(const mode of ['practice','exam','learn']){let questions=makeExam();state={mode,questions,idx:30,picks:questions.map(()=>[]),done:questions.map(()=>false),config:{},source:'normal'};state.picks[30]=['A'];saveDraft()}drafts.clear();for(const mode of ['practice','exam','learn']){assert.equal(draft(mode).idx,30);assert.equal(draft(mode).picks[30][0],'A')}saveDraft(true);assert(!draft('learn')&&draft('exam')&&draft('practice'))")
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
