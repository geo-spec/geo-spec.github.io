//ENGINE START
const RES=['wood','stone','gold','apple','crystal'];
const RN={wood:'Дерево',stone:'Камень',gold:'Золото',apple:'Еда',crystal:'Кристалл'};
const RL={wood:'дерево',stone:'камень',gold:'золото',apple:'еда',crystal:'кристалл'};
const TER={wood:'Лес',stone:'Гора',gold:'Песчаный карьер',apple:'Рынок',crystal:'Магическая пещера',desert:'Башня гильдии магов'};
const COST={road:{wood:1,stone:1},camp:{wood:1,stone:1,apple:1,crystal:1},fort:{gold:3,apple:2},card:{crystal:1,apple:1,gold:1}};
const CARD={
  mage:{n:'Верховный маг',d:'Переставьте посох и заберите карту у соседа. Три верховных мага - Братство магов.'},
  relic:{n:'Волшебное существо',d:'10 тысяч воинов. Раскрывается при победе.'},
  paths:{n:'Порталы',d:'Бесплатно поставьте двух разведчиков.'},
  bounty:{n:'Умножение',d:'Возьмите из резерва любые две карты ресурсов.'},
  market:{n:'Убеждение',d:'Назовите ресурс - все отдают вам свои карты этого ресурса.'}
};
const PIPS=n=>n?6-Math.abs(7-n):0;
let G=null,GEO=null;
const rep=(x,n)=>Array(n).fill(x);
const sum=o=>RES.reduce((s,r)=>s+(o[r]||0),0);
const zero=()=>({wood:0,stone:0,gold:0,apple:0,crystal:0});
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const d6=()=>1+Math.floor(Math.random()*6);

function buildGeo(){
  const S=60,H=[],V=[],E=[],vk={},ek={};
  for(let r=-2;r<=2;r++)for(let q=-2;q<=2;q++){if(Math.abs(q+r)>2)continue;H.push({q,r,x:S*Math.sqrt(3)*(q+r/2),y:S*1.5*r,verts:[],edges:[],nb:[]})}
  H.forEach((h,hi)=>{
    const vs=[];
    for(let i=0;i<6;i++){const a=Math.PI/180*(60*i-90),x=h.x+S*Math.cos(a),y=h.y+S*Math.sin(a),k=Math.round(x)+','+Math.round(y);
      if(vk[k]==null){vk[k]=V.length;V.push({x,y,hexes:[],adj:[],edges:[]})}
      V[vk[k]].hexes.push(hi);vs.push(vk[k])}
    h.verts=vs;
    for(let i=0;i<6;i++){const a=vs[i],b=vs[(i+1)%6],k=Math.min(a,b)+'-'+Math.max(a,b);
      if(ek[k]==null){ek[k]=E.length;E.push({a,b,hexes:[]});V[a].adj.push(b);V[b].adj.push(a);V[a].edges.push(ek[k]);V[b].edges.push(ek[k])}
      E[ek[k]].hexes.push(hi);h.edges.push(ek[k])}
  });
  E.forEach(e=>{if(e.hexes.length===2){H[e.hexes[0]].nb.push(e.hexes[1]);H[e.hexes[1]].nb.push(e.hexes[0])}});
  const coast=E.map((e,i)=>i).filter(i=>E[i].hexes.length===1).sort((i,j)=>{
    const m=k=>{const e=E[k];return Math.atan2((V[e.a].y+V[e.b].y)/2,(V[e.a].x+V[e.b].x)/2)};return m(i)-m(j)});
  const ports=[0,3,7,10,13,17,20,23,27].map(i=>coast[i]);
  return {H,V,E,ports,S};
}

