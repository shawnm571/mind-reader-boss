/* ===== boss-ui.js：輸入、介面、存檔、把規則和畫面接起來 ===== */
(()=>{
'use strict';
const $=id=>document.getElementById(id),KEY='mindBoss1',ARW=['↑','↓','←','→'],pct=s=>s[1]?Math.round(s[0]/s[1]*100)+'%':'—';
// 隨機猜測平均會識破幾回合
const exp=s=>(s[1]*.5).toFixed(1).replace('.0','');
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
let view;try{view=BossView.create($('gl'),$('fx'))}catch(e){console.error(e);$('box').innerHTML='<div><h1>無法顯示<br>3D 畫面</h1><p class="lede">這個瀏覽器未啟用 WebGL。請改用最新版的 Chrome 或 Edge，並確認已開啟「硬體加速」。</p></div>';return}
let game=null,state='menu',paused=false,keys={},dash=false,pre=null,labelT=0;
const fit=()=>view.resize(innerWidth,innerHeight);addEventListener('resize',fit);
/* 難度選擇：開始和結束畫面共用，記住上次選的 */
let mode='easy';try{mode=BossCore.MODES[localStorage.getItem(KEY+'m')]?localStorage.getItem(KEY+'m'):'easy'}catch(e){}
const MODE_TXT={easy:'生命較多，火力較緩',hard:'生命較少，傷害較高'},rec=m=>{const s=brain.modes[m];return s.games?`${s.games} 局 ${s.wins} 勝`:'尚無紀錄'};
function setMode(m){mode=m;try{localStorage.setItem(KEY+'m',m)}catch(e){}modes()}
function modes(){const d=$('modes');if(!d)return;d.innerHTML='';Object.keys(BossCore.MODES).forEach(m=>{const b=document.createElement('button');b.type='button';b.className='mode'+(m===mode?' sel':'');b.setAttribute('aria-pressed',m===mode);b.innerHTML=`${BossCore.MODES[m].name}<small>${MODE_TXT[m]}<br>${rec(m)}</small>`;b.onclick=()=>setMode(m);d.append(b)})}
function fresh(){game=BossCore.createGame({brain,mode});$('modeName').textContent=BossCore.MODES[mode].name+'模式';game.on(onEvent);view.reset()}
fresh();fit();view.warm(game.view());view.reset();
function start(){if(state==='play')return;fresh();state='play';paused=false;keys={};stick=null;dash=false;try{window.focus()}catch(e){}pre=null;$('overlay').hidden=true;document.body.classList.add('play');document.body.classList.remove('done');$('strip').innerHTML='';snd('start');say('閃避火力，拾取能量碎片強化反擊',2.6);hud()}
/* ---- 事件 → 畫面、文字、聲音 ---- */
function onEvent(e){view.onEvent(e);const v=game.view(),M=v.mind;
  switch(e.type){
    case'shoot':snd('shoot',e.lead);break;
    case'bossCharge':snd('bossCharge');break;case'dash':snd('dash');break;case'graze':snd('graze');break;case'orb':snd('orb');say('反擊充能 +25%',1);break;case'kitDrop':say('醫療包已投放',1.4);break;case'kit':snd('orb');gain(e.n);break;case'hurt':snd('hurt');lose(e.dmg);break;case'volley':say('哨兵齊射',1.4);snd('bossCharge');break;
    case'mindStart':snd('mindEnter');say('讀心',1.2,'big');break;
    case'choiceOpen':snd('chooseStart',M.time);break;
    case'choice':snd('choose');break;case'gateClose':snd('gate',e.dur);break;
    case'reveal':snd('reveal',e.hit,e.streak);reveal(e);if(!e.timeout)save();break;
    case'stage':setTimeout(()=>{if(state==='play'){snd('bossLow',e.stage);say(e.stage===2?'讀心之眼陷入狂怒，抉擇時間縮短':'讀心之眼被激怒，讀心增為三回合',2.2)}},1100);break;
    case'battle':$('result').className='';break;case'mindEnd':snd('mindExit');break;
    case'win':case'lose':snd(e.type);save();state='over';document.body.classList.remove('mind');setTimeout(over,e.type==='win'?1900:900);break}
  hud()}
let sayT=0;function say(t,s,c=''){$('say').textContent=t;$('say').className='on '+c;sayT=s}
/* 扣血：頭上跳出數字，血條閃紅 */
function gain(n){const d=document.createElement('b');d.className='up';d.textContent='+'+n;$('head').append(d);setTimeout(()=>d.remove(),900)}
function lose(n){const d=document.createElement('b');d.textContent='-'+n;$('head').append(d);setTimeout(()=>d.remove(),900);for(const id of['head','me']){const c=$(id).classList;c.remove('hit');void $(id).offsetWidth;c.add('hit')}}
const IMPACT=1.23; // 反擊的能量球打中魔王的時間（view3d.js：.78+.45）
function reveal(e){const r=$('result');r.className=e.hit?'bad':'good';if(e.hit)setTimeout(()=>lose(e.dmg),200);$('say').className='';sayT=0;
  r.innerHTML=e.timeout?`<b>逾時未選</b><span>你暴露在鐵籠之外，生命 −${e.dmg}</span>`:e.hit?`<b>被識破</b><span>你選擇 <em>${ARW[e.choice]}</em>　AI 鎖定 <em>${e.shots.map(s=>ARW[s]).join(' ')}</em>　生命 −${e.dmg}</span>`:
    `<b>騙過 AI</b><span>你選擇 <em>${ARW[e.choice]}</em>　AI 鎖定 <em>${e.shots.map(s=>ARW[s]).join(' ')}</em>　反擊傷害 ${e.dmg}${e.streak>1?`　連續 ${e.streak} 次`:''}</span>`;
  $('seal').innerHTML=`封存原文「${e.text}」　${e.ok?'驗證碼相符，預測未經更動':'驗證碼不符'}`;
  if(!e.timeout){const d=document.createElement('i');d.className=e.hit?'bad':'good';d.textContent=ARW[e.choice];$('strip').append(d);while($('strip').children.length>10)$('strip').firstChild.remove()}}
function hud(){const v=game.view(),r=game.result();
  if(!(v.phase==='reveal'&&!v.mind.reveal.hit&&v.phaseT<IMPACT))$('bossBar').style.width=v.boss.hp/v.boss.maxHp*100+'%';$('hpBar').style.width=v.player.hp/v.player.maxHp*100+'%';{const h=v.player.hp/v.player.maxHp,w=h*100+'%';$('headBar').style.width=$('headLag').style.width=$('hpLag').style.width=w;const c=h>.5?'#8be4ff':h>.25?'#ffc65c':'#ff6a50';$('headBar').style.background=$('hpBar').style.background=c;$('me').classList.toggle('low',h<=.25)}$('hpNum').textContent=Math.ceil(v.player.hp);$('hpMax').textContent='／ '+v.player.maxHp;
  [...$('charge').children].forEach((d,i)=>d.className=i<v.player.charge?'on':'');$('streak').textContent=v.streak>1?`連續騙過 ${v.streak} 次`:'';
  $('acc').innerHTML=r.two[1]?`AI 識破<b>${r.two[0]}／${r.two[1]} 回合</b>`:''}
/* ---- 結算：這一局逐回合畫格子，累積用長條和 50% 基準線比較 ---- */
const RND=.5,MIN=20; // 每回合鎖定兩座，隨機猜測平均識破一半；不到 20 回合不顯示百分比
function meter(m){const s=brain.modes[m].two,ok=s[1]>=MIN;return`<div class="meter"><span>${BossCore.MODES[m].name}</span><span class="t">${ok?`<i style="width:${s[0]/s[1]*100}%"></i>`:''}</span><span class="n">${s[1]?`${s[0]}／${s[1]} 回合${ok?`，${pct(s)}`:''}`:'尚無紀錄'}</span></div>`}
function verdict(){const s=['easy','hard'].reduce((a,m)=>[a[0]+brain.modes[m].two[0],a[1]+brain.modes[m].two[1]],[0,0]);if(s[1]<MIN)return`白線是隨機猜測的平均 50%。單一模式累積滿 ${MIN} 回合後，才會畫出比率。`;
  const z=(s[0]-s[1]*RND)/Math.sqrt(s[1]*RND*(1-RND));return'白線是隨機猜測的平均 50%。'+(z>2?'AI 的表現明顯高於隨機，已掌握你的部分習慣。':z<-2?'AI 的表現低於隨機，你成功擾亂了它的判斷。':'目前的差距還在運氣範圍內。')} // 兩個標準差以上才說「明顯」
/* 歷局變化：只畫真實紀錄；前半和後半各滿 20 回合才比較，差距超過運氣範圍才說變準 */
function trend(){const L=brain.log.filter(l=>l.two[1]>=3),sum=a=>a.reduce((x,l)=>[x[0]+l.two[0],x[1]+l.two[1]],[0,0]);if(L.length<2)return'<p class="s">再玩一局，就能看到每局識破率的變化。</p>';
  const S=L.slice(-12),all=sum(L);let k=1;while(k<L.length-1&&sum(L.slice(0,k))[1]<all[1]/2)k++;const a=sum(L.slice(0,k)),b=sum(L.slice(k)),pa=a[0]/a[1],pb=b[0]/b[1],q=all[0]/all[1],z=(pb-pa)/Math.sqrt(q*(1-q)*(1/a[1]+1/b[1])||1);
  const cmp=`前 ${k} 局平均 ${pct(a)}，後 ${L.length-k} 局平均 ${pct(b)}`;
  return`<div class="hist" role="img" aria-label="每局識破率">${S.map((l,i)=>`<div><span class="c"><i style="height:${l.two[0]/l.two[1]*100}%"></i></span><small>${l.two[0]}／${l.two[1]}</small></div>`).join('')}</div>
  <p class="s">${L.length>12?'最近 12 局':'每局'}的識破率，由左至右是由舊到新，橫線是隨機猜測的 50%。</p><p>${a[1]<MIN||b[1]<MIN?'回合還不夠多，暫時看不出 AI 是否變準。':z>1.64?`${cmp}。AI 正在越來越了解你。`:pb>pa?`${cmp}。有上升，但差距還在運氣範圍內。`:`${cmp}。目前沒有變準的跡象。`}</p>`}
function memory(){const hb=brain.habits();return`<div class="sec"><h2>AI 對你的了解</h2><p>${brain.n?`已觀察你 <b class="num">${brain.games}</b> 局、<b class="num">${brain.n}</b> 次選擇。`:'AI 目前還不認識你。'}</p>${brain.n?trend():''}</div>
  <div class="sec"><h2>累積識破率</h2>${meter('easy')}${meter('hard')}<p class="s">${verdict()}</p></div>
  <div class="sec"><h2>AI 觀察到的習慣</h2>${hb.length?`<ul>${hb.map(s=>`<li>${s}</li>`).join('')}</ul>`:`<p>${brain.n<10?`資料還不夠。累積 10 回合後，AI 才會提出觀察（目前 ${brain.n} 回合）。`:'你的選擇接近隨機，AI 沒有找到明顯的習慣。'}</p>`}${brain.n>=10?`<p class="s" style="margin-top:6px">目前表現最好的預測模型：${brain.best()[1]}</p>`:''}</div>`}
function over(){if(state!=='over')return;const r=game.result(),win=r.win,n=r.two[1];
  $('box').innerHTML=`<div><h1>${win?'成功騙過<br>讀心之眼':'敗給<br>讀心之眼'}</h1>
  <dl class="facts"><dt>難度</dt><dd>${BossCore.MODES[game.mode].name}</dd><dt>時間</dt><dd>${Math.floor(r.t/60)}:${String(Math.floor(r.t%60)).padStart(2,'0')}</dd>${win?`<dt>連續騙過</dt><dd>${r.bestStreak} 次</dd>`:`<dt>敵方剩餘生命</dt><dd>${Math.ceil(r.bossHp)}%</dd>`}</dl>
  <div id="modes"></div><div class="acts"><button type="button" class="go" id="go">再玩一局</button><button type="button" class="link" id="clear">清除 AI 記憶</button></div><p class="s" id="mem" role="status"></p></div>
  <div><div class="sec">${n?`<p class="big"><b>${r.two[0]}<small>／${n}</small></b>回合被 AI 識破</p>
  <div class="pips">${r.hist.map(h=>`<i class="${h.hit?'bad':''}" title="你選${ARW[h.a]}，AI 鎖定${h.shots.map(s=>ARW[s]).join('')}">${ARW[h.a]}</i>`).join('')}</div><p class="s key"><span><i class="bad"></i>被識破</span><span><i></i>騙過 AI</span></p>
  <p>隨機猜測平均會識破 ${exp(r.two)} 回合。${n<MIN?'單局回合不多，高低可能只是運氣。':''}</p>`:'<p>這一局還沒有進行讀心回合。</p>'}${r.timeouts?`<p class="s">另有 ${r.timeouts} 回合逾時未選，不列入計算。</p>`:''}</div><div id="memBox">${memory()}</div></div>`;
  document.body.classList.remove('play');document.body.classList.add('done');$('overlay').className='end';$('overlay').scrollTop=0;modes();$('overlay').hidden=false;wire()}
/* ---- 清除記憶：先確認，再清除，並說明結果 ---- */
function wire(){$('go').onclick=start;$('clear').onclick=ask;$('clear').hidden=!brain.n&&!brain.games}
function ask(){$('askN').textContent=`AI 已經觀察你 ${brain.games} 局、${brain.n} 次選擇。清除後，它會忘記你的選擇與走位習慣，從頭開始認識你。`;$('ask').hidden=false;$('overlay').inert=true;$('askNo').focus()}
function unask(){$('ask').hidden=true;$('overlay').inert=false;($('clear').hidden?$('go'):$('clear')).focus()}
$('askNo').onclick=unask;$('askYes').onclick=()=>{brain.reset();try{localStorage.removeItem(KEY)}catch(e){}modes();if($('memBox'))$('memBox').innerHTML=memory();$('clear').hidden=true;$('mem').textContent='AI 記憶已清除，下一局它會從頭開始認識你。';unask()};
/* ---- 輸入（用 e.code，中文輸入法開著也能玩） ---- */
const MAP={KeyW:0,ArrowUp:0,KeyS:1,ArrowDown:1,KeyA:2,ArrowLeft:2,KeyD:3,ArrowRight:3};
function pick(d,click){const v=game.view();if(v.phase==='choose'){if(click&&v.mind.sel===d)game.confirm();else game.choose(d)}else if((v.phase==='ready'||v.phase==='zoomIn')&&v.phaseDur-v.phaseT<.2)pre=d} // 早按一點點也算
function pause(p){if(state!=='play'||paused===p)return;paused=p;$('pause').hidden=!p;snd(p?'pause':'resume')}
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const c=e.code;if(!$('ask').hidden){if(c==='Escape')unask();return}
  if(state==='play'&&(c in MAP||c==='Space'))e.preventDefault();const onBtn=document.activeElement&&document.activeElement.tagName==='BUTTON'&&document.activeElement.id!=='go'&&!document.activeElement.classList.contains('mode'); // 焦點在其他按鈕上時，Enter 按的是那個按鈕
  if((c==='Enter'||c==='NumpadEnter')&&!$('overlay').hidden&&state!=='play'&&!onBtn){e.preventDefault();return start()}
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
wire();
modes();if(!canSave)$('mem').textContent='這個頁面無法存檔，關閉或重新整理後，AI 的記憶就會消失。';else if(brain.n)$('mem').textContent=`AI 已觀察你 ${brain.games} 局、${brain.n} 次選擇。`;
/* ---- 主迴圈 ---- */
function frame(dt){
  if(state==='play'&&!paused){const m=[0,0];for(const c in keys){const d=MAP[c];if(d===0)m[1]=-1;if(d===1)m[1]=1;if(d===2)m[0]=-1;if(d===3)m[0]=1}
    const h=Object.keys(keys).map(c=>MAP[c]);if(h.includes(0)&&h.includes(1))m[1]=0;if(h.includes(2)&&h.includes(3))m[0]=0;if(stick){m[0]=stick.dx;m[1]=stick.dy}
    let left=dt;while(left>1e-6&&state==='play'){const s=Math.min(1/60,left);game.step(s,{mx:m[0],my:m[1],dash});dash=false;left-=s;if(pre!==null&&game.view().phase==='choose'){const d=pre;pre=null;game.choose(d)}}}
  else if(state==='over')game.step(dt);
  const v=game.view(),M=v.mind,inMind=!!M&&['choose','close','reveal','ready'].includes(v.phase);
  if(!paused){view.render(v,dt);if(sayT>0&&(sayT-=dt)<=0)$('say').className=''}
  document.body.classList.toggle('mind',!!M&&state==='play');
  $('keys').hidden=!(v.phase==='choose'||v.phase==='ready');$('timer').classList.toggle('idle',v.phase!=='choose');$('hint').hidden=v.phase!=='choose';
  if(inMind){const g=view.gateScreen();[...$('keys').children].forEach((el,i)=>{el.style.transform=`translate(${g[i][0]}px,${g[i][1]+(i===M.sel?34:0)}px) translate(-50%,-50%)`;el.className=i===M.sel?'sel':''});
    $('hint').textContent=M.sel<0?'選擇一座鐵籠':touch?'再點一次關上籠門，或改選其他鐵籠':'按空白鍵關上籠門，或改選其他鐵籠';
    if(v.phase==='choose'){const k=1-v.phaseT/v.phaseDur;$('timer').firstElementChild.style.width=k*100+'%'}}
  if(v.phase==='reveal')$('result').classList.toggle('on',v.phaseT>=(M.reveal.hit?.22:IMPACT));
  if(v.phase!=='reveal'){$('result').className='';if(M&&M.seal)$('seal').textContent=`AI 已封存預測　驗證碼 ${M.seal}`}
  if(M){$('roundNo').textContent=`第 ${M.index+1} 回合，共 ${M.total} 回合　AI 已鎖定兩座`}
  {const on=state==='play'&&v.phase!=='zoomIn'&&v.phase!=='zoomOut';$('head').hidden=!on;if(on){const h=view.head();$('head').style.transform=`translate(${h[0]}px,${h[1]}px) translate(-50%,-100%)`}}
  if((labelT-=dt)<=0){labelT=.1;hud()}}
let last=performance.now(),manual=false;let slowT=0,slowN=0;function loop(now){const real=now-last;if(state==='play'&&!paused&&!manual&&real<500){slowT+=real;if(++slowN>=90){if(slowT/slowN>24)view.lower();slowT=slowN=0}}const dt=Math.min(.05,(now-last)/1000);last=now;if(!manual)frame(dt);requestAnimationFrame(loop)}requestAnimationFrame(loop);
window.__boss={frame,view,start,pick,get game(){return game},brain,manual:v=>manual=v,get state(){return state},get paused(){return paused}};
})();
