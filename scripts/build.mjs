import { mkdirSync, writeFileSync } from 'node:fs'
import { root, read, versions } from './shared.mjs'

mkdirSync(new URL('dist/', root), {recursive:true})
for (const { entry, dir, output } of versions) {
  const html = read(entry)
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) =>
      '<style>\n' + read(dir + file) + '</style>')
    .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
      const text = read(dir + file)
      if (/<\/script\b/i.test(text)) throw Error(file + ' 包含脚本结束标签，请将 < 转义为 \\u003c')
      return '<script>\n' + text + '</script>'
    })
  if (/<(?:script|link)\b[^>]+(?:src|href)=/.test(html)) throw Error('有资源尚未合并')
  writeFileSync(new URL('dist/' + output, root), html)
  console.log('已生成 dist/' + output)
}
