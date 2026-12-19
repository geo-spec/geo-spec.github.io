
let mode='lesson',step=0,tool='',focusId=null,light=[],ghost=null,editing=false,brush='camp',paint=0,terrain='wood',digit=6,portType='any',guideTab='Основы',saved={},undoStack=[],redoStack=[],busy=false,timer=null,toastTimer,plan=null,discardSet=zero(),speed=400,selectedTopic='',comparison=null,mem=true,touched=false
const key='talun-school-mac-2'
const me=()=>G.players[G.cur],player=()=>G.players[mode==='sand'?inTurn():0],guided=()=>mode==='lesson'&&step<7
const inTurn=()=>G.stage==='discard'?G.discardQ[0].p:G.cur
const robot=()=>G.stage!=='over'&&G.players[inTurn()].bot
const state=()=>clone({G,step,editing,paint,comparison})
function persist(){
 saved[mode]=state()
 const text=JSON.stringify({mode,saved,speed,at:Date.now()})
 try{localStorage.setItem(key,text);mem=true}
 catch{if(mem)notify('Браузер не сохраняет партию. Не закрывайте страницу, иначе прогресс пропадёт.');mem=false}
 vault.text=text;vaultFlush()
}
// Копия в IndexedDB. Chrome переносит localStorage на диск с задержкой до минуты, и при аварийном
// закрытии браузера последние ходы терялись. IndexedDB записывает каждый ход сразу.
const vault={db:null,text:null,busy:false}
function vaultFlush(){
 if(!vault.db||vault.busy||!vault.text)return
 const text=vault.text
 vault.text=null;vault.busy=true
 const done=()=>{vault.busy=false;vaultFlush()}
 try{const tx=vault.db.transaction('save','readwrite');tx.objectStore('save').put(text,key);tx.oncomplete=tx.onerror=tx.onabort=done}
 catch{vault.busy=false}
}
// Если в IndexedDB ход новее, чем в localStorage, и игрок ещё ничего не нажал, продолжаем с него.
function vaultOpen(loadedAt){
 const ready=db=>{vault.db=db;vaultFlush();window.vaultReady=true}
 try{
  const rq=indexedDB.open(key,1)
  rq.onupgradeneeded=()=>rq.result.createObjectStore('save')
  rq.onerror=()=>{window.vaultReady=true}
  rq.onsuccess=()=>{
   const db=rq.result,get=db.transaction('save').objectStore('save').get(key)
   get.onerror=()=>ready(db)
   get.onsuccess=()=>{
    let copy=null
    try{copy=get.result&&readSaved(get.result)}catch{}
    if(copy&&copy.at>loadedAt&&!touched){
     saved=copy.saved
     if(saved[copy.mode]&&['lesson','match','sand'].includes(copy.mode))mode=copy.mode
     if(saved[mode]){clearTimeout(timer);restore(saved[mode]);$('popup').close();render()}
    }
    ready(db)
   }
  }
 }catch{window.vaultReady=true}
}
function clearSelection(){
 $('confirmPlace').hidden=true
 light=[];ghost=null;focusId=null;tool='';discardSet=zero();plan=null;$('answer').hidden=true
}
function restore(a){GEO=GEO||buildGeo();({G,step,editing,paint,comparison}=clone(a));clearSelection()}
function checkpoint(){
 undoStack.push(state());if(undoStack.length>100)undoStack.shift();redoStack=[]
}
function lockHistory(){undoStack=[];redoStack=[]}
function change(fn){
 const old=state()
 if(fn()===false){restore(old);notify('Сейчас так сделать нельзя. Проверьте условия действия.');render();return}
 const g=old.G
 const boundary=robot()||g.turnNo!==G.turnNo||g.deck.length!==G.deck.length||g.stage==='discard'||
  g.stage==='steal'||g.stage==='robber'||G.stage==='over'||g.rolls.some((n,i)=>n!==G.rolls[i])
 if(mode==='match'&&boundary)lockHistory()
 else{undoStack.push(old);if(undoStack.length>100)undoStack.shift();redoStack=[]}
 clearSelection();$('popup').close();render()
}
function notify(t){clearTimeout(toastTimer);$('toast').textContent=t;$('toast').className='show';toastTimer=setTimeout(()=>$('toast').className='',3500)}
function show(t,html){
 $('popup').innerHTML=`<div class="dh spread"><h2>${t}</h2>${sq('x','close','Закрыть')}</div><div class="dc">${html}</div>`
 if(!$('popup').open)$('popup').showModal()
 $('popup').scrollTop=0
}
function loadMode(m,fresh=false,n=4){
 if(G)persist()
 clearTimeout(timer);busy=false;mode=m;undoStack=[];redoStack=[];editing=false;paint=0;step=0;scale=1;comparison=null;clearSelection()
 if(saved[m]&&!fresh)restore(saved[m])
 else if(m==='match')initial(n)
 else{
  position()
  if(m==='sand'){G.players.forEach(p=>p.bot=false);G.stage='main';editing=true;G.log=['Песочница. Расставьте жетоны и настройте карты.']}
 }
 $('popup').close();render()
}
function switchMode(m){
 if(m==='guide'){guide();return}
 if(m===mode){if(m==='lesson')contents();else if(m==='match')matchMenu();else sandMenu();return}
 if(!saved[m]&&m==='match')return matchMenu()
 loadMode(m)
}
function matchMenu(){
 show('Партия с соперниками',`<p>Вы играете жёлтыми. Порядок ходов случайный. Сначала каждый ставит два лагеря с разведчиками. Цель - собрать 100 тысяч воинов. Первый лагерь и разведчика нельзя ставить у порта. Броски, покупки карт, перенос Посоха и завершённые ходы отменить нельзя.</p>${saved.match&&saved.match.G.stage!=='over'?button('Продолжить партию','resume match','primary full')+'<p class="small">Новая партия заменит текущее сохранение в этом режиме.</p>':''}<div class="stack">${[2,3,4].map(n=>button('Новая партия · '+n+' игрока','fresh match '+n,'option')).join('')}</div><hr class="divider">${button('Как проходит расстановка','read setup','link')}`)
}
function sandMenu(){
 show('Свободная песочница',`<p>Поставьте знакомую позицию, настройте руки игроков и проверьте свой ход. Вы управляете всеми цветами и видите все карты. Обмен проводите по договорённости. Доступны отмена и возврат к сохранённой позиции.</p><div class="stack">${button('Продолжить','close','primary')}${button('Самостоятельная практика','practice')}${button('Настроить позицию','edit')}${button('Сохранить точку разбора','anchor')}${button('Вернуться к точке разбора','return','btn',!saved.anchor)}${button('Расстановка с нуля','setupMenu')}${button('Учебный пример','example')}${button('Убрать постройки и ресурсы','blank')}${button('Перенести сюда текущую партию','copy match','btn',!saved.match)}${button('Перенести сюда позицию урока','copy lesson','btn',!saved.lesson)}</div>`)
}
function contents(){
 show('Уроки за столом',`${button(icon("target")+" Самостоятельная практика","practice","primary full")}<p>Можно пройти по порядку или сразу попробовать отдельный ход. В каждом упражнении стол уже подготовлен.</p><div class="stack">${topics.map((t,i)=>button(`<b>0${i+1}</b><span>${t}</span>`,'jump '+i,'option'+(i===step?' active':'')).replace('option active','option active')).join('')}</div>`)
}
function advance(){
 if(step===4)hands(0,[0,0,1,1,1])
 if(step===5){G.turnNo+=4;G.stage='preRoll';G.dice=null;G.lit=[];G.cardPlayed=false;log('Занятие: перешли к следующему ходу жёлтых.');playCard(me().cards.findIndex(c=>c.t==='mage'))}
 step++
}
function jump(i){
 change(()=>{
 position();step=0;comparison=null
 while(step<i){
 switch(step){case 0:roll([5,3]);break;case 1:build('road',41);break;case 2:build('camp',32);break;case 3:bankTrade('stone','gold');break;case 4:build('fort',30);break;case 5:buyCard();break;case 6:moveRobber(6);break}
 advance()
 }
 })
}
function guide(t=guideTab){
 guideTab=t
 show('Справочник',`<div class="row wrap">${Object.keys(tabs).map(s=>button(s,'tab '+Object.keys(tabs).indexOf(s),'choice '+(s===t?'active':''))).join('')}</div><p class="small">Выберите тему или карту. Пока открыт справочник, партия стоит на паузе.</p><div class="${t==='Основы'?'stack':'grid'}">${tabs[t].map(k=>t==='Основы'?button(icon('book')+title[k],'article '+k,'option'):button(`${emblems[k]?token(0,k):`<img loading="lazy" src="${ART[pic(k)]}" class="${pic(k).startsWith('t')?'land':'res-'+pic(k)}">`}${title[k]}`,'article '+k,'tile')).join('')}</div>`)
}
function detail(k,back=false,extra='',port=null){
 const art=pic(k),withPic=ART[art],r=kind(k)
 show(title[k],`<div class="${withPic?'detail':''}">${emblems[k]?token(0,k):port?portPicture(port):withPic?`<img class="card ${art.startsWith('t')?'land':'res-'+art}" src="${withPic}" alt="${title[k]}">`:''}<div>${extra}${COST[k]?`<div class="callout">${PRICE(k)}</div>`:''}${k!==r?`<span class="eyebrow">${title[r]}</span>`:''}<p>${rulesText(k)}</p>${RES.includes(k)?`<div class="row"><img class="land" width="78" src="${ART['t'+k]}"><div>${TER[k]}<br><small>В резерве ${G.bank[k]}</small></div></div>`:''}
 ${k==='about'?'<p>Неофициальный учебный проект по настольной игре ЛАС ИГРАС. Рисунки земель и части карт взяты из каталога ЛАС ИГРАС. Остальные карты показаны по фотографиям из коробки. Жетоны перерисованы по образцам из коробки.</p><a href="https://cdn2.static1-sima-land.com/share/36493.pdf" target="_blank" rel="noreferrer">Буклет издателя ↗</a>':''}
 <div class="row wrap">${RES.includes(k)||k==='desert'?button('Показать на поле','locate '+k,'link'):''}${button('К столу','close','btn')}</div></div></div>${back?'<hr class="divider">'+button('← Все темы раздела','guide','link'):''}`)
}
function choices(){
 if(editing){
 if(brush==='road')return {k:'road',ids:allE().filter(e=>G.roads[e]==null)}
 if(['camp','fort'].includes(brush))return {k:brush,ids:allV().filter(v=>!G.verts[v])}
 return {k:'',ids:[]}
 }
 if(robot()||G.stage==='over')return {k:'',ids:[]}
 if(guided()){
 if(step===1)return {k:'road',ids:[41]}
 if(step===2)return {k:'camp',ids:[32]}
 if(step===4)return {k:'fort',ids:validForts(0)}
 if(step===6&&G.stage==='robber')return {k:'hex',ids:G.hexes.map((_,i)=>i).filter(i=>i!==G.robber&&victimsOf(i).length)}
 return {k:'',ids:[]}
 }
 if(G.review)return {k:'',ids:[]}
 if(G.drill===0)return {k:'road',ids:validRoads(G.cur)}
 if(G.drill===1)return {k:'fort',ids:validForts(G.cur)}
 if(G.stage==='robber')return {k:'hex',ids:G.hexes.map((_,i)=>i).filter(i=>i!==G.robber)}
 let k=({setupCamp:'camp',setupRoad:'road',freeRoads:'road'})[G.stage]||tool
 return {k,ids:({road:validRoads,camp:validCamps,fort:validForts}[k]||(()=>[]))(G.cur)}
}
function place(k,i){
 let a=choices()
 if(k!==a.k||!a.ids.includes(i))return
 if(editing)return paintPiece(k,i)
 const prev=plan||suggestions()
 change(()=>{
 const good=k==='hex'?moveRobber(i):G.stage==='setupCamp'?setupCamp(i):G.stage==='setupRoad'?setupRoad(i):build(k,i)
 if(!good)return false
 if(G.drill!=null)review(k,i)
 comparison={k,i,turn:G.turnNo,why:prev?.find(x=>x.i===i&&x.k===k)?.why||explain(k,i),alt:prev?.find(x=>x.i!==i||x.k!==k)?.why}
 if(guided()&&G.stage!=='steal')advance()
 })
}
function inspect(k,i){
 if(editing){
 if(k==='port'&&brush==='port')return change(()=>{G.ports[i].type=portType})
 if(k==='hex'&&['land','staff'].includes(brush))return change(()=>{if(brush==='land')G.hexes[i]={res:terrain,num:terrain==='desert'?0:digit};else G.robber=i})
 if(k==='vert'&&['camp','fort','erase'].includes(brush))return paintPiece(brush,i)
 if(k==='edge'&&['road','erase'].includes(brush))return paintPiece('road',i)
 }
 if(k==='hex'){
 if(choices().k==='hex'&&choices().ids.includes(i))return place(k,i)
 const {res,num}=G.hexes[i],bs=GEO.H[i].verts.map(v=>G.verts[v]).filter(Boolean)
 const info=bs.map(b=>`${nm(b.p)} · ${b.f?'крепость':'лагерь'}`).join(', ')
 return detail(res,false,`<h3>${TER[res]} ${num||''}</h3><p>${num?`Частота - ${PIPS(num)} из 36. `:''}${i===G.robber?'Здесь стоит Посох. Добыча остановлена. ':''}${info||'Рядом пока нет построек.'}</p>`)
 }
 if(k==='port'){const t=G.ports[i].type;return detail('port',false,`<b>${t==='any'?'3 : 1 · Любой ресурс':'2 : 1 · '+RN[t]}</b>`,t)}
 if(k==='edge')return detail('road',false,`<b>${nm(G.roads[i])} · цепь ${G.roadLens[G.roads[i]]}</b>`)
 const b=G.verts[i];detail(b.f?'fort':'camp',false,`<b>${nm(b.p)}</b><p>${yieldText(i,b.f?2:1)}</p>`)
}
function resource(k,n,label,action){
 const face=`<span class="front"><img alt="" src="${ART[k]}"><span class="qty">${n}</span></span>`
 return button(face+`<span class="rlabel">${label}</span>`,action,'resource res-'+k+(n===0?' empty':''),false,label+', '+n)
}
function rack(){
 let p=player(),r=p.res
 return `<div class="rackDice" style="text-align:center">${G.dice?dice(G.dice):'<div class="waiting">'+icon("die")+'</div>'}<small>${G.dice?'Выпало '+(G.dice[0]+G.dice[1]):G.stage.startsWith('setup')?'Расстановка':'Два кубика'}</small></div><div class="split"></div><div class="hand">${RES.map(k=>resource(k,r[k],RN[k],'read '+k)).join('')}</div><div class="split"></div>${resource('back',p.cards.length,'Магия','cards')}`
}
function tutor(){return `<div class="tutor"><div class="portrait" style="background-image:url(${ART.mage0})"></div><div><div class="eyebrow">Наставник</div><h3>Оливер Великий</h3></div></div>`}
const promptBtn=()=>`<div class="action">${button(icon('eye')+'Показать ход','hint','btn')}${button('Почему так?','why','btn')}</div>`
function woodGuide(){
 return `<div class="woodguide"><div class="pair" aria-label="Лес с восьмёркой даёт дерево">
 <figure><div class="woods"><img src="${ART.twood}" alt=""><b>8</b></div><figcaption>Лес</figcaption></figure>
 <svg viewBox="0 0 38 20" width="32" height="20" aria-hidden="true"><path d="M2 10H35M25 2L35 10L25 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>
 <figure><img class="logArt" src="${ART.wood}" alt=""><figcaption>Дерево</figcaption></figure></div>
 <p>Найдите лес с восьмёркой. Если выпадет 8, каждый лагерь у этого леса получит по карте дерева. Вы играете за жёлтых.</p></div>`
}
function lessonPanel(){
 let act=['roll','','','tradeLesson','','buy','',''][step]
 let cta=['Бросить кубики','','','Обменять 4 на 1','','Купить магию','',''][step]
 return `${tutor()}<div class="spread">${button(`Урок ${step+1} из 8`,'contents','eyebrow')}${button(icon('list')+'Все уроки','contents','link')}</div>
 <div class="progress">${idx(8,i=>button('','jump '+i,i===step?'cur':i<step?'done':'',false,topics[i]))}</div>
 <h1>${topics[step]}</h1>${step===0?woodGuide():`<p>${lessons[step][0]}</p>`}
 <div class="task"><div class="row">${icon('target')}<span class="eyebrow">Ваше задание</span></div>${lessons[step][1]}</div>
 ${act?button(icon(step===0?'die':step===3?'trade':'star')+cta,'lesson '+act,'primary full'):''}${promptBtn()}${button(icon('book')+'Правило · '+title[['turn','road','camp','trade','fort','card','seven','goal'][step]],'read '+['turn','road','camp','trade','fort','card','seven','goal'][step],'link')}${step?`<div class="small">${esc(G.log[0])}</div>`:''}<hr class="divider">${button(icon('target')+'Самостоятельная практика','practice','link')}`
}
const option=(k,act,note,off=false)=>button(`${k==="card"?'<img src="'+ART.back+'" alt="">':token(G.cur,k)}<span><strong>${title[k]}</strong><small>${note}</small></span>`,act,'option',off)
function gamePanel(){
 const s=G.stage,playerId=inTurn(),p=G.players[playerId]
 let label=mode==='sand'?'Песочница':mode==='lesson'?'Урок 8 из 8':'Партия'
 let a=`<div class="spread"><div class="eyebrow">${label} · ${G.turnNo?'Ход '+G.turnNo:'Старт'}</div>${sq('gear',mode==='sand'?'sandmenu':mode==='lesson'?'contents':'matchmenu','Настройки режима')}</div>`
 if(s==='over')return a+`<h1>${nm(G.winner)} победили</h1><p>Армия собрала ${score(G.winner,true)*10} тысяч воинов.</p>`+button('Итоги партии','scores','primary full')+button('Играть заново','matchmenu','btn full')+(mode==='sand'?button('Редактор','edit','btn full'):'')
 if(robot())return a+`<h1>Ходят ${nm(playerId).toLowerCase()}</h1><p>${esc(G.log[0])}</p>`+button(speed===45?'Вернуть обычную скорость':'Ускорить ход','fast','btn')
 if(s==='discard'||s==='steal')return a+(s==='discard'?discardPanel():`<h2>У кого взять карту?</h2><div class="stack">${G.victims.map(i=>button(medal(i)+nm(i),'steal '+i)).join('')}</div>`)
 let [heading,desc]=({
 setupCamp:[G.setupI>=G.players.length?'Второй лагерь':'Первый лагерь',firstPlacement()?'Выберите перекрёсток вдали от порта. Сравните числа на трёх соседних землях.':'Теперь можно занять порт. Соседние земли сразу дадут вам стартовые ресурсы.'],
 setupRoad:['Разведчик','Выберите грань от нового лагеря. Подумайте, куда пойдёте дальше.'],
 preRoll:['Бросок кубиков','Сумма кубиков укажет, какие земли дают ресурсы всем игрокам.'],
 robber:['Перенесите Посох','Выберите другую землю. Соседям станет сложнее добывать ресурсы.'],
 freeRoads:['Порталы','Бесплатных разведчиков осталось: '+G.freeRoads+'. Выберите грань.'],
 main:[tool?title[tool]:'Ваш ход',tool?'Выберите отмеченное место на поле.':G.log[0]]})[s]
 a+=`<h2 class="phaseName">${heading}</h2><div class="row activePlayer">${medal(G.cur)}<strong>${nm(G.cur)}</strong><b>${score(G.cur,true)*10} / 100 тыс.</b></div><p style="font-size:14px">${esc(desc)}</p>`
 if(s==='preRoll')a+=button(icon('die')+'Бросить кубики','roll','primary full')
 if(s==='freeRoads')a+=button('Завершить расстановку','finishPaths','btn full')
 if(s==='main'&&!tool){
 a+=`<div class="buildList stack">${['road','camp','fort','card'].map(k=>{
 const xs=missing(k),possible=k==='card'?G.deck.length:({road:validRoads,camp:validCamps,fort:validForts})[k](G.cur).length
 return option(k,'build '+k,!possible?k==='card'?'Колода пуста':'Нет доступного места':xs?'Нужно ещё: '+xs:PRICE(k),!possible||!!xs)
 }).join('')}</div><div class="action">${button(icon('trade')+'Обмен','trade')}${button('Магия · '+p.cards.length,'cards')}</div>${button('Завершить ход'+icon('next'),'end','primary full endTurn')}`
 }
 if(tool)a+=button('Отменить выбор','cancel','btn full')
 if(s==='preRoll'&&p.cards.some((c,i)=>c.t==='mage'&&canPlay(G.cur,i)))a+=button('Магия до броска','cards','link full')
 if(mode==='sand'&&s==='preRoll')a+=button('Задать результат','force','link full')
 a+=promptBtn()
 if(comparison&&undoStack.length&&comparison.turn===G.turnNo)a+=button('Разбор прошлого хода','review','link full')
 if(mode==='sand')a+=button(icon('gear')+'Изменить позицию','edit','link full')
 if(mode==='lesson')a+=button('Вернуться к урокам','contents','link full')
 return a
}
function render(save=true){
 clearTimeout(timer)
 if(G.stolen&&!G.stolen.shown){
  const {from,to,r}=G.stolen
  if(mode==='sand'||!G.players[from].bot||!G.players[to].bot)notify(nm(to)+' забирают у команды «'+nm(from)+'» карту «'+RN[r]+'».')
  G.stolen.shown=true
 }
 if(save)persist()
 $('modes').innerHTML=[['lesson','learn','Обучение'],['match','play','Партия'],['sand','sand','Песочница'],['guide','book','Справочник']].map(([k,j,t])=>button(icon(j)+t,'mode '+k,k===mode?'active':'')).join('')
 $('global').innerHTML=sq('log','log','История ходов')+sq('help','help','Как пользоваться')
 $('tools').innerHTML=sq('undo','undo','Отменить ход',!undoStack.length)+sq('redo','redo','Вернуть ход',!redoStack.length)
 $('zoom').innerHTML=sq('plus','zoom 1','Приблизить')+sq('fit','zoom 0','По размеру окна')+sq('minus','zoom -1','Отдалить')
 $('scores').innerHTML=(G.order||G.players.map((_,i)=>i)).map(i=>button(`${medal(i)}${i===0&&mode!=='sand'?'<span class="who">Вы</span>':''}<strong>${score(i,!G.players[i].bot||G.stage==='over')*10}</strong>`,'scores','score '+(i===G.cur?'on':''),false,nm(i)+', армия в тысячах')).join('')
 $('status').textContent=(mem?'':'Без сохранения · ')+(editing?'Расстановка':guided()?'Учебный стол':G.turnNo?'Ход '+G.turnNo:'Начало партии')
 $('rack').innerHTML=rack()
 $('panel').innerHTML=editing?editorPanel():G.drill!=null?drillPanel():guided()&&G.stage!=='steal'?lessonPanel():gamePanel()
 if(guided()&&step===0&&!light.length)light=[12]
 const panelKey=[mode,step,G.stage,inTurn(),editing,tool,G.drill,!!G.review].join('-')
 if($('panel').dataset.view!==panelKey){$('panel').scrollTop=0;$('panel').dataset.view=panelKey}
 board()
 if(robot()&&!editing)schedule()
}
function schedule(){
 timer=setTimeout(()=>{
 if($('popup').open){schedule();return}
 if(!robot()||editing)return
 const visible=!$('answer').hidden
 botStep()
 if(mode==='match')lockHistory()
 clearSelection()
 if(visible&&robot())$('answer').hidden=false
 render()
 },speed)
}
function missing(k){
 return Object.entries(COST[k]).filter(([r,n])=>me().res[r]<n).map(([r,n])=>RL[r]+' × '+(n-me().res[r])).join(', ')
}


