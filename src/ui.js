/* ===== boss-ui.js：輸入、介面、存檔、把規則和畫面接起來 ===== */
(()=>{
'use strict';
const $=id=>document.getElementById(id),KEY='mindBoss1',ARW=['↑','↓','←','→'],pct=s=>s[1]?Math.round(s[0]/s[1]*100)+'%':'—';
// 題數少時百分比會騙人，所以先寫幾題中幾題，滿 20 題才加百分比
const cnt=s=>s[1]?`${s[0]} 題／共 ${s[1]} 題`+(s[1]>=20?`（${pct(s)}）`:''):'還沒開始',exp=(s,p)=>s[1]?(s[1]*p).toFixed(1).replace('.0','')+' 題':'—';
/* 音效：js/audio.js 沒載入時照常可玩 */
const au=(m,...a)=>{try{const A=window.BossAudio;if(A&&typeof A[m]==='function')A[m](...a)}catch(e){console.warn('音效錯誤',e)}};
const panOf=()=>({pan:Math.max(-1,Math.min(1,(game.view().player.x-480)/480))});
const SND={start(){au('bossAppear')},shoot(lead){au('play',lead?'aimed':'shoot')},dash(){au('play','dash',panOf())},graze(){au('play','graze',panOf())},orb(){au('play','select')},hurt(){au('play','hurt',panOf())},
  mindEnter(){au('enterMind',BossCore.CFG.zoomIn)},chooseStart(t){au('choose',t)},choose(){au('play','select')},gate(dur){au('play','gate',{dur})},
  reveal(hit,streak){au('laser');setTimeout(()=>{if(state==='play'||state==='over')hit?au('caught'):au('counter',streak)},hit?200:760)},bossCharge(){au('play','warn')},
  mindExit(){au('exitMind')},bossLow(s){if(s===2)au('rage',true);else au('play','warn')},win(){au('victory')},lose(){au('defeat')},pause(){au('pause')},resume(){au('resume')},toggleMute(){au('toggleMute')}};
const snd=(m,...a)=>SND[m](...a);
const brain=new BossCore.Brain();try{brain.load(JSON.parse(localStorage.getItem(KEY)))}catch(e){}
let canSave=false;try{localStorage.setItem(KEY+'t','1');canSave=localStorage.getItem(KEY+'t')==='1';localStorage.removeItem(KEY+'t')}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(brain))}catch(e){}};
let view;try{view=BossView.create($('gl'),$('fx'))}catch(e){console.error(e);$('box').innerHTML='<h1>無法顯示 3D 畫面</h1><p>這個瀏覽器沒有開啟 WebGL。請改用最新版的 Chrome 或 Edge，並確認「硬體加速」有打開。</p>';return}
let game=null,state='menu',paused=false,keys={},dash=false,pre=null,labelT=0;
const fit=()=>view.resize(innerWidth,innerHeight);addEventListener('resize',fit);
/* 難度選擇：開始和結束畫面共用，記住上次選的 */
let mode='easy';try{mode=BossCore.MODES[localStorage.getItem(KEY+'m')]?localStorage.getItem(KEY+'m'):'easy'}catch(e){}
const MODE_TXT={easy:'血比較多、子彈比較少',hard:'血少、被猜中很痛'},rec=m=>{const s=brain.modes[m];return s.games?`${s.games} 局贏 ${s.wins} 局`:'還沒玩過'};
function setMode(m){mode=m;try{localStorage.setItem(KEY+'m',m)}catch(e){}modes()}
function modes(){const d=$('modes');if(!d)return;d.innerHTML='';Object.keys(BossCore.MODES).forEach((m,i)=>{const b=document.createElement('button');b.type='button';b.className='mode'+(m===mode?' sel':'');b.setAttribute('aria-pressed',m===mode);b.innerHTML=`<span class="k">${i+1}</span> ${BossCore.MODES[m].name}<small>${MODE_TXT[m]}<br>${rec(m)}</small>`;b.onclick=()=>setMode(m);d.append(b)})}
function fresh(){game=BossCore.createGame({brain,mode});$('modeName').textContent=BossCore.MODES[mode].name;game.on(onEvent);view.reset()}
fresh();fit();view.warm(game.view());
function start(){if(state==='play')return;fresh();state='play';paused=false;keys={};stick=null;dash=false;try{window.focus()}catch(e){}pre=null;$('overlay').hidden=true;document.body.classList.add('play');$('strip').innerHTML='';snd('start');say('躲開子彈，撿黃色碎片強化反擊',2.6);hud()}
/* ---- 事件 → 畫面、文字、聲音 ---- */
function onEvent(e){view.onEvent(e);const v=game.view(),M=v.mind;
  switch(e.type){
    case'shoot':snd('shoot',e.lead);break;
    case'bossCharge':snd('bossCharge');break;case'dash':snd('dash');break;case'graze':snd('graze');break;case'orb':snd('orb');say('反擊傷害 +25%',1);break;case'kitDrop':say('血包出現了！',1.4);break;case'kit':snd('orb');gain(e.n);break;case'hurt':snd('hurt');lose(e.dmg);break;case'volley':say('小兵齊射！',1.4);snd('bossCharge');break;
    case'mindStart':snd('mindEnter');say('讀心攻擊',1.2,'big');break;
    case'choiceOpen':snd('chooseStart',M.time);break;
    case'choice':snd('choose');break;case'gateClose':snd('gate',e.dur);break;
    case'reveal':snd('reveal',e.hit,e.streak);reveal(e);if(!e.timeout)save();break;
    case'stage':setTimeout(()=>{if(state==='play'){snd('bossLow',e.stage);say(e.stage===2?'魔王殘血：選籠子的時間變短':'魔王被激怒：讀心攻擊變成 3 連發',2.2)}},1100);break;
    case'battle':$('result').className='';break;case'mindEnd':snd('mindExit');break;
    case'win':case'lose':snd(e.type);save();state='over';document.body.classList.remove('mind');setTimeout(over,e.type==='win'?1900:900);break}
  hud()}
