// Сохранение партии: перезагрузка, закрытая вкладка и падение вкладки на разных этапах хода.
// node tests/persistence.cjs [URL]
const assert=require('node:assert/strict')
const {ENGINE,LOCAL,launch,attach,rng,humanStep,playUntil,inventory}=require('./lib.cjs')
const url=process.argv[2]&&process.argv[2]!=='local'?process.argv[2]:LOCAL

const stored=T=>T.ev(()=>{const s=JSON.parse(localStorage.getItem(key));return {mode:s.mode,G:s.saved[s.mode].G,step:s.saved[s.mode].step}})
const live=T=>T.ev(()=>({mode,G:JSON.parse(JSON.stringify(G)),step}))
const humanTurn=()=>!robot()&&G.stage!=='over'

// Как дойти до этапа. Каждый сценарий начинает новую партию на четверых, где человек - игрок 0.
const R=rng(7)
async function fresh(T,n=4,kind='match'){
 if(kind==='hotseat'){
  await T.click('mode sand');if(!await T.has('setupMenu'))await T.click('mode sand')
  await T.click('setupMenu');await T.click('setupAll '+n)
 }else{
  await T.click('mode match')
  if(!await T.has('fresh match '+n))await T.click('mode match')
  await T.click('fresh match '+n)
 }
 await T.ev(()=>{speed=5})
}
const secondRound=async T=>{assert.ok(await playUntil(T,R,()=>G.stage==='preRoll'&&!robot()&&G.turnNo>G.players.length))}

const SCENARIOS={
 async setupCamp(T){await fresh(T);assert.ok(await playUntil(T,R,()=>G.stage==='setupCamp'&&!robot()))},
 async setupRoad(T){await fresh(T);assert.ok(await playUntil(T,R,()=>G.stage==='setupRoad'&&!robot()))},
 async secondCamp(T){await fresh(T);assert.ok(await playUntil(T,R,()=>G.stage==='setupCamp'&&!robot()&&G.setupI>=4))},
 async preRoll(T){await fresh(T);await secondRound(T)},
 async main(T){await fresh(T);await secondRound(T);await T.click('roll');await T.ev(()=>G.stage==='main'||$('popup').close())},
 async toolChosen(T){
  await fresh(T);await secondRound(T)
  await T.ev(()=>change(()=>{G.stage='main';G.dice=[2,3];RES.forEach(r=>{G.bank[r]-=2;G.players[0].res[r]+=2})}))
  await T.click('build road')
 },
 async tradeOpen(T){
  await fresh(T);await secondRound(T)
  await T.ev(()=>change(()=>{G.stage='main';G.dice=[2,3];RES.forEach(r=>{G.bank[r]-=2;G.players[0].res[r]+=2})}))
  await T.click('trade')
 },
 async discard(T){
  await fresh(T);await secondRound(T)
  await T.ev(()=>change(()=>{RES.forEach(r=>{const n=Math.min(2,G.bank[r]);G.bank[r]-=n;G.players[0].res[r]+=n});roll([3,4])}))
  assert.equal(await T.ev(()=>G.stage),'discard')
  await T.click('toss wood 1')
 },
 async robber(T){
  await fresh(T);await secondRound(T)
  await T.ev(()=>change(()=>{G.players.forEach((p,i)=>RES.forEach(r=>{G.bank[r]+=p.res[r];p.res[r]=0}));roll([3,4])}))
  assert.equal(await T.ev(()=>G.stage),'robber')
 },
 async steal(T){
  await fresh(T);await secondRound(T)
  await T.ev(()=>change(()=>{G.stage='steal';G.victims=[1,2];G.afterRobber='main';G.dice=[3,4]
   for(const v of [1,2])if(!sum(G.players[v].res)){G.bank.wood--;G.players[v].res.wood++}}))
 },
 async freeRoads(T){
  await fresh(T);await secondRound(T)
  await T.ev(()=>change(()=>{G.stage='freeRoads';G.freeRoads=2;G.dice=[2,3]}))
  const m=await T.page.locator('.mark:visible').evaluateAll(es=>es.map(e=>e.dataset.do))
  await T.click(m[0])
  const b=T.page.locator('#confirmPlace:visible [data-do^="confirm "]');if(await b.count())await b.first().click()
  assert.equal(await T.ev(()=>G.freeRoads),1)
 },
 async botTurn(T){
  await fresh(T);await secondRound(T);await T.click('roll')
  await T.ev(()=>{if($('popup').open)$('popup').close()})
  await playUntil(T,R,()=>G.stage==='main'&&!robot())
  await T.ev(()=>{speed=400;command('end')})
  assert.ok(await T.ev(()=>robot()))
 },
 async over(T){
  await fresh(T,2);await T.ev(()=>{speed=5})
  assert.ok(await playUntil(T,R,()=>G.stage==='over',5000))
 },
 async hotseat(T){
  await fresh(T,3,'hotseat')
  for(let i=0;i<60;i++)if(await humanStep(T,R)==='over')break
 },
 async lesson(T){
  await T.click('mode lesson')
  if(await T.has('jump 3'))await T.click('jump 3')
  else await T.ev(()=>jump(3))
 },
}