function trade(){
 const offers=G.players.map((pl,i)=>{
  const offer=tradeSuggestion(i)
  return offer?button(pl.name+' предлагают '+RL[offer.get]+' за '+RL[offer.give],'offer '+i,'option'):''
 }).join('')
 const opts=RES.map(r=>`<option value="${r}">${RN[r]}</option>`).join('')
 const amounts=(side,r,max)=>`<select id="${side}-${r}" aria-label="${side==='give'?'Отдаю':'Получаю'} · ${RN[r]}">${idx(max+1,i=>'<option>'+i+'</option>')}</select>`
 show('Обмен',`<div class="stack">${offers?'<b>Предложения соперников</b>'+offers:''}<label for="partner">С кем</label><select id="partner"><option value="-1">Резерв или порт</option>${G.players.map((p,i)=>i===G.cur?'':`<option value="${i}">${p.name}</option>`).join('')}</select>
 <div id="bankDeal"><label for="give">Отдаю</label><select id="give">${opts}</select><label for="get">Получаю</label><select id="get">${opts}</select></div>
 <div id="basket" hidden><div class="tradeGrid"><b>Ресурс</b><b>Отдаю</b><b>Получаю</b>${RES.map(r=>'<span>'+RN[r]+'</span>'+amounts('give',r,me().res[r])+amounts('get',r,25)).join('')}</div></div><div id="deal"></div></div>`)
 $('give').value=RES.slice().sort((a,b)=>me().res[b]/rate(G.cur,b)-me().res[a]/rate(G.cur,a))[0]
 $('get').value=RES.find(r=>r!==$('give').value)
 $('popup').querySelectorAll('select').forEach(el=>el.onchange=deal)
 deal()
}
const basket=side=>Object.fromEntries(RES.map(r=>[r,+$(side+'-'+r).value]))
function deal(){
 const p=+$('partner').value,g=$('give').value,r=$('get').value,k=rate(G.cur,g)
 $('bankDeal').hidden=p>=0;$('basket').hidden=p<0
 if(p>=0){
  const offer=basket('give'),want=basket('get')
  const why=RES.some(r=>offer[r]&&want[r])?'Выберите разные ресурсы для обмена.':!sum(offer)||!sum(want)?'Укажите количество карт с обеих сторон.':!G.players[p].bot&&!has(p,want)?'У партнёра не хватает ресурсов.':''
  $('deal').innerHTML=`<p>${why||'Отдаёте '+fmt(offer)+'. Получаете '+fmt(want)+'.'}</p>`+button(G.players[p].bot?'Предложить обмен':'Подтвердить обмен за оба цвета','swap '+p,'primary',!!why)
  return
 }
 const why=g===r?'Нужны разные ресурсы.':me().res[g]<k?'Не хватает карт.':!G.bank[r]?'В резерве нет этого ресурса.':''
 $('deal').innerHTML=`<p>У вас ${me().res[g]} × ${RL[g]}. Курс ${k} : 1. ${why}</p>`+button('Обменять',`bank ${g} ${r}`,'primary',!!why)
}
function cards(){
 const ps=player()
 show('Карты магии',`<p>В колоде осталось ${G.deck.length}. Сыграно магов за ваш цвет - ${ps.mages}.</p><div class="grid">${ps.cards.map((c,i)=>button(`<img src="${ART[face(c)]}">${title[face(c)]}<small>${c.t==='relic'?'+10 тысяч':c.turn>=G.turnNo?'Со следующего хода':title[c.t]===title[face(c)]?'Заклинание':title[c.t]}</small>`,'magic '+i,'tile')).join('')}</div>${ps.cards.length?'':'<p>В руке пока нет магии. На покупку нужны кристалл, еда и золото.</p>'}${button('Все карты магии','tab 3','link')}`)
}
function magic(i){
 let p=player(),c=p.cards[i],k=face(c)
 const opts=RES.map(r=>`<option value="${r}">${RN[r]}</option>`).join('')
 const allow=!guided()&&!editing&&!robot()&&canPlay(G.cur,i)
 show(title[k],`<div class="detail"><img class="card" src="${ART[k]}"><div>${k===c.t?'':'<b>'+title[c.t]+'</b>'}<p>${RULE[c.t]}</p>${allow?`<div class="stack">${['market','bounty'].includes(c.t)?`<select id="r1">${opts}</select>`:''}${c.t==='bounty'?`<select id="r2">${opts}</select>`:''}${button('Сыграть карту','cast '+i,'primary')}</div>`:`<p class="small">${c.t==='relic'?'Уже учтено в силе армии.':c.turn>=G.turnNo?'Эту карту можно сыграть только в следующий свой ход.':G.cardPlayed?'Магия уже использована в этом ходу.':'Сейчас карта недоступна.'}</p>`}${button('← К руке','cards','link')}</div></div>`)
}
function discardPanel(){
 const {p,n}=G.discardQ[0],hand=G.players[p].res
 return `<h2>Семёрка</h2><p>${nm(p)} сбрасывают ${n} из ${sum(hand)} карт.</p>${RES.map(r=>`<div class="spread" style="margin:9px 0">${RN[r]} · ${hand[r]}<div class="row">${sq('minus','toss '+r+' -1','Убрать',!discardSet[r])}${discardSet[r]}${sq('plus','toss '+r+' 1','Добавить',hand[r]===discardSet[r]||sum(discardSet)>=n)}</div></div>`).join('')}${button('Сбросить карты','discard','primary full',sum(discardSet)!==n)}`
}
function scores(){
 show('Сила армий',`<p>Побеждает первый, кто собрал 100 тысяч в свой ход. Скрытые карты соперников до конца партии в счёт не входят.</p>`+G.players.map((p,i)=>`<div class="callout"><div class="row">${medal(i)} <strong>${p.name}</strong> <b>${score(i,!p.bot||G.stage==='over')*10} тыс.</b></div><p>Лагеря ${5-p.left.camp} · Крепости ${4-p.left.fort} · Цепь ${G.roadLens[i]} · Маги ${p.mages}${G.longest.p===i?' · Наёмники':''}${G.army.p===i?' · Братство магов':''}</p><small>Ресурсы ${sum(p.res)} · Магия ${p.cards.length}${!p.bot||G.stage==='over'?' · Существа '+p.cards.filter(c=>c.t==='relic').length:''}</small></div>`).join(''))
}
function editorPanel(){
 const picks=(a,c,v)=>a.map(([k,t])=>button(t,c+' '+k,'choice '+(v===k?'active':''))).join('')
 return `<div class="spread"><div class="eyebrow">Песочница</div>${sq('gear','sandmenu','Сценарии')}</div><h2>Расставьте позицию</h2><p class="small">Выберите цвет, затем предмет и место. Правила соседства в редакторе отключены.</p><div class="row">${G.players.map((p,i)=>button(medal(i),'color '+i,'choice '+(paint===i?'active':''),false,p.name)).join('')}</div><hr class="divider"><div class="row wrap">${picks([['camp','Лагерь'],['fort','Крепость'],['road','Разведчик'],['land','Земля'],['port','Порт'],['staff','Посох'],['erase','Стереть']],'brush',brush)}</div>
 ${brush==='land'?`<p class="small">Тип земли и номер</p><div class="row wrap">${picks(Object.entries(TER),'terrain',terrain)}</div><br><div class="row wrap">${terrain==='desert'?'':picks([2,3,4,5,6,8,9,10,11,12].map(i=>[i,i]),'num',digit)}</div>`:''}
 ${brush==='port'?`<p class="small">Выберите курс, затем порт на поле</p><div class="row wrap">${picks([['any','3:1'],...RES.map(r=>[r,RN[r]+' 2:1'])],'porttype',portType)}</div>`:''}
 <div class="action">${button('Карты и ресурсы','editHand')}</div><p class="small">Ходят ${nm(paint).toLowerCase()}. Для расчёта подсказок выберите этап хода.</p><div class="stack">${button('После броска · разобрать','test main','primary')}${button('До броска · сыграть','test preRoll')}${button('Задачи по фото и практика','practice','btn')}${button('Сценарии и сохранения','sandmenu','link')}</div>`
}
function paintPiece(k,i){
 let p=G.players[paint],t=k==='road'?null:G.verts[i]
 if(brush!=='erase'&&!p.left[k])return notify('Жетоны этого вида закончились.')
 change(()=>{
 if(k==='road'){
 if(G.roads[i]!=null)G.players[G.roads[i]].left.road++
 G.roads[i]=brush==='erase'?null:paint
 }else{
 if(t)G.players[t.p].left[t.f?'fort':'camp']++
 G.verts[i]=brush==='erase'?null:{p:paint,f:k==='fort'}
 }
 if(brush!=='erase')p.left[k]--
 updateLongest()
 })
}
function editHand(){
 const p=G.players[paint]
 show('Карты · '+p.name,`<p>Количество на руках. Ещё доступно в резерве - в скобках.</p>`+[...RES,...Object.keys(CARD),'played'].map(k=>{
 const resource=RES.includes(k),n=resource?p.res[k]:k==='played'?p.mages:p.cards.filter(c=>c.t===k).length,
 left=resource?G.bank[k]:G.deck.filter(t=>t===(k==='played'?'mage':k)).length
 return `<div class="spread" style="margin-bottom:7px"><span>${title[k]||'Сыграно магов'} <small>(${left})</small></span><div class="row">${sq('minus',`adjust ${k} -1`,'Уменьшить',n===0)}<b>${n}</b>${sq('plus',`adjust ${k} 1`,'Увеличить',!left)}</div></div>`
 }).join('')+button('Готово','close','primary full'))
}
function adjust(k,d){
 const p=G.players[paint],t=k==='played'?'mage':k
 checkpoint()
 if(RES.includes(k)){if(d>0)take(paint,k,d);else pay(paint,{[k]:1})}
 else{
 if(d>0){G.deck.splice(G.deck.indexOf(t),1);if(k!=='played')p.cards.push({t,pic:G.faces[t]?.pop(),turn:-1})}
 else{G.deck.push(t);if(k!=='played'){const [c]=p.cards.splice(p.cards.findIndex(c=>c.t===t),1);if(G.faces[t])G.faces[t].push(c.pic)}}
 if(k==='played'){p.mages+=d;G.army={p:null,n:0};G.players.forEach((_,i)=>updateArmy(i))}
 }
 let y=$('popup').scrollTop;render();editHand();$('popup').scrollTop=y
}
function sandboxClone(m){
 let data=clone(saved[m])
 if(mode!=='sand')loadMode('sand')
 change(()=>{
 G=data.G;paint=G.cur;G.players.forEach(p=>p.bot=false);editing=true;G.winner=null;G.stage='main';G.lit=[];G.discardQ=[];G.victims=[];G.turnNo=Math.max(1,G.turnNo);comparison=null
 })
}
const yieldAt=v=>GEO.V[v].hexes.reduce((t,h)=>t+(h===G.robber?0:PIPS(G.hexes[h].num)),0)
function yieldText(v,m=1){
 return GEO.V[v].hexes.map(i=>{const h=G.hexes[i];return `${TER[h.res]}${h.num?' '+h.num:''}${i===G.robber?' (Посох)':''}`}).join(', ')+`. Ожидаемая добыча - ${cardCount(yieldAt(v)*m)} за 36 бросков при неизменном поле и полном резерве.`
}
function explain(k,i){
 if(k==='camp'||k==='fort')return `${k==='camp'?'Лагерь приносит 10 тысяч воинов.':'Крепость добавляет 10 тысяч и удваивает добычу лагеря.'} ${yieldText(i,k==='fort'?2:1)}`
 if(k==='road'){
 const e=GEO.E[i],near=[e.a,e.b].filter(vFree),dest=roadTarget(G.cur)
 if(near.length)return `С этого края можно выйти к свободному месту для лагеря. ${yieldText(near.sort((a,b)=>yieldAt(b)-yieldAt(a))[0])}`
 if(dest?.e===i)return `Этот путь ведёт к перспективному перекрёстку. ${yieldText(dest.v)} До постройки проверьте, не займёт ли его соперник.`
 const next=[e.a,e.b].flatMap(v=>GEO.V[v].adj).filter(vFree).sort((a,b)=>yieldAt(b)-yieldAt(a))
 return next.length?`Эта грань приближает вас к следующему свободному месту. ${yieldText(next[0])}`:'Этот разведчик продлит цепочку, но рядом пока нет свободного места для лагеря.'
 }
 if(k==='hex'){
 const h=G.hexes[i],b=GEO.H[i].verts.map(v=>G.verts[v]).filter(Boolean)
 return `${TER[h.res]} ${h.num||''}. Посох блокирует добычу ${PIPS(h.num)} раз из 36 в среднем. Чужих построек рядом - ${b.filter(x=>x.p!==G.cur).length}. ${b.some(x=>x.p===G.cur)?'Здесь пострадает и ваша добыча.':'Ваши постройки здесь ничего не теряют.'}`
 }
 return ''
}
function suggestions(force){
 let {k,ids}=choices()
 if(G.drill==null&&force&&G.stage==='main'&&!guided()&&['camp','fort','road'].includes(force)){
 k=force;ids=({camp:validCamps,fort:validForts,road:validRoads})[k](G.cur)
 }
 const plans=[]
 if(!ids.length&&!guided()&&!k&&G.stage==='main'&&G.drill==null){
 for(let type of ['camp','fort','road'])if(has(G.cur,COST[type]))plans.push(...suggestions(type))
 return plans.sort((a,b)=>b.value-a.value)
 }
 const t=k==='road'?roadTarget(G.cur):null
 for(let i of ids){
 let value=0
 if(k==='camp'||k==='fort')value=(k==='camp'?100:90)+vScore(G.cur,i)
 if(k==='road'){
 const e=GEO.E[i],ns=[e.a,e.b].flatMap(v=>GEO.V[v].adj).filter(vFree)
 value=(t?.e===i?26:0)+Math.max(0,...ns.map(v=>vScore(G.cur,v)))
 }
 if(k==='hex')value=GEO.H[i].verts.reduce((s,v)=>{let b=G.verts[v];return !b?s:s+(b.p===G.cur?-12:1)*(b.f?2:1)*PIPS(G.hexes[i].num)},0)+victimsOf(i).length
 plans.push({k,i,value,why:explain(k,i)})
 }
 return plans.sort((a,b)=>b.value-a.value)
}
const stacked=()=>matchMedia('(max-width:900px)').matches&&!matchMedia('(min-width:600px) and (max-height:540px) and (orientation:landscape)').matches
function answer(t,actions='',head='Оливер Великий'){
 $('confirmPlace').hidden=true
 $('answer').innerHTML=`<div class="spread"><b>${head}</b>${sq('x','hide','Скрыть ответ')}</div><p>${esc(t)}</p><div class="row wrap">${actions}</div>`;$('answer').hidden=false;$('answer').scrollTop=0
 if(stacked())$('table').scrollIntoView({block:'start'})
 else if(!$('answer').closest('aside').contains(document.activeElement))$('panel').scrollTop=0
}
function hint(index=0,force){
 if(G.review)return answer(G.review.text,button('Попробовать иначе','undo','choice'))
 if(robot())return answer('Сейчас ходят соперники. Когда очередь дойдёт до вас, я подскажу ход. Чтобы остановить партию, откройте справочник.',button('Справочник','guide','choice'))
 if(editing)return answer('Укажите цвет и нажмите «После броска». Тогда я проверю доступные ходы с этой позиции.',button('Разобрать','test main','choice'))
 if(G.stage==='discard'){
  const {p,n}=G.discardQ[0],suggestion=botDiscardPick(p,n)
  return answer('Нужно сбросить '+n+' из '+sum(G.players[p].res)+'. Я бы отдал '+fmt(suggestion)+'. Так вы сохраните больше ресурсов для ближайшей постройки. '+(firstRound()?'В первом круге Посох не двигается.':''))
 }
 if(G.stage==='steal')return answer('Я бы выбрал команду «'+nm(botVictim())+'». Учитываю силу армий и число карт в руках. Какой ресурс вы получите, решает случай.')
 if(G.stage==='over')return answer(RULE.goal)
 if(force&&['camp','fort','road'].includes(force)&&(guided()||G.stage!=='main'||G.drill!=null)&&choices().k!==force){
  return buildingAdvice(force)
 }
 if(guided()&&[0,3,5].includes(step)){
 light=step===0?[12,6]:[];board()
 return answer([`На поле две восьмёрки. У леса стоит ваш жёлтый лагерь, у карьера - синий и красный. Вы получите дерево, они - золото. Это сработает и на чужом броске.`,null,null,'Крепость требует три золота. У вас два. Четыре камня можно обменять на недостающее золото. Если бы у вас был каменный порт, хватило бы двух.',null,'Верховный маг пригодится, чтобы закрыть сильную землю соперника. Карта, купленная сейчас, будет доступна со следующего хода.'][step])
 }
 if(G.stage==='preRoll'){
  light=GEO.V.flatMap((v,i)=>G.verts[i]?.p===G.cur?v.hexes:[]);board()
  return answer('Я отметил ваши земли. Сначала бросьте кубики. '+(firstRound()?'В первом круге Посох остаётся на месте.':'Если Посох блокирует вашу добычу, до броска его можно перенести Верховным магом из руки.'))
 }
 if(!plan||force){
  plan=suggestions(force)
  if(G.drill===0){plan.sort((x,y)=>Number(y.i===27)-Number(x.i===27));plan[0].why='Лагерь у леса 10 уже связан с берегом. Продлите эту цепь вдоль карьера 8, чтобы дойти до свободного места на дальнем конце порта.'}
 }
 let a=plan[index]
 if(!a){
 plan=null
 if(force&&COST[force])return answer('Сейчас нет доступных мест. '+RULE[force],button('Посмотреть правило','read '+force,'choice'))
 const goal=botPlan(G.cur)[0],can=has(G.cur,COST.card)&&G.deck.length
 if(can)return answer('Вы можете купить магию. Она стоит еду, золото и кристалл. Если копите на крепость, сохраните еду и золото.',button('Купить карту','build card','choice'))
 if(!goal)return answer('Завершите ход или проверьте доступную магию.')
 const missingKey=RES.find(r=>me().res[r]<(goal.cost[r]||0)),sur=RES.find(r=>me().res[r]-(goal.cost[r]||0)>=rate(G.cur,r))
 return answer(`Ближайшая цель - ${title[goal.k].toLowerCase()}. Нужно ещё: ${missing(goal.k)||'проверьте доступные места'}. ${sur&&missingKey?'Обменяйте '+rate(G.cur,sur)+' × '+RL[sur]+' на '+RL[missingKey]+'.':'Можно предложить обмен сопернику или подождать добычу.'}`,button('Обмен','trade','choice'))
 }
 const {i,k}=a;focusId=i;ghost=a;light=k==='hex'?[i]:k==='road'?GEO.E[i].hexes:GEO.V[i].hexes
 const ok=G.stage!=='main'||guided()||has(G.cur,COST[k])
 if(!guided()&&G.stage==='main'&&G.drill==null){
  tool=ok?k:''
  $('panel').innerHTML=gamePanel()
  $('panel').scrollTop=0
 }
 board()
 const next=plan.length>1?plan[(index+1)%plan.length]:null
 const delta=next&&next.k===k&&['camp','fort'].includes(k)?`\nДля сравнения, у другого места добыча ${yieldAt(next.i)*(k==='fort'?2:1)} за 36 бросков.`:''
 answer((ok?'':'Не хватает: '+missing(k)+'. ')+a.why+delta,(ok?button('Сделать ход',`place ${k} ${i}`,'choice'):'')+(plan.length>1?button('Другой вариант','alt '+((index+1)%plan.length),'choice'):'')+button('А дальше?','forecast','choice'),(k==='hex'?'Посох':title[k])+' · '+(index+1)+' из '+plan.length)
}
function constructionList(){
 if(robot()||editing||G.stage==='over')return hint()
 if(G.stage.startsWith('setup'))return answer('Сейчас бесплатная расстановка. '+(G.stage==='setupCamp'?'Выберите место для лагеря.':'Поставьте разведчика у своего нового лагеря.')+' '+RULE.setup,button('Показать место','hint','choice'))
 if(!['main','preRoll'].includes(G.stage))return hint()
 const info=Object.keys(COST).map(k=>{
  const places=k==='card'?G.deck.length:({road:validRoads,camp:validCamps,fort:validForts})[k](G.cur).length
  const why=!places?(k==='card'?'колода пуста':!me().left[k]?'кончились жетоны':k==='camp'?'нужно продлить путь к свободному месту':'нет места'):missing(k)?'нужно ещё '+missing(k):k==='card'?'можно купить':'можно построить'
  return title[k]+' - '+why+'.'
 })
 const before=G.stage==='preRoll'
 answer((before?'Сначала бросьте кубики. По картам в руке до броска:':'По вашей позиции:')+'\n'+info.join('\n')+(guided()?'\nЗадание урока. '+lessons[step][1]:''),button('Показать ход','hint','choice'))
}
function buildingAdvice(k){
 const preview=guided()&&k==='camp'&&step<2
 const spots=preview?[32]:({camp:validCampsMain,fort:validForts,road:validRoads})[k](G.cur)
 const i=spots.slice().sort((a,b)=>k==='road'?0:yieldAt(b)-yieldAt(a))[0]
 const stage=guided()?lessons[step][1]:G.stage==='preRoll'?'Сначала бросьте кубики.':'Сначала завершите текущее действие.'
 if(i==null)return answer(stage+' '+RULE[k],button('Текущий ход','hint','choice'))
 const note=preview?'Сначала продлите путь разведчиком. Тогда здесь можно будет получать камень, кристалл и еду. ':'Это пример для следующего действия. '
 plan=null;ghost={k,i};focusId=null;light=k==='road'?GEO.E[i].hexes:GEO.V[i].hexes;board()
 return answer(note+explain(k,i)+' '+stage,button('Текущий ход','hint','choice'),title[k]+' · план на будущее')
}
function ask(q){
 q=q.toLowerCase().replaceAll('ё','е').trim()
 if(!q)return hint()
 if(ghost&&!/дальше|что будет|ответит|через|прогноз|после этого|последств|почему|зачем|другой вариант|альтернатив|иначе|еще вариант|другое место|куда еще/.test(q)){
  ghost=null;focusId=null;light=[];plan=null;board()
 }
 if(ghost&&plan&&/что будет|дальше|ответит|через|прогноз|после этого|последств/.test(q)&&!/[0-9]/.test(q))return forecast()
 if(/^(привет|здравствуй|помоги|помощь|как играть|с чего начать)/.test(q)&&q.split(/\s+/).length<=3){
  return answer('Я могу отметить ход на поле и объяснить выбор. Спросите «Что я могу построить?», «Куда поставить лагерь?» или «Что даст 8?».',button('Показать ход','hint','choice')+button('Правила','guide','choice'))
 }
 if(/что.*(постро|строить|купить|возвес)|какие.*(построй|вариант.*стро)|на что хват/.test(q)&&!/не могу|не хвата/.test(q))return constructionList()
 if(/куда|где|как.*постав|выгод|лучш/.test(q)&&/лагер|крепост|развед/.test(q)&&!/нельзя|не могу|цена|стоит|посох/.test(q)){
  const k=/крепост/.test(q)?'fort':/развед/.test(q)?'road':'camp'
  return hint(0,k)
 }
 if(contextual(q))return
 if(/отмен|вернуть ход|а если|что если|иначе|сравн/.test(q)&&comparison)return answer(comparison.why+(comparison.alt?'\nДругая возможность. '+comparison.alt:'')+'\nМожно вернуться на шаг и проверить другой ход.',button('Назад на ход','undo','choice',!undoStack.length))
 if(/не могу|не получается|не хватает|нельзя|почем.*не /.test(q)){
 const k=/креп/.test(q)?'fort':/лагер/.test(q)?'camp':/развед/.test(q)?'road':/маг/.test(q)?'card':null
 if(k&&!robot()&&k!=='card'&&G.stage==='main'&&!editing){
  const spots=({road:validRoads,camp:validCamps,fort:validForts})[k](G.cur)
  const reason=!me().left[k]?'Закончились жетоны. ':!spots.length?(k==='camp'?'К свободному перекрёстку пока нет пути. ':'Нет подходящего места. '):''
  return answer(reason+(missing(k)?'Не хватает: '+missing(k)+'. ':reason?'':'Построить можно. ')+RULE[k],button('Показать варианты','hint '+k,'choice'))
 }
 if(k)return answer((G.stage!=='main'?'Сейчас другой этап хода. ':missing(k)?'Не хватает: '+missing(k)+'. ':'Ресурсов хватает. ')+RULE[k],button('Показать варианты','hint '+k,'choice'))
 }
 if(/лучш|выгод|куда|совет|показ|что (мне |сейчас )?(делать|ходить|построить)|как (мне )?(сходить|походить)|подскаж|стратег|мой ход|почему так/.test(q)&&!/добы|дерев|камень|кристалл|золот|яблок/.test(q))return hint(0,/лагер/.test(q)?'camp':/креп/.test(q)?'fort':/развед/.test(q)?'road':null)
 const m=q.match(/\b(1[012]|[2-9])\b/)
 if(m&&+m[1]!==7){const n=+m[1];light=G.hexes.map((h,i)=>h.num===n?i:-1).filter(i=>i>=0);board()
 return answer(`Число ${n} выпадает в среднем ${PIPS(n)} раз из 36. `+light.map(i=>`${TER[G.hexes[i].res]}: `+(G.robber===i?'заблокировано':GEO.H[i].verts.map(v=>G.verts[v]).filter(Boolean).map(b=>nm(b.p)+' × '+(b.f?2:1)).join(', ')||'нет построек')).join('. '))}
 const r=RES.find((r,i)=>[/дерев|бревн|лес/,/камен|камн|гора|горы/,/золот|карьер/,/яблок|еду|еда|еды|рын/,/кристал|пещер/][i].test(q))
 const k=[[/семер|семь|посох|\b7\b|сброс/,'seven'],[/братств/,'army'],[/наемн|цепоч|цепь/,'long'],[/портал/,'paths'],[/убежд|моноп/,'market'],[/умнож/,'bounty'],[/порт|гаван/,'port'],[/обмен|менят|торг/,'trade'],[/крепост/,'fort'],[/лагер/,'camp'],[/развед|дорог/,'road'],[/мага|верховн|магом|^маг$/,'mage'],[/маги|заклин/,'card'],[/шанс|вероят|частот|цифр|номер/,'numbers'],[/побед|цель|выиг|очк|воин|арми/,'goal'],[/старт|нача|расстав/,'setup'],[/ход|кубик|порядок/,'turn'],[/существ|дракон|василиск|арахнид/,'relic']].find(([re])=>re.test(q))?.[1]||r
 if(k){if(r||k==='seven'){light=RES.includes(k)?G.hexes.flatMap((h,i)=>h.res===k?[i]:[]):[G.robber];board()}
 return answer((COST[k]?`Цена: ${PRICE(k)}. `:'')+rulesText(k),button('Подробнее','read '+k,'choice')+button('Мой ход','hint','choice'))}
 answer('Я работаю без сети и не понял вопрос. Могу сравнить места для лагеря, показать ход или объяснить правило. Попробуйте «Что даст 8?» или «Куда поставить разведчика?»',button('Показать ход','hint','choice')+button('Справочник','guide','choice'))
}


