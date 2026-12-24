// 自動玩家測試：node boss-sim.js [每種玩家幾位] [每位連玩幾局]
const path=require('path'),fs=require('fs');
const core=[path.resolve(__dirname,'../src/core.js'),path.resolve(__dirname,'../boss-src/core.js')].find(f=>fs.existsSync(f));
const {createGame,Brain}=require(core);
const N=+process.argv[2]||40,GAMES=+process.argv[3]||5,OV=JSON.parse(process.argv[4]||'{}');
const {BOTS,mul}=require('./bots.js');
const VEC=[[0,0],[0,-1],[0,1],[-1,0],[1,0],[-.7,-.7],[.7,-.7],[-.7,.7],[.7,.7]];
// 走位：像真人一樣有 0.2 秒反應延遲、看不準子彈速度、會想維持原方向，每人有自己偏好的閃躲方向
function mover(r){let A=0,tm=0,old=[];const bias=VEC.map(()=>r()*.35);return v=>{const now=v.bullets.map(b=>[b.x,b.y,b.vx,b.vy]);old.push(now);if(old.length>12)old.shift();const seen=old[0];
 tm-=1/60;let dash=false;if(tm<=0){tm=.18+r()*.14;const P=v.player;let best=1e9;const g=.75+r()*.5;
  for(let a=0;a<9;a++){let c=r()*.35+bias[a]+(a===A?-.2:0);const o=v.orbs[0];for(let k=1;k<=7;k++){const t=k*.08,x=Math.max(16,Math.min(944,P.x+VEC[a][0]*265*t)),y=Math.max(16,Math.min(704,P.y+VEC[a][1]*265*t));
    for(const b of seen){const d=Math.hypot(b[0]+b[2]*t*g-x,b[1]+b[3]*t*g-y);if(d<34)c+=(34-d)/34*(1.2-t)}
    if(k===7){c+=Math.hypot(x-480,y-430)/800;if(o)c+=Math.hypot(x-o.x,y-o.y)/900}}
   if(c<best){best=c;A=a}}
  if(best>1.6&&P.dashCd<=0)dash=true}return{mx:VEC[A][0],my:VEC[A][1],dash}}}
const rate=s=>s[1]?s[0]/s[1]:NaN,pc=v=>isNaN(v)?'—':(v*100).toFixed(0)+'%';
function run(name,ctrl){const bot=BOTS[name],per=[],all=[],f10=[0,0],mv=[0,0,0,0];for(let g=0;g<GAMES;g++)per.push({one:[0,0],two:[0,0],win:0,t:0,picks:0,db:0,dm:0});
 for(let s=0;s<N;s++){const r=mul(s*7919+13),br=mul(s*104729+7),brain=new Brain(br);
  if(ctrl){const o=brain.predict.bind(brain);brain.predict=x=>{const p=o(x);p.top=[0,1,2,3].map(i=>[br(),i]).sort((a,b)=>a[0]-b[0]).map(v=>v[1]);return p}} // 對照組：AI 改成亂猜
  if(process.env.NOMOVE){const o=brain.move.step.bind(brain.move);brain.move.step=(...a)=>{const p=o(...a),m=Math.hypot(...p),t=br()*6.283;return[Math.cos(t)*m,Math.sin(t)*m]}};
  const H=[];let last=null;
  for(let g=0;g<GAMES;g++){const G=createGame({brain,rng:br,cfg:OV}),mv=mover(r);let wait=0;
   G.on(e=>{if(e.type==='choiceOpen')wait=.8+r()*.9;if(e.type==='reveal'&&!e.timeout){last=e;H.push(e.choice)}});
   for(let k=0;k<60*900;k++){const v=G.view();if(v.phase==='win'||v.phase==='lose')break;
    if(v.phase==='choose'&&v.phaseT>=wait){G.choose(bot(H,last,r));G.confirm()}G.step(1/60,v.phase==='battle'?mv(v):{})}
   const R=G.result(),p=per[g];all.push(R);for(const k of['one','two'])for(const i of[0,1])p[k][i]+=R[k][i];p.win+=R.win;p.t+=R.t;p.picks+=R.picks;p.db+=R.dmgBullet;p.dm+=R.dmgMind;if(R.hist.length)R.hist.slice(0,10).forEach(h=>{if(g===0){f10[1]++;if(h.hit)f10[0]++}})}
  mv[0]+=brain.move.err[0];mv[1]+=brain.move.err[1];mv[2]+=brain.move.err[2];mv[3]+=brain.move.n}
 return{name,ctrl,f10:rate(f10),mv:[0,1,2].map(i=>mv[i]/mv[3]),per:per.map(p=>({one:rate(p.one),two:rate(p.two),win:p.win/N,t:p.t/N,picks:p.picks/N,db:p.db/N,dm:p.dm/N})),tot:{one:rate(per.reduce((a,p)=>[a[0]+p.one[0],a[1]+p.one[1]],[0,0])),two:rate(per.reduce((a,p)=>[a[0]+p.two[0],a[1]+p.two[1]],[0,0])),win:per.reduce((a,p)=>a+p.win,0)/N/GAMES},nOne:per.reduce((a,p)=>a+p.one[1],0),nTwo:per.reduce((a,p)=>a+p.two[1],0)}}
// 每種玩家各開一個子程序同時跑
const {fork}=require('child_process');
if(process.env.BOT){const[n,c]=JSON.parse(process.env.BOT);process.send(run(n,c),()=>process.exit())}
else{const jobs=[];for(const n in BOTS)for(const c of[false,true])jobs.push([n,c]);const res=[];let i=0;const max=Math.max(1,require('os').cpus().length);
 const next=()=>{if(i>=jobs.length)return;const j=i++;const ch=fork(__filename,process.argv.slice(2),{env:{...process.env,BOT:JSON.stringify(jobs[j])}});ch.on('message',m=>res[j]=m);ch.on('exit',code=>{if(code||!res[j]){console.error('子程序失敗',jobs[j]);process.exitCode=1;return}if(res.filter(Boolean).length===jobs.length)done();else next()})};
 for(let k=0;k<max;k++)next();
 function done(){for(const R of res)console.log((R.ctrl?'  亂猜對照 ':R.name),'| 猜中',R.per.map(p=>pc(p.two)).join(' '),'=',pc(R.tot.two),'| 首局前10題',pc(R.f10),'| 勝率',R.per.map(p=>pc(p.win)).join(' '),'=',pc(R.tot.win),'| 秒',R.per[0].t.toFixed(0),'題',R.per[0].picks.toFixed(0),'彈傷',R.per[0].db.toFixed(0),'讀心傷',R.per[0].dm.toFixed(0),'1秒後落點誤差 AI/不動/直走',R.mv.map(v=>v&&v.toFixed(0)).join('/'));
  fs.writeFileSync(path.resolve(__dirname,'boss-results.json'),JSON.stringify({N,GAMES,out:res},null,1))}}
