import { readFileSync, writeFileSync } from 'node:fs'
import { root, bank } from './shared.mjs'

const palette = ['#1755bf', '#007565', '#985000', '#6c43a6']
const ink = '#132b49'
const muted = '#48617b'
const font = 'Microsoft YaHei, PingFang SC, Noto Sans CJK SC, sans-serif'
const rect = (x,y,w,h,fill,r=12) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
const line = (d,color='#a1b6cc',width=2) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
const label = (x,y,msg,size=21,color=ink,weight=500,anchor='start') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${color}">${msg}</text>`
const center = (x,y,msg,size,color,weight) => label(x,y,msg,size,color,weight,'middle')
const arrow = (x,y,w,color) => line(`M${x} ${y}h${w}m-8 -7 8 7-8 7`,color,2.5)

function save(name,title,desc,h,items){
  const file = new URL('docs/maps/'+name+'.svg',root)
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1240 ${h}" width="1240" height="${h}" role="img" aria-labelledby="title desc" font-family="${font}">`,
    '<title id="title">'+title+'</title>', '<desc id="desc">'+desc+'</desc>',
    rect(0,0,1240,h,'#f4f7fc',20),rect(40,36,6,36,palette[0],3),
    label(62,65,title,32,ink,700),label(1200,62,'金工实习 B',22,muted,600,'end'),
    ...items,'</svg>',''
  ].join('\n')
  if(process.argv.includes('--check')){
    if(readFileSync(file,'utf8').replaceAll('\r\n','\n')!==svg)throw Error(name+' 已过期，请运行 node scripts/maps.mjs')
  }else writeFileSync(file,svg)
}

const groups = [
  ['切削与手工加工',['车削','铣削','磨削','钳工']],
  ['成形、连接与热处理',['铸造','锻造','焊接','热处理']],
  ['数控与特种加工',['数控','特种加工']],
  ['测量与综合知识',['测量','安全','通用','综合']]
]
const count = name=>bank.filter(q=>q.chapter===name).length
const chapters=groups.flatMap(g=>g[1])
if(new Set(chapters).size!==chapters.length || chapters.some(n=>!count(n)) || bank.some(q=>!chapters.includes(q.chapter)))throw Error('请更新章节分组')
const nodes=[
  rect(395,101,450,65,ink,14),
  center(620,143,chapters.length+' 个章节  ·  '+bank.length+' 道题',26,'#fff',700),
  line('M620 166v24M176 190H1064')
]
groups.forEach(([group,items],i)=>{
  const color=palette[i], x=40+i*296, n=items.reduce((total,name)=>total+count(name),0)
  nodes.push(line(`M${x+136} 190v26`),rect(x,216,272,84,color),
    center(x+136,251,group,22,'#fff',700),center(x+136,282,n+' 题',19,'#fff'))
  items.forEach((name,j)=>{
    const y=318+j*63
    nodes.push(line(`M${x+14} ${j?y-36:300} V${y+26}h19`,color),
      rect(x+33,y,239,51,'white',9),label(x+48,y+33,name,21,ink,600),
      label(x+256,y+33,count(name)+' 题',19,color,600,'end'))
  })
})
nodes.push(label(40,609,'按复习主题归类。每章题量来自当前题库，模拟卷按题型抽题。',20,muted))
save('chapters','章节概念图','从四个复习主题找到对应的章节与题量。',645,nodes)

function flow(name,title,rows,foot){
  const a=[]
  rows.forEach(([mode,steps],i)=>{
    const y=104+i*118,c=palette[i]
    a.push(rect(40,y,180,94,c),center(130,y+56,mode,25,'#fff',700))
    steps.forEach(([head,sub],j)=>{
      const x=264+j*325
      a.push(arrow(x-35,y+47,25,c),rect(x,y,286,94,'white'),
        center(x+143,y+40,head,23,ink,700),center(x+143,y+72,sub,18,muted))
    })
  })
  a.push(rect(40,468,1160,60,'#e2ebf9'),center(620,506,foot,21,ink,600))
  save(name,title,rows.map(([m,s])=>m+'：'+s.map(p=>p[0]).join(' → ')).join('。'),560,a)
}
flow('modes','从选题到复习',[
  ['刷题模式',[['设置范围','题型、章节、题量与顺序'],['提交答案','多选和特殊题手动确认'],['查看解析','答错收录，答对移出']]],
  ['背题模式',[['选择题目','可从收藏夹开始'],['对照答案','正确选项直接高亮'],['阅读解析','不判分，不改变错题本']]],
  ['模拟考试',[['随机抽取 65 题','单选 30 · 多选 5 · 判断 30'],['答题卡导航','限时 60 分钟，到时交卷'],['交卷复盘','答对题数与正确率']]]
],'三种模式各保存一组进度。收藏夹和错题本用于集中复习。')
flow('legacy','原版练习流程',[
  ['随机刷题',[['选择范围','全题库或重点题'],['逐题作答','单选和判断即时判题'],['查看结果','核对答案与解析']]],
  ['查看题库',[['筛选章节','按题型和章节缩小范围'],['搜索关键词','匹配题干和选项'],['练习筛选结果','由浏览进入作答']]],
  ['错题复习',[['答错后收录','本机浏览器保存'],['重新练习','本次错题或整个错题本'],['答对后移出','保留仍需练习的题目']]]
],'原版多选停顿 0.9 秒后自动提交，也可按 Enter 立即提交。')
