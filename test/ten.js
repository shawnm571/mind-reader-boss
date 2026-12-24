// 十人測試：10 位程度和習慣不同的模擬玩家，算平均 10 人中幾人過關
// node ten.js [每位重複幾次] [每次連玩幾局] ['{"hp":80}' 覆蓋數值]
const path=require('path'),fs=require('fs');
const core=[path.resolve(__dirname,'../src/core.js'),path.resolve(__dirname,'../boss-src/core.js')].find(f=>fs.existsSync(f));
const {createGame,Brain}=require(core),{BOTS,mul}=require('./bots.js');
const N=+process.argv[2]||60,GAMES=+process.argv[3]||3,OV=JSON.parse(process.argv[4]||'{}');
// 閃躲程度：delay 看到子彈後幾秒才反應、aim 判斷子彈速度的誤差、every 多久重新決定方向、mess 決定時的雜亂程度、dash 會不會衝刺、orb 想撿碎片的程度
const SKILL={
 新手:{delay:.30,aim:.35,every:.30,mess:.60,dash:.2,orb:.5},
 普通:{delay:.22,aim:.22,every:.22,mess:.35,dash:.6,orb:1},
 熟練:{delay:.17,aim:.12,every:.15,mess:.18,dash:.9,orb:1.2},
 高手:{delay:.13,aim:.06,every:.10,mess:.08,dash:1,orb:1.2}};
// 真人的習慣不會每次都照做：hab 是照習慣選的比例，其餘亂選
const TEN=[
 ['阿明','新手','偏好型（約半數選左）',.8,'常選左邊'],
 ['小美','新手','完全隨機',1,'隨手亂選'],
 ['阿凱','普通','不愛重複型',.7,'不選剛選過的'],
 ['小婷','普通','輸就換、贏就留型',.6,'被猜中就換'],
 ['大雄','普通','輪流型（順時針，三成亂選）',.6,'照順序輪流'],
 ['阿哲','普通','刻意避開 AI 型',.8,'避開 AI 猜過的'],
 ['小安','熟練','不愛重複型',.6,'不選剛選過的'],
 ['阿翔','熟練','避開再多想一層型',.7,'想反將 AI 一軍'],
 ['小傑','高手','刻意避開 AI 型',.8,'避開 AI 猜過的'],
 ['阿哥','高手','完全隨機',1,'故意亂選']];
const VEC=[[0,0],[0,-1],[0,1],[-1,0],[1,0],[-.7,-.7],[.7,-.7],[-.7,.7],[.7,.7]];
function mover(S,r){let A=0,tm=0;const old=[],lag=Math.round(S.delay*60);return v=>{old.push(v.bullets.map(b=>[b.x,b.y,b.vx,b.vy]));if(old.length>lag)old.shift();const seen=old[0],P=v.player;let dash=false;
 tm-=1/60;if(tm<=0){tm=S.every*(.8+r()*.4);let best=1e9;const g=1+(r()*2-1)*S.aim,o=v.orbs[0],K=v.kit,want=S.orb*(1+2*(1-P.hp/P.maxHp)); // 血越少越想去撿血包
  for(let a=0;a<9;a++){let c=r()*S.mess+(a===A?-.12:0);
   for(let k=1;k<=9;k++){const t=k*.08,x=Math.max(16,Math.min(944,P.x+VEC[a][0]*265*t)),y=Math.max(16,Math.min(704,P.y+VEC[a][1]*265*t));
    for(const b of seen){const u=(t+S.delay)*g,d=Math.hypot(b[0]+b[2]*u-x,b[1]+b[3]*u-y);if(d<34)c+=(34-d)/34*(1.3-t)} // 人會在心裡補上反應延遲
    if(k===9){c+=Math.hypot(x-480,y-430)/900;if(K)c+=want*Math.hypot(x-K.x,y-K.y)/900;else if(o)c+=S.orb*Math.hypot(x-o.x,y-o.y)/900}}
   if(c<best){best=c;A=a}}
  if(best>1.4&&P.dashCd<=0&&r()<S.dash)dash=true}
 return{mx:VEC[A][0],my:VEC[A][1],dash}}}
// 偷懶走法：檢查有沒有不用躲也能過關的漏洞
const LAZY={站著不動:()=>()=>({}),躲在角落:()=>v=>({mx:-1,my:1}),一直繞圈:()=>v=>{const a=v.t*1.6;return{mx:Math.cos(a),my:Math.sin(a)}},左右來回:()=>v=>({mx:Math.sin(v.t*1.8)>0?1:-1,my:0})};
function play(G,mv,choose,r){let wait=0;G.on(e=>{if(e.type==='choiceOpen')wait=.6+r()*.8});
 for(let k=0;k<60*900;k++){const v=G.view();if(v.phase==='win'||v.phase==='lose')break;if(v.phase==='choose'&&v.phaseT>=wait){G.choose(choose());G.confirm()}G.step(1/60,v.phase==='battle'?mv(v):{})}return G.result()}