function modalHelp(){
 show('Как играть',`<div class="stack"><h3>Нажмите на землю, жетон или карту</h3><p>Откроется пояснение. На табло слева сила армий указана в тысячах. Нажмите на него, чтобы узнать состав армии.</p><h3>Попробуйте другой ход</h3><p>В уроках и песочнице стрелки отменяют и возвращают действия. В партии нельзя отменить бросок, покупку карты, сброс, перенос Посоха и ходы соперников. Чтобы проверить другие варианты, перенесите позицию в песочницу. Увеличьте стол кнопкой «+» и перетащите его. На телефоне коснитесь маленькой метки и подтвердите выбор. С клавиатуры перейдите на поле клавишей Tab, переключайте места стрелками и подтвердите выбор клавишей Enter. В песочнице можно задать бросок и управлять всеми цветами.</p><h3>Спросите Оливера</h3><p>Напишите «Что даст 6?», «Почему я не могу поставить лагерь?» или «Где выгоднее строить?». Наставник работает локально, распознаёт игровые темы и сравнивает доступные места. Он может не понять сложный вопрос.</p><h3>Сохранения</h3><p>${mem?'Три режима сохраняются отдельно в этом браузере. Открывайте один и тот же файл.':'Браузер не дал доступа к сохранениям. Партия доступна до закрытия страницы.'} Закрытые меню не прерывают партию.</p><div class="row wrap">${button('Об этой версии','read about')}${button('История','log')}${button('К столу','close','primary')}</div></div>`)
}
function command(c){
 touched=true
 if(!$('confirmPlace').hidden){
  $('confirmPlace').hidden=true
  ghost=null;focusId=null;board()
 }
 const [cmd,a,b,d,r]=c.split(' '),n=+a
 switch(cmd){
 case 'practice':return drillMenu()
 case 'drill':return drillStart(n)
 case 'continue':return change(()=>{delete G.drill;delete G.review})
 case 'photo':return show('Расстановка на столе',`<img src="${ART.game18}" style="width:100%;max-height:60vh;object-fit:contain"><p>Для сравнения снимок развёрнут в ту же сторону, что и поле. Блики закрывают часть жетонов, некоторые грани и номера восстановлены приблизительно.</p>`)
 case 'help':return modalHelp()
 case 'close':return $('popup').close()
 case 'review':return answer(comparison.why+(comparison.alt?'\nЕщё один вариант. '+comparison.alt:''),button('Отменить последнее действие','undo','choice'),'Разбор хода')
 case 'log':return show('История ходов',G.log.map(t=>`<p>${esc(t)}</p>`).join('<hr class="divider">'))
 case 'scores':return scores()
 case 'guide':return guide()
 case 'tab':return guide(Object.keys(tabs)[n])
 case 'mode':return switchMode(a)
 case 'matchmenu':return matchMenu()
 case 'sandmenu':return sandMenu()
 case 'contents':return contents()
 case 'fresh':return loadMode(a,true,+b)
 case 'resume':return loadMode(a)
 case 'jump':return jump(n)
 case 'article':case 'read':return detail(a,cmd==='article')
 case 'locate':$('popup').close();light=G.hexes.flatMap((h,i)=>h.res===a?[i]:[]);board();return answer(`${TER[a]} · ${light.length} на поле. `+RULE[a])
 case 'zoom':scale=n?Math.max(1,Math.min(3,scale+n*.45)):1;return transform()
 case 'undo':case 'redo':{
 const [from,to]=cmd==='undo'?[undoStack,redoStack]:[redoStack,undoStack]
 if(!from.length||mode==='match'&&robot())return
 to.push(state());restore(from.pop());$('popup').close();render();return}
 case 'hex':case 'vert':case 'edge':case 'port':return inspect(cmd,n)
 case 'unpick':return
 case 'confirm':case 'place':return place(a,+b)
 case 'hide':case 'cancel':{
 const selected=discardSet
 clearSelection();discardSet=selected
 return render(false)}
 case 'forecast':return forecast()
 case 'hint':plan=null;return hint(0,a)
 case 'alt':return hint(n)
 case 'why':{
 if(G.drill!=null&&!G.review)return answer(['Соседние перекрёстки должны быть свободны. Нужны две грани от лагеря до нового места. Разведчик вдоль берега замкнёт этот путь.','Сложите точки под числами у каждого лагеря. Чем их больше, тем чаще в среднем работает улучшение.','Сосчитать нужно и точки под номером, и число построек соперников. При равной частоте выгоднее перекрыть сразу две постройки.'][G.drill],button('Показать на поле','hint','choice'))
 if(guided())return answer([
 'Ваша восьмёрка у леса даёт дерево. На двух кубиках есть пять сочетаний из 36 для числа 8 и только одно для 12. Поэтому постройка у восьмёрки обычно приносит больше карт.',
 'Рядом с лагерем нельзя поставить второй. Первая грань уже занята вашим разведчиком. Следующая выведет к месту между горой 11, пещерой 10 и рынком 2.',
 'Гора, пещера и рынок дадут камень, кристалл и еду. Здесь вы получаете три разных ресурса. Два из них нужны для магии.',
 'Золото добывают в карьере или получают при обмене. Сейчас у вас лишние камни и недостаёт одного золота.',
 'Оба улучшения дадут одинаковые 10 тысяч воинов. Сравните частоту соседних чисел, чтобы поставить крепость там, где прибавится больше добычи.',
 'У вас есть ровно три нужных ресурса. Для примера первая карта заранее известна. В обычной партии колода перемешана.',
 'Лучше блокировать частую землю с несколькими чужими постройками. Если ваша постройка стоит там же, вы тоже потеряете добычу.'
 ][step],button('Показать на столе','hint','choice'))
 return hint()
 }
 case 'fast':speed=speed===400?45:400;notify(speed===45?'Быстрые ходы включены':'Обычная скорость');return render()
 case 'lesson':{
 if(!guided())return
 change(()=>{
 const success=a==='roll'?roll([5,3]):a==='tradeLesson'?bankTrade('stone','gold'):buyCard()
 if(!success)return false
 advance()
 })
 if(a==='buy')detail(face(G.playedFace),false,'<b>Урок · карта куплена и сыграна на следующем ходу</b>')
 else if(a==='roll')animateRoll()
 return}
 case 'roll':case 'throw':change(()=>roll(cmd==='throw'?[n,+b]:undefined));animateRoll();return
 case 'force':return show('Выберите сумму кубиков',`<div class="row wrap">${idx(11,i=>{let v=i+2,x=Math.floor(v/2);return button(v,'throw '+x+' '+(v-x))})}</div>`)
 case 'build':if(a==='card'){let j=G.cur;change(buyCard);let t=G.players[j].cards.at(-1);if(t)detail(face(t),false,'<b>Новая карта в руке</b>');return}
 clearSelection();tool=a;return render(false)
 case 'finishPaths':return change(finishPaths)
 case 'end':return change(endTurn)
 case 'trade':return trade()
 case 'offer':{
 const offer=tradeSuggestion(n)
 if(!offer)return
 $('partner').value=n
 for(const side of ['give','get'])for(const k of RES)$(side+'-'+k).value=Number(offer[side]===k)
 return deal()}
 case 'bank':return change(()=>bankTrade(a,b))
 case 'swap':{
 const offer=basket('give'),askFor=basket('get')
 if(n>=0&&G.players[n].bot&&!botAccepts(n,offer,askFor)){$('deal').innerHTML='<p>Соперник отказался. Попробуйте другой ресурс или предложите больше карт.</p>';return}
 return change(()=>playerTrade(n,offer,askFor))}
 case 'cards':return cards()
 case 'magic':return magic(n)
 case 'cast':{
 const t=me().cards[n].t,arg=t==='bounty'?[$('r1').value,$('r2').value]:$('r1')?.value
 if(t==='bounty'&&arg.some(k=>G.bank[k]<arg.filter(x=>x===k).length))return notify('Этих карт нет в резерве.')
 return change(()=>playCard(n,arg))}
 case 'toss':discardSet[a]+=+b;return render(false)
 case 'discard':return change(()=>discard(inTurn(),discardSet))
 case 'steal':return change(()=>{if(!steal(n))return false;if(guided())advance()})
 case 'color':paint=n;G.cur=n;return render()
 case 'brush':brush=a;return render(false)
 case 'terrain':terrain=a;return render(false)
 case 'num':digit=n;return render(false)
 case 'porttype':portType=a;return render(false)
 case 'editHand':return editHand()
 case 'adjust':return adjust(a,+b)
 case 'anchor':saved.anchor=state();persist();$('popup').close();return notify('Позиция сохранена')
 case 'return':return change(()=>restore(saved.anchor))
 case 'copy':return sandboxClone(a)
 case 'setupMenu':return show('Расстановка с нуля','<p>Все цвета под вашим управлением. Порядок случайный, руки открыты.</p><div class="stack">'+[2,3,4].map(i=>button(i+' игрока','setupAll '+i)).join('')+'</div>')
 case 'setupAll':return change(()=>{initial(n);G.players.forEach(p=>p.bot=false);step=0;editing=false;paint=G.cur;comparison=null})
 case 'blank':case 'example':return change(()=>{
 position();G.players.forEach(p=>p.bot=false);editing=true;paint=0;G.stage='main';G.log=['Песочница'];comparison=null
 if(cmd==='blank'){
 G.roads.fill(null);G.verts.fill(null)
 G.players.forEach((p,i)=>{pay(i,{...p.res});p.left={camp:5,fort:4,road:15}});updateLongest()
 }
 })
 case 'edit':return change(()=>{paint=G.cur;editing=true;G.stage='main';G.discardQ=[];delete G.drill;delete G.review;G.winner=null;G.lit=[];comparison=null})
 case 'test':return change(()=>{
 editing=false;G.cur=paint;G.stage=a;G.turnNo=Math.max(1,G.turnNo);G.dice=null;G.lit=[];G.discardQ=[];G.victims=[];G.cardPlayed=false;G.freeRoads=0;G.winner=null;G.gains=null
 log('Разбор позиции. Ходят '+nm(paint).toLowerCase()+'.');updateLongest();checkWin()
 })
 }
}
function animateRoll(){
 document.querySelectorAll('.die').forEach((e,i)=>e.animate([{transform:`translateY(-22px) rotate(${i?135:-135}deg)`},{transform:'translateY(0) rotate(0deg)'},{transform:`translateY(-6px) rotate(${i?12:-12}deg)`},{transform:`rotate(${i?8:-9}deg)`}],{duration:530}))
}
$('send').innerHTML=icon('send')
$('ask').onsubmit=e=>{e.preventDefault();const q=$('question');ask(q.value);q.value='';q.blur()}
$('popup').onclick=e=>{if(e.target===$('popup')&&e.clientX!==0){let r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()}}
document.addEventListener('click',e=>{
 if(dragged&&$('map').contains(e.target)){dragged=false;return}
 let el=e.target.closest('[data-do]')
 if(!el||el.disabled)return
 if((e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents||matchMedia('(pointer:coarse)').matches&&e.detail)&&el.classList.contains('mark')&&el.getBoundingClientRect().width<44){
  const [,k,id]=el.dataset.do.split(' ')
  const i=+id
  focusId=i;ghost={i,k};plan=null;board()
  $('confirmPlace').innerHTML=`<small>${placeName(k,i)}</small><div class="row">${button('Отменить','unpick')}${button('Поставить','confirm '+k+' '+i,'primary')}</div>`
  $('confirmPlace').hidden=false
  return
 }
 command(el.dataset.do)
 if(stacked()&&/^(lesson roll|jump |drill |hint|alt |place |confirm |setupAll |roll|test |build (road|camp|fort)|fresh |locate |brush |throw |cast )/.test(el.dataset.do)&&!$('popup').open)$('table').scrollIntoView({behavior:'smooth'})
})
document.addEventListener('keydown',e=>{
 if($('popup').open||e.target.tagName==='INPUT')return
 if(e.key==='Escape')command('hide')
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();command(e.shiftKey?'redo':'undo')}
})
compass()
// Читает сохранение и отбрасывает режимы с повреждённой партией.
function readSaved(text){
 const old=JSON.parse(text),out={}
 if(!old?.saved)return null
 for(const m of ['lesson','match','sand','anchor']){
  const entry=old.saved[m],g=entry?.G
  if(g?.v===2&&g.hexes?.length===19&&g.verts?.length===54&&g.roads?.length===72&&g.players?.[g.cur]&&g.bank&&g.log&&g.ports&&g.rolls){
   if(g.historic&&!g.order)g.order=[0,2,1,3]
   out[m]=entry
  }
 }
 return {mode:old.mode,saved:out,speed:old.speed,at:+old.at||0}
}
let loadedAt=0
try{
 const old=readSaved(localStorage.getItem(key))
 if(old){
  saved=old.saved;loadedAt=old.at
  if(saved[old.mode]&&['lesson','match','sand'].includes(old.mode))mode=old.mode
  speed=old.speed===45?45:400
 }
}catch{mem=false}
// Игра открыта в другой вкладке: берём её свежий ход, чтобы эта вкладка не затёрла его старым состоянием.
addEventListener('storage',e=>{
 if(e.key!==key||!e.newValue)return
 let next
 try{next=readSaved(e.newValue)}catch{return}
 if(!next)return
 saved=next.saved
 if(!saved[mode]||JSON.stringify(saved[mode])===JSON.stringify(state()))return
 clearTimeout(timer);undoStack=[];redoStack=[]
 restore(saved[mode]);$('popup').close();render(false)
 // Ботов ведёт вкладка, в которой играют. Фоновая только показывает их ходы.
 if(!document.hasFocus())clearTimeout(timer)
})
addEventListener('focus',()=>{if(G&&robot()&&!editing){clearTimeout(timer);schedule()}})
loadMode(mode)
vaultOpen(loadedAt)

