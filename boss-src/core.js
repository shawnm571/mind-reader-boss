/* =====================================================================
   boss-core.js：遊戲規則＋讀心 AI（完全不碰畫面，換 3D 模型時這個檔案不用改）
   用法：
     const game = BossCore.createGame({brain});
     game.step(dt, {mx,my,dash});   // 每一格更新；mx,my 為 -1~1
     game.choose(dir);              // 讀心時走進籠子 0上 1下 2左 3右，確認前可以換
     game.confirm();                // 確認，籠門關上；時間到時人在籠子裡會自動關門
     game.view();                   // 畫面需要的所有資料（揭曉前不含 AI 的預測）
     game.on(fn);                   // 事件：mindStart shatter choiceOpen choice confirm gateClose bang reveal mindEnd hurt orb dash win lose
   ===================================================================== */
const BossCore=(()=>{
'use strict';
const DIRS=['上','下','左','右'], VEC=[[0,-1],[0,1],[-1,0],[1,0]];
const RING=[0,2,3,1], UNRING=[0,3,1,2];                 // 順時針順序：上右下左
const rel=(a,b)=>(RING[b]-RING[a]+4)%4;                  // 0 一樣、1 順時針、2 相反、3 逆時針
const apply=(a,r)=>UNRING[(RING[a]+r)%4];
const sum=a=>a.reduce((s,v)=>s+v,0), norm=a=>{const s=sum(a);return a.map(v=>v/s)}, zeros=()=>[0,0,0,0], U=()=>[.25,.25,.25,.25];
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

/* ---------- 封印：AI 鎖定預測時先公開雜湊值，揭曉時重算比對 ---------- */
function hash(str){let h1=0xdeadbeef,h2=0x41c6ce57;for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677)}
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
  return((h2>>>0).toString(16).padStart(8,'0')+(h1>>>0).toString(16).padStart(8,'0')).toUpperCase().slice(0,12)}

/* ---------- 讀心 AI ----------
   每個模型都只看「已經揭曉的回合」。資料很少，所以大量使用「相對關係」
   （和上次一樣／相反／順時針／逆時針），4 個方向可以共用同一份經驗。
   ctx = {h 你過去的選擇, lp AI 上次猜的, hit 上次有沒有被猜中, dodge 戰場閃避方向比例, idx 這次連鎖的第幾題, dbl} */
const back=(row,prior,k)=>{const n=row?sum(row):0;return prior.map((p,i)=>((row?row[i]:0)+k*p)/(n+k))};
const bump=(t,k,i,decay)=>{const r=t[k]=t[k]||zeros();for(let j=0;j<4;j++)r[j]*=decay;r[i]++};
const last=(x,k)=>x.h.length>=k?x.h[x.h.length-k]:-1;
class Freq{constructor(){this.t={}}
  predict(x){return back(this.t['i'+Math.min(x.idx,2)],back(this.t.all,U(),2),3)}
  learn(x,a){bump(this.t,'all',a,.97);bump(this.t,'i'+Math.min(x.idx,2),a,.97)}}
class Markov{constructor(){this.t={}}
  predict(x){const a=last(x,1),b=last(x,2);if(a<0)return U();return back(this.t[b+','+a],back(this.t[a],U(),2),1.5)}
  learn(x,a){const l=last(x,1),b=last(x,2);if(l<0)return;bump(this.t,l,a,.97);bump(this.t,b+','+l,a,.97)}}
/* 起始傾向：研究發現人想「亂選」時會少選剛選過的、多選 2～3 次前選過的
   （Towse & Valentine 1997，引自 Wong 等人 2021, Scientific Reports 11:20662）。
   方向來自文獻，數值大小是這個遊戲自己設定的；只當起點，幾題之後就由你的實際選擇蓋過去。 */
const RECENT=[.15,.25,.31,.29],SHIFT=[.16,.28,.28,.28];
const byRank=(val,q)=>{const o=[0,1,2,3].sort((i,j)=>val[j]-val[i]),p=zeros();for(let i=0;i<4;){let j=i;while(j<4&&val[o[j]]===val[o[i]])j++;let m=0;for(let k=i;k<j;k++)m+=q[k];for(let k=i;k<j;k++)p[o[k]]=m/(j-i);i=j}return p};
class Recent{constructor(){this.t={}} // 你會選多久沒選過的籠子（0＝上次才選過，3＝最久沒選）
  val(x){return[0,1,2,3].map(d=>x.h.lastIndexOf(d))}
  predict(x){if(!x.h.length)return U();return byRank(this.val(x),back(this.t[x.hit?1:0],back(this.t.all,RECENT,4),3))}
  learn(x,a){if(!x.h.length)return;const v=this.val(x),r=v.filter(q=>q>v[a]).length;bump(this.t,'all',r,.97);bump(this.t,x.hit?1:0,r,.97)}}
