/* =====================================================================
   boss-view3d.js：把 BossCore 的 view() 畫成 3D（模型來自 js/models3d.js）
   只讀 view() 和事件，不改遊戲狀態。AI 的預測在揭曉事件之前根本不會傳進來。
   ===================================================================== */
const BossView=(()=>{
'use strict';
const S=960/14,wx=x=>(x-480)/S,wz=y=>(y-360)/S,V3=(x,y,z)=>new THREE.Vector3(x,y,z);
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t),lerp=(a,b,t)=>a+(b-a)*t;
function create(glCanvas,fxCanvas){
  const R=new THREE.WebGLRenderer({canvas:glCanvas,antialias:true,powerPreference:'high-performance'});R.outputEncoding=THREE.sRGBEncoding;
  const fx=fxCanvas.getContext('2d'),cam=new THREE.PerspectiveCamera(50,1.6,.1,300);
  const light=s=>{s.add(new THREE.AmbientLight(0x6070a0,.6));const a=new THREE.DirectionalLight(0xffffff,.9);a.position.set(4,8,6);s.add(a);const b=new THREE.DirectionalLight(0x9b5cff,.6);b.position.set(-5,2,-6);s.add(b)};
  const M=window.MindModels,glow=M.glow;
  /* ---- 戰場 ---- */
  const A=new THREE.Scene();A.background=new THREE.Color(0x070a14);light(A);
  const arena=M.makeArena({demo:false});A.add(arena);
  const boss=arena.userData.boss||arena.children.find(o=>o.name==='boss'),sents=arena.userData.sentinels||arena.children.filter(o=>o.name==='sentinel');
  // 移除示範用的玩家、子彈、血條（這些由遊戲自己控制）
  for(const o of arena.children.slice())if(o!==boss&&((o.type==='Group'&&o.name!=='sentinel'&&!o.userData.keep&&(o===arena.userData.player||!o.name))||(o.isMesh&&o.position.y>5&&Math.abs(o.position.z+7.45)<.1)))arena.remove(o);
  const pl=M.makePlayer(),tall=pl.userData.height||0,BY=.45;A.add(pl);const core=new THREE.Mesh(new THREE.SphereGeometry(.1,12,8),new THREE.MeshBasicMaterial({color:0xffffff,depthTest:false}));core.renderOrder=5;core.position.y=tall?BY:0;pl.add(core);
  const shield=new THREE.Mesh(new THREE.RingGeometry(.36,.42,40),new THREE.MeshBasicMaterial({color:0x7cf4ff,transparent:true,opacity:.8,side:THREE.DoubleSide}));shield.rotation.x=-Math.PI/2;A.add(shield);
  const COL=[0xf4f7ff,0xffb347,0xb98cff,0xff5fd2].map(c=>new THREE.Color(c)),MAXB=500;
  const bm=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8),new THREE.MeshBasicMaterial(),MAXB),halo=new THREE.InstancedMesh(new THREE.CircleGeometry(1,20),new THREE.MeshBasicMaterial({transparent:true,opacity:.3,blending:THREE.AdditiveBlending,depthWrite:false}),MAXB);
  const shadow=new THREE.InstancedMesh(new THREE.CircleGeometry(1,16).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.45,depthWrite:false}),MAXB+1);shadow.frustumCulled=false;A.add(shadow);
  for(const m of[bm,halo]){m.frustumCulled=false;for(let i=0;i<MAXB;i++)m.setColorAt(i,COL[0]);A.add(m)}
  const mat=new THREE.Matrix4(),q0=new THREE.Quaternion(),qh=new THREE.Quaternion(),sc=V3(1,1,1),ps=V3(0,0,0);
  // 血包：綠色箱子＋白色十字，浮在半空，地上有綠色光圈和光柱，遠遠就看得到
  const kit=(()=>{const g=new THREE.Group(),box=new THREE.Group(),B=(w,h,d,c)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color:c}));box.add(m);return m};
    B(.62,.46,.46,0x1fae5b);B(.66,.09,.5,0x0f6b38);B(.2,.08,.08,0xd9ffe8).position.y=.27;
    for(const z of[-.24,.24]){B(.3,.1,.03,0xffffff).position.z=z;B(.1,.3,.03,0xffffff).position.z=z}B(.3,.03,.1,0xffffff).position.y=.24;B(.1,.03,.3,0xffffff).position.y=.24;
    const flat=new THREE.Mesh(new THREE.RingGeometry(.5,.6,32),new THREE.MeshBasicMaterial({color:0x5dff9b,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false}));flat.rotation.x=-Math.PI/2;flat.position.y=.04;
    const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.4,.5,2.4,20,1,true),new THREE.MeshBasicMaterial({color:0x5dff9b,transparent:true,opacity:.16,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));pillar.position.y=1.2;
    g.add(box,flat,pillar,glow('rgba(90,255,150,.55)',2,.8));g.userData.box=box;g.visible=false;A.add(g);return g})();
  const orbs=[0,1].map(()=>{const g=new THREE.Group();g.add(new THREE.Mesh(new THREE.OctahedronGeometry(.2),new THREE.MeshBasicMaterial({color:0xffe27a})));g.add(glow('rgba(255,220,100,.6)',1.2,.9));A.add(g);return g});
  /* ---- 讀心空間 ---- */
  const N=new THREE.Scene();N.background=new THREE.Color(0x05020c);light(N);
  const mind=M.makeMindSpace({demo:false});N.add(mind);N.fog=mind.userData.fog||null;
  const mboss=mind.userData.boss||mind.children.find(o=>o.name==='boss');
  // 籠子、起點、鏡頭都從場景讀，場景改版時這裡不用動
  const gates=mind.userData.gates,off=V3(...(mind.userData.gateCenter||[0,0,0])),home=gates.map(g=>g.position.clone()),spot=home.map(p=>p.clone().add(off)),gcall=(m,...a)=>gates.forEach(g=>g.userData[m]&&g.userData[m](...a)),origin=V3(...(mind.userData.playerStart||[0,0,.25]));
  const bx=mboss.position.x,mp=M.makePlayer();mp.scale.setScalar(tall?1.15:1.5);N.add(mp);let walk=origin.clone(),way=[],lastSel=-1,face=0,mface=0;
  const turn=(o,a,k)=>{let d=(a-o)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return o+d*Math.min(1,k)};
  const beam=(c,r)=>{const g=new THREE.Group();for(const[k,o]of[[1,.95],[2.6,.35]]){const m=new THREE.Mesh(new THREE.CylinderGeometry(r*k,r*k*2,1,16,1,true),new THREE.MeshBasicMaterial({color:k===1?0xffffff:c,transparent:true,opacity:o,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));m.userData.o=o;g.add(m)}g.visible=false;N.add(g);return g};
  const lasers=[beam(0xff3fa8,.22),beam(0xff3fa8,.22)],balls=Array.from({length:9},(_,i)=>{const s=glow('rgba(80,225,255,.75)',1,i?.75-i*.07:1);s.material.fog=false;s.visible=false;N.add(s);return s});
  const ring=new THREE.Mesh(new THREE.RingGeometry(.85,1,48),new THREE.MeshBasicMaterial({color:0x7cf4ff,transparent:true,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,depthTest:false,fog:false}));ring.visible=false;N.add(ring);
  const setBeam=(g,a,b,o)=>{g.visible=o>.01;if(!g.visible)return;const d=b.clone().sub(a),L=d.length();g.position.copy(a).addScaledVector(d,.5);g.quaternion.setFromUnitVectors(V3(0,-1,0),d.normalize());g.scale.set(o,L,o);g.children.forEach(m=>m.material.opacity=m.userData.o*o)};
  const blastGlow=[0,1].map(()=>{const s=glow('rgba(255,70,150,.7)',5,1);s.visible=false;N.add(s);return s});
  const PN=140,pg=new THREE.BufferGeometry(),pp=new Float32Array(PN*3).fill(999),pc=new Float32Array(PN*3),pv=[];for(let i=0;i<PN;i++)pv.push({v:V3(0,0,0),life:0});
  pg.setAttribute('position',new THREE.BufferAttribute(pp,3));pg.setAttribute('color',new THREE.BufferAttribute(pc,3));const pts=new THREE.Points(pg,new THREE.PointsMaterial({size:.16,vertexColors:true}));pts.frustumCulled=false;N.add(pts);let pi=0;
  const burst=(o,n,c,v)=>{const k=new THREE.Color(c);for(let i=0;i<n;i++){const j=pi++%PN;pp.set([o.x,o.y,o.z+.2],j*3);pc.set([k.r,k.g,k.b],j*3);pv[j].life=.9;pv[j].v.set((Math.random()-.5)*v,(Math.random()-.5)*v,Math.random()*v*.7)}};
  /* ---- 特效狀態 ---- */
  let shake=0,flash=0,flashC='255,255,255',shards=null,pendingShatter=false,rv=null,rvT=0,W=1,H=1,T=0,anchor=V3(0,0,0),texts=[];
  // 籠子復原：記住每個零件完好時的位置；每題開始前從炸開的樣子飛回原位，開放選擇時再強制對齊一次
  gcall('reset');const parts=[];gates.forEach((g,gi)=>g.traverse(m=>{if(m!==g&&m.isMesh)parts.push({m,gi,p:m.position.clone(),q:m.quaternion.clone(),p1:V3(0,0,0),q1:new THREE.Quaternion(),off:false})}));
  let fixT=1;const FIX=.5;
  function startFix(){const hit=new Set();parts.forEach(a=>{a.p1.copy(a.m.position);a.q1.copy(a.m.quaternion);a.off=a.p1.distanceTo(a.p)>.02;if(a.off)hit.add(a.gi)});
    for(const p of pv)p.life=0;pp.fill(999);gcall('reset');fixT=0;hit.forEach(i=>burst(spot[i],24,0x7cf4ff,4))}
  function drawFix(dt){if(fixT>=1)return;fixT=Math.min(1,fixT+dt/FIX);const k=1-Math.pow(1-fixT,3);parts.forEach(a=>{if(a.off){a.m.position.lerpVectors(a.p1,a.p,k);a.m.quaternion.slerpQuaternions(a.q1,a.q,k)}})}
  function endFix(){fixT=1;parts.forEach(a=>{if(a.off){a.m.position.copy(a.p);a.m.quaternion.copy(a.q);a.off=false}})}
  let shownMind=false,quality=1; // 電腦跑不動時自動降低解析度
  function lower(){if(quality<=.5)return;quality*=.75;resize(W,H)}
  function resize(w,h){W=w;H=h;const d=Math.min(1.5,window.devicePixelRatio||1)*quality;R.setPixelRatio(d);R.setSize(w,h,false);fxCanvas.width=w;fxCanvas.height=h;cam.aspect=w/h;cam.updateProjectionMatrix()}
  function takeShards(){const c=document.createElement('canvas');c.width=W;c.height=H;c.getContext('2d').drawImage(glCanvas,0,0,W,H);
    const nx=9,ny=6,P=[];for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)P.push([(i+(i&&i<nx?(Math.random()-.5)*.8:0))*W/nx,(j+(j&&j<ny?(Math.random()-.5)*.8:0))*H/ny]);
    const L=[];for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=P[j*(nx+1)+i],b=P[j*(nx+1)+i+1],d=P[(j+1)*(nx+1)+i],e=P[(j+1)*(nx+1)+i+1];for(const t of[[a,b,d],[b,e,d]]){const x=(t[0][0]+t[1][0]+t[2][0])/3,y=(t[0][1]+t[1][1]+t[2][1])/3,s=1.2+Math.random()*1.4;L.push({t,x,y,vx:(x-W/2)*s,vy:(y-H/2)*s,r:(Math.random()-.5)*5})}}
    shards={c,L,t:0}}
  function onEvent(e){
    if(e.type==='shatter')pendingShatter=true;
    if(e.type==='sentAim'){const q=sents[e.i];if(q&&q.userData.aim)q.userData.aim(e.sec)}
    if(e.type==='bossCharge'&&boss.userData.charge)boss.userData.charge(e.sec);
    if(e.type==='sentFire'){const q=sents[e.i];if(q&&q.userData.fire)q.userData.fire()}
    if(e.type==='hurt'){shake=.35;flash=.35;flashC='255,60,90'}
    if(e.type==='mindStart'||e.type==='ready'){rv=null;if(e.type==='ready')startFix();else{endFix();gcall('reset')}gcall('open',e.type==='ready'?.25:0);walk.copy(origin);way=[];lastSel=-1}
    if(e.type==='choiceOpen')endFix();
    if(e.type==='choice'){way=(lastSel>=0?[origin]:[]).concat([spot[e.dir]]);lastSel=e.dir}
    if(e.type==='gateClose'){const g=gates[e.dir];if(g.userData.close)g.userData.close(e.dur)}
    if(e.type==='bang'){shake=.4;burst(spot[e.dir],26,0xffc27a,5)}
    if(e.type==='reveal'){rv=e;rvT=0;rv.boom=false}
    if(e.type==='mindEnd'){flash=1;flashC='225,240,255';rv=null;gcall('reset')}
    if(e.type==='win'){flash=1;flashC='255,255,255'}}
  const cp=(c,k)=>V3(...c[k]);
  function render(v,dt){T+=dt;shake=Math.max(0,shake-dt);flash=Math.max(0,flash-dt*2.2);
    const inMind=v.phase==='choose'||v.phase==='close'||v.phase==='reveal'||v.phase==='ready'||(v.phase==='zoomIn'&&v.phaseT>=.5&&!pendingShatter);
    shownMind=inMind;if(inMind)drawMind(v,dt);else drawArena(v,dt);
    if(shake>0){cam.position.x+=(Math.random()-.5)*shake*.9;cam.position.y+=(Math.random()-.5)*shake*.9}
    R.render(inMind?N:A,cam);
    if(pendingShatter){takeShards();pendingShatter=false}
    fx.clearRect(0,0,W,H);
    if(shards){shards.t+=dt;const k=shards.t,al=1-k/.75;if(al<=0)shards=null;else{fx.globalAlpha=Math.min(1,al*1.6);for(const s of shards.L){const z=1+k*.9;fx.save();fx.translate(s.x+s.vx*k*k*2,s.y+s.vy*k*k*2+k*k*160);fx.rotate(s.r*k*k);fx.scale(z,z);fx.translate(-s.x,-s.y);fx.beginPath();for(const p of s.t)fx.lineTo(p[0],p[1]);fx.closePath();fx.save();fx.clip();fx.drawImage(shards.c,0,0);fx.restore();fx.strokeStyle='rgba(190,240,255,.85)';fx.lineWidth=1.5;fx.stroke();fx.restore()}fx.globalAlpha=1}}
    if(flash>0){fx.fillStyle=`rgba(${flashC},${Math.min(.85,flash)})`;fx.fillRect(0,0,W,H)}}
  function drawArena(v,dt){arena.userData.tick(T,dt);
    const px=wx(v.player.x),pz=wz(v.player.y);boss.position.x=wx(v.boss.x);
    v.sentinels.forEach((p,i)=>{const s=sents[i];if(!s)return;s.position.x=wx(p.x);s.position.z=wz(p.y);const c=Math.cos(p.face),n=Math.sin(p.face);s.rotation.y=Math.atan2(c,n);const vx=p.ax==='x'?p.v:0,vy=p.ax==='y'?p.v:0;s.userData.speed=v.phase==='battle'?Math.min(1,Math.abs(p.v)/150):0;s.userData.strafe=Math.max(-1,Math.min(1,(-vx*n+vy*c)/150))});
    const wins=v.phase==='win';if(wins){const k=Math.min(1,v.phaseT/1.6);boss.scale.setScalar(Math.max(.001,1.15*(1-k*k)));boss.rotation.z=k*9}else{boss.scale.setScalar(1.15);boss.rotation.z=0}
    
    pl.visible=v.phase!=='lose';pl.position.set(px,tall?0:.3,pz);const sp=Math.hypot(v.player.vx,v.player.vy);if(tall){if(sp>1)face=turn(face,Math.atan2(v.player.vx,v.player.vy),dt*16);pl.rotation.y=face;if(pl.userData.tick)pl.userData.tick(T,dt,{speed:v.phase==='battle'?sp/265:0,dash:v.player.dashT>0})}const inv=v.player.inv>0&&v.phase==='battle';shield.visible=inv&&(v.player.inv>.35||Math.sin(T*40)>0);shield.position.set(px,.32,pz);
    qh.copy(cam.quaternion);const n=Math.min(MAXB,v.bullets.length);for(let i=0;i<n;i++){const b=v.bullets[i],r=b.r/S*1.25;ps.set(wx(b.x),.02,wz(b.y));sc.set(r*1.1,1,r*1.1);shadow.setMatrixAt(i,mat.compose(ps,q0,sc));ps.y=b.kind===1||b.kind===2?BY+Math.max(0,-b.y)/150*2.6:BY+Math.max(0,1-b.age/.35)*.9;sc.set(r,r,r);bm.setMatrixAt(i,mat.compose(ps,q0,sc));bm.setColorAt(i,COL[b.kind]);sc.set(r*2.6,r*2.6,1);halo.setMatrixAt(i,mat.compose(ps,qh,sc));halo.setColorAt(i,COL[b.kind])}
    ps.set(px,.02,pz);sc.set(.26,1,.26);shadow.setMatrixAt(n,mat.compose(ps,q0,sc));shadow.count=n+1;shadow.instanceMatrix.needsUpdate=true;
    for(const m of[bm,halo]){m.count=n;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
    {const d=v.kit;kit.visible=!!d&&(d.life>2.2||Math.sin(T*16)>-.2);if(d){kit.position.set(wx(d.x),0,wz(d.y));const b=kit.userData.box;b.position.y=.55+Math.sin(T*3)*.08;b.rotation.y=Math.sin(T*1.5)*.6}}
    orbs.forEach((o,i)=>{const d=v.orbs[i];o.visible=!!d&&(d.life>2||Math.sin(T*18)>0);if(d){o.position.set(wx(d.x),.35+Math.sin(T*3)*.08,wz(d.y));o.rotation.y=T*2}});
    // 鏡頭：平常俯視；進讀心時往玩家衝，回來時拉遠
    const fit=Math.max(1,1.5/cam.aspect),P0=V3(px*.22,9.6*fit,12.6*fit+pz*.12),T0=V3(px*.22,.3,-1.3+pz*.12),P1=V3(px,1.5,pz+1.6),T1=V3(px,.4,pz);
    let k=0;if(v.phase==='zoomIn')k=Math.pow(Math.min(1,v.phaseT/.5),2.2);else if(v.phase==='zoomOut')k=1-ease(v.phaseT/v.phaseDur);
    cam.fov=lerp(50,64,k);cam.updateProjectionMatrix();cam.position.lerpVectors(P0,P1,k);cam.up.set(Math.sin(k*(v.phase==='zoomIn'?.6:0)),1,0);cam.lookAt(T0.lerp(T1,k))}
  function drawMind(v,dt){mind.userData.tick(T,dt);drawFix(dt);cam.up.set(0,1,0);
    const c=mind.userData.cam,fit=Math.max(1,1.35/cam.aspect);let k=1;if(v.phase==='zoomIn')k=ease((v.phaseT-.5)/(v.phaseDur-.5));
    const P=cp(c,'pos'),Tg=cp(c,'target');P.sub(Tg).multiplyScalar(fit).add(Tg);P.lerp(origin.clone().add(V3(0,.6,.8)),(1-k)*.85);Tg.lerp(origin,1-k);
    cam.fov=lerp(110,c.fov||50,k);cam.updateProjectionMatrix();cam.up.set(Math.sin((1-k)*1.6),Math.cos((1-k)*1.6),0);
    if(v.phase==='close'){const K=v.mind.cut,h=home[v.mind.sel],z=v.phaseT<K.back?ease(v.phaseT/(K.door+.1)):1-ease((v.phaseT-K.back)/(K.end-K.back));P.lerp(h.clone().add(V3(0,1.1,3.7*fit)),z);Tg.lerp(h,z)} // 關門特寫
    cam.position.copy(P);cam.lookAt(Tg);
    const go=v.phase==='close'||v.phase==='reveal';let left=dt*(go?30:15),moving=false;while(way.length&&left>0){const d=walk.distanceTo(way[0]);moving=true;if(d>.01)mface=Math.atan2(way[0].x-walk.x,way[0].z-walk.z);if(d<=left){walk.copy(way.shift());left-=d}else{walk.lerp(way[0],left/d);left=0}}
    const at=walk.clone();lasers.forEach(l=>l.visible=false);balls.forEach(b=>b.visible=false);ring.visible=false;blastGlow.forEach(b=>b.visible=false);mp.visible=true;gates.forEach((g,i)=>{g.position.copy(home[i])});
    const eye=mboss.position.clone();eye.addScaledVector(V3(0,0,0).copy(origin).sub(eye).normalize(),mboss.scale.x*1.02);
    if(rv){rvT+=dt;
      const tg=rv.timeout?[origin]:rv.shots.map(s=>home[s]);const o=rvT<.14?0:rvT<.22?(rvT-.14)/.08:Math.max(0,1-(rvT-.4)/.25);
      tg.forEach((p,i)=>{setBeam(lasers[i],eye,p,Math.min(1,o));blastGlow[i].visible=o>0;blastGlow[i].position.copy(p);blastGlow[i].material.opacity=Math.max(0,o)});
      if(!rv.boom&&rvT>=.18){rv.boom=true;shake=rv.hit?.55:.25;if(rv.hit){flash=.45;flashC='255,50,90'}
        tg.forEach((p,i)=>{burst(p,45,rv.hit?0xff5f7a:0xb9c4da,9);const g=!rv.timeout&&gates[rv.shots[i]];if(g&&g.userData.blast)g.userData.blast()})}
      if(!rv.timeout&&rvT>.18&&rvT<.6)rv.shots.forEach(s=>{const g=gates[s];if(g&&!g.userData.blast){g.position.x+=(Math.random()-.5)*.3;g.position.y+=(Math.random()-.5)*.3}});
      if(rv.hit&&rvT>.18)mp.visible=Math.sin(rvT*45)>0;
      // 反擊：等魔王的雷射完全消失後，能量球從玩家手上聚集、飛向巨眼
      if(!rv.hit&&rvT>.62){const from=at.clone().add(V3(0,.75,.1)),f=(rvT-.78)/.45;
        balls.forEach((b,i)=>{const u=f-i*.045;b.visible=f<1&&(i===0||u>0);if(!b.visible)return;const q=Math.max(0,u);b.position.lerpVectors(from,eye,q*q*.6+q*.4);b.position.y+=Math.sin(Math.PI*q)*1.6;b.scale.setScalar((i?1.7-i*.14:2.6)*(f<0?Math.max(.15,1+f/.36):1))});
        if(f>=1&&!rv.cb){rv.cb=true;shake=.45;flash=.3;flashC='124,244,255';burst(eye,60,0x7cf4ff,10);if(mboss.userData.hurt)mboss.userData.hurt()}
        ring.visible=f>=1&&f<1.9;if(ring.visible){ring.position.copy(eye);ring.quaternion.copy(cam.quaternion);ring.scale.setScalar(1+(f-1)*5);ring.material.opacity=1-(f-1)/.9}}}
    mp.position.copy(at);if(tall){mp.rotation.y=turn(mp.rotation.y,moving?mface:0,dt*18);if(mp.userData.tick)mp.userData.tick(T,dt,{speed:moving?1:0,dash:false})}else mp.scale.setScalar(1.5*(1+Math.sin(T*5)*.05));
    for(let i=0;i<PN;i++){const p=pv[i];if(p.life>0){p.life-=dt;pp[i*3]+=p.v.x*dt;pp[i*3+1]+=p.v.y*dt;pp[i*3+2]+=p.v.z*dt;p.v.y-=6*dt;if(p.life<=0)pp[i*3]=999}}pg.attributes.position.needsUpdate=true;pg.attributes.color.needsUpdate=true}
  // 選項在畫面上的位置（放按鍵提示、判斷滑鼠點擊）
  function gateScreen(){return home.concat([origin]).map(o=>{const p=o.clone().project(cam);return[(p.x+1)/2*W,(1-p.y)/2*H]})}
  // 角色頭頂在畫面上的位置（放血條）
  function head(){const o=shownMind?mp:pl,p=o.position.clone().add(V3(0,(tall||.4)*(shownMind?1.15:1)+(shownMind?.12:.3),0)).project(cam);return[(p.x+1)/2*W,(1-p.y)/2*H]}
  function warm(v){drawMind(Object.assign({},v,{phase:'choose'}),0);R.compile(N,cam);R.render(N,cam);drawArena(v,0);R.compile(A,cam);R.render(A,cam)} // 先編譯好材質，第一次轉場才不會卡
  return{lower,head,gates,info:R.info,sents,render,onEvent,resize,gateScreen,warm,reset(){rv=null;shards=null;flash=0;shake=0}}}
return{create}})();
