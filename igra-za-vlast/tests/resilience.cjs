// Отказы вокруг сохранения: аварийное закрытие Chrome, две вкладки, сеть пропала, испорченное и недоступное хранилище.
// node tests/resilience.cjs [URL] [сценарии...]
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {execSync}=require('node:child_process')
const {ENGINE,LOCAL,launch,attach,rng,humanStep,playUntil,inventory}=require('./lib.cjs')
const url=process.argv[2]&&process.argv[2]!=='local'?process.argv[2]:LOCAL
const only=process.argv.slice(3)
const R=rng(11)
const ready=page=>page.waitForFunction(()=>typeof G!=='undefined'&&G&&$('map').children.length)
const gameOf=T=>T.ev(()=>JSON.stringify(G))
async function startMatch(T,n=3){
 await T.click('mode match');if(!await T.has('fresh match '+n))await T.click('mode match')
 await T.click('fresh match '+n);await T.ev(()=>{speed=5})
 assert.ok(await playUntil(T,R,()=>G.stage==='preRoll'&&!robot()&&G.turnNo>G.players.length))
}

const TESTS={
 // Chrome убит целиком (как при сбое или выгрузке системой). Через сколько после хода он уже на диске.
 async killChrome(){
  const out=[]
  const delays=(process.env.KILL_DELAYS||'100,2000,6000').split(',').map(Number)
  for(const delay of delays){
   const dir=fs.mkdtempSync(path.join(os.tmpdir(),'igra-kill-'))
   let T=await launch({url,userDataDir:dir})
   await startMatch(T)
   // Без ботов в ожидании: после перезапуска сравниваем ровно то, что лежало на диске.
   await T.ev(()=>{speed=400;G.players.forEach(p=>p.bot=false);render()})
   const prev=await gameOf(T)
   await T.page.waitForTimeout(7000)
   await T.click('roll');await T.ev(()=>{if($('popup').open)$('popup').close()})
   const want=await gameOf(T)
   await T.page.waitForTimeout(delay)
   const pids=execSync(`pgrep -f -- "--user-data-dir=${dir}" || true`).toString().trim().split('\n').filter(Boolean)
   assert.ok(pids.length,'не найден процесс Chrome')
   for(const pid of pids)try{process.kill(+pid,'SIGKILL')}catch{}
   // У WebKit хранилище живёт в отдельных служебных процессах Playwright: убиваем и их.
   if(ENGINE==='webkit')execSync('pkill -9 -f "ms-playwright/webkit-.*/com.apple.WebKit" || true')
   await T.ctx.close().catch(()=>{})
   T=await launch({url,userDataDir:dir,init:()=>{window.__raw=localStorage.getItem('talun-school-mac-2')}})
   await ready(T.page)
   await T.page.waitForFunction(()=>window.vaultReady,null,{timeout:10000}).catch(()=>{})
   const got=await T.ev(()=>mode==='match'?JSON.stringify(G):null)
   const disk=await T.ev(()=>{const s=JSON.parse(__raw);return s?.saved?.match?JSON.stringify(s.saved.match.G):null})
   const before=JSON.parse(want),after=got&&JSON.parse(got)
   out.push(`${delay} мс: ${disk===want?'':'(в localStorage старая позиция) '}${got===want?'ход сохранён':got===prev?'откат на один ход':!after?'на диске нет партии':'на диске ход '+after.turnNo+' '+after.stage+' вместо '+before.turnNo+' '+before.stage}`)
   assert.ok(got===want||got===prev,'после аварии Chrome партия не совпала ни с последним, ни с предыдущим ходом')
   if(delay>=+(process.env.KILL_SAFE||1000))assert.equal(got,want,'ход не записан на диск через '+delay+' мс')
   await T.close()
   fs.rmSync(dir,{recursive:true,force:true})
  }
  return out.join('; ')
 },

 // Партия открыта в двух вкладках. Устаревшая вкладка не должна затирать свежий ход другой.
 async twoTabs(){
  const A=await launch({url})
  try{
   await startMatch(A)
   const pageB=await A.ctx.newPage(),B=await attach(pageB)
   await pageB.goto(A.url,{timeout:120000});await ready(pageB)
   assert.equal(await gameOf(B),await gameOf(A))
   // В первой вкладке проходит круг ходов.
   await A.page.bringToFront()
   await A.click('roll');await A.ev(()=>{if($('popup').open)$('popup').close()})
   assert.ok(await playUntil(A,R,()=>G.stage==='preRoll'&&!robot()))
   const fresh=await gameOf(A)
   // Вторая вкладка должна увидеть свежую партию, а её действие не должно вернуть старую.
   await pageB.bringToFront();await pageB.waitForTimeout(300)
   const seen=await gameOf(B)
   // Игрок продолжает во второй вкладке: бросок или ход по текущему экрану.
   await B.ev(()=>{speed=400})
   const st=await humanStep(B,R)
   await A.page.bringToFront();await A.page.reload();await ready(A.page)
   const afterReload=JSON.parse(await gameOf(A)),want=JSON.parse(fresh)
   assert.ok(afterReload.turnNo>=want.turnNo,'вкладка с устаревшей партией затёрла свежий ход: ход '+afterReload.turnNo+' вместо '+want.turnNo)
   assert.equal(seen,fresh,'вторая вкладка показывает устаревшую партию (шаг '+st+')')
   assert.deepEqual([...A.errors,...B.errors],[])
   return 'вторая вкладка подхватывает ход, старое состояние не возвращается'
  }finally{await A.close()}
 },

 // Сеть пропала посреди партии.
 async offline(){
  const T=await launch({url})
  try{
   await startMatch(T)
   await T.ctx.setOffline(true)
   for(let i=0;i<30;i++){const st=await humanStep(T,R);if(st===null)await T.page.waitForTimeout(15)}
   assert.ok(await playUntil(T,R,()=>!robot()&&G.stage==='preRoll'))
   await T.ev(()=>{speed=400})
   // Вопрос наставнику без сети получает местный ответ.
   await T.page.fill('#question','Что даст 8?');await T.page.press('#question','Enter')
   await T.page.waitForFunction(()=>!$('answer').hidden&&$('answer').textContent.length>20,null,{timeout:15000})
   const want=await gameOf(T)
   let offlineReload='страница открылась'
   if(/^https?:/.test(T.url)){
    try{await T.page.reload({timeout:15000});await ready(T.page)}catch{offlineReload='без сети не открывается'}
   }
   await T.ctx.setOffline(false)
   if(offlineReload!=='страница открылась'){await T.page.goto(T.url);await ready(T.page)}
   assert.equal(await gameOf(T),want,'после возврата сети партия другая')
   assert.deepEqual(await inventory(T),[])
   assert.deepEqual(T.errors.filter(e=>!/Failed to fetch|NetworkError|net::/.test(e)),[])
   return 'ходы и местный наставник без сети работают; перезагрузка без сети: '+offlineReload+'; после сети партия на месте'
  }finally{await T.close()}
 },

 // Испорченное сохранение не ломает запуск, исправные режимы остаются.
 async corrupt(){
  const T=await launch({url})
  try{
   await startMatch(T)
   const match=await gameOf(T)
   await T.ev(()=>{const s=JSON.parse(localStorage.getItem(key));s.saved.sand={G:{v:2,hexes:[]}};s.saved.lesson='мусор';localStorage.setItem(key,JSON.stringify(s))})
   await T.page.reload();await ready(T.page)
   assert.equal(await gameOf(T),match,'исправная партия потерялась рядом с испорченным режимом')
   await T.ev(()=>localStorage.setItem(key,'{не json'))
   await T.page.reload();await ready(T.page)
   assert.ok(await T.ev(()=>G.hexes.length===19))
   assert.deepEqual(T.errors,[])
   return 'битый режим отброшен, остальные на месте; нечитаемый localStorage не ломает запуск'
  }finally{await T.close()}
 },

 // Браузер не даёт писать (переполнение или запрет). Игрок должен узнать, что прогресс не сохранится.
 async storageDenied(){
  const T=await launch({url})
  try{
   await T.page.addInitScript(()=>{Storage.prototype.setItem=function(){throw new DOMException('QuotaExceededError','QuotaExceededError')}})
   await T.page.reload();await ready(T.page)
   await startMatch(T)
   assert.equal(await T.ev(()=>mem),false)
   // Всплывающая строка может смениться другим сообщением, надпись у номера хода остаётся.
   const warned=await T.ev(()=>$('status').textContent)
   assert.match(warned,/^Без сохранения/,'нет предупреждения, что партия не сохраняется: '+warned.slice(0,160))
   assert.deepEqual(T.errors,[])
   return 'игра идёт, игрок предупреждён'
  }finally{await T.close()}
 },

 // Вкладка ушла в фон (телефон заблокирован) во время хода ботов и вернулась.
 async background(){
  const T=await launch({url})
  try{
   await startMatch(T)
   await T.click('roll');await T.ev(()=>{if($('popup').open)$('popup').close()})
   assert.ok(await playUntil(T,R,()=>G.stage==='main'&&!robot()))
   await T.ev(()=>{speed=400;command('end')})
   if(ENGINE==='chromium'){const cdp=await T.ctx.newCDPSession(T.page);await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:false})}
   const other=await T.ctx.newPage();await other.goto('about:blank');await other.bringToFront()
   await other.waitForTimeout(4000)
   await T.page.bringToFront()
   await T.page.waitForFunction(()=>!robot(),null,{timeout:30000})
   assert.deepEqual(await inventory(T),[])
   assert.deepEqual(T.errors,[])
   return 'боты доходили в фоне, ход вернулся к игроку'
  }finally{await T.close()}
 },
}

;(async()=>{
 let failed=0
 for(const [name,fn] of Object.entries(TESTS)){
  if(only.length&&!only.includes(name))continue
  try{console.log('ok  ',name,'-',await fn())}
  catch(e){failed++;console.log('FAIL',name,'-',e.message.split('\n')[0])}
 }
 process.exit(failed?1:0)
})()