class Balance{constructor(){this.t={}} // 你會不會刻意平均，專挑最近少選的
  val(x){const c=zeros();x.h.slice(-12).forEach(a=>c[a]++);return c}
  predict(x){if(x.h.length<2)return U();return byRank(this.val(x),back(this.t.all,[.22,.24,.26,.28],4))}
  learn(x,a){if(x.h.length<2)return;const v=this.val(x),up=v.filter(q=>q>v[a]).length,eq=v.filter(q=>q===v[a]).length;const row=this.t.all=this.t.all||zeros();for(let j=0;j<4;j++)row[j]*=.97;for(let j=up;j<up+eq;j++)row[j]+=1/eq}}
class SelfRel{constructor(){this.t={}} // 被猜中／沒被猜中之後，你會重複、相反、還是轉一格
  keys(x){const l=last(x,1),b=last(x,2),h=x.hit?1:0;return['h'+h,'h'+h+'r'+(b<0?'-':rel(b,l))]}
  predict(x){const l=last(x,1);if(l<0)return U();const[k1,k2]=this.keys(x),q=back(this.t[k2],back(this.t[k1],back(this.t.all,SHIFT,3),2),1.5),p=zeros();for(let r=0;r<4;r++)p[apply(l,r)]=q[r];return p}
  learn(x,a){const l=last(x,1);if(l<0)return;const r=rel(l,a);bump(this.t,'all',r,.98);for(const k of this.keys(x))bump(this.t,k,r,.98)}}
class AIRel{constructor(){this.t={}} // 你會不會跟著或反著「AI 上次的猜測」走
  predict(x){if(x.lp<0)return U();const q=back(this.t[x.hit?1:0],back(this.t.all,U(),2),2),p=zeros();for(let r=0;r<4;r++)p[apply(x.lp,r)]=q[r];return p}
  learn(x,a){if(x.lp<0)return;const r=rel(x.lp,a);bump(this.t,'all',r,.98);bump(this.t,x.hit?1:0,r,.98)}}
class Seq{ // 找過去一模一樣的最近幾步，看當時接下來選什麼
  predict(x){const h=x.h,c=[.5,.5,.5,.5];for(let L=Math.min(5,h.length-1);L>=2;L--){let f=0;for(let i=L;i<h.length;i++){let ok=true;for(let j=1;j<=L;j++)if(h[i-j]!==h[h.length-j]){ok=false;break}if(ok){c[h[i]]+=L*.5;f++}}if(f)break}return norm(c)}
  learn(){}}
class Dodge{ // 平常躲子彈時偏好往哪邊閃
  predict(x){return norm(x.dodge.map(v=>v+.15))} learn(){}}
const NIN=27,NH=12;
class MLP{ // 迷你神經網路 27 → 12 → 4，手寫反向傳播＋經驗重播
  constructor(rng){this.rng=rng;const r=n=>Array.from({length:n},()=>(rng()*2-1)*.25);this.w1=r(NH*NIN);this.b1=Array(NH).fill(0);this.w2=r(4*NH);this.b2=zeros();this.mem=[]}
  feats(x){const f=Array(NIN).fill(0);for(let k=1;k<=3;k++){const a=last(x,k);if(a>=0)f[(k-1)*4+a]=1}if(x.lp>=0){f[12+x.lp]=1;f[17+rel(x.lp,last(x,1))]=1}f[16]=x.hit?1:0;for(let i=0;i<4;i++)f[21+i]=x.dodge[i];f[25]=x.dbl?1:0;f[26]=x.idx/2;return f}
  fwd(f){const h=[];for(let j=0;j<NH;j++){let s=this.b1[j];for(let i=0;i<NIN;i++)if(f[i])s+=this.w1[j*NIN+i]*f[i];h.push(Math.tanh(s))}
    const z=[];for(let k=0;k<4;k++){let s=this.b2[k];for(let j=0;j<NH;j++)s+=this.w2[k*NH+j]*h[j];z.push(s)}const m=Math.max(...z);return{h,p:norm(z.map(v=>Math.exp(v-m)))}}
  predict(x){return this.fwd(this.feats(x)).p}
  train(f,y,lr){const{h,p}=this.fwd(f),dz=p.map((v,k)=>v-(k===y?1:0)),dh=h.map((v,j)=>{let s=0;for(let k=0;k<4;k++)s+=dz[k]*this.w2[k*NH+j];return s*(1-v*v)});
    for(let k=0;k<4;k++){for(let j=0;j<NH;j++)this.w2[k*NH+j]-=lr*(dz[k]*h[j]+.002*this.w2[k*NH+j]);this.b2[k]-=lr*dz[k]}
    for(let j=0;j<NH;j++){for(let i=0;i<NIN;i++)if(f[i])this.w1[j*NIN+i]-=lr*(dh[j]*f[i]+.002*this.w1[j*NIN+i]);this.b1[j]-=lr*dh[j]}}
  learn(x,a){const f=this.feats(x);this.mem.push([f,a]);if(this.mem.length>200)this.mem.shift();this.train(f,a,.08);for(let i=0;i<12;i++){const m=this.mem[this.rng()*this.mem.length|0];this.train(m[0],m[1],.05)}}}
