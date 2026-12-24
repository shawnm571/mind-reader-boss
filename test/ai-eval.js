// 只測讀心 AI（不含戰場）：node ai-eval.js [人數] [題數] [core.js]
const path=require('path'),fs=require('fs');
const f=process.argv[4]||[path.resolve(__dirname,'../src/core.js'),path.resolve(__dirname,'../boss-src/core.js')].find(f=>fs.existsSync(f));
const {Brain}=require(path.resolve(f)),BOTS=require('./bots.js').BOTS,mul=require('./bots.js').mul;
const N=+process.argv[2]||400,T=+process.argv[3]||40,pc=v=>(v*100).toFixed(0)+'%';
for(const name in BOTS){const hit=Array(T).fill(0);let two=0;
 for(let s=0;s<N;s++){const r=mul(s*7919+13),b=new Brain(mul(s*104729+7)),H=[];let l=null;
  for(let t=0;t<T;t++){const x=b.ctx(t%2,true),p=b.predict(x),a=BOTS[name](H,l,r),h=p.top.slice(0,2).includes(a);b.learn(x,p,a,h);if(h)hit[t]++;l={choice:a,shots:p.top.slice(0,2),hit:h};H.push(a)}}
 const m=(a,b)=>hit.slice(a,b).reduce((x,y)=>x+y,0)/(b-a)/N;console.log(name.padEnd(16,'　'),'前10題',pc(m(0,10)),' 11-20',pc(m(10,20)),' 21-40',pc(m(20,40)))}