function drillMenu(){
 show('Самостоятельная практика',`<p>Выберите задачу. Сначала попробуйте ход сами, затем сравните с подсказкой Оливера. Партия с соперниками хранится отдельно.</p><div class="stack">${practice.map(([name,desc],i)=>button(`<img src="${ART[['game18','cost2','mage1'][i]]}"><span>${name}<small>${desc}</small></span>`,'drill '+i,'option')).join('')}</div><p class="small">Задача откроется в песочнице. Чтобы вернуть прежнюю позицию, нажмите стрелку отмены.</p>`)
}
function drillPanel(){
 const [name,desc]=practice[G.drill]
 return `${tutor()}<div class="eyebrow">Практика · ${G.drill+1} из 3</div><h1>${name}</h1><p>${desc}</p>${G.historic?button(`<img style="height:54px;width:54px" src="${ART.game18}"><span>Сравнить с фото<small>Расстановка по снимку. Ресурсы подобраны для задачи.</small></span>`,'photo','option'):''}${G.review?`<div class="task"><b>${G.review.win?'Цель достигнута':'Есть ход сильнее'}</b><p>${G.review.text}</p></div><div class="stack">${button('Попробовать иначе','undo')}${button('Продолжить эту партию','continue','primary')}</div>`:`<div class="task">Выберите ${G.drill===0?'грань для разведчика':G.drill===1?'место для крепости':'землю для Посоха'} на столе.</div>${promptBtn()}`}<div class="spread">${button('Другие задачи','practice','link')}${button('Редактор','edit','link')}</div>`
}
function review(k,i){
 const j=G.drill,a=practice[j][3],win=a===i
 let text
 if(j===0)text=win?'Цепочка дошла до порта 3:1. Ставьте лагерь у дальнего конца новой грани. Там до вашего первого лагеря две грани, поэтому расстояние соблюдено.':'Вы продлили цепь, но до нужного порта не дошли. От верхнего жёлтого лагеря идите по берегу вдоль карьера 8.'
 if(j===1)text=`Прирост добычи - ${cardCount(yieldAt(i))} в среднем за 36 бросков. Другой лагерь дал бы ${yieldAt(i===9?30:9)}. За улучшение оба дают одинаковые 10 тысяч воинов.`
 if(j===2)text=explain(k,i)+(win?' За 36 бросков вы лишаете соперников в среднем десяти карт.':' У карьера 8 стоят синий и красный лагеря. При каждом срабатывании можно остановить сразу двоих.')
 G.review={win,text}
}
function drillStart(n){
 if(mode!=='sand')loadMode('sand')
 change(()=>{exercise(n);step=0;editing=false;paint=0;comparison=null})
}

