const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const url=process.argv[2]||pathToFileURL(__dirname+'/index.html').href
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const page=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}})
 page.setDefaultTimeout(5000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const run=fn=>page.evaluate(fn)
 const act=s=>page.locator('[data-do="'+s+'"]:visible').first()
 await page.goto(url)
 const images=await run(async()=>Promise.all(Object.entries(ART).map(async ([name,src])=>{
  const img=new Image();img.src=src;await img.decode()
  return [name,img.naturalWidth,img.naturalHeight]
 })))
 const land=['twood','tstone','tapple','tgold','tcrystal','tcastle','tdesert','tport']
 const cards=['wood','stone','apple','gold','crystal','paths','market','bounty','back','mage14','beast4']
 for(const id of [...land,...cards]){
  const entry=images.find(([name])=>name===id)
  assert.deepEqual(entry?.slice(1),land.includes(id)?[426,492]:[432,650],id)
 }
 assert.ok(await run(()=>document.querySelectorAll('#scores .token path')[1].getAttribute('d')===emblems.road[1]))
 for(let i=0;i<9;i++){
  const match=await page.evaluate(i=>{
   const {type}=G.ports[i]
   inspect('port',i)
   const rate=$('popup').querySelector('svg.portPicture')
   const icon=rate.querySelectorAll('image')[1]
   const valid=rate.querySelector('text').textContent===(type==='any'?'3:1':'2:1') && (type==='any'?!icon:icon.getAttribute('href')===ART[type])
   command('close')
   return valid
  },i)
  assert.ok(match,'Порт '+i)
 }
 console.log('Проверены изображения каталога, значок в счёте и 9 портов')
 await run(()=>loadMode('lesson',true))
 const focus=()=>run(()=>[
  document.querySelectorAll('.cue').length,
  document.querySelectorAll('[data-land="muted"]').length,
  document.querySelectorAll('.woodguide img').length
 ])
 assert.deepEqual(await focus(),[1,18,2])
 await run(()=>command('hint'))
 assert.deepEqual(await focus(),[1,17,2])
 assert.ok(await run(()=>[6,12].every(i=>document.querySelector('[data-do="hex '+i+'"]').dataset.land!=='muted')))
 await run(()=>{command('lesson roll');command('undo')})
 assert.deepEqual(await focus(),[1,18,2])
 await run(()=>command('redo'))
 assert.equal((await focus())[0],0)
 await run(()=>loadMode('match',true,4))
 assert.deepEqual(await focus(),[0,0,0])
 await run(()=>{loadMode('sand',true);command('hint')})
 assert.deepEqual(await focus(),[0,0,0])
 const back=()=>run(()=>[document.querySelector('.res-back .qty').textContent,getComputedStyle(document.querySelector('.res-back img')).filter])
 const empty=await back()
 assert.equal(empty[0],'0')
 await run(()=>{command('editHand');command('adjust mage 1')})
 const one=await back()
 assert.equal(one[0],'1')
 assert.notEqual(one[1],empty[1])
 await run(()=>{command('adjust mage -1');command('close')})
 assert.deepEqual(await back(),empty)
 console.log('Проверены фокус в уроке, подсказка о двух землях, смена режима и рубашка магии')
 for(const [width,height] of [[320,568],[360,740],[390,844],[667,375],[844,390],[768,1024],[910,720],[1024,768],[1280,720],[1366,600],[1440,900]]){
  await page.setViewportSize({width,height})
  await run(()=>loadMode('lesson',true))
  assert.ok(await run(()=>{
   const faces=Array.from(document.querySelectorAll('#rack .front'),el=>el.getBoundingClientRect())
   return faces.length===6&&faces.every((b,i)=>b.left>=0&&b.right<=innerWidth&&(!i||b.left>faces[i-1].right))&&$('panel').scrollWidth<=$('panel').clientWidth+1
  }),'Карты и первое задание '+width+'x'+height)
  await run(()=>{loadMode('sand',true);command('test main');ask('Кто ведёт?')})
  const state=await run(()=>{
   const box=id=>$(id).getBoundingClientRect()
   return [document.body.scrollWidth<=innerWidth,box('answer').bottom<=box('ask').top,
    box('answer').top>=box('panel').bottom||box('answer').bottom<=box('panel').top,
    innerWidth<600||innerHeight>540||box('panel').bottom<=innerHeight,
    innerWidth<=900||document.body.scrollHeight<=innerHeight,
    $('scores').innerText.includes('20')]
  })
  assert.ok(state.every(Boolean),width+'x'+height+' '+state)
 }
 console.log('Проверены 11 размеров окна')
 await page.setViewportSize({width:390,height:844})
 await run(()=>{loadMode('lesson',true);ask('Куда поставить лагерь?')})
 assert.deepEqual(await run(()=>[ghost.k,ghost.i,$('answer').innerText.includes('разведчиком')]),['camp',32,true])
 await run(()=>ask('Что я могу построить?'))
 assert.match(await page.innerText('#answer'),/Лагерь/)
 await run(()=>ask('Кто ведёт?'))
 assert.ok(await run(()=>pnames.every(n=>$('answer').innerText.includes(n.toLowerCase()))))
 await run(()=>ask('Помоги'));assert.ok(await act('hint').count())
 await act('lesson roll').tap()
 assert.match(await page.innerText('.rackDice'),/Выпало 8/)
 assert.equal(await page.locator('.rackDice').isVisible(),true)
 await act('place road 41').tap()
 assert.ok(await run(()=>$('confirmPlace').hidden===false&&step===1))
 await act('unpick').tap();assert.equal(await run(()=>step),1)
 await act('place road 41').tap();await act('confirm road 41').tap()
 assert.equal(await run(()=>step),2)
 await act('place camp 32').focus()
 await page.keyboard.press('Enter')
 assert.equal(await run(()=>step),3)
 assert.ok(await run(()=>getComputedStyle($('map')).touchAction.includes('pan-y')))
 await run(()=>{loadMode('sand',true);command('setupAll 3')})
 assert.ok(await run(()=>G.players.length===3&&G.players.every(p=>!p.bot)&&G.stage==='setupCamp'))
 await run(()=>{loadMode('match',true,4);clearTimeout(timer);initial(4,false);speed=80;render();command('place camp '+validCamps(0)[0]);command('place road '+validRoads(0)[0]);ask('Какой ход лучше?')})
 assert.equal(await run(()=>$('answer').hidden),false)
 await page.waitForFunction(()=>G.setupI>=2)
 await page.waitForFunction(()=>!robot())
 await run(()=>{command('place camp '+validCamps(0)[0]);command('place road '+validRoads(0)[0]);command('roll')})
 const d=await run(()=>G.dice)
 await page.keyboard.press('Control+z')
 assert.deepEqual(await run(()=>G.dice),d)
 await run(()=>command('end'));await page.waitForFunction(()=>!robot())
 assert.deepEqual(await run(()=>{command('undo');return [G.turnNo,undoStack.length]}),[5,0])
 await run(()=>{loadMode('sand',true);command('test main');command('trade')})
 await page.selectOption('#partner','1')
 for(const r of ['give-wood','give-stone','get-apple','get-crystal'])await page.selectOption('#'+r,'1')
 await act('swap 1').click()
 assert.deepEqual(await run(()=>RES.map(r=>G.players[0].res[r])),[0,5,2,4,2])
 await run(()=>command('undo'))
 assert.deepEqual(await run(()=>RES.map(r=>G.players[0].res[r])),[1,6,2,3,1])
 await run(()=>{G.cur=1;G.stage='preRoll';roll([3,4]);render()})
 assert.deepEqual(await run(()=>[G.stage,player()===G.players[0],inTurn()]),['discard',true,0])
 await run(()=>{loadMode('sand',true);command('test main');me().cards.push({t:'paths',turn:0});command('cast 0');command('place road '+validRoads(0)[0]);command('finishPaths')})
 assert.deepEqual(await run(()=>[G.stage,G.freeRoads,G.cur]),['main',0,0])
 await run(()=>{G.cur=1;steal(0,true);render()})
 assert.ok(await run(()=>$('toast').innerText.includes(RN[G.stolen.r])&&G.log[0].includes(RL[G.stolen.r])))
 await run(()=>{G.stage='over';G.winner=1;mode='match';render();matchMenu()})
 assert.equal(await act('resume match').count(),0)
 await run(()=>{loadMode('lesson',true);jump(3);delete G.order;persist()})
 await page.reload()
 assert.deepEqual(await run(()=>[mode,step,G.stage]),['lesson',3,'main'])
 // Испорченный localStorage: партия возвращается из копии в IndexedDB.
 await run(()=>localStorage.setItem(key,'{'))
 await page.reload()
 await page.waitForFunction(()=>window.vaultReady)
 assert.deepEqual(await run(()=>[mem,mode,step,G.stage]),[true,'lesson',3,'main'])
 // Испорчены обе копии: чистый старт.
 await run(()=>new Promise(r=>{vault.db.close();const q=indexedDB.deleteDatabase(key);q.onsuccess=q.onerror=r;localStorage.setItem(key,'{')}))
 await page.reload()
 await page.waitForFunction(()=>window.vaultReady)
 assert.ok(await run(()=>mem&&G.stage==='preRoll'))
 const bytes=await run(()=>['panel','map','rack'].reduce((a,k)=>a+$(k).innerHTML.length,0))
 assert.ok(bytes<200000)
 assert.deepEqual(errors,[])
 console.log('Проверены касания, клавиатура, наставник, отмена, обмен, сброс, Порталы, кража и восстановление. Размер разметки стола:',bytes)
 }finally{await browser.close()}
})()
