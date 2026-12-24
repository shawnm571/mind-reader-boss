/* 讀心哨兵：打魔王的音效與配樂
 * 全部用 Web Audio API 即時合成，沒有任何外部音檔或取樣，可雙擊 HTML 離線使用。
 *
 * 用法（全域物件 BossAudio，所有方法在不支援音訊時都會安靜略過）：
 *   BossAudio.menu()                 選單音樂
 *   BossAudio.bossAppear()           魔王登場音效，約 2.6 秒後自動接戰鬥配樂
 *   BossAudio.battle()               直接播戰鬥配樂
 *   BossAudio.rage(true)             魔王殘血：吼叫，下一小節起配樂加速加重
 *   BossAudio.enterMind(0.9)         進入讀心空間（沒有配樂，只有岩漿和輕微心跳），參數是轉場秒數
 *   BossAudio.choose(1.0)            開始選方向，參數是可選的秒數（倒數聲）
 *   BossAudio.laser()                揭曉時雷射發射（已含打中鐵籠的金屬聲）
 *   BossAudio.caught()               被 AI 猜中
 *   BossAudio.counter(combo)         騙過 AI 並反擊，combo＝連續第幾次（1 起），越高音越高
 *   BossAudio.exitMind()             回到戰場，戰鬥配樂接回來
 *   BossAudio.victory() / defeat()   勝利／失敗（會停掉配樂）
 *   BossAudio.play(name,{pan})       單發音效：shoot aimed dash graze hurt bossHit select click warn
 *   BossAudio.pause() / resume()     遊戲暫停／繼續（連同配樂一起停住）
 *   BossAudio.stop()                 停止配樂
 *   BossAudio.play('gate',{dur:.45}) 關籠門（建議用這個）：立刻開始鐵鍊聲，剛好在 dur 秒後「碰」；倒數聲會自動停
 *   BossAudio.gateClose(0.6)         只有籠門關閉中的鐵鍊與摩擦聲，參數＝關門動畫秒數
 *   BossAudio.gateSlam()             籠門關好的瞬間：很大的一聲「碰」，其他聲音會瞬間讓開
 *   BossAudio.setSlam('clang')       「碰」的版本：clang 鐵鎚敲鋼（預設）、iron 厚鐵門、punch 電影爆擊
 *   BossAudio.lava(true|false)       單獨開關岩漿環境音（enterMind／exitMind 會自動開關，平常不用呼叫）
 *   BossAudio.setVolume('music'|'sfx',0~1)、BossAudio.toggleMute()
 *
 * 公平性：choose()、gateClose()、gateSlam() 的聲音每次相同、置中；岩漿的冒泡是純隨機。都不帶任何 AI 預測資訊。
 */