function contextual(q){
 const draw=(tiles,txt,rule)=>{
  ghost=null;focusId=null;light=tiles;board()
  answer(txt,rule?button('Подробнее','read '+rule,'choice')+button('Показать ход','hint','choice'):'')
  return true
 }
 const who=[/желт|золотист/,/син(и|е|е|ю|я)|голуб/,/красн/,/фиолет|лилов/].findIndex(x=>x.test(q))
 const p=who>=0&&G.players[who]?who:mode==='sand'?G.cur:0
 const c=G.players[p],own=allV().filter(v=>G.verts[v]?.p===p)
 const focus=Array.from(new Set(own.flatMap(v=>GEO.V[v].hexes)))
 let resource=RES.find((r,i)=>[/дерев|бревн|лес/,/камен|камн|гора|горы/,/золот|карьер/,/яблок|еду|еда|еды|рынок/,/кристал|пещер/][i].test(q))
 const cells=G.hexes.map((h,i)=>i).filter(i=>G.hexes[i].res===resource)
 if(/(почему|зачем).*(сюда|так|тут|именно|туда|выгод|это место)/.test(q)&&ghost){
  let a=plan?.find(item=>item.k===ghost.k&&item.i===ghost.i)
  if(a){answer(a.why,button('Другой вариант','alt '+((plan.indexOf(a)+1)%plan.length),'choice',plan.length===1));return true}
 }
 if(/другой вариант|альтернатив|иначе|еще вариант|другое место|куда еще/.test(q)&&ghost&&plan?.length>1){hint((plan.indexOf(ghost)+1)%plan.length);return true}
 if(/проще|не понял|не понимаю|сначала|объясни еще/.test(q)&&guided()){
  answer(lessons[step][1]+' '+['Найдите на поле восьмёрки. Рядом с лесом стоит ваш жёлтый лагерь.','Нажмите на плюс между горой и пещерой.','Нажмите на плюс там, где сошлись три земли.','Нажмите на золотую кнопку обмена.','Нажмите на плюс поверх жёлтой палатки.','Нажмите кнопку покупки. Далее вы увидите, как работает маг.','Нажмите плюс на земле у лагеря соперника.'][step],button('Показать','hint','choice'));return true
 }
 if(/сколько.*(воин|сил|побед|очк)|кто (сейчас )?(вед|вперед|побежда)|счет|отста|остал.*побед/.test(q)){
 const sc=score(p,!c.bot),lead=G.players.map((x,i)=>[x.name,score(i,!x.bot)]).sort((a,b)=>b[1]-a[1])
 return draw(focus,`${nm(p)} · ${sc*10} тысяч воинов. До цели ещё ${Math.max(0,100-sc*10)} тысяч. ${lead[0][1]===lead[1][1]?'Первое место делят '+lead.filter(([,n])=>n===lead[0][1]).map(([name])=>name.toLowerCase()).join(', ')+'.':'Впереди '+lead[0][0].toLowerCase()+'.'} У соперников могут быть скрытые существа.`,'goal')
 }
 if(/что (будет |получу |даст )?(если )?(выпад|выпал)|на кубиках|что даст|кто получ|что я получ/.test(q)&&!q.match(/\d/)){
 let ns=['два|двойк','три|тройк','четыре|четверк','пять|пятерк','шесть|шестерк','семь|семерк','восемь|восьмерк','девять|девятк','десять|десятк','одиннадцать','двенадцать']
 const idx=ns.findIndex(s=>new RegExp('(?:^| )('+s+')').test(q))
 if(idx>=0){ask('Что даст '+(idx+2));return true}
 }
 if(/посох|заблокир|закрыть|перекрыть/.test(q)&&/куда|выгод|лучш|сильн|останов|мешат|кого/.test(q)){
 if(G.stage==='robber'&&!editing){hint();return true}
 let choices=G.hexes.map((h,i)=>({i,w:GEO.H[i].verts.reduce((s,v)=>{const b=G.verts[v];return s+(!b?0:PIPS(h.num)*(b.f?2:1)*(b.p===G.cur?-10:1))},0)})).filter(a=>a.i!==G.robber).sort((a,b)=>b.w-a.w)
 let i=choices[0].i
 return draw([i],`${firstRound()?'В первом круге Посох остаётся на месте. ':''}Когда сможете переместить Посох, рассмотрите это место. ${explain('hex',i)}`,'seven')
 }
 if(/какие числа|что (я )?добыва|доход|мои (земли|числа)|ресурсы мне|моя добыч|когда (я )?получ|не (получ|дали|получил)|почему.*(нет|не дал|не выпал)/.test(q)&&!/(стро|развед|лагер|крепос)/.test(q)){
 const tiles=resource?focus.filter(i=>cells.includes(i)):focus
 const prod=prodMap(p)
 return draw(tiles.length?tiles:cells,tiles.length?`${nm(p)}. `+tiles.map(i=>TER[G.hexes[i].res]+' '+(G.hexes[i].num||'')+(G.robber===i?' (Посох)':'')).join(', ')+'. В среднем за 36 бросков: '+(fmt(prod)||'добычи нет')+'. За каждый лагерь вы получаете одну карту, за крепость две.':'У вас нет построек рядом с этой землёй. Можно проложить путь к ней или обменять ресурсы.',resource||'numbers')
 }
 if(/что.*(могу|можно|хватит|доступно|позволить)|на что хват|мои ресурсы|куда потрат/.test(q)&&!/почему|не могу|не получ/.test(q)&&!robot()&&G.stage==='main'&&!guided()){
 const items=Object.keys(COST).map(k=>{
 const possible=k==='card'?G.deck.length:({road:validRoads,camp:validCamps,fort:validForts})[k](G.cur).length
 return title[k]+' - '+(!possible?'недоступно':missing(k)?'нужно ещё '+missing(k):'хватает')
 })
 answer(items.join('\n'),button('Показать выбор','hint','choice'));return true
 }
 if(resource&&!/лагер|развед|крепост|карт.*маги|заклин|портал|убежд|умнож|посох/.test(q)&&!/\d/.test(q)){
 const y=prodMap(p)[resource]
 return draw(cells,`${RN[resource]} · ${TER[resource].toLowerCase()}. ${nm(p)}: ${c.bot?'количество в руке скрыто':'на руках '+c.res[resource]}. При текущей расстановке ожидается ${cardCount(y)} за 36 бросков. Обмен через резерв доступен по курсу ${rate(p,resource)}:1. `+RULE[resource],'trade')
 }
 if(/почему.*(сюда|лучше|так|ход)|почему|как быть|дальше|куда ходить|мой вариант|поступ|походить|сыграть|ходить|сделать|строить|построить|посовету|следующ|сейчас|имеет смысл/.test(q)&&!/почему.*(не |нельзя)|сколько|стоим|цена|стоит|правил|почему.*(шест|восьм|красны|красн[оа]я|семер|семь)|заклин|посох|обмен|порт|дракон|верховн|\d/.test(q)){
 if(guided()&&/почему|зачем/.test(q)){command('why');return true}
 hint(0,/лагер/.test(q)?'camp':/креп/.test(q)?'fort':/развед/.test(q)?'road':null);return true
 }
 return false
}