async function restart(T,how){
 const ctx=T.page.context()
 if(how==='reload'){await T.page.reload({timeout:120000});return T}
 if(how==='close')await T.page.close({runBeforeUnload:false})
 if(how==='crash'){
  const cdp=await ctx.newCDPSession(T.page)
  const crashed=new Promise(r=>T.page.once('crash',r))
  cdp.send('Page.crash').catch(()=>{})
  await crashed
  await T.page.close().catch(()=>{})
 }
 const page=await ctx.newPage()
 const N=await attach(page,{hasTouch:T.hasTouch})
 await page.goto(T.url,{timeout:120000})
 return {...T,...N,url:T.url}
}

;(async()=>{
 const only=process.argv.slice(3)
 const names=Object.keys(SCENARIOS).filter(n=>!only.length||only.includes(n))
 const rows=[]
 // Падение вкладки вызывается через протокол Chrome, в WebKit его нет.
 for(const how of ENGINE==='chromium'?['reload','close','crash']:['reload','close']){
  let T=await launch({url,profile:process.env.PROFILE||'desktop'})
  try{
   for(const name of names){
    await SCENARIOS[name](T)
    const before=await live(T),saved=await stored(T)
    // Инвариант: всё, что видно на экране, уже лежит в хранилище.
    assert.deepEqual(saved,{mode:before.mode,G:before.G,step:before.step},name+': состояние не записано до '+how)
    T=await restart(T,how)
    await T.page.waitForFunction(()=>typeof G!=='undefined'&&G&&$('map').children.length)
    const after=await live(T)
    assert.deepEqual(after,before,name+': после '+how+' партия отличается')
    assert.deepEqual(await inventory(T),[],name+': нарушен учёт после '+how)
    // Партия продолжается: несколько шагов людей и ботов без ошибок.
    if(name!=='lesson'&&name!=='over'){
     await T.ev(()=>{speed=5})
     let moved=0
     for(let i=0;i<40&&moved<12;i++){const st=await humanStep(T,R);if(st==='over')break;if(st===null)await T.page.waitForTimeout(15);else moved++}
     const progressed=await T.ev(s=>JSON.stringify(G)!==s,JSON.stringify(after.G))
     assert.ok(progressed,name+': партия не продолжилась после '+how)
     assert.deepEqual(await inventory(T),[])
    }
    assert.deepEqual(T.errors,[],name+': ошибки страницы после '+how)
    rows.push(how+' '+name+' '+after.G.stage)
   }
  }finally{await (T.browser?T.browser.close():T.ctx.close())}
 }
 console.log(rows.join('\n'))
 console.log('Проверено восстановлений:',rows.length)
})().catch(e=>{console.error(e);process.exit(1)})