const MODELS=[['freq','頻率統計'],['markov','馬可夫鏈'],['self','輸贏反應模型'],['recent','選擇間隔模型'],['balance','刻意平均偵測'],['airel','反向選擇偵測'],['seq','序列比對'],['dodge','戰場閃避習慣'],['nn','迷你神經網路'],['meta','反讀心模型']];
const BASE=MODELS.slice(0,-1).map(m=>m[0]);
// 一開始比較相信需要資料少的模型，之後完全看誰猜得準
const TRUST={recent:1,self:.6,balance:.3,airel:.2,freq:-.3,markov:-.3,seq:-.5,dodge:-.5,nn:-1,meta:0};
const order=p=>[0,1,2,3].sort((i,j)=>p[j]-p[i]);

/* ---------- 走位 AI：學你在場上不同位置、往不同方向跑時，1 秒後通常會到哪裡，小兵用它包抄和預判 ----------
   每 0.25 秒記一次，1 秒後拿實際位置來更新。只用過去的走位，不讀取你正在按的鍵 */
const MV=[[0,0],[0,-1],[0,1],[-1,0],[1,0]];
class MoveBrain{
  constructor(){this.t={};this.err=[0,0,0];this.n=0;this.q=[]} // err：AI、當作不動、當作直走 的平均誤差總和
  keys(x,y,d,w){const cx=Math.min(5,Math.floor(x/160)),cy=Math.min(4,Math.floor(y/144));return['d'+d,'c'+cx+cy,'c'+cx+cy+'d'+d,'c'+cx+cy+'t'+w]}
  predict(k){let m=[0,0];for(const[i,w]of[[0,6],[1,5],[2,4],[3,4]]){const r=this.t[k[i]];if(r)m=[(r[1]+w*m[0])/(r[0]+w),(r[2]+w*m[1])/(r[0]+w)]}return m} // 由粗到細，資料少時靠近較粗的平均
  reset(){this.q=[]} // 進出讀心空間時中斷，不跨場計算
  step(x,y,d,w,speed){const k=this.keys(x,y,d,w),p=this.predict(k);this.q.push({x,y,k,p,d});
    if(this.q.length>4){const o=this.q.shift(),dx=x-o.x,dy=y-o.y,h=(a,b)=>Math.hypot(dx-a,dy-b);this.n++;this.err[0]+=h(o.p[0],o.p[1]);this.err[1]+=h(0,0);this.err[2]+=h(MV[o.d][0]*speed*.5,MV[o.d][1]*speed*.5);
      for(const n of o.k){const r=this.t[n]=this.t[n]||[0,0,0];r[0]=r[0]*.99+1;r[1]=r[1]*.99+dx;r[2]=r[2]*.99+dy}}
    return p}
}
class Brain{
  constructor(rng=Math.random){this.rng=rng;this.reset()}
  reset(){const r=this.rng;this.m={freq:new Freq(),markov:new Markov(),self:new SelfRel(),recent:new Recent(),balance:new Balance(),airel:new AIRel(),seq:new Seq(),dodge:new Dodge(),nn:new MLP(r)};
    this.metaT={};this.score={};this.right={};for(const[k]of MODELS){this.score[k]=TRUST[k];this.right[k]=0}
    this.move=new MoveBrain();this.h=[];this.g=[];this.hits=[];this.dodge=zeros();this.games=0;this.wins=0;this.n=0;
    this.stat={one:[0,0],two:[0,0]};this.log=[];this.modes={easy:{games:0,wins:0,two:[0,0]},hard:{games:0,wins:0,two:[0,0]}}} // one/two = [猜中, 總數]，封 1 門與封 2 門分開算；log = 每局成績
  ctx(idx,dbl){const n=this.h.length,d=sum(this.dodge);return{h:this.h.slice(),lp:n?this.g[n-1]:-1,hit:n?this.hits[n-1]:false,dodge:d>0?this.dodge.map(v=>v/d):U(),idx,dbl}}
  observeDodge(a,w=1){for(let i=0;i<4;i++)this.dodge[i]*=.97;this.dodge[a]+=w}
  mix(parts,keys){const mx=Math.max(...keys.map(k=>this.score[k])),p=zeros();for(const k of keys){const w=Math.exp(1.2*(this.score[k]-mx));for(let i=0;i<4;i++)p[i]+=w*parts[k][i]}return norm(p)}
  predict(x){const parts={};for(const k of BASE)parts[k]=this.m[k].predict(x);
    const base=this.mix(parts,BASE),rk=order(base),q=back(this.metaT[x.hit?1:0],back(this.metaT.all,[.31,.25,.23,.21],8),6);
    parts.meta=zeros();rk.forEach((d,r)=>parts.meta[d]=q[r]);
    const p=this.mix(parts,MODELS.map(m=>m[0])),o=order(p.map(v=>v+this.rng()*1e-3)); // 極小隨機數只用來打破平手
    return{p,parts,rk,top:o}}
  learn(x,pred,a,hit){
    for(const[k]of MODELS){const q=pred.parts[k];this.score[k]=.95*this.score[k]+Math.log(Math.max(.02,q[a])/.25);if(order(q)[0]===a)this.right[k]++}
    const r=pred.rk.indexOf(a);bump(this.metaT,'all',r,.96);bump(this.metaT,x.hit?1:0,r,.96);
    for(const k of BASE)this.m[k].learn(x,a);
    this.h.push(a);this.g.push(pred.top[0]);this.hits.push(hit);if(this.h.length>300){this.h.shift();this.g.shift();this.hits.shift()}
    const s=x.dbl?this.stat.two:this.stat.one;s[1]++;if(hit)s[0]++;this.n++}
  habits(){const H=this.h,G=this.g,out=[],n=H.length;if(n<10)return out;const pc=v=>Math.round(v*100)+'%';
    const c=zeros();H.forEach(a=>c[a]++);const t=order(c)[0];out.push({s:`最常選擇「${DIRS[t]}」，占 ${pc(c[t]/n)}（平均為 25%）`,w:c[t]/n-.25});
    let same=0,opp=0,af=0,sh=0,ho=0;for(let i=1;i<n;i++){if(H[i]===H[i-1])same++;if(rel(G[i-1],H[i])===2)opp++;if(this.hits[i-1]){ho++;if(H[i]!==H[i-1])sh++}}
    af=same/(n-1);out.push({s:af<.25?`很少連續選擇同一方向（${pc(af)}）`:`經常連續選擇同一方向（${pc(af)}）`,w:Math.abs(af-.25)*1.1});
    out.push({s:`有 ${pc(opp/(n-1))} 的回合，選在 AI 上次預測的對面`,w:opp/(n-1)-.25});
    if(ho>=5)out.push({s:`被識破後，有 ${pc(sh/ho)} 的機率更換方向`,w:Math.abs(sh/ho-.75)});
    const tr={};for(let i=1;i<n;i++)(tr[H[i-1]]=tr[H[i-1]]||zeros())[H[i]]++;
    for(const a in tr){const m=sum(tr[a]);if(m<5)continue;const b=order(tr[a])[0];out.push({s:`選「${DIRS[a]}」之後，有 ${pc(tr[a][b]/m)} 接著選「${DIRS[b]}」`,w:tr[a][b]/m-.3})}
    return out.filter(o=>o.w>.08).sort((a,b)=>b.w-a.w).slice(0,3).map(o=>o.s)}
  best(){return MODELS.slice().sort((a,b)=>this.score[b[0]]-this.score[a[0]])[0]}
  toJSON(){const m=this.m;return{v:1,t:{freq:m.freq.t,markov:m.markov.t,self:m.self.t,airel:m.airel.t,recent:m.recent.t,balance:m.balance.t},nn:{w1:m.nn.w1,b1:m.nn.b1,w2:m.nn.w2,b2:m.nn.b2,mem:m.nn.mem},metaT:this.metaT,score:this.score,right:this.right,h:this.h,g:this.g,hits:this.hits,dodge:this.dodge,games:this.games,wins:this.wins,n:this.n,stat:this.stat,log:this.log,modes:this.modes,move:{t:this.move.t,err:this.move.err,n:this.move.n}}}
  load(d){if(!d||d.v!==1||!d.nn||d.nn.w1.length!==NH*NIN)return false;for(const k in d.t)this.m[k].t=d.t[k];Object.assign(this.m.nn,d.nn);Object.assign(this.score,d.score);Object.assign(this.right,d.right);for(const k of['metaT','h','g','hits','dodge','games','wins','n','stat','log'])this[k]=d[k];if(d.move)Object.assign(this.move,d.move);if(d.modes)for(const k in this.modes)Object.assign(this.modes[k],d.modes[k]);return true}
}

