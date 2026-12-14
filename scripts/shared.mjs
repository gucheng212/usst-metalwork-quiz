import { readFileSync } from 'node:fs'
export const root = new URL('../', import.meta.url)
export const read = file => readFileSync(new URL(file, root), 'utf8').replaceAll('\r\n', '\n')
const match = read('data/questions.js').match(/^const BANK = (\[[\s\S]*\]);\s*$/)
if (!match) throw Error('题库必须使用 const BANK = [ ... ]; 格式')
export const bank = JSON.parse(match[1])
export const versions = [
  { entry: 'index.html', dir: '', output: '金工实习刷题-升级版.html' },
  { entry: 'legacy/index.html', dir: 'legacy/', output: '金工实习刷题.html' }
]