function genBoard(){
  const tiles=[...rep('wood',4),...rep('stone',3),...rep('gold',3),...rep('apple',4),...rep('crystal',4),'desert'];
  const nums=[2,3,3,4,4,5,5,6,6,8,8,9,9,10,10,11,11,12];
  let hexes;
  for(let tries=0;tries<2000;tries++){
    shuffle(tiles);shuffle(nums);let k=0;
    hexes=tiles.map(res=>({res,num:res==='desert'?0:nums[k++]}));
    const hot=i=>hexes[i].num===6||hexes[i].num===8;
    const bad=GEO.H.some((h,i)=>h.nb.some(j=>(hot(i)&&hot(j))||(hexes[i].num&&hexes[i].num===hexes[j].num)));
    if(!bad)break;
  }
  const types=shuffle(['any','any','any','any','wood','stone','gold','apple','crystal']);
  return {hexes,robber:hexes.findIndex(h=>h.res==='desert'),ports:GEO.ports.map((e,i)=>({e,type:types[i]}))};
}

function newGame(cfg){
  GEO=GEO||buildGeo();
  const b=genBoard(),n=cfg.players.length;
  const deck=shuffle([...rep('mage',20),...rep('relic',5),...rep('paths',3),...rep('bounty',3),...rep('market',3)]);
  const order=[...Array(n).keys()]
  if(cfg.randomOrder)shuffle(order)
  G={order,faces:{mage:shuffle(Array.from({length:20},(_,i)=>i)),relic:shuffle([0,1,2,3,4])},v:2,hexes:b.hexes,robber:b.robber,ports:b.ports,
    players:cfg.players.map(p=>({name:p.name,color:p.color,bot:!!p.bot,res:zero(),cards:[],mages:0,left:{road:15,camp:5,fort:4}})),
    verts:Array(GEO.V.length).fill(null),roads:Array(GEO.E.length).fill(null),
    bank:{wood:25,stone:25,gold:25,apple:25,crystal:25},deck,target:cfg.target||10,
    setupOrder:[...order,...order.slice().reverse()],setupI:0,stage:'setupCamp',lastCamp:null,cur:0,turnNo:0,
    dice:null,longest:{p:null,len:0},army:{p:null,n:0},roadLens:Array(n).fill(0),cardPlayed:false,freeRoads:0,discardQ:[],victims:[],afterRobber:'main',
    winner:null,log:[],rolls:Array(13).fill(0),botActs:0,lit:[],litT:0,gains:null,last:null};
  G.cur=G.setupOrder[0];
  log(`Новая партия. Порядок ходов: ${order.map(nm).join(" → ")}.`);
}
const nm=p=>G.players[p].name;
const counted=(n,one,few,many)=>n+' '+(n%100>=11&&n%100<=14?many:n%10===1?one:n%10>=2&&n%10<=4?few:many)
const cardCount=n=>counted(n,'карта','карты','карт')
function log(s){G.log.unshift(s);if(G.log.length>120)G.log.length=120}
function fmt(o){return RES.filter(r=>o[r]).map(r=>`${RL[r]} ${o[r]}`).join(', ')}
function has(p,c){return RES.every(r=>G.players[p].res[r]>=(c[r]||0))}
function pay(p,c){RES.forEach(r=>{const k=c[r]||0;G.players[p].res[r]-=k;G.bank[r]+=k})}
function take(p,r,n){const k=Math.min(n,G.bank[r]);G.players[p].res[r]+=k;G.bank[r]-=k;return k}
function vFree(v){return !G.verts[v]&&GEO.V[v].adj.every(a=>!G.verts[a])}
function campOK(p,v){return vFree(v)&&GEO.V[v].edges.some(e=>G.roads[e]===p)}
function roadOK(p,e){
  if(G.roads[e]!=null)return false;const E=GEO.E[e];
  return [E.a,E.b].some(v=>{const b=G.verts[v];if(b)return b.p===p;return GEO.V[v].edges.some(x=>x!==e&&G.roads[x]===p)});
}
const allV=()=>GEO.V.map((_,i)=>i),allE=()=>GEO.E.map((_,i)=>i);
function firstPlacement(){return G.setupI<G.players.length}
function portVertex(v){return G.ports.some(({e})=>GEO.E[e].a===v||GEO.E[e].b===v)}
function setupSite(v){return vFree(v)&&(!firstPlacement()||!portVertex(v))}
function validCamps(p){return G.stage==='setupCamp'?allV().filter(setupSite):G.players[p].left.camp?allV().filter(v=>campOK(p,v)):[]}
function validRoads(p){
  if(G.stage==='setupRoad')return GEO.V[G.lastCamp].edges.filter(e=>G.roads[e]==null&&(!firstPlacement()||!G.ports.some(pt=>pt.e===e)));
  return G.players[p].left.road?allE().filter(e=>roadOK(p,e)):[];
}
function validForts(p){return G.players[p].left.fort?allV().filter(v=>G.verts[v]&&G.verts[v].p===p&&!G.verts[v].f):[]}
function rate(p,r){let k=4;G.ports.forEach(pt=>{const E=GEO.E[pt.e];if([E.a,E.b].some(v=>G.verts[v]&&G.verts[v].p===p)){if(pt.type==='any')k=Math.min(k,3);else if(pt.type===r)k=2}});return k}
function score(p,hidden){
  let s=0;G.verts.forEach(b=>{if(b&&b.p===p)s+=b.f?2:1});
  if(G.longest.p===p)s+=2;if(G.army.p===p)s+=2;
  if(hidden)s+=G.players[p].cards.filter(c=>c.t==='relic').length;
  return s;
}
function roadLen(p){
  let best=0;
  const dfs=(v,used,len)=>{if(len>best)best=len;if(len>0&&G.verts[v]&&G.verts[v].p!==p)return;
    for(const e of GEO.V[v].edges)if(G.roads[e]===p&&!used.has(e)){used.add(e);const E=GEO.E[e];dfs(E.a===v?E.b:E.a,used,len+1);used.delete(e)}};
  G.roads.forEach((o,e)=>{if(o===p){dfs(GEO.E[e].a,new Set(),0);dfs(GEO.E[e].b,new Set(),0)}});
  return best;
}
function updateLongest(){
  const L=G.players.map((_,i)=>roadLen(i));G.roadLens=L;
  const h=G.longest.p,max=Math.max(...L),tops=L.map((l,i)=>l===max?i:-1).filter(i=>i>=0);
  if(h!=null&&L[h]===max&&max>=5){G.longest.len=max;return}
  if(max<5||tops.length>1){if(h!=null){log(`${nm(h)} теряют карту «Наёмники».`);G.longest={p:null,len:0}}return}
  if(tops[0]===h)G.longest.len=max; if(tops[0]!==h){log(`${nm(tops[0])} получают карту «Наёмники» (${counted(max,"разведчик","разведчика","разведчиков")} подряд): +20 тысяч воинов.`);G.longest={p:tops[0],len:max}}
}
function updateArmy(p){
  const n=G.players[p].mages;
  if(G.army.p===p){G.army.n=n;return}
  if(n>=3&&n>G.army.n){log(`${nm(p)} собирают Братство магов (${counted(n,"верховный маг","верховных мага","верховных магов")}): +20 тысяч воинов.`);G.army={p,n}}
}
function checkWin(){
  if(G.stage==='over')return true;
  if(score(G.cur,true)>=G.target){G.winner=G.cur;G.stage='over';log(`${nm(G.cur)} побеждают, набрав ${score(G.cur,true)*10} тысяч воинов!`);return true}
  return false;
}
function setupCamp(v){
  if(G.stage!=='setupCamp'||!setupSite(v))return false;
  const p=G.cur;G.verts[v]={p,f:false};G.players[p].left.camp--;G.lastCamp=v;G.last={k:'v',id:v,t:Date.now()};
  const n=G.players.length;
  if(G.setupI>=n){const g=zero();GEO.V[v].hexes.forEach(h=>{const x=G.hexes[h];if(x.res!=='desert')g[x.res]+=take(p,x.res,1)});if(sum(g))log(`${nm(p)} получают стартовые ресурсы: ${fmt(g)}.`)}
  log(`${nm(p)} ставят лагерь.`);G.stage='setupRoad';return true;
}
function setupRoad(e){
  if(G.stage!=='setupRoad'||!validRoads(G.cur).includes(e))return false;
  G.roads[e]=G.cur;G.players[G.cur].left.road--;G.last={k:'e',id:e,t:Date.now()};
  G.setupI++;
  if(G.setupI>=G.setupOrder.length){G.cur=G.setupOrder[0];G.turnNo=1;G.stage='preRoll';log(`Расстановка окончена. Ходят ${nm(G.cur).toLowerCase()}.`)}
  else{G.cur=G.setupOrder[G.setupI];G.stage='setupCamp'}
  updateLongest();return true;
}
const firstRound=()=>G.turnNo>0&&G.turnNo<=G.players.length
function afterDiscards(){
  G.stage=firstRound()?'main':'robber'
  log(firstRound()?'Семёрка в первом круге. Добычи нет, Посох остаётся на месте.':'Семёрка! Урожая нет, перенесите Посох.')
}
function roll(d){
  if(G.stage!=='preRoll')return false;
  const a=d?d[0]:d6(),b=d?d[1]:d6(),n=a+b;G.dice=[a,b];G.rolls[n]++;G.gains=null;
  log(`${nm(G.cur)} бросают ${a} + ${b} = ${n}.`);
  if(n===7){
    G.lit=[];G.discardQ=[];
    G.players.forEach((p,i)=>{const t=sum(p.res);if(t>7)G.discardQ.push({p:i,n:Math.floor(t/2)})});
    G.afterRobber='main'
    if(G.discardQ.length){G.stage='discard';autoDiscards()}
    else afterDiscards()
  }else{produce(n);G.stage='main'}
  return true;
}
function produce(n){
  const gains=G.players.map(()=>zero()),lit=[],short=[];
  G.hexes.forEach((h,i)=>{if(h.num!==n)return;lit.push(i);if(i===G.robber)return;
    GEO.H[i].verts.forEach(v=>{const b=G.verts[v];if(b)gains[b.p][h.res]+=b.f?2:1})});
  RES.forEach(r=>{const tot=gains.reduce((s,g)=>s+g[r],0);if(tot>G.bank[r]){
    if(gains.filter(g=>g[r]).length>1){gains.forEach(g=>g[r]=0);short.push(`В резерве не хватает карт «${RN[r]}». Этот ресурс не получает никто.`)}
    else {short.push(`Остаток в резерве до выдачи - ${RL[r]} × ${G.bank[r]}.`);gains.forEach(g=>{if(g[r])g[r]=G.bank[r]})}}});
  gains.forEach((g,p)=>RES.forEach(r=>{if(g[r]){G.players[p].res[r]+=g[r];G.bank[r]-=g[r]}}));
  const got=gains.map((g,p)=>sum(g)?`${nm(p)}: ${fmt(g)}`:null).filter(Boolean);
  log([...short,got.length?`Урожай - ${got.join('; ')}.`:(lit.includes(G.robber)&&lit.length===1?'Посох держит эти земли: урожая нет.':short.length?'':'Никто ничего не получает.')].filter(Boolean).join(' '));
  G.lit=lit;G.litT=Date.now();G.gains=gains;
}
function autoDiscards(){
  while(G.discardQ.length&&G.players[G.discardQ[0].p].bot){const q=G.discardQ[0];discard(q.p,botDiscardPick(q.p,q.n))}
}
function discard(p,o){
  if(G.stage!=='discard'||!G.discardQ.length||G.discardQ[0].p!==p||sum(o)!==G.discardQ[0].n||!has(p,o))return false;
  pay(p,o);G.discardQ.shift();log(`${nm(p)} сбрасывают карты (${sum(o)}).`);
  if(!G.discardQ.length)afterDiscards();else autoDiscards();
  return true;
}
function victimsOf(h){const s=new Set();GEO.H[h].verts.forEach(v=>{const b=G.verts[v];if(b&&b.p!==G.cur&&sum(G.players[b.p].res)>0)s.add(b.p)});return [...s]}
function moveRobber(h){
  if(G.stage!=='robber'||h===G.robber||h<0||h>=G.hexes.length)return false;
  G.robber=h;const x=G.hexes[h];log(`${nm(G.cur)} переносят Посох на землю «${TER[x.res]}»${x.num?' '+x.num:''}.`);
  const vs=victimsOf(h);
  if(vs.length===1)steal(vs[0],true);
  else if(vs.length>1){G.stage='steal';G.victims=vs}
  else G.stage=G.afterRobber;
  return true;
}
function steal(v,force){
  if(!force&&(G.stage!=='steal'||!G.victims.includes(v)))return false;
  const pool=[];RES.forEach(r=>{for(let i=0;i<G.players[v].res[r];i++)pool.push(r)});
  if(pool.length){const r=pool[Math.floor(Math.random()*pool.length)];G.players[v].res[r]--;G.players[G.cur].res[r]++;
    log(`${nm(G.cur)} забирают карту у команды «${nm(v)}».${!G.players[v].bot||!G.players[G.cur].bot?" Ресурс - "+RL[r]+".":""}`);G.stolen={from:v,to:G.cur,r}}
  G.stage=G.afterRobber;G.victims=[];return true;
}
function build(kind,x){
  const p=G.cur,pl=G.players[p];
  if(kind==='road'){
    const free=G.stage==='freeRoads';
    if(!(G.stage==='main'||free)||!pl.left.road||!roadOK(p,x))return false;
    if(!free){if(!has(p,COST.road))return false;pay(p,COST.road)}
    G.roads[x]=p;pl.left.road--;G.last={k:'e',id:x,t:Date.now()};log(`${nm(p)} отправляют разведчика${free?' через портал':''}.`);
    if(free){G.freeRoads--;if(G.freeRoads<=0||!validRoads(p).length){G.stage='main';G.freeRoads=0}}
    updateLongest();
  }else if(kind==='camp'){
    if(G.stage!=='main'||!pl.left.camp||!campOK(p,x)||!has(p,COST.camp))return false;
    pay(p,COST.camp);G.verts[x]={p,f:false};pl.left.camp--;G.last={k:'v',id:x,t:Date.now()};log(`${nm(p)} разбивают лагерь.`);updateLongest();
  }else if(kind==='fort'){
    const b=G.verts[x];
    if(G.stage!=='main'||!pl.left.fort||!b||b.p!==p||b.f||!has(p,COST.fort))return false;
    pay(p,COST.fort);b.f=true;pl.left.fort--;pl.left.camp++;G.last={k:'v',id:x,t:Date.now()};log(`${nm(p)} возводят крепость.`);
  }else return false;
  checkWin();return true;
}
function buyCard(){
  const p=G.cur;
  if(G.stage!=='main'||!G.deck.length||!has(p,COST.card))return false;
  pay(p,COST.card);const t=G.deck.pop();G.players[p].cards.push({t,pic:G.faces[t]?.pop(),turn:G.turnNo});
  log(`${nm(p)} покупают карту магии.`);checkWin();return true;
}
function canPlay(p,i){
  const c=G.players[p].cards[i];
  if(!c||c.t==='relic'||G.cardPlayed||c.turn>=G.turnNo||p!==G.cur)return false;
  if(c.t==='mage'&&firstRound())return false;
  if(G.stage==='preRoll')return c.t==='mage';
  if(G.stage!=='main')return false;
  if(c.t==='paths')return G.players[p].left.road>0&&validRoads(p).length>0;
  return true;
}
function playCard(i,arg){
  const p=G.cur,pl=G.players[p];
  if(!canPlay(p,i))return false;
  const c=pl.cards[i];G.playedFace=c;
  if(c.t==='bounty'&&!(Array.isArray(arg)&&arg.length===2&&arg.every(r=>RES.includes(r))))return false;
  if(c.t==='market'&&!RES.includes(arg))return false;
  pl.cards.splice(i,1);G.cardPlayed=true;log(`${nm(p)} играют карту «${CARD[c.t].n}».`);
  if(c.t==='mage'){pl.mages++;updateArmy(p);G.afterRobber=G.stage;G.stage='robber';checkWin()}
  else if(c.t==='paths'){G.freeRoads=Math.min(2,pl.left.road);G.stage='freeRoads'}
  else if(c.t==='bounty'){const g=zero();arg.forEach(r=>g[r]+=take(p,r,1));log(`Из резерва: ${fmt(g)||'ничего'}.`)}
  else if(c.t==='market'){let k=0;G.players.forEach((o,j)=>{if(j!==p){k+=o.res[arg];pl.res[arg]+=o.res[arg];o.res[arg]=0}});log(`Убеждение приносит ${k} × ${RL[arg]}.`)}
  return true;
}
function bankTrade(g,r){
  const p=G.cur,k=rate(p,g);
  if(G.stage!=='main'||g===r||!RES.includes(g)||!RES.includes(r)||G.players[p].res[g]<k||G.bank[r]<1)return false;
  G.players[p].res[g]-=k;G.bank[g]+=k;G.players[p].res[r]++;G.bank[r]--;
  log(`${nm(p)} меняют в резерве ${k} × ${RL[g]} на ${RL[r]}.`);return true;
}
function playerTrade(to,give,get){
  const p=G.cur;
  if(G.stage!=='main'||to===p||!sum(give)||!sum(get)||!has(p,give)||!has(to,get))return false;
  RES.forEach(r=>{const a=give[r]||0,b=get[r]||0;G.players[p].res[r]+=b-a;G.players[to].res[r]+=a-b});
  log(`${nm(p)} и ${nm(to)} меняются: ${fmt(give)} на ${fmt(get)}.`);return true;
}
function finishPaths(){
  if(G.stage!=='freeRoads')return false
  G.freeRoads=0;G.stage='main';return true
}
function endTurn(){
  if(!(G.stage==='main'||G.stage==='freeRoads'))return false;
  const order=G.order||G.setupOrder.slice(0,G.players.length)
  G.cur=order[(order.indexOf(G.cur)+1)%order.length];G.turnNo++;G.cardPlayed=false;G.freeRoads=0;G.stage='preRoll';G.dice=null;G.lit=[];G.gains=null;G.botActs=0;G.stolen=null;checkWin();
  return true;
}

