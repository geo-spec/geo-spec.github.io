// Координаты текстур на снимках указаны при заданной длине большей стороны.
const sharp=require('sharp'),dir=process.argv[2];
const photos={}, jobs=[];
const catalog=require('./catalog.cjs')
function map(name,src,n,p,w=320,h=460,cut=.96,light=1){
 if(catalog.has(name))return
 jobs.push(async()=>{
 const {data,info}=await (photos[src]??=sharp(dir+'/'+src+'.jpg').rotate().removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true}));
 const s=Math.max(info.width,info.height)/n, pixels=Buffer.alloc(w*h*3);
 const xs=p.filter((_,i)=>i%2===0),ys=p.filter((_,i)=>i%2),avg=a=>a.reduce((a,b)=>a+b)/a.length;
 const hex=p.length===12,ux=avg(xs),uy=avg(ys);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 let u=(x/w-.5)*cut,v=(y/h-.5)*cut,px,py;
 if(hex){
 const a=u*Math.sqrt(3),b=v*2, t=(Math.atan2(a,-b)*3/Math.PI+6)%6,i=Math.floor(t),j=(i+1)%6;
 const f=Math.hypot(a,b)/Math.sin(Math.PI/3),m=f*Math.sin((1-t+i)*Math.PI/3),l=f*Math.sin((t-i)*Math.PI/3);
 const z=Math.max(1,l+m);
 px=ux+((xs[i]-ux)*m+(xs[j]-ux)*l)/z;py=uy+((ys[i]-uy)*m+(ys[j]-uy)*l)/z
 }else{u+=.5;v+=.5;const interp=([a,b,c,d])=>(1-v)*(a*(1-u)+b*u)+v*(d*(1-u)+c*u);px=interp(xs);py=interp(ys)}
 px*=s;py*=s;const ax=Math.floor(px),ay=Math.floor(py),dx=px-ax,dy=py-ay,idx=3*(ay*info.width+ax);
 if(ax<0||ay<0||ax>=info.width-1||ay>=info.height-1)throw Error(name);
 for(let k=0;k<3;k++){let b=idx+k,c=b+3*info.width;
 pixels[(y*w+x)*3+k]=Math.max(0,Math.min(255,Math.round(light*((data[b]*(1-dx)+data[b+3]*dx)*(1-dy)+(data[c]*(1-dx)+data[c+3]*dx)*dy))))}
 }
 await sharp(pixels,{raw:{width:w,height:h,channels:3}}).modulate({saturation:1.16}).sharpen(.85).webp({quality:90}).toFile('art/'+name+'.webp')
 })
}
function terrain(name,points,light=1,src='a31',n=1000){map('t'+name,src,n,points,320,370,.955,light)}
terrain('wood',[673,383,635,414,578,401,566,356,605,327,659,340],1.08)
terrain('gold',[549,481,503,516,440,500,432,449,478,417,535,431],1.13)
terrain('stone',[698,309,659,339,606,325,592,287,630,262,682,273],1.09)
terrain('apple',[477,417,431,449,376,435,369,388,415,359,469,371],1.38)
terrain('crystal',[577,399,536,431,478,417,469,371,511,343,565,356],1.18)
terrain('desert',[616,297,637,310,636,344,613,360,593,346,593,313],1.14,'a38',800)
terrain('port',[551,138,575,155,575,191,550,210,525,194,526,155],1,'a38',800)
terrain('castle',[590,443,611,456,610,489,588,508,565,495,566,462],1.35,'a38',800)
map('wood','h14',1000,[488,102,480,218,307,191,314,71])
map('stone','h25',1000,[447,193,463,301,308,317,290,201])
map('crystal','h25',1000,[424,645,413,757,246,753,260,635])
map('apple','a59',890,[615,13,724,17,756,133,628,127])
map('gold','h14',1000,[529,770,500,887,333,855,365,734])
map('back','h25',1000,[682,432,591,453,569,287,653,274])
map('cost1','a53',800,[160,18,467,1,482,471,175,475],420,620)
map('cost2','a52',800,[14,10,334,1,344,495,28,494],420,620)
map('long','a38',800,[207,399,263,376,291,458,234,480],240,340)
map('army','a38',800,[275,386,324,366,352,441,300,465],240,340)
const card=(id,num,p)=>map(id,'h'+num,800,p);
card('mage0',34,[314,555,403,532,439,667,348,687])
card('mage1',34,[119,76,203,49,248,155,162,186])
card('mage2',34,[175,198,268,194,275,326,180,330])
card('mage3',34,[278,231,366,214,398,346,309,361])
card('mage4',34,[261,333,352,339,345,480,253,475])
card('mage5',34,[214,516,309,510,317,644,225,647])
card('mage6',38,[119,493,194,434,284,548,206,600])
card('mage7',38,[208,432,292,380,359,494,277,546])
map('mage8','h27',1000,[601,587,735,759,555,889,431,719]);
card('mage9',36,[229,102,206,197,103,168,131,75])
card('mage10',36,[269,82,354,68,377,191,291,207])
card('mage11',36,[418,159,504,152,512,280,424,287])
card('mage12',36,[303,234,386,209,426,329,343,354])
card('mage13',36,[203,402,282,375,325,502,241,526])
card('mage14',36,[338,384,429,365,459,497,367,513])
card('mage15',36,[451,468,534,434,580,564,495,597])
card('mage16',42,[108,106,233,119,216,306,88,293])
card('mage17',40,[339,82,475,85,477,283,338,281])
card('mage18',41,[88,117,216,100,243,291,110,307])
card('mage19',41,[428,217,548,182,599,360,489,399])
card('beast0',40,[311,282,448,296,432,504,291,491])
card('beast1',41,[130,310,263,318,249,515,114,508])
card('beast2',34,[374,282,465,261,496,392,406,410])
card('beast3',34,[457,262,549,248,570,384,478,394])
card('beast4',41,[190,141,280,44,415,171,326,267])
card('paths',34,[123,340,213,355,186,498,101,479])
card('bounty',42,[90,409,211,351,295,517,172,579])
card('market',41,[304,292,433,278,457,471,325,485])
for(const [name,frame,points] of [
 ['road0',22,[115,523,167,523,167,575,115,575]],
 ['road1',22,[58,150,109,148,110,200,58,200]],
 ['road2',23,[377,327,412,327,412,362,377,362]],
 ['road3',22,[550,407,498,407,498,355,550,355]],
 ['camp0',22,[212,475,225,524,176,535,163,486]],
 ['camp1',22,[278,363,230,374,216,323,266,311]],
 ['camp2',23,[349,357,382,363,377,395,344,390]],
 ['camp3',22,[378,499,326,494,331,442,383,447]],
 ['fort0',15,[40,457,22,456,23,438,42,439]],
 ['fort1',18,[282,525,296,539,274,554,260,540]],
 ['fort2',18,[340,1069,339,1032,376,1028,379,1066]],
 ['fort3',15,[333,119,350,117,351,134,334,136]]
])map(name,'h'+frame,frame===18?1350:750,points,128,128,.95,1.1)
map("game18","a24",1320,[900,951,95,951,95,139,900,139],970,980,1)
;(async()=>{for(let job of jobs)await job()})()
