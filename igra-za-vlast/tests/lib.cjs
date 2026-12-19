// Общие помощники браузерных проверок: запуск Chrome, профили экрана и ход человека через интерфейс.
const playwright=require('playwright')
// ENGINE=webkit запускает движок Safari; по умолчанию Chrome.
const ENGINE=process.env.ENGINE||'chromium'
const engine=playwright[ENGINE],channel=ENGINE==='chromium'?{channel:'chrome'}:{}
const {pathToFileURL}=require('node:url')
const path=require('node:path')

const LOCAL=pathToFileURL(path.join(__dirname,'..','index.html')).href
const PROFILES={
 desktop:{viewport:{width:1440,height:900}},
 phone:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:3,cpu:4},
}

function rng(seed){let s=seed>>>0||1;return()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)}

async function attach(page,opts={}){
 const errors=[]
 page.on('pageerror',e=>errors.push('pageerror: '+e.message))
 page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(m.text()))errors.push('console: '+m.text())})
 page.setDefaultTimeout(opts.timeout||8000)
 if(opts.cpu&&ENGINE==='chromium'){const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:opts.cpu})}
 const ev=(fn,arg)=>page.evaluate(fn,arg)
 const act=s=>page.locator(`[data-do="${s}"]:visible`).first()
 const click=async s=>{const el=act(s);if(opts.hasTouch)await el.tap();else await el.click()}
 const has=s=>page.locator(`[data-do="${s}"]:visible`).count()
 return {page,errors,ev,act,click,has,hasTouch:!!opts.hasTouch}
}

async function launch({url=LOCAL,profile='desktop',userDataDir,headless=true,init}={}){
 const p={...PROFILES[profile]}
 const cpu=p.cpu;delete p.cpu
 let browser,ctx
 if(userDataDir){ctx=await engine.launchPersistentContext(userDataDir,{...channel,headless,...p});browser=null}
 else{browser=await engine.launch({...channel,headless});ctx=await browser.newContext(p)}
 if(init)await ctx.addInitScript(init)
 const page=ctx.pages()[0]||await ctx.newPage()
 const T=await attach(page,{cpu,hasTouch:p.hasTouch})
 await page.goto(url,{waitUntil:'load',timeout:120000})
 await page.waitForFunction(()=>typeof G!=='undefined'&&G&&document.querySelectorAll('#map [data-do^="hex "]').length===19)
 return {...T,browser,ctx,url,profile,close:()=>browser?browser.close():ctx.close()}
}

// Снимок состояния, который должен пережить перезагрузку.
const snapshot=T=>T.ev(()=>JSON.stringify({mode,G}))

// Проверка сохранности ресурсов, построек и карт.
const inventory=T=>T.ev(()=>{
 const out=[]
 for(const r of RES){const t=G.bank[r]+G.players.reduce((s,p)=>s+p.res[r],0);if(t!==25)out.push('bank '+r+' '+t);if(G.bank[r]<0||G.players.some(p=>p.res[r]<0))out.push('neg '+r)}
 G.players.forEach((p,i)=>{
  if(p.left.road+G.roads.filter(b=>b===i).length!==15)out.push('roads '+i)
  if(p.left.camp+G.verts.filter(b=>b&&b.p===i&&!b.f).length!==5)out.push('camps '+i)
  if(p.left.fort+G.verts.filter(b=>b&&b.p===i&&b.f).length!==4)out.push('forts '+i)
 })
 return out
})

async function confirmIfAsked(T){
 const b=T.page.locator('#confirmPlace:visible [data-do^="confirm "]')
 if(await b.count())await (T.hasTouch?b.first().tap():b.first().click())
}

// Один осмысленный шаг человека через интерфейс. Возвращает название шага или null, если ход у бота.
async function humanStep(T,R){
 const {page,ev,click,has}=T
 const s=await ev(()=>({stage:G.stage,robot:robot(),popup:$('popup').open}))
 if(s.stage==='over')return 'over'
 if(s.popup){await click('close').catch(()=>ev(()=>$('popup').close()));return 'close'}
 if(s.robot)return null
 const marks=()=>page.locator('.mark:visible').evaluateAll(es=>es.map(e=>e.dataset.do))
 if(['setupCamp','setupRoad','freeRoads','robber'].includes(s.stage)){
  const m=await marks()
  if(!m.length)throw new Error('Нет отметок на этапе '+s.stage)
  await click(m[Math.floor(R()*m.length)])
  await confirmIfAsked(T)
  return s.stage
 }
 if(s.stage==='steal'){await page.locator('[data-do^="steal "]:visible').first().click();return 'steal'}
 if(s.stage==='discard'){
  const d=await ev(()=>({n:G.discardQ[0].n,res:{...G.players[G.discardQ[0].p].res}}))
  let left=d.n
  for(const r of ['wood','stone','gold','apple','crystal']){for(let k=Math.min(d.res[r],left);k>0;k--){await click('toss '+r+' 1');left--}}
  await click('discard');return 'discard'
 }
 if(s.stage==='preRoll'){
  const mi=await ev(()=>me().cards.findIndex((c,i)=>c.t==='mage'&&canPlay(G.cur,i)))
  if(mi>=0&&R()<0.5){await click('cards');await click('magic '+mi);await click('cast '+mi);return 'mage'}
  await click('roll');return 'roll'
 }
 if(s.stage==='main'){
  const pc=await ev(()=>me().cards.map((c,i)=>canPlay(G.cur,i)?i:-1).filter(i=>i>=0))
  if(pc.length&&R()<0.4){
   const i=pc[0];await click('cards');await click('magic '+i)
   if(await has('cast '+i)){await click('cast '+i);return 'cast'}
   await click('close')
  }
  for(const k of ['fort','camp','card','road']){
   const en=await page.locator(`[data-do="build ${k}"]:visible:not([disabled])`).count()
   if(en&&(k!=='road'||R()<0.6)){
    await click('build '+k)
    if(k!=='card'){
     const m=await marks()
     if(m.length){await click(m[Math.floor(R()*m.length)]);await confirmIfAsked(T)}
     else await click('cancel')
    }else await click('close').catch(()=>{})
    return 'build '+k
   }
  }
  const tr=await ev(()=>{for(const g of RES){if(me().res[g]>=rate(G.cur,g)+1){const r=RES.filter(x=>x!==g&&G.bank[x]>0).sort((a,b)=>me().res[a]-me().res[b])[0];if(r)return [g,r]}}return null})
  if(tr&&R()<0.7){
   await click('trade');await page.selectOption('#partner','-1');await page.selectOption('#give',tr[0]);await page.selectOption('#get',tr[1])
   const b=page.locator('#deal button')
   if(await b.count()&&!(await b.isDisabled())){await b.click();return 'trade'}
   await click('close');
  }
  await click('end');return 'end'
 }
 throw new Error('Неизвестный этап '+s.stage)
}

// Довести партию до этапа, где выполняется условие, с ходами человека и ботов.
async function playUntil(T,R,cond,max=3000){
 for(let i=0;i<max;i++){
  if(await T.ev(cond))return true
  const st=await humanStep(T,R)
  if(st==='over')return T.ev(cond)
  if(st===null)await T.page.waitForTimeout(10)
 }
 return false
}

module.exports={ENGINE,LOCAL,PROFILES,rng,attach,launch,snapshot,inventory,humanStep,playUntil}