/* ---------- боты ---------- */
function prodMap(p){const m=zero();G.verts.forEach((b,v)=>{if(b&&b.p===p)GEO.V[v].hexes.forEach(h=>{const x=G.hexes[h];if(x.res!=='desert'&&h!==G.robber)m[x.res]+=PIPS(x.num)*(b.f?2:1)})});return m}
function vScore(p,v,pm){
  pm=pm||prodMap(p);let s=0;const seen=new Set();
  GEO.V[v].hexes.forEach(h=>{const x=G.hexes[h];if(x.res==='desert')return;let w=PIPS(x.num);
    if(pm[x.res]<3)w*=1.35;if(seen.has(x.res))w*=.85;seen.add(x.res);if(h===G.robber)w*=.5;s+=w});
  G.ports.forEach(pt=>{const E=GEO.E[pt.e];if(E.a===v||E.b===v)s+=pt.type==='any'?1.2:(pm[pt.type]>=5?2.5:.6)});
  return s;
}
function roadTarget(p){
  const pm=prodMap(p),dist=new Map(),first=new Map(),q=[];
  allV().forEach(v=>{const b=G.verts[v];if(b&&b.p!==p)return;if((b&&b.p===p)||GEO.V[v].edges.some(e=>G.roads[e]===p)){dist.set(v,0);q.push(v)}});
  while(q.length){const v=q.shift(),d=dist.get(v);if(d>=3)continue;if(d>0&&G.verts[v])continue;
    for(const e of GEO.V[v].edges){if(G.roads[e]!=null)continue;const E=GEO.E[e],u=E.a===v?E.b:E.a;
      if(dist.has(u))continue;const ub=G.verts[u];if(ub&&ub.p!==p)continue;
      dist.set(u,d+1);first.set(u,d===0?e:first.get(v));q.push(u)}}
  let best=null;
  dist.forEach((d,v)=>{if(d<1||!vFree(v))return;const s=vScore(p,v,pm)-1.6*d;if(!best||s>best.s)best={s,e:first.get(v),v}});
  return best;
}
function botPlan(p){
  const pl=G.players[p],o=[];
  const camps=validCampsMain(p);
  if(camps.length)o.push({k:'camp',cost:COST.camp,pri:3.3,camps});
  if(validForts(p).length)o.push({k:'fort',cost:COST.fort,pri:3});
  if(pl.left.road){const t=roadTarget(p);if(t&&(!camps.length||camps.length<2&&pl.left.camp>1))o.push({k:'road',cost:COST.road,pri:camps.length?1.4:2.6,e:t.e});
    else if(!t&&G.longest.p!==p&&Math.max(...G.roadLens)>=4){const any=validRoads(p);if(any.length)o.push({k:'road',cost:COST.road,pri:.8,e:any[0]})}}
  if(G.deck.length)o.push({k:'card',cost:COST.card,pri:1.6+(pl.mages>=1?.4:0)});
  o.forEach(x=>x.miss=RES.reduce((s,r)=>s+Math.max(0,(x.cost[r]||0)-pl.res[r]),0));
  o.sort((a,b)=>(a.miss-a.pri)-(b.miss-b.pri));
  return o;
}
function validCampsMain(p){return G.players[p].left.camp?allV().filter(v=>campOK(p,v)):[]}
function botDiscardPick(p,n){
  const res={...G.players[p].res},out=zero(),goal=botPlan(p)[0];
  for(let i=0;i<n;i++){let best=null,bs=-1e9;RES.forEach(r=>{if(!res[r])return;const s=res[r]-(goal&&goal.cost[r]?goal.cost[r]+.5:0);if(s>bs){bs=s;best=r}});res[best]--;out[best]++}
  return out;
}
function botRobberHex(){
  const p=G.cur;let best=-1,bs=-1e9;
  G.hexes.forEach((h,i)=>{if(i===G.robber)return;let s=Math.random()*.2;
    GEO.H[i].verts.forEach(v=>{const b=G.verts[v];if(!b)return;if(b.p===p)s-=50;else s+=PIPS(h.num)*(b.f?2:1)*(1+score(b.p)/4)+(sum(G.players[b.p].res)?1:0)});
    if(s>bs){bs=s;best=i}});
  return best;
}
function botVictim(){return G.victims.slice().sort((a,b)=>(sum(G.players[b].res)+score(b))-(sum(G.players[a].res)+score(a)))[0]}
function tryTrade(p,cost){
  const pl=G.players[p];
  for(const m of RES){if(pl.res[m]>=(cost[m]||0))continue;if(!G.bank[m])continue;
    let best=null,bs=0;RES.forEach(r=>{if(r===m)return;const k=rate(p,r),sur=pl.res[r]-(cost[r]||0)-k;if(sur>=0&&sur+1>bs){bs=sur+1;best=r}});
    if(best)return bankTrade(best,m);}
  return false;
}
function botAccepts(b,toBot,fromBot){
  const pl=G.players[b];if(!has(b,fromBot))return false;
  if(score(G.cur)>=G.target-2)return false;
  const goal=botPlan(b)[0];
  const need=r=>goal&&(goal.cost[r]||0)>pl.res[r];
  const keep=r=>goal&&(goal.cost[r]||0)>=pl.res[r];
  const gain=RES.reduce((s,r)=>s+(toBot[r]||0)*(need(r)?2:1),0);
  const loss=RES.reduce((s,r)=>s+(fromBot[r]||0)*(keep(r)?2:1),0);
  return gain>loss||(gain===loss&&sum(toBot)>sum(fromBot));
}
// Соперник предлагает один лишний ресурс за недостающий для его цели.
function tradeSuggestion(b){
  if(b===G.cur||!G.players[b].bot||score(G.cur)>=G.target-2)return null
  const target=botPlan(b)[0],hand=G.players[b].res
  if(!target?.miss)return null
  const give=RES.find(r=>hand[r]<(target.cost[r]||0)&&G.players[G.cur].res[r])
  const get=RES.find(r=>hand[r]>(target.cost[r]||0))
  return give&&get?{give,get}:null
}
function tradeWithBots(goal){
  if(G.tradedTurn===G.turnNo)return false
  const hand=G.players[G.cur].res
  for(let i=0;i<G.players.length;i++){
    const deal=tradeSuggestion(i)
    if(!deal||score(i)>=G.target-2)continue
    const {give,get}=deal
    if(hand[give]>(goal.cost[give]||0)&&hand[get]<(goal.cost[get]||0)){
      G.tradedTurn=G.turnNo
      return playerTrade(i,{[give]:1},{[get]:1})
    }
  }
  return false
}
function botStep(){
  const p=G.cur,pl=G.players[p];
  switch(G.stage){
    case 'setupCamp':{const pm=prodMap(p);let best=-1,bs=-1e9;allV().filter(setupSite).forEach(v=>{const s=vScore(p,v,pm)+Math.random()*.6;if(s>bs){bs=s;best=v}});return setupCamp(best)}
    case 'setupRoad':{let best=null,bs=-1e9;validRoads(p).forEach(e=>{const E=GEO.E[e],w=E.a===G.lastCamp?E.b:E.a;let s=Math.random()*.3;
      GEO.V[w].adj.forEach(u=>{if(u!==G.lastCamp&&vFree(u))s=Math.max(s,vScore(p,u))});if(s>bs){bs=s;best=e}});return setupRoad(best)}
    case 'preRoll':{
      const i=pl.cards.findIndex((c,j)=>c.t==='mage'&&canPlay(p,j));
      if(i>=0&&(GEO.H[G.robber].verts.some(v=>G.verts[v]&&G.verts[v].p===p)||(pl.mages>=2&&G.army.p!==p)))return playCard(i);
      return roll();}
    case 'discard':autoDiscards();return true;
    case 'robber':return moveRobber(botRobberHex());
    case 'steal':return steal(botVictim());
    case 'freeRoads':{const t=roadTarget(p);const opts=validRoads(p);if(!opts.length){G.stage='main';return true}
      return build('road',t&&opts.includes(t.e)?t.e:opts[Math.floor(Math.random()*opts.length)])}
    case 'main':{
      if(++G.botActs>40)return endTurn();
      const plan=botPlan(p),goal=plan[0];
      if(!G.cardPlayed){
        for(let i=0;i<pl.cards.length;i++){const c=pl.cards[i];if(!canPlay(p,i))continue;
          if(c.t==='mage'&&(GEO.H[G.robber].verts.some(v=>G.verts[v]&&G.verts[v].p===p)||pl.mages>=2))return playCard(i);
          if(c.t==='paths'&&roadTarget(p))return playCard(i);
          if(c.t==='bounty'&&goal){const want=[];RES.forEach(r=>{for(let k=pl.res[r];k<(goal.cost[r]||0);k++)want.push(r)});while(want.length<2)want.push(['gold','apple','crystal','wood','stone'][want.length]);return playCard(i,want.slice(0,2))}
          if(c.t==='market'){let br=null,bn=2;RES.forEach(r=>{const t=G.players.reduce((s,o,j)=>s+(j!==p?o.res[r]:0),0);if(t>bn){bn=t;br=r}});if(br)return playCard(i,br)}
        }
      }
      const doIt=o=>{
        if(o.k==='camp'){const pm=prodMap(p);let v=o.camps[0],bs=-1e9;o.camps.forEach(c=>{const s=vScore(p,c,pm);if(s>bs){bs=s;v=c}});return build('camp',v)}
        if(o.k==='fort'){let v=null,bs=-1;validForts(p).forEach(c=>{const s=vScore(p,c);if(s>bs){bs=s;v=c}});return build('fort',v)}
        if(o.k==='road')return build('road',o.e);
        if(o.k==='card')return buyCard();
      };
      if(goal&&goal.miss===0)return doIt(goal);
      if(goal&&goal.miss<=2&&(tradeWithBots(goal)||tryTrade(p,goal.cost)))return true;
      const rich=sum(pl.res)>=8;
      for(const o of plan.slice(1)){if(o.miss)continue;
        const ok=rich||!goal||RES.every(r=>pl.res[r]-(o.cost[r]||0)>=(goal.cost[r]||0)||!(o.cost[r]));
        if(ok)return doIt(o)}
      if(goal&&tryTrade(p,goal.cost))return true;
      return endTurn();}
  }
  return false;
}
//ENGINE END
