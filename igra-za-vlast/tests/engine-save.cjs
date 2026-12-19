// Движок и боты: вся партия живёт в G, поэтому сохранение через JSON на любом шаге не меняет её ход.
// Заодно замер самого долгого шага бота: он идёт в том же потоке, что и интерфейс.
// node tests/engine-save.cjs
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path')
const source=['engine','rules'].map(n=>fs.readFileSync(path.join(__dirname,'..',n+'.js'),'utf8')).join('\n')

function sandbox(seed){
 const random=Object.create(Math)
 random.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const ctx=vm.createContext({Math:random,performance,console,Date:{now:()=>0}})
 vm.runInContext(source,ctx)
 return ctx
}
// Одна партия ботов; reload=true - после каждого шага партия проходит через JSON, как при перезагрузке страницы.
function play(seed,n,reload){
 const ctx=sandbox(seed)
 return vm.runInContext(`(()=>{
  initial(${n});G.players[0].bot=true
  let steps=0,slow=0
  while(G.stage!=='over'&&steps<6000){
   const t=performance.now()
   if(!botStep())throw Error('бот не сделал ход на этапе '+G.stage)
   slow=Math.max(slow,performance.now()-t)
   if(${reload})G=JSON.parse(JSON.stringify(G))
   steps++
  }
  return {final:JSON.stringify(G),steps,slow}
 })()`,ctx)
}

let games=0,worst=0,steps=0
for(let seed=1;seed<=60;seed++){
 const n=2+seed%3
 const a=play(seed,n,false),b=play(seed,n,true)
 assert.ok(JSON.parse(a.final).stage==='over','партия '+seed+' не закончилась')
 assert.equal(b.final,a.final,'партия '+seed+' пошла иначе после сохранения через JSON')
 worst=Math.max(worst,a.slow,b.slow);steps+=a.steps;games++
}
assert.ok(worst<50,'шаг бота занял '+worst.toFixed(1)+' мс')
console.log(`Партий ${games}, шагов ботов ${steps}. Сохранение на каждом шаге не меняет партию. Самый долгий шаг бота ${worst.toFixed(1)} мс`)