let sayT=0;function say(t,s,c=''){$('say').textContent=t;$('say').className='on '+c;sayT=s}
/* 扣血：頭上跳出數字，血條閃紅 */
function gain(n){const d=document.createElement('b');d.className='up';d.textContent='+'+n;$('head').append(d);setTimeout(()=>d.remove(),900)}
function lose(n){const d=document.createElement('b');d.textContent='-'+n;$('head').append(d);setTimeout(()=>d.remove(),900);for(const id of['head','me']){const c=$(id).classList;c.remove('hit');void $(id).offsetWidth;c.add('hit')}}
const IMPACT=1.23; // 反擊的能量球打中魔王的時間（view3d.js：.78+.45）
function reveal(e){const r=$('result');r.className=e.hit?'bad':'good';if(e.hit)setTimeout(()=>lose(e.dmg),200);$('say').className='';sayT=0;
  r.innerHTML=e.timeout?`<b>太慢了！</b><span>沒有走進籠子，直接被擊中，扣 ${e.dmg} 血</span>`:e.hit?`<b>被看穿了！</b><span>你選${ARW[e.choice]}，AI 也猜${e.shots.map(s=>ARW[s]).join('、')}，扣 ${e.dmg} 血</span>`:
    `<b>騙過 AI！${e.streak>1?e.streak+' 連騙':''}</b><span>你選${ARW[e.choice]}，AI 猜${e.shots.map(s=>ARW[s]).join('、')}，反擊 ${e.dmg} 傷害</span>`;
  $('seal').innerHTML=`封印內容「${e.text}」重新計算${e.ok?'與鎖定時的封印碼相同，AI 沒有偷改':'不相同'}`;
  if(!e.timeout){const d=document.createElement('i');d.className=e.hit?'bad':'good';d.innerHTML=`${ARW[e.choice]}<small>${e.shots.map(s=>ARW[s]).join('')}</small>`;$('strip').append(d);while($('strip').children.length>10)$('strip').firstChild.remove()}}
function hud(){const v=game.view(),r=game.result();
  if(!(v.phase==='reveal'&&!v.mind.reveal.hit&&v.phaseT<IMPACT))$('bossBar').style.width=v.boss.hp/v.boss.maxHp*100+'%';$('hpBar').style.width=v.player.hp/v.player.maxHp*100+'%';{const h=v.player.hp/v.player.maxHp,w=h*100+'%';$('headBar').style.width=$('headLag').style.width=$('hpLag').style.width=w;const c=h>.5?'#5fe88b':h>.25?'#ffc94d':'#ff5a72';$('headBar').style.background=$('hpBar').style.background=c;$('me').classList.toggle('low',h<=.25)}$('hpNum').textContent=Math.ceil(v.player.hp)+' / '+v.player.maxHp;
  $('charge').textContent='◆'.repeat(v.player.charge)+'◇'.repeat(3-v.player.charge);$('streak').textContent=v.streak>1?v.streak+' 連騙':'';
  $('acc').innerHTML=`本局 AI 猜中 <b>${cnt(r.two)}</b>`+(r.two[1]?`<br><small>一次轟 2 個，亂猜平均會中 ${exp(r.two,.5)}</small>`:'')}
