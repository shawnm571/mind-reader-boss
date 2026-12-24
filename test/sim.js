// 自動玩家統計：node sim.js <gamesPerBot>
const {chromium}=require('playwright');
const N=+process.argv[2]||6, OV=JSON.parse(process.argv[3]||'{}'), FILE=require('path').resolve(__dirname,'../versions/v1-dodge.html');
const BOTS={
 '習慣型（愛往上/左閃）':{dec:.15,noise:.15,inertia:.15,bias:[0,-.25,.1,-.15,.1]},
 '慣性型（喜歡直線跑）':{dec:.15,noise:.1,inertia:.5,bias:[0,0,0,0,0]},
 '隨機型（亂躲）':{dec:.15,noise:.6,inertia:0,bias:[0,0,0,0,0]},
 '高手型（反應快）':{dec:.1,noise:.05,inertia:.1,bias:[0,0,0,0,0]},
};
(async()=>{const b=await chromium.launch({});const all={};
for(const [name,cfg] of Object.entries(BOTS)){const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+FILE+'?bot=1');
 const res=await p.evaluate(({cfg,N,OV})=>{Object.assign(DIFF,OV);if(OV.noAI)window.predictPos=()=>({x:S.p.x,y:S.p.y});localStorage.clear();brain.reset();brain.steps=0;
  let A=0,tm=0;
  window.botDir=function(){tm-=1/60;if(tm>0)return{x:VEC[A][0],y:VEC[A][1]};tm=cfg.dec;const P=S.p;let best=1e9,ba=0,bmin=1e9;
   for(let a=0;a<5;a++){let cost=cfg.bias[a]+(a===A?-cfg.inertia:0)+Math.random()*cfg.noise,md=1e9;
    for(let k=1;k<=12;k++){const t=k*.05,x=Math.max(10,Math.min(W-10,P.x+VEC[a][0]*SPEED*t)),y=Math.max(10,Math.min(H-10,P.y+VEC[a][1]*SPEED*t));
     for(const bl of S.bullets){const d=Math.hypot(bl.x+bl.vx*t-x,bl.y+bl.vy*t-y);if(d<md)md=d;if(d<40)cost+=(40-d)/40*(1.3-t)}}
    const ex=Math.min(P.x,W-P.x,P.y,H-P.y);if(a&&ex<50){const nx=P.x+VEC[a][0]*60,ny=P.y+VEC[a][1]*60;if(Math.min(nx,W-nx,ny,H-ny)<ex)cost+=.4}
    cost+=Math.hypot(P.x-W/2,P.y-H/2)/600;
    if(cost<best){best=cost;ba=a;bmin=md}}
   A=ba;if(bmin<14&&A)P.dashReq=true;return{x:VEC[A][0],y:VEC[A][1]}};
  const out=[];
  for(let gnum=0;gnum<N;gnum++){newGame();state='play';let t=0;while(state==='play'&&S.t<400)update(1/60);
   const ga=S.gHits.length?S.gHits.reduce((a,b)=>a+b,0)/S.gHits.length:0;
   out.push({t:+S.t.toFixed(1),acc:+ga.toFixed(2),pred:S.stat.pred,dir:S.stat.dir})}
  return out},{cfg,N,OV});
 all[name]=res;console.log(name,JSON.stringify(res.map(r=>[r.t,r.acc])),errs.length?errs:'');await p.close()}
const ts=Object.values(all).flat().map(r=>r.t).sort((a,b)=>a-b);
console.log('中位數',ts[ts.length>>1],'平均',(ts.reduce((a,b)=>a+b)/ts.length).toFixed(1),'最短',ts[0],'最長',ts.at(-1),'90~150秒比例',(ts.filter(t=>t>=90&&t<=150).length/ts.length).toFixed(2));
require('fs').writeFileSync(require('path').resolve(__dirname,'last.json'),JSON.stringify(all));await b.close()})();
