
const icons={
 book:'M12 6Q7 2 2 5v15q5-3 10 0 5-3 10 0V5q-5-3-10 1v14',play:'M9 3 3 6v12l9 4 9-4V6l-9-4-3 1M3 6l9 5 9-5M12 11v11M8 4l9 5',learn:'M2 9 12 4 22 9 12 14 2 9M6 11v6q6 5 12 0v-6M22 9v8',sand:'M4 7l8-4 8 4-8 4zM4 12l8 4 8-4M4 17l8 4 8-4',
 undo:'M4 10h10a6 6 0 0 1 0 12H9M10 4l-6 6 6 6',redo:'M20 10H10a6 6 0 0 0 0 12h5M14 4l6 6-6 6',log:'M3 4v6h6M4 10a9 9 0 1 1 1 8M12 7v6l4 2',gear:'M4 6h16M4 12h16M4 18h16M8 4v4M16 10v4M9 16v4',plus:'M5 12h14M12 5v14',minus:'M5 12h14',fit:'M3 8V3h5M16 3h5v5M3 16v5h5M21 16v5h-5',
 send:'M3 4l18 8-18 8 3-8zM6 12h14',x:'M6 6l12 12M18 6 6 18',next:'M4 12h16M14 6l6 6-6 6',target:'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l9-9M16 7v-4M17 8h4',
 eye:'M1 12Q12-3 23 12 12 27 1 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',die:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M7 7h.1M17 17h.1M12 12h.1M7 17h.1M17 7h.1',
 shield:'M12 2 4 5v7q0 6 8 10 8-4 8-10V5zM12 6v11',star:'M12 1Q13 11 22 12 13 13 12 23 11 13 2 12 11 11 12 1Z',trade:'M3 8h17l-4-4M21 16H4l4 4',help:'M12 2a10 10 0 1 1-.1 0M9 9a3 3 0 1 1 5 2l-2 2v1M12 17v.4',list:'M8 6h13M8 12h13M8 18h13M3 6h.3M3 12h.3M3 18h.3'}