function over(){if(state!=='over')return;const r=game.result(),win=r.win,hb=brain.habits(),lg=brain.log.filter(l=>l.two[1]>3).slice(-6);
  $('box').innerHTML=`<h1 class="${win?'':'lose'}">${win?'你騙倒了魔王！':'你被看穿了'}</h1>
  <p>${Math.floor(r.t/60)} 分 ${Math.floor(r.t%60)} 秒，最高連騙 ${r.bestStreak} 次${win?'':`，魔王剩下 ${Math.ceil(r.bossHp)}% 的血`}</p>
  <table><tr><th></th><th>AI 猜中</th><th>亂猜平均</th></tr><tr><td>這一局（${BossCore.MODES[game.mode].name}）</td><td><b>${cnt(r.two)}</b></td><td>${exp(r.two,.5)}</td></tr>
  ${Object.keys(BossCore.MODES).filter(m=>brain.modes[m].two[1]).map(m=>`<tr><td>${BossCore.MODES[m].name}累積</td><td><b>${cnt(brain.modes[m].two)}</b></td><td>${exp(brain.modes[m].two,.5)}</td></tr>`).join('')}</table>
  ${hb.length?`<h2>AI 發現你的習慣</h2><ul>${hb.map(s=>`<li>${s}</li>`).join('')}</ul>`:`<p>${brain.n<10?'題數還太少，AI 還說不出你的習慣。':'你的選擇很隨機，AI 找不到明顯的習慣。'}</p>`}
  ${brain.n>=10?`<p>目前最懂你的模型：${brain.best()[1]}</p>`:''}
  ${lg.length>1?`<p>最近幾局猜中：${lg.map(l=>l.two[0]+'/'+l.two[1]).join('、')}</p>`:''}
  <p class="s">AI 每題轟 2 個籠子，所以完全亂猜也有一半機會打中。一局只有十幾題，單局數字會跳動，多玩幾局的累積數字比較準。</p>
  <div id="modes"></div><button id="go">再玩一次（Enter）</button>`;modes();$('overlay').hidden=false;$('go').onclick=start}
/* ---- 輸入（用 e.code，中文輸入法開著也能玩） ---- */
const MAP={KeyW:0,ArrowUp:0,KeyS:1,ArrowDown:1,KeyA:2,ArrowLeft:2,KeyD:3,ArrowRight:3};
function pick(d,click){const v=game.view();if(v.phase==='choose'){if(click&&v.mind.sel===d)game.confirm();else game.choose(d)}else if((v.phase==='ready'||v.phase==='zoomIn')&&v.phaseDur-v.phaseT<.2)pre=d} // 早按一點點也算
function pause(p){if(state!=='play'||paused===p)return;paused=p;$('pause').hidden=!p;snd(p?'pause':'resume')}
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const c=e.code;if(c in MAP||c==='Space')e.preventDefault();
  if((c==='Enter'||c==='NumpadEnter')&&!$('overlay').hidden&&state!=='play'){e.preventDefault();return start()}
  if(!$('overlay').hidden&&state!=='play'&&/^(Digit|Numpad)[12]$/.test(c)){setMode(c.endsWith('1')?'easy':'hard');return}
  if(c==='KeyM'&&!e.repeat){snd('toggleMute');return}
  if(state!=='play')return;
  if((c==='KeyP'||c==='Escape')&&!e.repeat)return pause(!paused);
  if(paused)return;
  if((c==='Space'||c==='Enter'||c==='NumpadEnter')&&!e.repeat&&game.view().mind){e.preventDefault();game.confirm();return}
  if(c==='Space'&&!e.repeat)dash=true;
  if(c in MAP){keys[c]=true;if(!e.repeat)pick(MAP[c])}});
