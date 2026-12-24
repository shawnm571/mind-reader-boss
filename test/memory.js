// 記憶測試：同一位模擬玩家連玩多局，比較「AI 保留記憶」和「每局清除記憶」
// node memory.js [每位重複幾次] [連玩幾局]；MODE=easy|hard；SET=ten（十人測試的玩家）或 pure（8 種每題都照習慣的玩家，躲子彈程度為普通）
const path=require('path'),fs=require('fs');
const core=[path.resolve(__dirname,'../src/core.js'),path.resolve(__dirname,'../boss-src/core.js')].find(f=>fs.existsSync(f));
const {createGame,Brain}=require(core),{BOTS,mul}=require('./bots.js');
const N=+process.argv[2]||60,GAMES=+process.argv[3]||3,OV={},MODE=process.env.MODE||'hard',SET=process.env.SET||'ten';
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
function play(G,mv,choose,r){let wait=0;G.on(e=>{if(e.type==='choiceOpen')wait=.6+r()*.8});
 for(let k=0;k<60*900;k++){const v=G.view();if(v.phase==='win'||v.phase==='lose')break;if(v.phase==='choose'&&v.phaseT>=wait){G.choose(choose());G.confirm()}G.step(1/60,v.phase==='battle'?mv(v):{})}return G.result()}
const LIST=SET==='ten'?TEN:Object.keys(BOTS).map(b=>[b,'普通',b,1,b]);
// 兩組用相同的亂數種子；清除記憶只清 AI，不清玩家自己的習慣和記憶
function one(i,reset){const [name,sk,bot,hab]=LIST[i],o={name,reset,win:Array(GAMES).fill(0),hit:Array(GAMES).fill(0),picks:Array(GAMES).fill(0),runs:[]};
 for(let s=0;s<N;s++){const r=mul(s*7919+i*131+13),br=mul(s*104729+i*17+7),H=[];let brain=new Brain(br),last=null;const run=[];
  for(let g=0;g<GAMES;g++){if(reset&&g){brain=new Brain(br)}const G=createGame({brain,rng:br,cfg:OV,mode:MODE});G.on(e=>{if(e.type==='reveal'&&!e.timeout){last=e;H.push(e.choice)}});
   const mv=mover(SKILL[sk],r),R=play(G,v=>mv(v),()=>r()<hab?BOTS[bot](H,last,r):r()*4|0,r);if(R.win)o.win[g]++;o.hit[g]+=R.two[0];o.picks[g]+=R.two[1];run.push([R.two[0],R.two[1],R.win?1:0])}o.runs.push(run)}
 return o}
const {fork}=require('child_process');
if(process.env.JOB){const[i,z]=process.env.JOB.split(',');process.send(one(+i,z==='1'),()=>process.exit())}
else{const jobs=[];LIST.forEach((_,i)=>jobs.push([i,0],[i,1]));const res=[];let n=0;
 const next=()=>{if(!jobs.length)return;const j=jobs.shift(),c=fork(__filename,process.argv.slice(2),{env:{...process.env,JOB:j.join(',')}});let ok=false;c.on('message',m=>{ok=true;res.push(m)});c.on('exit',()=>{if(!ok){console.error('失敗',j);process.exit(1)}if(++n===LIST.length*2)done();else next()})};
 for(let k=0;k<require('os').cpus().length;k++)next();
 function done(){const pc=v=>(v*100).toFixed(1);for(const z of[false,true]){const q=res.filter(o=>o.reset===z),sum=(f,l=q)=>l.reduce((a,o)=>a+f(o),0),G=[...Array(GAMES).keys()],hb=q.filter(o=>!/完全隨機|小美|阿哥/.test(o.name)),rd=q.filter(o=>!hb.includes(o));
   const row=(t,l)=>console.log(z?'每局清除':'保留記憶',t,'猜中%',G.map(g=>pc(sum(o=>o.hit[g],l)/sum(o=>o.picks[g],l))).join(' '),'| 過關%',G.map(g=>pc(sum(o=>o.win[g],l)/(N*l.length))).join(' '));
   row('全部',q);row('有習慣',hb);row('亂選',rd);if(process.env.V)q.forEach(o=>row(o.name,[o]))}
  if(process.env.SAVE)fs.writeFileSync(path.resolve(__dirname,`memory-results-${SET}-${MODE}.json`),JSON.stringify({N,GAMES,MODE,SET,note:'runs[重複][局]=[猜中題數,總題數,是否過關]',res}))}}
