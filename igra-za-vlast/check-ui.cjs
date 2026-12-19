
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Внешний запрос '+r.url())})
 const run=fn=>page.evaluate(fn)
 const click=action=>page.locator(`[data-do="${action}"]:visible`).first().click({timeout:3000})
 await page.goto(pathToFileURL(__dirname+'/index.html').href)
 for(const [width,height] of [[390,844],[768,1024],[1024,768],[1280,720],[1440,900]]){
  await page.setViewportSize({width,height})
  assert.ok(await run(()=>document.body.scrollWidth<=window.innerWidth))
  assert.ok(await run(()=>$('map').querySelectorAll('[data-do^="hex "]').length===19))
 }
 for(const action of ['lesson roll','place road 41','place camp 32','lesson tradeLesson','hint','forecast','alt 0','place fort 30','lesson buy','close','place hex 6','steal 1'])await click(action)
 assert.equal(await run(()=>step),7)
 await click('undo');await click('redo')
 await page.reload()
 assert.equal(await run(()=>step===7&&!!$('map').querySelector('svg')),true)
 await click('mode guide');await click('tab 3')
 assert.equal(await run(()=>$('popup').querySelectorAll('.tile').length),28)
 await click('article mage3');await click('close')
 await click('mode sand')
 for(const action of ['color 1','brush fort','place fort 10','brush road','place road 0','brush land','terrain gold','num 3','hex 12','brush port','porttype gold','port 3','brush staff','hex 4','editHand','adjust mage 1','adjust wood 1','close','test preRoll','force','throw 3 4'])await click(action)
 assert.deepEqual(await run(()=>[G.stage,G.robber,G.ports[3].type,G.hexes[12].num,G.verts[10].p,G.roads[0]]),['discard',4,'gold',3,1,1])
 await page.reload();await click('mode sand');await click('edit')
 for(let i=0;i<3;i++){
 await click('practice');await click('drill '+i)
 await click('hint');await click('forecast');await click('alt 0')
 await click('place '+['road 27','fort 9','hex 6'][i])
 assert.equal(await run(()=>G.review.win),true)
 await click('undo')
 }
 await click('mode match');await click('fresh match 4')
 await run(()=>speed=10)
 for(let j=0;j<4;j++){
 await page.waitForFunction(()=>!robot()&&G.stage.startsWith('setup'))
 await click('hint');await page.locator('#answer .choice').first().click()
 }
 await page.waitForFunction(()=>G.stage==='preRoll'&&!robot())
 await click('roll')
 assert.ok(await run(()=>G.setupI===8&&G.turnNo<=4&&G.cur===0&&G.stage==='main'))
 await page.fill('#question','Что даст 8?');await page.press('#question','Enter')
 assert.ok(await run(()=>$('answer').innerText.includes('из 36')&&light.length===2))
 assert.deepEqual(errors,[])
 console.log('Проверены урок, сохранение, справочник, редактор, три задачи, партия и ответы наставника.')
 }finally{await browser.close()}
})()
