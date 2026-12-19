// Замер задержек в полной партии через интерфейс.
// node tests/perf.cjs [URL] [desktop|phone] [игроков] [зерно] [match|hotseat]
// hotseat - «Расстановка с нуля» в песочнице: все цвета за людьми, как при игре с друзьями за одним устройством.
const assert=require('node:assert/strict')
const {LOCAL,launch,rng,humanStep,inventory}=require('./lib.cjs')
const [url=LOCAL,profile='desktop',players='4',seed='1',kind='match']=process.argv.slice(2)
const pct=(a,p)=>a.length?+a.slice().sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*p))].toFixed(1):0
;(async()=>{
 const t0=Date.now()
 const T=await launch({url:url==='local'?LOCAL:url,profile})
 try{
  const load=await T.ev(()=>{const n=performance.getEntriesByType('navigation')[0];return {dcl:Math.round(n.domContentLoadedEventEnd),load:Math.round(n.loadEventEnd),bytes:n.transferSize||n.encodedBodySize}})
  await T.ev(()=>{
   window.__m={render:[],persist:[],bytes:[],events:[],long:[]}
   const r0=render,p0=persist
   render=function(...a){const t=performance.now();const x=r0.apply(this,a);__m.render.push(performance.now()-t);return x}
   persist=function(){const t=performance.now();p0();__m.persist.push(performance.now()-t);__m.bytes.push(localStorage.getItem(key)?.length||0)}
   new PerformanceObserver(l=>l.getEntries().forEach(e=>__m.events.push([e.name,e.duration]))).observe({type:'event',durationThreshold:16,buffered:true})
   new PerformanceObserver(l=>l.getEntries().forEach(e=>__m.long.push(e.duration))).observe({type:'longtask',buffered:true})
  })
  await T.ev(()=>{__m.long=[]})
  const R=rng(+seed)
  if(kind==='hotseat'){await T.click('mode sand');if(!await T.has('setupMenu'))await T.click('mode sand');await T.click('setupMenu');await T.click('setupAll '+players)}
  else{await T.click('mode match');await T.click('fresh match '+players)}
  await T.ev(()=>{speed=45})
  let steps=0,human=0
  const started=Date.now()
  while(steps++<6000){
   const st=await humanStep(T,R)
   if(st==='over')break
   if(st===null){await T.page.waitForTimeout(20);continue}
   human++
  }
  const m=await T.ev(()=>({...__m,over:G.stage,turn:G.turnNo,winner:G.winner,storage:mem}))
  const bad=await inventory(T)
  const report={url:T.url.slice(0,60),profile,players:+players,kind,seed:+seed,load,turns:m.turn,over:m.over,human,
   seconds:Math.round((Date.now()-started)/1000),
   render:{n:m.render.length,p50:pct(m.render,.5),p95:pct(m.render,.95),max:pct(m.render,1)},
   persist:{p50:pct(m.persist,.5),p95:pct(m.persist,.95),max:pct(m.persist,1),kb:Math.round(Math.max(...m.bytes)/1024)},
   events:{n:m.events.length,p95:pct(m.events.map(e=>e[1]),.95),max:pct(m.events.map(e=>e[1]),1),over200:m.events.filter(e=>e[1]>200).length,slow:m.events.filter(e=>e[1]>200).map(e=>e[0]+' '+Math.round(e[1])).slice(0,8)},
   longtasks:{n:m.long.length,max:pct(m.long,1)},
   storage:m.storage,bad,errors:T.errors.slice(0,5)}
  console.log(JSON.stringify(report))
  assert.equal(m.over,'over','партия не завершилась')
  assert.deepEqual(bad,[])
  assert.deepEqual(T.errors,[])
  assert.ok(m.storage,'сохранение недоступно')
 }finally{await T.close()}
 console.error('Время',Math.round((Date.now()-t0)/1000),'с')
})().catch(e=>{console.error(e);process.exit(1)})