function forecast(){
 if(!ghost||!plan)return hint()
 const {i,k}=ghost,idx=plan.indexOf(ghost)
 let s='',targets=[]
 if(k==='camp'||k==='fort'){
 const yieldNow=yieldAt(i)
 const before=GEO.V[i].hexes.filter(h=>h!==G.robber&&G.hexes[h].num)
 const unique=new Set(before.map(h=>G.hexes[h].num))
 const chance=1-[...unique].reduce((a,n)=>a+PIPS(n),0)/36
 const odds=Math.round((1-Math.pow(chance,6))*100)
 s=`Если числа и Посох не изменятся, вероятность получить здесь хотя бы одну добычу за 6 бросков - ${odds}%. В среднем прибавится ${(yieldNow/6).toFixed(1).replace('.',',')} карты за 6 бросков.`
 const near=GEO.V[i].edges.map(e=>G.roads[e]).filter(p=>p!=null&&p!==G.cur)
 if(k==='camp'&&near.length)s+=' Здесь проходит чужая цепь. Лагерь перекроет продолжение через этот перекрёсток.'
 else if(k==='camp')s+=' После постройки соперники не смогут поставить лагерь на соседних перекрёстках.'
 else s+=' Крепость даст ещё 10 тысяч воинов, но не откроет новый ресурс.'
 targets=before
 }else if(k==='hex'){
 const num=G.hexes[i].num
 const denied=GEO.H[i].verts.reduce((a,v)=>{const b=G.verts[v];return a+(!b?0:(b.f?2:1)*(b.p===G.cur?-1:1))},0)
 s=`Если Посох останется здесь ещё 6 бросков, ожидаемая разница потерь соперников и ваших потерь составит ${(denied*PIPS(num)/6).toFixed(1).replace('.',',')} карты в вашу пользу. Другой игрок может перенести его раньше на семёрке или с помощью мага.`
 targets=[i]
 }else{
 const {a,b}=GEO.E[i],dest=[a,b].filter(v=>vFree(v)&&!GEO.V[v].edges.some(e=>G.roads[e]===G.cur))
 const next=dest[0]??[a,b].flatMap(v=>GEO.V[v].adj).filter(vFree).sort((x,y)=>yieldAt(y)-yieldAt(x))[0]
 if(next!=null){
 const rivals=G.players.map((_,p)=>p).filter(p=>p!==G.cur&&GEO.V[next].edges.some(e=>G.roads[e]===p))
 targets=GEO.V[next].hexes
 s=(dest.length?'На конце новой грани есть место для лагеря. ':'Прежде чем построить следующий лагерь, нужно ещё продлить путь. ')+yieldText(next)+(rivals.length?' К месту уже подключён соперник. Если он построит лагерь раньше, точка будет занята.':' Соперник всё ещё может занять соседний перекрёсток, если успеет подвести туда разведчика.')
 }else s='Свободного места в ближайшем шаге нет. Эта грань полезна прежде всего для «Наёмников». Проверьте длину цепи на табло.'
 }
 light=targets;board()
 answer(s,button('Назад к ходу','alt '+idx,'choice')+(plan.length>1?button('Другой вариант','alt '+((idx+1)%plan.length),'choice'):''),'Что будет дальше')
}