/* ---------- 數值設定（用 test/ten.js 十人測試調整：平均 10 人約 3 人過關） ---------- */
const CFG={W:960,H:720,hp:60,bossHp:100,speed:265,playerR:7,bulletDmg:5,mindDmg2:12,timeoutDmg:15,heal:0,
  kit:12,kitLife:7, // 血包：每段戰鬥最多一個，出現在離玩家遠的角落
  counter:10,streakBonus:2,streakMax:5,orbBonus:.25,orbMax:3,
  gap:[22,20,18],chain:[2,3,3],choose:[2.6,2.2,1.7],firstGap:18,
  zoomIn:1.35,ready:.7,
  // 關門特寫：door 開始關、shut 關好（碰）、back 鏡頭開始拉遠、end 揭曉。同一次攻擊的後面幾題用短版
  close:[{door:.28,shut:.73,back:1,end:1.4},{door:.12,shut:.45,back:.6,end:.95}],
  reveal:1.05,fooled:2.3,zoomOut:.75,safe:1.6,fireGap:1};
// 難度：困難＝上面的數值；簡單只改血量、傷害、血包和開火間隔，讀心 AI 和一次轟 2 籠完全一樣
const MODES={easy:{name:'簡單',cfg:{hp:80,mindDmg2:10,timeoutDmg:12,bulletDmg:4,kit:20,fireGap:1.4}},hard:{name:'困難',cfg:{}}};

