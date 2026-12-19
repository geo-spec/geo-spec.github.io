const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const source=['engine','rules'].map(n=>fs.readFileSync(n+'.js','utf8')).join('\n')
const tests=()=>{
 function inventory(){
  for(const r of RES){
   assert.equal(G.bank[r]+G.players.reduce((s,p)=>s+p.res[r],0),25)
   assert.ok(G.bank[r]>=0&&G.players.every(p=>p.res[r]>=0))
  }
  G.players.forEach((p,i)=>{
   assert.equal(p.left.road+G.roads.filter(b=>b===i).length,15)
   assert.equal(p.left.camp+G.verts.filter(b=>b&&b.p===i&&!b.f).length,5)
   assert.equal(p.left.fort+G.verts.filter(b=>b&&b.p===i&&b.f).length,4)
  })
 }
 position();assert.ok(roll([5,3]));assert.equal(meWood(),2)
 function meWood(){return G.players[0].res.wood}
 assert.ok(build('road',41));assert.ok(build('camp',32));assert.ok(bankTrade('stone','gold'))
 assert.ok(build('fort',9));hands(0,[0,0,1,1,1]);assert.ok(buyCard());assert.equal(canPlay(0,0),false)
 G.turnNo+=4;G.stage='preRoll';assert.ok(playCard(0));assert.ok(moveRobber(6));assert.equal(G.stage,'steal');assert.ok(steal(1));inventory()
 for(let j=0;j<3;j++){
  exercise(j);inventory()
  assert.ok([()=>build('road',27),()=>build('fort',9),()=>moveRobber(6)][j]());inventory()
 }
 let completed=0
 for(let j=0;j<150;j++){
  initial(2+j%3);G.players[0].bot=true
  assert.equal(G.deck.length,34)
  for(let n=0;n<6000&&G.stage!=='over';n++){
   assert.ok(botStep(),G.stage)
   inventory()
  }
  assert.equal(G.stage,'over');assert.ok(score(G.winner,true)>=10);completed++
 }
 console.log('Завершено партий:',completed)
}
let seed=18122026
const random=Object.create(Math)
random.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
vm.runInNewContext(source+';('+tests.toString()+')()',{Math:random,assert,console})
