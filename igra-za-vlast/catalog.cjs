// Прямоугольники на листах 1600 × 1600. Берём внутреннюю область без тени и соседних карт.
const sharp=require('sharp'),fs=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto')
const sheets=[
 ['s5.jpg','6dfca1de7eb8a5ae7605b78d2a6a8ada82685aed505b0f87c1a0440f7f861c20',426,492,{
  twood:[275,345], tapple:[801,345], tcrystal:[1326,345], tgold:[537,801],
  tstone:[1063,801], tcastle:[275,1254], tdesert:[801,1254], tport:[1326,1254]}],
 ['s4.jpg','0873211d3c96e2311b65274398b9215aaae83a790dc49fd312c43a83fd07a054',432,650,{
  back:[300,429],wood:[813,429],apple:[1325,429],gold:[300,1191],stone:[813,1191],crystal:[1325,1191]}],
 ['s3.jpg','6c4c5744464dbdf9700367afd2cf95b6baa239a177c2ac78f947f9ecad954235',432,650,{
  bounty:[813,429],market:[1325,429],paths:[300,1191],beast4:[813,1191],mage14:[1325,1191]}]
]
async function extract(dir){
 const sources=sheets.map(([name,hash])=>{
  const source=fs.readFileSync(path.join(dir,name))
  if(createHash('sha256').update(source).digest('hex')!==hash)throw Error('Другой лист '+name)
  return source
 })
 for(const [i,[,,width,height,items]] of sheets.entries()){
  for(const [id,[x,y]] of Object.entries(items)){
   await sharp(sources[i]).extract({left:x-width/2,top:y-height/2,width,height})
    .webp({lossless:true,effort:4}).toFile(path.join(__dirname,'art',id+'.webp'))
  }
 }
}
if(require.main===module)extract(process.argv[2])
module.exports=new Set(sheets.flatMap(s=>Object.keys(s[4])))