function createGame(opt={}){
  const mode=MODES[opt.mode]?opt.mode:'hard',C=Object.assign({},CFG,MODES[mode].cfg,opt.cfg),rng=opt.rng||Math.random,brain=opt.brain||new Brain(rng),ls=[];
  const emit=(type,d={})=>{for(const f of ls)f(Object.assign({type},d))};
  const P={x:C.W/2,y:C.H*.74,vx:0,vy:0,hp:C.hp,inv:1.5,dashT:0,dashCd:0,dx:0,dy:-1,charge:0};
  // 四個小兵各守一邊走道（和 3D 戰場對齊），沿著走道移動
  const S4=[{x:274,y:-44,ax:'x'},{x:651,y:764,ax:'x'},{x:-44,y:428,ax:'y'},{x:1004,y:257,ax:'y'}].map((q,i)=>Object.assign(q,{v:0,state:'move',t:0,side:i%2?1:-1,flip:1+i*.7,shots:0,face:Math.atan2(360-q.y,480-q.x)}));
  const W={cd:1.6,last:-1,bossCd:4,charge:0,kind:0,think:0,p:[0,0],d:0,len:C.firstGap,volley:0};
  const B={x:C.W/2,y:-150,hp:C.bossHp,t:0,burst:null};
  const G={phase:'battle',phaseT:0,phaseDur:0,t:0,battleT:0,next:C.firstGap,bullets:[],orbs:[],orbT:3,kit:null,kitDone:false,kits:[0,0],healed:0,streak:0,bestStreak:0,mind:null,picks:0,attacks:0,timeouts:0,one:[0,0],two:[0,0],hist:[],dmgBullet:0,dmgMind:0,lastDir:-1};
  let lock=null; // AI 的預測只存在這裡，view() 拿不到
  const stage=()=>B.hp>C.bossHp*.66?0:B.hp>C.bossHp*.33?1:2;
  const setPhase=(p,d)=>{G.phase=p;G.phaseT=0;G.phaseDur=d};
  const cosmetic=Math.random;

  function lockPrediction(){ // 在開放輸入之前就算好並封印
    const M=G.mind,x=brain.ctx(M.i,M.dbl),pred=brain.predict(x),shots=pred.top.slice(0,2);
    let salt='';for(let i=0;i<4;i++)salt+=Math.floor(cosmetic()*1e9).toString(36);
    const text=shots.map(d=>DIRS[d]).join('+')+'#'+salt;lock={x,pred,shots,text};M.seal=hash(text);M.reveal=null}
  function startMind(){const s=stage();G.attacks++;G.mind={i:0,total:C.chain[s],dbl:true,time:C.choose[s],sel:-1,cut:C.close[0],seal:'',reveal:null};lockPrediction();setPhase('zoomIn',C.zoomIn);G.shattered=false;emit('mindStart',{dbl:G.mind.dbl})}
  function resolve(a){const M=G.mind,L=lock,timeout=a<0,hit=timeout||L.shots.includes(a);let dmg=0;
    G.picks++;if(timeout)G.timeouts++;
    else{brain.learn(L.x,L.pred,a,hit);const s=M.dbl?G.two:G.one,ms=brain.modes[mode].two;s[1]++;ms[1]++;if(hit){s[0]++;ms[0]++}G.hist.push({a,shots:L.shots.slice(),hit})}
    if(hit){dmg=timeout?C.timeoutDmg:C.mindDmg2;P.hp=Math.max(0,P.hp-dmg);G.dmgMind+=dmg;G.streak=0}
    else{const s0=stage();G.streak++;G.bestStreak=Math.max(G.bestStreak,G.streak);dmg=(C.counter+C.streakBonus*Math.min(C.streakMax,G.streak-1))*(1+C.orbBonus*P.charge);dmg=Math.round(dmg);B.hp=Math.max(0,B.hp-dmg);P.hp=Math.min(C.hp,P.hp+C.heal);if(B.hp>0&&stage()>s0)emit('stage',{stage:stage()})}
    M.reveal={choice:a,shots:L.shots.slice(),hit,timeout,dmg,streak:G.streak,conf:L.shots.reduce((s,d)=>s+L.pred.p[d],0),text:L.text,ok:hash(L.text)===M.seal};
    lock=null;setPhase('reveal',hit?C.reveal:C.fooled);emit('reveal',M.reveal)}
  function finish(win){brain.move.reset();brain.games++;brain.modes[mode].games++;if(win){brain.wins++;brain.modes[mode].wins++}brain.log.push({one:G.one,two:G.two,win,mode});if(brain.log.length>50)brain.log.shift();setPhase(win?'win':'lose',1e9);G.bullets=[];emit(win?'win':'lose')}
  function choose(a){if(G.phase!=='choose'||!(a>=0&&a<4))return false;if(G.mind.sel!==a){G.mind.sel=a;emit('choice',{dir:a})}return true}
  function confirm(auto=false){const M=G.mind;if(G.phase!=='choose'||M.sel<0)return false;M.cut=C.close[M.i?1:0];M.door=M.bang=false;setPhase('close',M.cut.end);emit('confirm',{auto});return true}

  /* ---- 子彈：kind 0 小兵一般彈、3 小兵預判彈、1 魔王環形彈、2 魔王掃射 ---- */
  const shot=(a,v,r,kind,x,y)=>{G.bullets.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r,kind,age:0,id:G.bid=(G.bid||0)+1})};
  function threat(){let b=null,m=170;for(const q of G.bullets){const d=Math.hypot(q.x-P.x,q.y-P.y);if(d<m){m=d;b=q}}return b?1+Math.floor(((Math.atan2(b.y-P.y,b.x-P.x)+Math.PI*2.25)%(Math.PI*2))/(Math.PI/2)):0}
  function think(dt){W.think-=dt;if(W.think>0)return;W.think+=.25;const d=G.lastDir+1;
    W.p=brain.move.step(P.x,P.y,d,threat(),C.speed);W.d=d}
  // k=0 AI 預測的位置，k=1 照目前方向直走
  const guess=(k,t)=>{const h=Math.min(t,1.3),q=k?[MV[W.d||0][0]*C.speed*h*.5,MV[W.d||0][1]*C.speed*h*.5]:[W.p[0]*h,W.p[1]*h];return[clamp(P.x+q[0],16,C.W-16),clamp(P.y+q[1],16,C.H-16)]};
  function soldiers(dt){const s=stage(),busy=S4.filter(q=>q.state!=='move').length,u=1-G.next/W.len; // u：這段戰鬥過了多少，火力由弱漸強
    if(W.volley<2&&u>[.45,.8][W.volley]&&!busy&&G.next>2){W.volley++;W.cd=2;S4.forEach((q,i)=>{q.state='aim';q.t=.75+i*.16;emit('sentAim',{i,sec:q.t})});emit('volley')} // 齊射：四個小兵依序開火
    W.cd-=dt;if(W.cd<=0&&busy<1+s+(u>.55?1:0)){const c=S4.map((q,i)=>i).filter(i=>S4[i].state==='move'&&i!==W.last),i=c[rng()*c.length|0],q=S4[i];W.last=i;q.state='aim';q.t=[.55,.48,.42][s];W.cd=[1.15,.9,.7][s]*(1.25-.5*u)*C.fireGap;emit('sentAim',{i,sec:q.t})}
    S4.forEach((q,i)=>{const toP=Math.atan2(P.y-q.y,P.x-q.x);let df=(toP-q.face)%(Math.PI*2);if(df>Math.PI)df-=Math.PI*2;if(df<-Math.PI)df+=Math.PI*2;q.face+=df*Math.min(1,dt*8);
      let want=0;if(q.state==='move'){q.flip-=dt;if(q.flip<=0){q.flip=1.6+rng()*2;q.side*=-1}const g=guess(0,1),lo=q.ax==='x'?110:90,hi=(q.ax==='x'?C.W:C.H)-lo,goal=clamp((q.ax==='x'?g[0]:g[1])+q.side*150,lo,hi),d=goal-q[q.ax],m=120+35*s;want=clamp(d*4,-m,m)}
      q.v+=(want-q.v)*Math.min(1,dt*9);q[q.ax]+=q.v*dt;
      if(q.state==='aim'){q.t-=dt;if(q.t<=0){q.state='fire';q.shots=2+s;q.k=0;q.t=0}}
      if(q.state==='fire'){q.t-=dt;if(q.t<=0){q.t+=.13; // 連發：AI 預測的位置、目前位置、直走會到的位置
          const v=270+25*s,t=Math.hypot(P.x-q.x,P.y-q.y)/v,k=q.k++%3,g=k===1?[P.x,P.y]:guess(k?1:0,t),a=Math.atan2(g[1]-q.y,g[0]-q.x);
          shot(a,v,6,k===1?0:3,q.x+Math.cos(a)*30,q.y+Math.sin(a)*30);emit('sentFire',{i});emit('shoot',{lead:k!==1});if(q.k>=q.shots)q.state='move'}}})}
  function bossAttack(dt){const s=stage();
    if(B.burst){const b=B.burst;b.t-=dt;if(b.t<=0){b.t+=b.dt;b.f(b.k++);if(b.k>=b.n)B.burst=null}return}
    if(W.charge>0){W.charge-=dt;if(W.charge<=0){emit('bossFire');emit('shoot',{lead:false});
        if(W.kind===0){const n=11+2*s,o=rng()*.1;for(let i=0;i<n;i++)shot(Math.PI*(.14+o+i/(n-1)*.68),200+15*s,8,1,B.x,B.y)}
        else{const dir=rng()<.5?1:-1,n=14+5*s;B.burst={t:0,dt:.09,k:0,n,f:i=>shot(Math.PI/2+dir*Math.sin(i*.32)*.95,225,7,2,B.x,B.y)}}}return}
    W.bossCd-=dt;if(W.bossCd<=0){W.bossCd=[5.2,4.4,3.6][s]*C.fireGap;W.charge=.8;W.kind^=1;emit('bossCharge',{sec:.8})}}

  function battle(dt,inp){
    let mx=inp.mx||0,my=inp.my||0;const m=Math.hypot(mx,my);if(m>1){mx/=m;my/=m}
    if(m>.1){P.dx=mx/Math.min(1,m);P.dy=my/Math.min(1,m)}
    P.dashCd=Math.max(0,P.dashCd-dt);P.inv=Math.max(0,P.inv-dt);
    if(inp.dash&&P.dashCd<=0){P.dashT=.15;P.dashCd=1.4;P.inv=Math.max(P.inv,.24);emit('dash',{x:P.x,y:P.y})}
    let v=C.speed;if(P.dashT>0){P.dashT-=dt;v=880;mx=P.dx;my=P.dy}
    P.vx=mx*v;P.vy=my*v;P.x=clamp(P.x+P.vx*dt,16,C.W-16);P.y=clamp(P.y+P.vy*dt,16,C.H-16);
    // 觀察閃避習慣：子彈靠近時，你改往哪個方向移動
    const d=m>.1?(Math.abs(mx)>Math.abs(my)?(mx<0?2:3):(my<0?0:1)):-1;
    if(d>=0&&d!==G.lastDir&&G.bullets.some(b=>Math.hypot(b.x-P.x,b.y-P.y)<110))brain.observeDodge(d);
    G.lastDir=d;
    B.t+=dt;if(W.charge<=0&&!B.burst)B.bt=(B.bt||0)+dt;B.x=C.W/2+Math.sin((B.bt||0)*.55)*230;think(dt);soldiers(dt);bossAttack(dt);
    if(!G.kit&&!G.kitDone&&P.hp<C.hp&&1-G.next/W.len>.38&&G.next>4){const far=[[130,180],[830,180],[130,625],[830,625]].map(p=>[Math.hypot(p[0]-P.x,p[1]-P.y),p]).sort((a,b)=>b[0]-a[0]),p=far[rng()*2|0][1];
      G.kitDone=true;G.kits[0]++;G.kit={x:p[0],y:p[1],life:C.kitLife};emit('kitDrop')}
    if(G.kit){const k=G.kit;k.life-=dt;if(Math.hypot(k.x-P.x,k.y-P.y)<30){const n=Math.min(C.kit,C.hp-P.hp);P.hp+=n;G.healed+=n;G.kits[1]++;G.kit=null;emit('kit',{x:k.x,y:k.y,n})}else if(k.life<=0)G.kit=null}
    G.orbT-=dt;if(G.orbT<=0&&G.orbs.length<2){G.orbT=4.5;G.orbs.push({x:80+rng()*(C.W-160),y:230+rng()*(C.H-290),life:8})}
    G.orbs=G.orbs.filter(o=>{o.life-=dt;if(Math.hypot(o.x-P.x,o.y-P.y)<26){P.charge=Math.min(C.orbMax,P.charge+1);emit('orb',{x:o.x,y:o.y});return false}return o.life>0});
    for(const b of G.bullets){b.x+=b.vx*dt;b.y+=b.vy*dt;b.age+=dt;
      const d=Math.hypot(b.x-P.x,b.y-P.y);if(d<30&&!b.near){b.near=true;if(P.inv<=0&&d>=b.r+C.playerR)emit('graze',{x:P.x,y:P.y})}
      if(P.inv<=0&&d<b.r+C.playerR){b.dead=true;P.hp=Math.max(0,P.hp-C.bulletDmg);G.dmgBullet+=C.bulletDmg;P.inv=1;emit('hurt',{x:P.x,y:P.y,dmg:C.bulletDmg})}}
    G.bullets=G.bullets.filter(b=>!b.dead&&b.x>-50&&b.x<C.W+50&&b.y>-160&&b.y<C.H+50);
    if(P.hp<=0)return finish(false);
    G.battleT+=dt;G.next-=dt;if(G.next<=0)startMind()}

  function step(dt,inp={}){G.t+=dt;G.phaseT+=dt;
    switch(G.phase){
      case'battle':battle(dt,inp);break;
      case'zoomIn': // 時間變慢，這段不會受傷
        if(G.phaseT<.5)for(const b of G.bullets){b.x+=b.vx*dt*.12;b.y+=b.vy*dt*.12}
        if(!G.shattered&&G.phaseT>=.5){G.shattered=true;emit('shatter')}
        if(G.phaseT>=G.phaseDur){setPhase('choose',G.mind.time);emit('choiceOpen')}break;
      case'choose':if(G.phaseT>=G.phaseDur&&!confirm(true))resolve(-1);break;
      case'close':{const M=G.mind,K=M.cut;if(!M.door&&G.phaseT>=K.door){M.door=true;emit('gateClose',{dir:M.sel,dur:K.shut-K.door})}
        if(!M.bang&&G.phaseT>=K.shut){M.bang=true;emit('bang',{dir:M.sel})}if(G.phaseT>=K.end)resolve(M.sel);break}
      case'reveal':if(G.phaseT>=G.phaseDur){
          if(B.hp<=0)return finish(true);if(P.hp<=0)return finish(false);
          const M=G.mind;if(M.i+1<M.total){M.i++;M.sel=-1;lockPrediction();setPhase('ready',C.ready);emit('ready')}
          else{P.charge=0;setPhase('zoomOut',C.zoomOut);G.bullets=[];emit('mindEnd')}}break;
      case'ready':if(G.phaseT>=G.phaseDur){setPhase('choose',G.mind.time);emit('choiceOpen')}break;
      case'zoomOut':if(G.phaseT>=G.phaseDur){G.mind=null;setPhase('battle',0);P.inv=C.safe;P.dashT=0;B.burst=null;W.charge=0;W.bossCd=Math.max(W.bossCd,2.5);W.cd=.7;S4.forEach(q=>{q.state='move';q.v=0});G.next=W.len=C.gap[stage()];W.volley=0;G.kit=null;G.kitDone=false;brain.move.reset();emit('battle')}break;
    }}
  function view(){const M=G.mind;return{W:C.W,H:C.H,phase:G.phase,phaseT:G.phaseT,phaseDur:G.phaseDur,t:G.t,stage:stage(),player:Object.assign({maxHp:C.hp},P),boss:{x:B.x,y:B.y,hp:B.hp,maxHp:C.bossHp},
    sentinels:S4,bullets:G.bullets,orbs:G.orbs,kit:G.kit,streak:G.streak,nextMind:G.phase==='battle'?G.next:0,
    mind:M?{index:M.i,total:M.total,dbl:M.dbl,time:M.time,sel:M.sel,cut:M.cut,seal:M.seal,reveal:M.reveal}:null}}
  const result=()=>({t:G.t,win:G.phase==='win',one:G.one,two:G.two,timeouts:G.timeouts,attacks:G.attacks,picks:G.picks,bestStreak:G.bestStreak,hist:G.hist,bossHp:B.hp,hp:P.hp,dmgBullet:G.dmgBullet,dmgMind:G.dmgMind,kits:G.kits,healed:G.healed});
  return{step,choose,confirm,view,result,brain,on:f=>ls.push(f),cfg:C,mode}}
return{createGame,Brain,CFG,MODES,DIRS,VEC,MODELS,rel,apply,hash}})();
if(typeof module!=='undefined')module.exports=BossCore;