const icon=k=>`<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`
const button=(label,cmd,cls='btn',disabled=false,tip='')=>`<button class="${cls}" data-do="${cmd}" ${disabled?'disabled':''} ${tip?`aria-label="${tip}" title="${tip}"`:''}>${label}</button>`
const sq=(k,c,t,d=false)=>button(icon(k),c,'square',d,t)
const idx=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const medal=i=>`<span class="medal">${token(i)}</span>`
const dice=a=>`<div class="dice">${a.map(n=>`<div class="die" aria-label="${n}">${idx(9,i=>`<i style="visibility:${['','4','26','246','0268','02468','023568'][n].includes(i)?'visible':'hidden'}"></i>`)}</div>`).join('')}</div>`
function compass(){
 const rose=`<circle r="94"/><circle r="90"/><circle r="65"/>${idx(72,i=>`<path transform="rotate(${i*5})" d="M0 -90v${i%3?4:10}"/>`)}${idx(8,i=>`<g transform="rotate(${45*i}) scale(${i%2?.65:1})"><path d="M-10 0 0-111 10 0Z"/><path fill="#bbac7d" d="M0 0 0-111 10 0Z"/></g>`)}<circle r="17" fill="#112633"/><circle r="11"/>`
 $('compass').innerHTML=`<svg width="100%" height="100%" viewBox="0 0 1000 700" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#c2b082" stroke-width=".8"><g transform="translate(117 549) scale(.72)">${rose}</g><g opacity=".48">${idx(16,i=>`<path d="M117 549l${1400*Math.cos(i*Math.PI/8)} ${1400*Math.sin(i*Math.PI/8)}"/>`)}</g>${idx(90,i=>`<path transform="translate(${i*357%1000} ${i*137%700})" d="M-10 2q3 0 5-3 5 6 10 0 2 3 5 3m-14 4q4 2 8 0" stroke="#90dad9" opacity=".52"/>`)}<g transform="translate(888 118) scale(.47)" opacity=".65">${rose}</g></svg>`
}
const P=(x,y)=>`translate(${x} ${y})`
const hex=(r=59)=>idx(6,i=>`${Math.sin(i*Math.PI/3)*r},${-Math.cos(i*Math.PI/3)*r} `)
const mid=e=>{const {a,b}=GEO.E[e],A=GEO.V[a],B=GEO.V[b];return {x:(A.x+B.x)/2,y:(A.y+B.y)/2}}
const spot=(k,i)=>k==='road'?mid(i):['camp','fort','v'].includes(k)?GEO.V[i]:GEO.H[i]
const at=(k,i)=>{const {x,y}=spot(k,i);return P(x,y)}
const hit=(cmd,t)=>`class="hit" tabindex="0" data-do="${cmd}" role="button" aria-label="${t}"><title>${t}</title>`
function edgeLine(e,col,w,cap=10){
 const {a,b}=GEO.E[e],A=GEO.V[a],B=GEO.V[b]
 return `<path d="M${A.x+(B.x-A.x)*cap/60} ${A.y+(B.y-A.y)*cap/60} L${B.x+(A.x-B.x)*cap/60} ${B.y+(A.y-B.y)*cap/60}" stroke="${col}" stroke-linecap="round" stroke-width="${w}"/>`
}
function piece(p,k,s=1){
 const size=k==='road'?22:28
 return `<g class="piece" transform="scale(${s*size/100}) translate(-50 -50)">${badge(p,k)}</g>`
}
function placeName(k,i){
 const cells=k==='road'?GEO.E[i].hexes:k==='hex'?[i]:GEO.V[i].hexes
 const {x,y}=spot(k,i)
 return (title[k]||'Посох')+' · '+(y<-60?'север':y>60?'юг':'центр')+(x<-60?' слева':x>60?' справа':'')+' · '+cells.map(h=>TER[G.hexes[h].res]+' '+(G.hexes[h].num||'')).join(', ')
}
function number(n){
 return `<g transform="translate(0 22)" fill="${[5,6,8,9].includes(n)?'#b13327':'#37241a'}"><circle cy="2" r="16" fill="#331e17a0"/><circle r="15.7" fill="url(#chip)" stroke="#99683d" stroke-width="1.1"/><circle r="13.6" fill="none" stroke="#cca569" stroke-width=".6"/><text text-anchor="middle" y="4" font-family="Georgia,serif" font-size="18" font-weight="bold">${n}</text>${idx(PIPS(n),i=>`<circle r="1.15" cx="${(i-(PIPS(n)-1)/2)*3.25}" cy="8.5"/>`)}</g>`
}
// На иллюстрации уже есть знак дерева. На столе и в описании его закрывает курс выбранного порта.
function portRate(type){
 return `<rect x="-22" y="9.5" width="44" height="17" rx="7" fill="#102334" stroke="#d9bb84" stroke-width=".8"/>${type==='any'?'':`<image x="-20" y="10.5" height="15" width="15" href="${ART[type]}" preserveAspectRatio="xMidYMin slice"/>`}<text x="${type==='any'?0:7}" y="22.5" fill="#ffebbe" font-size="13" font-weight="bold" text-anchor="middle">${type==='any'?3:2}:1</text>`
}
function portPicture(type){
 return `<svg class="portPicture" viewBox="-27.8 -32.16 55.6 64.32" role="img" aria-label="Порт · ${type==="any"?"3 к 1":RN[type]+" 2 к 1"}"><clipPath id="portArt"><polygon points="${hex(32)}"/></clipPath><image clip-path="url(#portArt)" x="-27.8" y="-32.16" width="55.6" height="64.32" preserveAspectRatio="none" href="${ART.tport}"/>${portRate(type)}</svg>`
}
function forestPointer({x,y}){
 const tone='#68ffdc'
 return `<g class="cue" transform="${P(x,y)}" pointer-events="none" aria-hidden="true">
 <polygon points="${hex(54.3)}" fill="none" stroke="#091729" stroke-linejoin="round" stroke-width="9"/>
 <polygon points="${hex(54.3)}" fill="none" stroke="${tone}" stroke-linejoin="round" stroke-width="5.4"/>
 <polygon points="${hex(52)}" fill="none" stroke="#fffee6" stroke-linejoin="round" stroke-width="1.2"/>
 <g transform="translate(-39 -12) rotate(10)"><g class="nudge">
 <path d="M-54 -7H-26V-19L0 0 -26 19V7H-54Z" fill="${tone}" stroke="#09182b" stroke-width="6" stroke-linejoin="round" paint-order="stroke"/>
 <path d="M-52 -5H-24V-15L-4 0" fill="none" stroke="#ffffe0" stroke-width="2.8" stroke-linejoin="round" />
 </g></g></g>`
}
function lessonTargets(k,ids){
 if(!guided())return []
 if(light.length)return light
 if(k==='hex')return ids
 return ids.flatMap(i=>(k==='road'?GEO.E:GEO.V)[i].hexes)
}
function board(){
 let {H,V,E}=GEO
 const defs=`<defs><linearGradient id="tileGold" x1="0" y1="0" x2=".24" y2="1"><stop stop-color="#fffcdc"/><stop offset=".42" stop-color="#fcd880"/><stop offset="1" stop-color="#a7682f"/></linearGradient><clipPath id="box"><rect x="-13" y="-13" width="26" height="26" rx="4"/></clipPath><clipPath id="disc"><circle r="10"/></clipPath><clipPath id="hex"><polygon points="${hex(58.4)}"/></clipPath>
 <radialGradient id="chip" cx=".38" cy=".3" r=".78"><stop stop-color="#fff9e4"/><stop offset=".77" stop-color="#f6e5b9"/><stop offset="1" stop-color="#c69b65"/></radialGradient>
 <radialGradient id="orb"><stop stop-color="white"/><stop offset=".28" stop-color="#f9e7ff"/><stop offset=".6" stop-color="#be7cee"/><stop offset="1" stop-color="#462573"/></radialGradient>
 ${colors.map((c,i)=>`<linearGradient id="p${i}" x2=".3" y2="1"><stop stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".65"/></linearGradient>`).join('')}
 ${['wood','stone','apple','crystal','gold','desert','port','castle'].map(r=>`<image id="land${r}" x="-51" y="-59" width="102" height="118" preserveAspectRatio="none" href="${ART['t'+r]}"/>`).join('')}
 <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000714" flood-opacity=".85"/></filter>
 <filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="4"/></filter></defs>`
 const port=G.ports.map(({e,type},i)=>{
 const m=mid(e),h=H[E[e].hexes[0]],x=m.x+(m.x-h.x)*.94,y=m.y+(m.y-h.y)*.94
 return `<g ${hit('port '+i,'Порт '+(type==='any'?'3 к 1':RN[type]+' 2 к 1'))}${edgeLine(e,'#e6bb6a',3,1)}<g transform="${P(x,y)}"><polygon points="${hex(33)}" fill="#16344a" stroke="#c3a36e" stroke-width="1.4"/><g transform="scale(.545)" clip-path="url(#hex)"><use class="terrainImg" href="#landport"/></g>${portRate(type)}</g></g>`
 }).join('')
 let {k,ids}=choices()
 const targets=lessonTargets(k,ids)
 const forest=guided()&&step===0&&!ghost&&light.includes(12)&&G.hexes[12].res==='wood'&&G.hexes[12].num===8
 let field=H.map(({x,y},i)=>{
 let {res,num}=G.hexes[i],active=light.includes(i),hot=G.lit.includes(i)&&G.robber!==i
 const emphasis=forest&&i===12?'forest':targets.length&&!targets.includes(i)?'muted':''
 return `<g data-land="${emphasis}" transform="${P(x,y)}" ${hit('hex '+i,TER[res]+' '+(num||'')+(G.robber===i?' · Посох, добыча закрыта':''))}<polygon points="${hex()}" fill="#61412d" transform="translate(0 3)"/><use class="terrainImg" href="#land${res}" clip-path="url(#hex)"/><polygon points="${hex(58.5)}" fill="${active||hot?'#fff09523':'transparent'}" class="outerRim" stroke="${active||hot?'#fff047':'url(#tileGold)'}" stroke-width="${active||hot?3.7:2.1}"/><polygon points="${hex(56)}" fill="none" class="innerRim" stroke="${active||hot?'#fff9cc':'#39221387'}" stroke-width="${active||hot?1.45:.86}"/>${active?`<polygon points="${hex(53)}" fill="none" stroke="#fffaac" stroke-width="2.8" stroke-dasharray="7 4"><animate attributeName="stroke-dashoffset" from="22" to="0" dur="3s" repeatCount="indefinite"/></polygon>`:''}${num?number(num):''}${G.robber===i?`<g transform="translate(${num?0:13} ${num?22:17})"><circle r="16" stroke="#f0c372" stroke-width="1.5" fill="#261836"/><path d="M0 -1v12m-4-11 4 5 4-5" fill="none" stroke="#f1c36e" stroke-width="2"/><circle cy="-5" r="6" fill="url(#orb)" stroke="#ebc992"/></g>`:''}</g>`
 }).join('')
 let tokens=G.roads.map((p,i)=>p===null?'':`<g ${hit('edge '+i,nm(p)+' · '+placeName('road',i))}${edgeLine(i,'#261d21',7)}${edgeLine(i,colors[p],4)}<g transform="${at('road',i)}">${piece(p,'road')}</g></g>`).join('')+G.verts.map((b,i)=>!b?'':`<g transform="${at('v',i)}" ${hit('vert '+i,nm(b.p)+' · '+placeName(b.f?'fort':'camp',i))}${piece(b.p,b.f?'fort':'camp')}</g>`).join('')
 const target=(id,focus)=>{
 const big=focus||ids.length<6,r=big?15:10
 return `<g transform="${at(k,id)}" class="mark${guided()?' lessonMark':''}" tabindex="0" role="button" aria-label="${placeName(k,id)}" data-do="place ${k} ${id}"><circle r="${k==='hex'?35:k==='road'?24:28}" fill="transparent"/>${big?`<circle r="${r+3}" fill="none" stroke="#ffdf78" stroke-width="2"><animate attributeName="r" values="16;23;16" dur="2.2s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0;1" dur="2.2s" repeatCount="indefinite"/></circle>`:''}<circle r="${r}" fill="${focus?'#fed679':'#0d2434de'}" stroke="${focus?'white':'#ffe8a4'}" stroke-width="1.8"/><path d="M-4 0h8M0-4v8" stroke="${focus?'#3c2917':'#ffe5aa'}" stroke-width="1.8"/></g>`
 }
 let marks=ids.map(i=>target(i,i===focusId)).join('')
 if(ghost){let {k:kind,i}=ghost;marks+=`<g pointer-events="none" transform="${at(kind,i)}"><circle r="21" fill="#ffe88a80" stroke="#ffeb86" stroke-width="2" stroke-dasharray="4 3"/>${kind==='hex'?'':piece(G.cur,kind,1.2)}</g>`}
 $('map').innerHTML=`<svg viewBox="-362 -312 724 624" xmlns="http://www.w3.org/2000/svg">${defs}<g opacity=".4" fill="none" stroke="#b8e2d8" stroke-width=".8">${[1.07,1.095,1.14].map(s=>`<g transform="scale(${s})">${E.map((e,i)=>e.hexes.length===1?edgeLine(i,'#abd5cf',.75,0):'').join('')}</g>`).join('')}</g><g filter="url(#shadow)">${port}<g transform="${G.historic?"translate(160 244)":"translate(-252 116)"}" ${hit('read castle','Цитадель власти')}<g transform="scale(.57)" clip-path="url(#hex)"><use class="terrainImg" href="#landcastle"/></g><polygon points="${hex(33)}" fill="none" stroke="#d4b67c"/></g>${field}</g>${forest?forestPointer(H[12]):""}${tokens}${marks}</svg>`
 transform()
}
let scale=1,dx=0,dy=0,drag=null,dragged=false
function transform(){
 const m=$('map'),x=m.clientWidth*(scale-1)/2,y=m.clientHeight*(scale-1)/2
 dx=Math.min(x,Math.max(-x,dx));dy=Math.min(y,Math.max(-y,dy));m.style.touchAction=scale>1?'none':'pan-y pinch-zoom';m.style.transform=`translate(${dx}px,${dy}px) scale(${scale})`
}
$('map').onpointerdown=e=>{dragged=false;if(scale>1)drag=[e.clientX,e.clientY,dx,dy]}
window.addEventListener('pointermove',e=>{if(!drag)return;const x=e.clientX-drag[0],y=e.clientY-drag[1];if(Math.hypot(x,y)>5)dragged=true;if(dragged){dx=drag[2]+x;dy=drag[3]+y;transform()}})
window.addEventListener('pointerup',()=>drag=null)
window.addEventListener('pointercancel',()=>drag=null)

$('map').addEventListener('keydown',e=>{
 const el=e.target.closest('[data-do]')
 if(!el)return
 if(['Enter',' '].includes(e.key)){
  e.preventDefault();command(el.dataset.do)
  if(!$('popup').open&&!el.isConnected)($('map').querySelector('.mark')||$('panel').querySelector('button:not(:disabled)'))?.focus()
 }
 if(!e.key.startsWith('Arrow'))return
 const all=[...$('map').querySelectorAll(el.classList.contains('mark')?'.mark':'.hit')]
 const delta=['ArrowUp','ArrowLeft'].includes(e.key)?-1:1
 e.preventDefault();all[(all.indexOf(el)+delta+all.length)%all.length]?.focus()
})