function one(i){const lazy=i>=TEN.length,nm=lazy?Object.keys(LAZY)[i-TEN.length]:0,[name,sk,bot,hab,desc]=lazy?[nm,'—','完全隨機',1,'亂選']:TEN[i];
 const o={i,name,sk,desc,lazy,win:Array(GAMES).fill(0),hit:[0,0],gh:Array.from({length:GAMES},()=>[0,0]),t:0,picks:0,db:0,dm:0,kd:0,kg:0,heal:0,bt:0,left:0,wins:0};
 for(let s=0;s<N;s++){const r=mul(s*7919+i*131+13),br=mul(s*104729+i*17+7),brain=new Brain(br),H=[];let last=null;
  if(process.env.CTRL){const f=brain.predict.bind(brain);brain.predict=x=>{const p=f(x);p.top=[0,1,2,3].map(a=>[br(),a]).sort((a,b)=>a[0]-b[0]).map(v=>v[1]);return p}} // 對照：AI 改成亂猜
  for(let g=0;g<GAMES;g++){if(process.env.CLEAR){brain.reset()}const G=createGame({brain,rng:br,cfg:OV,mode:process.env.MODE||'hard'});G.on(e=>{if(e.type==='reveal'&&!e.timeout){last=e;H.push(e.choice)}});let bt=0;
   const mv=lazy?LAZY[nm]():mover(SKILL[sk],r),R=play(G,v=>{bt++;return mv(v)},()=>r()<hab?BOTS[bot](H,last,r):r()*4|0,r);
   if(R.win){o.win[g]++;o.wins++;o.left+=R.hp}o.gh[g][0]+=R.two[0];o.gh[g][1]+=R.two[1];o.hit[0]+=R.two[0];o.hit[1]+=R.two[1];o.t+=R.t;o.picks+=R.picks;o.db+=R.dmgBullet;o.dm+=R.dmgMind;if(R.kits){o.kd+=R.kits[0];o.kg+=R.kits[1];o.heal+=R.healed}o.bt+=bt/60}}
 return o}
const {fork}=require('child_process');
if(process.env.TEN){process.send(one(+process.env.TEN),()=>process.exit())}
else{const M=TEN.length+4,res=[];let i=0;const next=()=>{if(i>=M)return;const j=i++,c=fork(__filename,process.argv.slice(2),{env:{...process.env,TEN:String(j)}});c.on('message',m=>res[j]=m);c.on('exit',()=>{if(!res[j]){console.error('失敗',j);process.exit(1)}if(res.filter(Boolean).length===M)done();else next()})};
 for(let k=0;k<require('os').cpus().length;k++)next();
 function done(){const n=N*GAMES,q=v=>Math.round(v*100)+'%';let sum=0,by=Array(GAMES).fill(0);
  for(const o of res){if(!o.lazy){sum+=o.wins/n;o.win.forEach((w,g)=>by[g]+=w/N)}
   console.log(o.name,o.sk,o.desc,'| 過關',q(o.wins/n),o.win.map(w=>q(w/N)).join('/'),'| 被猜中',q(o.hit[0]/o.hit[1]),'| 每分鐘中彈',(o.db/createGame({cfg:OV,mode:process.env.MODE||'hard'}).cfg.bulletDmg/o.bt*60).toFixed(1),'| 秒',(o.t/n).toFixed(0),'題',(o.picks/n).toFixed(1),'彈傷',(o.db/n).toFixed(0),'讀心傷',(o.dm/n).toFixed(0),'血包',(o.kg/n).toFixed(1)+'/'+(o.kd/n).toFixed(1),'補',(o.heal/n).toFixed(0),'贏時剩血',o.wins?(o.left/o.wins).toFixed(0):'—')}
  console.log('平均 10 人過關',(sum).toFixed(1),'人；各局',by.map(x=>x.toFixed(1)).join(' / '));
  const P=res.filter(o=>!o.lazy);console.log('各局平均識破率',by.map((x,g)=>q(P.reduce((a,o)=>a+o.gh[g][0]/o.gh[g][1],0)/P.length)).join(' / '));
  if(process.env.SAVE&&GAMES===3)fs.writeFileSync(path.resolve(__dirname,''+(process.env.MODE==='easy'?'ten-results-easy.json':'ten-results.json')+''),JSON.stringify({N,GAMES,cfg:createGame({cfg:OV,mode:process.env.MODE||'hard'}).cfg,res,sum,by},null,1))}}