(function(root){
'use strict';
const NOTE={C:0,'C#':1,D:2,Eb:3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,Bb:10,B:11};
const hz=m=>440*Math.pow(2,(m-69)/12);
const midi=s=>{const m=/^([A-G][#b]?)(\d)$/.exec(s);return NOTE[m[1]]+12*(+m[2]+1)};

/* ---------- 樂譜（D 小調，原創） ---------- */
const CH={Dm:[38,[62,65,69]],Bb:[34,[62,65,70]],C:[36,[60,64,67]],Gm:[43,[62,67,70]],A:[33,[61,64,69]],F:[41,[60,65,69]]};
const BATTLE='Dm Dm Bb C Dm Dm Gm A Bb C Dm F Gm Bb A A'.split(' ');
// 每小節 8 個八分音符，- 表示延長，. 表示休止
const LEAD=`D5 - - A4 D5 - E5 F5|E5 - D5 - A4 - - .|D5 - - Bb4 D5 - F5 G5|E5 - - C5 G5 - E5 -
F5 - - D5 A5 - G5 F5|E5 - D5 - F5 - A5 -|Bb5 - A5 G5 D5 - G5 -|A5 - - - C#5 - E5 -
F5 - - - D5 - F5 -|G5 - - - E5 - G5 -|A5 - - F5 A5 - D6 -|C6 - A5 - F5 - C5 -
Bb5 - - - A5 G5 - D5|F5 - - - D5 - Bb4 -|E5 - - C#5 E5 - A5 -|G5 - F5 - E5 - C#5 -`
  .split(/[|\n]/).map(b=>{const t=b.trim().split(/\s+/),o=[];t.forEach((n,i)=>{if(n==='-'||n==='.')return;let l=1;while(t[i+l]==='-')l++;o[i]=[midi(n),l]});return o});
const MENU=['Dm','Bb','Gm','A'];
const MENU_BELL=[[0,74],[3,69],[6,77],[8,76],[12,69]];

function create(ctx,opt={}){
  const live=!opt.offline, now=()=>ctx.currentTime, R=Math.random;
  const vol={music:.7,sfx:.8,mute:false};
  if(live)try{Object.assign(vol,JSON.parse(localStorage.getItem('bossAudioVol')||'{}'))}catch(e){}
  /* ---------- 混音台 ---------- */
  const G=(v,to)=>{const n=ctx.createGain();n.gain.value=v;if(to)n.connect(to);return n};
  const out=G(vol.mute?0:.85,ctx.destination), lim=ctx.createDynamicsCompressor();
  lim.threshold.value=-9;lim.knee.value=6;lim.ratio.value=14;lim.attack.value=.002;lim.release.value=.16;const bed=G(1,out);lim.connect(bed);
  const sfx=G(vol.sfx,lim), music=G(vol.music,lim), duck=G(1,music);
  const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=18000;lp.Q.value=.8;lp.connect(duck);
  const bus={battle:G(0,lp),menu:G(0,duck),mind:G(0,duck),lava:G(0,sfx)};
  // 殘響：用衰減雜訊當脈衝響應
  const nb=(sec,ch,fn)=>{const b=ctx.createBuffer(ch,sec*ctx.sampleRate|0,ctx.sampleRate);for(let c=0;c<ch;c++){const d=b.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=fn(i/d.length)}return b};
  const verb=ctx.createConvolver();verb.buffer=nb(2.4,2,x=>(R()*2-1)*Math.pow(1-x,3.2));
  const verbS=G(.5,sfx),verbM=G(.4,duck);
  const sendS=G(1,verb);verb.connect(verbS);
  const verb2=ctx.createConvolver();verb2.buffer=verb.buffer;const sendM=G(1,verb2);verb2.connect(verbM);
  const echo=ctx.createDelay(1);echo.delayTime.value=.3125;const fb=G(.32,echo);echo.connect(fb);const echoIn=G(.22,echo);echo.connect(bus.battle);
  // 重擊專用軌：不經過總限幅器（才不會被壓小），改用軟削波保證不爆音
  const clip=ctx.createWaveShaper(),slam=G(vol.sfx,clip);clip.connect(G(1.13,out));
  {const a=new Float32Array(4097);for(let i=0;i<4097;i++)a[i]=.97*Math.tanh((i/2048-1)*2.6);clip.curve=a}
  const NOISE=nb(2,1,()=>R()*2-1);
  const curve=k=>{const a=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/511.5-1;a[i]=Math.tanh(x*k)}return a};
  const DRIVE=curve(4);

  /* ---------- 發聲元件 ---------- */
  let trim=1; // 各音效的音量校正，只在 play() 期間生效
  function env(t,d,g,a,to,pan){g*=trim;const e=ctx.createGain();a=Math.min(a,d*.5);e.gain.setValueAtTime(.0001,t);e.gain.linearRampToValueAtTime(g,t+a);e.gain.exponentialRampToValueAtTime(.0001,t+d);
    if(pan){const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));e.connect(p);p.connect(to);e._p=p}else e.connect(to);return e}
  function run(src,t,d,nodes){src.start(t);src.stop(t+d+.03);src.onended=()=>{for(const n of nodes){try{n.disconnect()}catch(e){}if(n._p)n._p.disconnect()}}}
  function tone(o){ // f→f2 滑音、cut→cut2 濾波、send 殘響量、fm 調變
    const{t,d,f,g=.2,a=.004,type='sine',to=sfx}=o,s=ctx.createOscillator(),e=env(t,d,g,a,to,o.pan),N=[s,e];s.type=type;s.detune.value=o.det||0;
    s.frequency.setValueAtTime(f,t);if(o.f2)s.frequency.exponentialRampToValueAtTime(o.f2,t+(o.gl||d));
    let last=s;if(o.drive){const w=ctx.createWaveShaper();w.curve=DRIVE;last.connect(w);last=w;N.push(w)}
    if(o.cut){const q=ctx.createBiquadFilter();q.type=o.ft||'lowpass';q.Q.value=o.q||1;q.frequency.setValueAtTime(o.cut,t);if(o.cut2)q.frequency.exponentialRampToValueAtTime(o.cut2,t+(o.gl||d));last.connect(q);last=q;N.push(q)}
    last.connect(e);
    if(o.fm){const m=ctx.createOscillator(),mg=G(o.fm[1],s.frequency);m.frequency.value=o.fm[0];m.connect(mg);run(m,t,d,[m,mg])}
    if(o.send){const w=G(o.send,o.verb||sendS);e.connect(w);N.push(w)}
    run(s,t,d,N)}
  function noise(o){const{t,d,g=.2,a=.003,f=2000,to=sfx}=o,s=ctx.createBufferSource(),q=ctx.createBiquadFilter(),e=env(t,d,g,a,to,o.pan),N=[s,q,e];
    s.buffer=NOISE;s.loop=true;s.loopStart=R();s.loopEnd=2;q.type=o.type||'bandpass';q.Q.value=o.q||1;q.frequency.setValueAtTime(f,t);if(o.f2)q.frequency.exponentialRampToValueAtTime(o.f2,t+d);
    s.connect(q);q.connect(e);if(o.send){const w=G(o.send,o.verb||sendS);e.connect(w);N.push(w)}run(s,t,d,N)}
  const ramp=(p,v,sec,t=now())=>{p.cancelScheduledValues(t);p.setValueAtTime(Math.max(p.value,.0001),t);p.exponentialRampToValueAtTime(Math.max(v,.0001),t+sec)};
  function duckFor(amt,hold,rel){const t=now(),p=duck.gain;p.cancelScheduledValues(t);p.setValueAtTime(p.value,t);p.linearRampToValueAtTime(amt,t+.04);p.setValueAtTime(amt,t+.04+hold);p.linearRampToValueAtTime(1,t+.04+hold+rel)}

  /* ---------- 音效 ---------- */
  const bedBack=t=>{bed.gain.setValueAtTime(.02,t+.6);bed.gain.linearRampToValueAtTime(1,t+1.8)}; // 碰完保持安靜，再慢慢回來
  const bedOpen=()=>{const t=now();bed.gain.cancelScheduledValues(t);bed.gain.setValueAtTime(1,t)};
  function growl(t,d,f,g){ // 魔王的聲音：失真低頻＋母音共振
    for(const[c,q,k]of[[420,5,1],[900,7,.6],[2300,8,.22]])tone({t,d,f:f*1.25,f2:f*.62,type:'sawtooth',g:g*k*1.6,a:.12,drive:1,ft:'bandpass',cut:c*1.3,cut2:c*.6,q,fm:[27,f*.35],send:.5});
    tone({t,d,f:f*.75,f2:f*.4,type:'sine',g:g*1.1,a:.08});noise({t,d:d*.9,f:700,f2:240,q:1.2,g:g*.5,a:.15,send:.4})}
  function boom(t,g=.6){tone({t,d:1.3,f:110,f2:30,gl:.5,g,a:.003});noise({t,d:.7,type:'lowpass',f:1800,f2:90,g:g*.6,send:.5})}
  function shatter(t,g=.3){noise({t,d:.35,type:'highpass',f:3000,f2:6500,g:g*.6,send:.4});
    for(let i=0;i<13;i++){const f=1900+R()*5200;tone({t:t+Math.pow(R(),1.8)*.55,d:.12+R()*.35,f,g:g*(.1+R()*.17),a:.001,pan:R()*1.6-.8,send:.5})}}
  function clang(t,g,f,d,to=sfx,verb=sendS){ // 鐵件：不成整數倍的泛音＋撞擊雜訊
    [[1,1,1],[1.48,.7,.8],[2.09,.75,.65],[2.76,.5,.5],[3.93,.4,.35],[5.41,.28,.22]].forEach(([k,a,l])=>tone({t,d:d*l,f:f*k,type:k<2?'triangle':'sine',g:g*a,a:.001,send:.4,to,verb}));
    noise({t,d:.07,f:3200,q:.6,g:g*1.6,a:.001,send:.3,to,verb})}
  /* 籠門重擊：短促撞擊聲＋鐵板共鳴＋近距離反射，主要能量在 300～4000 Hz，筆電喇叭也聽得清楚 */
  function hit(t,g){noise({t,d:.022,type:'highpass',f:1800,q:.5,g:g,a:.0005,to:slam});noise({t,d:.05,f:1100,q:.5,g:g*1.3,a:.0005,to:slam})}
  function iron(t,f,d,g,modes,bright){modes.forEach((k,i)=>{const w=Math.pow(k,-bright);
    for(const e of[-5,6])tone({t,d:d*Math.pow(k,-.45),f:f*k,det:e,type:i<2?'triangle':'sine',g:g*w,a:.0008,to:slam})})}
  const PLATE=[1,1.34,1.71,2.18,2.63,3.17,3.86,4.59,5.47,6.62,7.9],BELL=[1,1.51,2.03,2.74,3.39,4.21,5.43,6.79,8.21];
  const SLAMS={
    iron:t=>{ // 厚鐵門「哐！」，門閂再扣一下
      hit(t,1.5);iron(t,330,.62,.42,PLATE,.35);tone({t,d:.2,f:620,f2:170,gl:.06,type:'square',cut:3200,g:.6,a:.0008,to:slam});tone({t,d:.3,f:150,f2:62,gl:.1,g:.7,a:.001,to:slam});
      for(const[x,g]of[[.013,.5],[.024,.4],[.039,.28]]){noise({t:t+x,d:.03,f:1500,q:.6,g,a:.0005,to:slam});iron(t+x,347,.3,.1*g,PLATE,.3)}
      hit(t+.095,.2);iron(t+.095,610,.18,.07,PLATE,.4)},
    clang:t=>{ // 鐵鎚敲鋼「鏘——」，清脆、餘音長
      hit(t,1.3);iron(t,415,1.7,.36,BELL,.25);iron(t,563,1.1,.17,BELL,.3);tone({t,d:.16,f:240,f2:95,gl:.06,g:.5,a:.001,to:slam})},
    punch:t=>{ // 電影式爆擊「砰！」，乾、短、瞬間收掉
      noise({t,d:.13,f:1700,f2:650,q:.4,g:3,a:.0005,to:slam});noise({t,d:.2,f:620,f2:330,q:.7,g:2,a:.0005,to:slam});
      tone({t,d:.24,f:980,f2:135,gl:.09,type:'sawtooth',drive:1,cut:4200,cut2:900,g:1,a:.0008,to:slam});tone({t,d:.32,f:170,f2:55,gl:.14,g:.8,a:.001,to:slam});
      noise({t:t+.045,d:.06,f:1300,q:.6,g:.9,a:.0005,to:slam});iron(t+.17,720,.13,.06,PLATE,.4)}
  };
  let slamStyle='clang';
  const S={
    gateClose:(t,o)=>{const d=o.dur,n=Math.max(4,Math.round(d*15)); // 鐵鍊一格一格、越關越快
      for(let i=0;i<n;i++){const x=1-Math.pow(1-i/n,1.5);clang(t+x*d*.8,.03+.02*i/n,540+(i%3)*70,.1)}
      noise({t,d:d*.86,f:900,f2:2100,q:3,g:.13,a:d*.6});tone({t,d:d*.86,f:88,f2:132,type:'sawtooth',g:.16,a:d*.6,cut:500,cut2:1100,fm:[31,30]})},
    gateSlam:(t,o)=>{trim=1;SLAMS[SLAMS[o.style]?o.style:slamStyle](t);
      const p=bed.gain;p.cancelScheduledValues(t);p.setValueAtTime(1,t);p.linearRampToValueAtTime(.02,t+.004);bedBack(t)},
    gate:(t,o)=>{S.gateClose(t,o);const p=bed.gain,h=t+o.dur;S.gateSlam(h,o); // 碰之前先讓一切安靜 0.14 秒，落差更大
      p.cancelScheduledValues(t);p.setValueAtTime(p.value,t);p.setValueAtTime(1,h-.17);p.linearRampToValueAtTime(.02,h-.14);bedBack(h)},
    click:t=>{tone({t,d:.09,f:880,f2:1320,type:'triangle',g:.22})},
    shoot:(t,o)=>{tone({t,d:.1,f:720,f2:260,type:'triangle',g:.13,pan:o.pan});noise({t,d:.04,type:'highpass',f:4200,g:.04,pan:o.pan})},
    aimed:(t,o)=>{tone({t,d:.16,f:1250,f2:310,type:'square',g:.055,cut:4200,cut2:900,pan:o.pan});tone({t,d:.16,f:1262,f2:300,type:'sawtooth',g:.05,cut:3800,cut2:800,pan:o.pan})},
    dash:(t,o)=>{noise({t,d:.24,f:700,f2:4200,q:1.4,g:.34,a:.03,pan:o.pan});tone({t,d:.2,f:240,f2:760,type:'sine',g:.13,a:.02,pan:o.pan})},
    graze:(t,o)=>{tone({t,d:.13,f:2350,f2:3150,g:.07,pan:o.pan});tone({t:t+.03,d:.12,f:3520,g:.035,pan:o.pan})},
    hurt:t=>{tone({t,d:.42,f:330,f2:55,type:'sawtooth',g:.34,drive:1,cut:2400,cut2:250});noise({t,d:.26,type:'lowpass',f:3500,f2:300,g:.4});tone({t,d:.35,f:120,f2:38,g:.5})},
    bossHit:t=>{tone({t,d:.3,f:190,f2:48,g:.55});noise({t,d:.16,f:1500,f2:500,q:.8,g:.45});tone({t,d:.22,f:520,f2:180,type:'square',g:.1,cut:1800})},
    select:t=>{tone({t,d:.14,f:587,type:'triangle',g:.24});tone({t:t+.05,d:.2,f:880,type:'triangle',g:.22,send:.3})},
    warn:t=>{for(let i=0;i<3;i++)for(const f of[466,494])tone({t:t+i*.22,d:.17,f,type:'square',g:.075,cut:2200})},
    bossAppear:t=>{noise({t,d:1.5,f:180,f2:2600,q:1.1,g:.3,a:1.3,send:.3});tone({t,d:1.5,f:36.7,f2:73.4,type:'sawtooth',g:.3,a:1.2,cut:120,cut2:900});
      for(const f of[466,494])tone({t:t+.1,d:.32,f,type:'square',g:.06,cut:1800,send:.3}),tone({t:t+.62,d:.32,f,type:'square',g:.06,cut:1800,send:.3});
      boom(t+1.35,.7);growl(t+1.4,1.5,78,.36);
      for(const m of[38,45,50,51])tone({t:t+1.35,d:1.7,f:hz(m),type:'sawtooth',g:.09,a:.01,cut:2600,cut2:260,send:.4})},
    roar:t=>{boom(t,.5);growl(t,1.15,98,.36)},
    enterMind:(t,o)=>{const d=o.dur;noise({t,d:d+.05,f:300,f2:5200,q:.9,g:.34,a:d*.85,send:.4});tone({t,d:d+.05,f:880,f2:58,g:.24,a:.05,type:'triangle',send:.4});
      tone({t,d,f:110,f2:440,type:'sawtooth',g:.09,a:d*.8,cut:400,cut2:4000,det:8});shatter(t+d*.55,.42);boom(t+d,.6);},
    choose:(t,o)=>{const d=o.dur,to=chooseBus=G(1,sfx),T=[]; // 每 0.5 秒一聲，最後 1 秒越來越快；每次都相同
      for(let x=(d-1)%.5;x<d-1.01;x+=.5)T.push(x);const s0=Math.max(0,d-1),k=Math.min(1,d);for(const x of[0,.24,.45,.63,.78,.9])T.push(s0+x*k);
      T.forEach((x,i)=>{const h=Math.max(0,i-(T.length-6));tone({t:t+x,d:.07,f:700+h*85,type:'triangle',g:.17+.015*h,to,send:.15});noise({t:t+x,d:.02,type:'highpass',f:5000,g:.07,to})});
    },
    laser:t=>{for(const[dt,g]of[[-14,.2],[0,.22],[13,.2]])tone({t,d:.75,f:1900,f2:95,gl:.5,type:'sawtooth',g,det:dt*2,cut:7000,cut2:500,q:2,send:.25});
      tone({t,d:.8,f:92,f2:46,type:'square',g:.24,cut:600,drive:1});noise({t,d:.6,f:5200,f2:600,q:.7,g:.36,send:.3});clang(t+.14,.14,311,1.1);clang(t+.2,.07,437,.7);noise({t:t+.2,d:1.1,type:'highpass',f:4200,g:.07,a:.1})},
    caught:t=>{boom(t,.7);noise({t,d:.4,type:'lowpass',f:5000,f2:200,g:.4});for(const[i,m]of[[0,62],[1,56],[2,50]])for(const x of[0,1])tone({t:t+.08+i*.13,d:.5,f:hz(m+x*6),type:'sawtooth',g:.1,cut:2400,cut2:400,send:.3})},
    counter:(t,o)=>{const up=Math.min(o.combo-1,5)*2,sc=[0,3,7,12,15]; // 連擊越多，整組音升高
      noise({t,d:.18,type:'highpass',f:2500,f2:8000,g:.2,a:.01});
      sc.forEach((s,i)=>tone({t:t+i*.05,d:.32,f:hz(62+s+up),type:'square',g:.09,cut:5200,cut2:1500,send:.35}));
      const h=t+.28;tone({t:h,d:.5,f:200,f2:42,g:.65});noise({t:h,d:.35,f:2600,f2:400,q:.6,g:.5,send:.35});
      for(const s of[0,7,12,16])tone({t:h,d:.75,f:hz(62+s+up),type:'sawtooth',g:.075,cut:6500,cut2:700,send:.45});
      if(o.combo>1)for(let i=0;i<Math.min(o.combo,6);i++)tone({t:h+.12+i*.055,d:.22,f:hz(86+up+(i%3)*4),g:.07,send:.5});growl(h+.05,.55,120,.15)},
    exitMind:t=>{noise({t,d:.5,f:4800,f2:300,q:.9,g:.3,a:.02,send:.3});tone({t,d:.45,f:90,f2:620,type:'triangle',g:.18,a:.2});shatter(t+.05,.2)},
    victory:t=>{boom(t,.6);[[0,62],[.16,66],[.32,69],[.48,74]].forEach(([x,m])=>{for(const y of[0,12])tone({t:t+x,d:.4,f:hz(m+y),type:'square',g:.085,cut:4500,send:.35})});
      for(const[x,ms,d]of[[.7,[58,62,65,70,77],.62],[1.25,[60,64,67,72,79],.62],[1.8,[50,62,66,69,74,81],3]])for(const m of ms)for(const e of[-7,7])tone({t:t+x,d,f:hz(m),type:'sawtooth',g:.05,det:e,a:.015,cut:5500,cut2:900,send:.35});
      boom(t+1.8,.45);[86,90,93,98].forEach((m,i)=>tone({t:t+2.1+i*.13,d:.9,f:hz(m),g:.07,send:.7}))},
    defeat:t=>{boom(t,.6);[[0,69],[.35,65],[.7,64],[1.05,61]].forEach(([x,m])=>{for(const e of[-6,6])tone({t:t+x,d:.6,f:hz(m),type:'sawtooth',g:.09,det:e,cut:2200,cut2:500,send:.5})});
      for(const m of[38,45,50,53])tone({t:t+1.45,d:3,f:hz(m),type:'sawtooth',g:.1,a:.03,cut:1300,cut2:150,send:.5});growl(t+1.6,1.6,70,.2);boom(t+1.45,.5)}
  };
  const lastAt={},GAP={shoot:.045,aimed:.06,graze:.05,hurt:.1,bossHit:.06};
  const TRIM={click:5,shoot:5,aimed:6,dash:4,graze:6,hurt:2.4,bossHit:2.6,select:2.5,warn:2.2,choose:1.7,gate:.9,gateClose:.9,gateSlam:1,laser:2,caught:1.6,exitMind:2.2};
  const BATTLE_ONLY=new Set(['shoot','aimed','graze','dash','warn']); // 讀心空間裡一律不播戰場音效
  let paused=false,chooseBus=null;
  const endChoose=()=>{if(chooseBus){ramp(chooseBus.gain,.0001,.03);const b=chooseBus;b.gain.setValueAtTime(0,now()+.04);chooseBus=null}};
  const silent=()=>live&&(paused||vol.mute||(ctx.state!=='running'&&navigator.userActivation&&!navigator.userActivation.hasBeenActive));
  function play(name,o={}){if(!S[name]||silent()||(M.mode==='mind'&&BATTLE_ONLY.has(name)))return;const t=now()+.005;if(t-(lastAt[name]??-9)<(GAP[name]||0))return;lastAt[name]=t;if(/^(choose|gate|gateClose|gateSlam|laser|exitMind)$/.test(name))endChoose();if(/^(laser|caught|counter|exitMind)$/.test(name))bedOpen();trim=TRIM[name]||1.4;try{S[name](t,{dur:1,combo:1,...o})}finally{trim=1}}

  /* ---------- 配樂音序器 ---------- */
  const M={mode:null,step:0,next:0,rage:false,wantRage:false,cycle:0,mindStep:0};
  const kick=(t,g,b)=>{tone({t,d:.26,f:155,f2:44,gl:.09,g,a:.001,to:b});noise({t,d:.012,type:'highpass',f:2500,g:g*.25,to:b})};
  const snare=(t,g,b)=>{noise({t,d:.17,f:2100,q:.6,g,to:b,send:.12,verb:sendM});tone({t,d:.1,f:235,f2:160,type:'triangle',g:g*.7,to:b})};
  const hat=(t,g,d,b)=>noise({t,d,type:'highpass',f:7800,g,to:b,pan:.15});
  function battleStep(t,n,sp){
    const b=bus.battle,bar=Math.floor(n/16),i=n%16,intro=bar<4,k=intro?bar:(bar-4)%16,cyc=intro?0:Math.floor((bar-4)/16),rg=M.rage;
    const[root,tri]=CH[BATTLE[k]],thin=!intro&&cyc%2===1&&k<4&&!rg; // 第二輪開頭抽掉鼓，留呼吸
    // 鼓
    if(!thin||i%8===0)if(rg?[0,2,4,8,10,12,14].includes(i):[0,6,8].includes(i)||(k%4===3&&i===14))kick(t,.5,b);
    if(!thin&&(i===4||i===12))snare(t,.3,b);if((k%4===3)&&i>12&&!thin)snare(t,.12+.05*(i-12),b);
    if(!thin)hat(t,i%4===2?.1:.045,i%4===2?.09:.035,b);
    if(i===0&&(k%8===0)){noise({t,d:1.3,type:'highpass',f:4500,g:.13,to:b,send:.2,verb:sendM})}
    // 貝斯：疾馳節奏
    if(i%4!==1){const m=root+(i%8===6?12:0);tone({t,d:sp*(i%4===0?1.7:.95),f:hz(m),type:'sawtooth',g:.15,cut:rg?1700:1200,cut2:260,q:3,to:b});tone({t,d:sp*1.2,f:hz(m),g:.08,to:b})}
    // 分解和弦
    const ar=[0,1,2,1,3,2,1,2][i%8],an=ar===3?tri[0]+12:tri[ar];tone({t,d:sp*1.6,f:hz(an+12),type:'square',g:intro?.045+.004*bar:.054,cut:rg?3800:2400,cut2:700,pan:i%2?.45:-.45,to:b});
    // 墊底和弦
    if(i===0)for(const m of tri)for(const e of[-8,8])tone({t,d:sp*16.5,f:hz(m),type:'sawtooth',g:.036,det:e,a:.08,cut:1500,cut2:700,pan:e/14,to:b,send:.3,verb:sendM});
    if(rg&&i%2===0)tone({t,d:sp*1.5,f:hz(tri[2]+12),type:'sawtooth',g:.028,cut:3500,pan:-.3,to:b});
    // 主旋律
    if(!intro&&i%2===0){const L=LEAD[k][i/2];if(L){const d=sp*2*L[1]*.98+.04;for(const e of[-6,6])tone({t,d:d*1.25,f:hz(L[0]),type:'sawtooth',g:.125,det:e,a:.008,cut:4200,cut2:1500,q:1.5,to:b,send:.25,verb:sendM});
      tone({t,d,f:hz(L[0]),type:'square',g:.05,cut:3000,to:echoIn});tone({t,d,f:hz(L[0]-12),type:'triangle',g:.07,to:b});if(rg)tone({t,d,f:hz(L[0]+12),type:'square',g:.026,cut:5000,to:b})}}
  }
  function menuStep(t,n,sp){const b=bus.menu,bar=Math.floor(n/16)%4,i=n%16,[root,tri]=CH[MENU[bar]];
    if(i===0){for(const m of[root,...tri])for(const e of[-6,6])tone({t,d:sp*18,f:hz(m),type:'sawtooth',g:.05,det:e,a:.7,cut:420,cut2:900,pan:e/12,to:b,send:.4,verb:sendM});tone({t,d:sp*15,f:hz(root),g:.18,a:.1,to:b})}
    if(i%2===0)tone({t,d:sp*2.6,f:hz(tri[[0,1,2,1][i/2%4]]),type:'triangle',g:.055,to:b,send:.5,verb:sendM});
    for(const[s,m]of MENU_BELL)if(s===i){const x=bar===3&&m===77?76:bar===3&&m===74?73:m;if(bar%2===0||s<7){tone({t,d:1.6,f:hz(x),g:.1,a:.002,to:b,send:.8,verb:sendM});tone({t,d:.5,f:hz(x)*3.01,g:.018,to:b})}}}
  function mindStep(t,n){const b=bus.mind; // 讀心空間刻意沒有配樂，只有很輕的心跳
    if(n%8===0)tone({t,d:.3,f:78,f2:36,gl:.12,g:.26,to:b});if(n%8===2)tone({t,d:.24,f:66,f2:34,gl:.1,g:.17,to:b})}
  /* ---------- 岩漿環境音：持續的流動聲＋隨機冒泡與火星 ---------- */
  let lavaSrc=null,lavaNext=0;
  function lavaOn(delay=0,fade=.5){const t=now(),p=bus.lava.gain;p.cancelScheduledValues(t);p.setValueAtTime(Math.max(p.value,.0001),t);p.linearRampToValueAtTime(.2,t+delay+fade);
    if(lavaSrc)return;lavaSrc=[];lavaNext=t+delay*.4;
    const layer=(type,f,q,g,rate,lfo,depth)=>{const s=ctx.createBufferSource(),b=ctx.createBiquadFilter(),v=G(g,bus.lava),l=ctx.createOscillator(),lg=G(g*depth,v.gain);
      s.buffer=NOISE;s.loop=true;s.playbackRate.value=rate;b.type=type;b.frequency.value=f;b.Q.value=q;s.connect(b);b.connect(v);l.frequency.value=lfo;l.connect(lg);s.start(t,R()*1.9);l.start(t);lavaSrc.push(s,l,b,v,lg)};
    layer('lowpass',130,.7,1.1,.31,.23,.35);layer('bandpass',310,.8,.55,.43,.37,.5);layer('bandpass',760,.7,.16,.57,.61,.55);layer('highpass',3800,.5,.018,.93,.83,.5)}
  function lavaOff(fade=.5){if(!lavaSrc)return;const L=lavaSrc,t=now();lavaSrc=null;ramp(bus.lava.gain,.0001,fade,t);
    L[0].onended=()=>L.forEach(n=>{try{n.disconnect()}catch(e){}});for(const n of L)if(n.stop)n.stop(t+fade+.05)}
  function lavaTick(t){if(!lavaSrc)return;if(lavaNext<t-.25)lavaNext=t+.03;const b=bus.lava;
    while(lavaNext<t+.14){const x=lavaNext,k=R(),pan=R()*1-.5;
      if(k<.5){const f=95+R()*170,d=.1+R()*.13;tone({t:x,d,f,f2:f*(2.1+R()),g:.26+R()*.22,a:.012,to:b,pan});noise({t:x+d*.75,d:.05,f:900+R()*700,q:1.2,g:.13,to:b,pan})} // 冒泡再破掉
      else if(k<.62){const f=58+R()*30;tone({t:x,d:.42,f,f2:f*2.4,g:.5,a:.05,to:b,pan});noise({t:x+.26,d:.35,f:520,f2:210,q:.8,g:.4,a:.02,to:b,pan})} // 大泡翻滾
      else for(let i=0,n=1+(R()*4|0);i<n;i++)noise({t:x+R()*.09,d:.012+R()*.03,f:1600+R()*3600,q:2.5,g:.16+R()*.25,a:.001,to:b,pan}); // 火星劈啪
      lavaNext+=.045+R()*.15}}
  const BPM={battle:()=>M.rage?164:148,menu:()=>84,mind:()=>120};
  function tick(){if(live&&paused)return;const t=now();lavaTick(t);if(!M.mode)return;
    if(M.next<t-.25)M.next=t+.03; // 分頁被瀏覽器降速後不要補播一大串
    while(M.next<t+.14){const f={battle:battleStep,menu:menuStep,mind:mindStep}[M.mode];if(M.mode==='battle'&&M.step%16===0)M.rage=M.wantRage;
      const sp=60/BPM[M.mode]()/4;f(M.next,M.step,sp);M.next+=sp;M.step++}}
  function go(mode,{delay=0,step=0,fade=.3}={}){endChoose();bedOpen();const t=now();if(mode==='mind')lavaOn(delay,.35);else lavaOff(fade);
    for(const k in bus)if(k!==mode&&k!=='lava')ramp(bus[k].gain,.0001,fade,t);
    M.mode=mode;M.step=step;M.next=t+delay+.02;if(!mode)return;const p=bus[mode].gain;p.cancelScheduledValues(t);p.setValueAtTime(Math.max(p.value,.0001),t);p.setValueAtTime(Math.max(p.value,.0001),t+delay);p.linearRampToValueAtTime(1,t+delay+Math.max(.02,fade*.5));if(live)tick()}
  let saved=0;
  function openLP(){const t=now();lp.frequency.cancelScheduledValues(t);lp.frequency.setValueAtTime(18000,t)}
  const save=()=>{if(live)try{localStorage.setItem('bossAudioVol',JSON.stringify(vol))}catch(e){}};
  const api={
    ctx,play,tick,
    menu(){openLP();go('menu',{fade:.8})},
    battle(o){openLP();M.rage=M.wantRage=false;saved=0;go('battle',{fade:.1,...o})},
    bossAppear(){play('bossAppear');api.battle({delay:2.6})},
    rage(on=true){if(on===M.wantRage)return;M.wantRage=on;if(on){play('roar');duckFor(.45,.7,.5)}},
    enterMind(dur=.9){if(M.mode==='battle')saved=M.step;play('enterMind',{dur});const t=now();ramp(lp.frequency,160,dur*.8,t);go('mind',{delay:dur,fade:dur})},
    choose(dur=1){play('choose',{dur})},
    gateClose(dur=.6){play('gateClose',{dur})},
    gateSlam(){play('gateSlam')},
    setSlam(v){if(SLAMS[v])slamStyle=v},
    laser(){play('laser');duckFor(.35,.5,.5)},
    caught(){play('caught');duckFor(.35,.6,.5)},
    counter(combo=1){play('counter',{combo:Math.max(1,combo|0)});duckFor(.4,.7,.5)},
    exitMind(){play('exitMind');const t=now();lp.frequency.cancelScheduledValues(t);lp.frequency.setValueAtTime(260,t);lp.frequency.exponentialRampToValueAtTime(18000,t+.9);
      go('battle',{delay:.25,step:Math.ceil(saved/16)*16,fade:.35})}, // 從下一小節的開頭接回
    victory(){go(null,{fade:.25});play('victory')},
    defeat(){go(null,{fade:.4});play('defeat')},
    stop(){go(null,{fade:.4})},
    lava(on=true){on?lavaOn():lavaOff()},
    pause(){paused=true;if(live)ctx.suspend()},
    resume(){paused=false;if(live)ctx.resume()},
    setVolume(k,v){if(k!=='music'&&k!=='sfx')return;vol[k]=Math.max(0,Math.min(1,+v||0));for(const n of k==='music'?[music]:[sfx,slam])n.gain.setTargetAtTime(vol[k],now(),.03);save()},
    toggleMute(){vol.mute=!vol.mute;out.gain.setTargetAtTime(vol.mute?0:.85,now(),.02);save();return vol.mute},
    get volume(){return{...vol}},get mode(){return M.mode},get paused(){return paused},out
  };
  return api;
}

/* ---------- 對外介面：第一次呼叫才建立 AudioContext ---------- */
let inst=null,failed=false;
function get(){if(inst||failed)return inst;try{inst=create(new(root.AudioContext||root.webkitAudioContext)({latencyHint:'interactive'}));setInterval(inst.tick,30)}catch(e){failed=true;inst=null}return inst}
const API={create};
for(const k of['menu','battle','bossAppear','rage','enterMind','choose','gateClose','gateSlam','setSlam','laser','caught','counter','exitMind','victory','defeat','stop','lava','play','pause','resume','setVolume','toggleMute'])
  API[k]=(...a)=>{const i=get();if(i)try{return i[k](...a)}catch(e){console.warn('BossAudio',k,e)}};
Object.defineProperty(API,'instance',{get});
// 瀏覽器規定要先有使用者操作才能出聲；切到別的分頁時自動靜止
const wake=()=>{if(inst&&!inst.paused&&inst.ctx.state==='suspended')inst.ctx.resume()};
for(const e of['pointerdown','keydown','touchend'])root.addEventListener(e,wake,true);
document.addEventListener('visibilitychange',()=>{if(!inst||inst.paused)return;document.hidden?inst.ctx.suspend():inst.ctx.resume()});
root.BossAudio=API;
})(window);