addEventListener('keyup',e=>{delete keys[e.code]});
addEventListener('blur',()=>{keys={};pause(true)});
$('pause').onclick=()=>pause(false);
/* 觸控：戰場上拖曳移動，第二根手指點一下衝刺；讀心空間點籠子 */
let touch=false,stick=null;
$('fx').addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;touch=true;if(state!=='play'||paused||game.view().phase!=='battle')return;if(stick)dash=true;else stick={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0}});
addEventListener('pointermove',e=>{if(!stick||e.pointerId!==stick.id)return;let dx=(e.clientX-stick.x)/45,dy=(e.clientY-stick.y)/45;const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m}stick.dx=dx;stick.dy=dy});
for(const t of['pointerup','pointercancel'])addEventListener(t,e=>{if(stick&&e.pointerId===stick.id)stick=null});
$('fx').addEventListener('pointerdown',e=>{if(state!=='play'||paused||game.view().phase!=='choose')return;const g=view.gateScreen(),c=g[4],dx=e.clientX-c[0],dy=e.clientY-c[1];if(Math.hypot(dx,dy)<30)return;pick(Math.abs(dx)>Math.abs(dy)?(dx<0?2:3):(dy<0?0:1),true)});
$('go').onclick=start;$('clear').onclick=()=>{brain.reset();try{localStorage.removeItem(KEY)}catch(e){}$('clear').textContent='已清除，AI 重新認識你';modes()};
modes();if(!canSave)$('mem').textContent='這個頁面不能存檔：關掉或重新整理後，AI 會忘記你。';else if(brain.n)$('mem').textContent=`AI 記得你之前的 ${brain.n} 次選擇。`;if(!brain.n)$('clear').hidden=true;
/* ---- 主迴圈 ---- */
function frame(dt){
  if(state==='play'&&!paused){const m=[0,0];for(const c in keys){const d=MAP[c];if(d===0)m[1]=-1;if(d===1)m[1]=1;if(d===2)m[0]=-1;if(d===3)m[0]=1}
    const h=Object.keys(keys).map(c=>MAP[c]);if(h.includes(0)&&h.includes(1))m[1]=0;if(h.includes(2)&&h.includes(3))m[0]=0;if(stick){m[0]=stick.dx;m[1]=stick.dy}
    let left=dt;while(left>1e-6&&state==='play'){const s=Math.min(1/60,left);game.step(s,{mx:m[0],my:m[1],dash});dash=false;left-=s;if(pre!==null&&game.view().phase==='choose'){const d=pre;pre=null;game.choose(d)}}}
  else if(state==='over')game.step(dt);
  const v=game.view(),M=v.mind,inMind=!!M&&['choose','close','reveal','ready'].includes(v.phase);
  if(!paused){view.render(v,dt);if(sayT>0&&(sayT-=dt)<=0)$('say').className=''}
  document.body.classList.toggle('mind',!!M&&state==='play');
  $('keys').hidden=!(v.phase==='choose'||v.phase==='ready');$('timer').hidden=$('hint').hidden=v.phase!=='choose';
  if(inMind){const g=view.gateScreen();[...$('keys').children].forEach((el,i)=>{el.style.transform=`translate(${g[i][0]}px,${g[i][1]}px) translate(-50%,-50%)`;el.className=i===M.sel?'sel':''});
    $('hint').innerHTML=M.sel<0?'選一個籠子走進去':touch?'<b>再點一次同一個籠子就關門</b>，也可以點別的換':'<b>按空白鍵或 Enter 關門</b>，關門前還能換';
    if(v.phase==='choose'){const k=1-v.phaseT/v.phaseDur;$('timer').firstElementChild.style.width=k*100+'%'}}
  if(v.phase==='reveal')$('result').classList.toggle('on',v.phaseT>=(M.reveal.hit?.22:IMPACT));
  if(v.phase!=='reveal'){$('result').className='';if(M&&M.seal)$('seal').textContent=`AI 已鎖定答案，封印碼 ${M.seal}`}
  if(M){$('round').textContent=`第 ${M.index+1} / ${M.total} 題　魔王會轟 2 個籠子`}
  {const on=state==='play'&&v.phase!=='zoomIn'&&v.phase!=='zoomOut';$('head').hidden=!on;if(on){const h=view.head();$('head').style.transform=`translate(${h[0]}px,${h[1]}px) translate(-50%,-100%)`}}
  if((labelT-=dt)<=0){labelT=.1;hud()}}
let last=performance.now(),manual=false;let slowT=0,slowN=0;function loop(now){const real=now-last;if(state==='play'&&!paused&&!manual&&real<500){slowT+=real;if(++slowN>=90){if(slowT/slowN>24)view.lower();slowT=slowN=0}}const dt=Math.min(.05,(now-last)/1000);last=now;if(!manual)frame(dt);requestAnimationFrame(loop)}requestAnimationFrame(loop);
window.__boss={frame,view,start,pick,get game(){return game},brain,manual:v=>manual=v,get state(){return state},get paused(){return paused}};
})();
