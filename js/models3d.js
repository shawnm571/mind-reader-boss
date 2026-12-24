// 讀心哨兵 3D 模型（需要先載入 three.js r147，全域 THREE）
// 用法：MindModels.makeBoss()、makeSentinel()、makePlayer()、makeBullet(pred)、makeArena()、makeGate()（鐵籠）、makeLaser(from,to)、makeMindSpace()
// 每個模型的 userData.tick(t, dt) 負責動畫；場景另有 userData.cam（建議相機位置）與 userData.fog
// makeArena({demo:false}) / makeMindSpace({demo:false})：不建立示範用的玩家、子彈、血條；userData 內有 boss、sentinels/gates、player
// 介面約定（遊戲依賴）：戰場 14×10.5、中心在原點；讀心空間地面是 XZ 平面，座標請讀 userData（gates 上下左右、playerStart、gateCenter、cam）；魔王 name='boss'、哨兵 name='sentinel'
(function(){
'use strict';
/* ================= 共用工具 ================= */
const TAU=Math.PI*2;
function glowTexture(inner,outer){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
  const gr=x.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,inner);gr.addColorStop(.35,outer);gr.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gr;x.fillRect(0,0,128,128);
  const t=new THREE.CanvasTexture(c);return t}
function glow(color,size,opacity=1){const m=new THREE.SpriteMaterial({map:glowTexture('rgba(255,255,255,1)',color),blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity});
  const s=new THREE.Sprite(m);s.scale.set(size,size,1);return s}
const std=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.45,metalness:.3,...o});
const emis=(color,k=1.5)=>new THREE.MeshStandardMaterial({color:0x111111,emissive:color,emissiveIntensity:k,roughness:.4});

/* ================= 魔王：讀心之眼 ================= */
function makeBoss(){
  const g=new THREE.Group();g.name='boss';
  // 眼球（白底＋血絲用頂點顏色）
  const ballG=new THREE.SphereGeometry(1,64,48),col=[],v=new THREE.Vector3();
  for(let i=0;i<ballG.attributes.position.count;i++){v.fromBufferAttribute(ballG.attributes.position,i);
    const front=Math.max(0,v.z),vein=Math.max(0,Math.sin(v.x*23+v.y*7)*Math.sin(v.y*19-v.x*5))**8*(1-front);
    col.push(.93-vein*.2,.9-vein*.75,.95-vein*.7)}
  ballG.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  const ball=new THREE.Mesh(ballG,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.25,metalness:0,emissive:0x221133,emissiveIntensity:.4}));g.add(ball);
  // 虹膜：球冠，依照離中心的角度上色（外圈紫→粉→中心青色光環）
  const eye=new THREE.Group();g.add(eye);g.userData.eye=eye;
  const irisG=new THREE.SphereGeometry(1.004,64,24,0,TAU,0,.62);irisG.rotateX(Math.PI/2);const ic=[];
  for(let i=0;i<irisG.attributes.position.count;i++){v.fromBufferAttribute(irisG.attributes.position,i);const a=Math.acos(Math.min(1,v.z))/.62,ring=.5+.5*Math.sin(Math.atan2(v.y,v.x)*28)*.4;
    const c=a<.35?new THREE.Color(0x7cf4ff).lerp(new THREE.Color(0xff5fd2),a/.35):a<.9?new THREE.Color(0xff5fd2).lerp(new THREE.Color(0x5a1aa8),(a-.35)/.55):new THREE.Color(0x1a0630);
    c.multiplyScalar(.75+ring*.5);ic.push(c.r,c.g,c.b)}
  irisG.setAttribute('color',new THREE.Float32BufferAttribute(ic,3));
  eye.add(new THREE.Mesh(irisG,new THREE.MeshBasicMaterial({vertexColors:true})));
  const pupil=new THREE.Mesh(new THREE.SphereGeometry(1,32,16),new THREE.MeshBasicMaterial({color:0x020005}));pupil.scale.set(.09,.36,.05);pupil.position.z=.985;eye.add(pupil);
  const hl=new THREE.Mesh(new THREE.SphereGeometry(.07,16,8),new THREE.MeshBasicMaterial({color:0xffffff}));hl.position.set(-.22,.25,.97);g.add(hl);
  // 眼皮：上下兩片外殼，邊緣長尖刺
  const lidMat=std(0x2a1248,{metalness:.7,roughness:.35});
  const lids=[];for(const s of[1,-1]){const lid=new THREE.Mesh(new THREE.SphereGeometry(1.1,48,24,0,TAU,0,1.05),lidMat);lid.rotation.x=s>0?-.35:Math.PI+.35;lid.userData.base=lid.rotation.x;lid.userData.s=s;g.add(lid);lids.push(lid);
    for(let k=0;k<9;k++){const ph=Math.PI/2+(k-4)*.24,th=1.05,dir=new THREE.Vector3(Math.sin(th)*Math.cos(ph),Math.cos(th),Math.sin(th)*Math.sin(ph));
      const sp=new THREE.Mesh(new THREE.ConeGeometry(.05,.32,6),std(0xb06cff,{metalness:.6,emissive:0x5a1aa8,emissiveIntensity:.6}));
      sp.position.copy(dir).multiplyScalar(1.12);sp.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(dir.x,dir.y*.3-.6,dir.z).normalize());lid.add(sp)}}
  // 背後放射狀的骨刺
  for(let k=0;k<12;k++){const a=k/12*TAU,sp=new THREE.Mesh(new THREE.ConeGeometry(.12,1.6,5),std(0x1c0b33,{metalness:.8,emissive:0x3b0f6e,emissiveIntensity:.5}));
    const d=new THREE.Vector3(Math.cos(a),Math.sin(a),-.75).normalize();sp.position.copy(d.clone().multiplyScalar(1.5));sp.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d);g.add(sp)}
  // 兩道旋轉符文環
  const rings=[];for(const [r,c,tilt] of[[1.75,0xff5fd2,.5],[2.05,0x7cf4ff,-.35]]){const ring=new THREE.Group();ring.rotation.x=Math.PI/2+tilt;ring.rotation.y=tilt*.6;
    ring.add(new THREE.Mesh(new THREE.TorusGeometry(r,.035,8,128),emis(c,.9)));
    for(let k=0;k<10;k++){const a=k/10*TAU,gem=new THREE.Mesh(new THREE.OctahedronGeometry(.09),emis(c,1.1));gem.position.set(Math.cos(a)*r,Math.sin(a)*r,0);gem.scale.set(1,1,2.2);ring.add(gem)}
    g.add(ring);rings.push(ring)}
  g.userData.rings=rings;
  // 環繞的水晶碎片
  const shards=new THREE.Group();for(let k=0;k<9;k++){const s=new THREE.Mesh(new THREE.OctahedronGeometry(.16),std(0x9b5cff,{emissive:0x6a2bd8,emissiveIntensity:1.2,metalness:.2,roughness:.1,transparent:true,opacity:.9}));
    s.scale.set(.6,1.8,.6);s.userData={a:k/9*TAU,r:2.6+Math.random()*.4,y:(Math.random()-.5)*1.6,sp:.3+Math.random()*.3};shards.add(s)}
  g.add(shards);g.userData.shards=shards;
  const aura=glow('rgba(255,95,210,.45)',7,.55);aura.position.z=-.6;g.add(aura);
  const pl=new THREE.PointLight(0xff5fd2,1.4,9);pl.position.set(0,0,1.8);g.add(pl);
  // 蓄力球（在瞳孔前方）與受傷狀態
  const orb=glow('rgba(255,95,210,.95)',1,0);orb.position.z=1.35;g.add(orb);
  const orbCore=new THREE.Mesh(new THREE.SphereGeometry(.12,16,12),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0}));orbCore.position.z=1.35;g.add(orbCore);
  const CP=60,cpPos=new Float32Array(CP*3),cpDir=[];for(let i=0;i<CP;i++){const d=new THREE.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize();cpDir.push(d)}
  const cpG=new THREE.BufferGeometry();cpG.setAttribute('position',new THREE.BufferAttribute(cpPos,3));
  const cpts=new THREE.Points(cpG,new THREE.PointsMaterial({size:.12,color:0xff8be0,map:glowTexture('rgba(255,255,255,1)','rgba(255,95,210,.6)'),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));g.add(cpts);
  const bst={chargeT:-1,chargeDur:1,releaseT:-1,hurtT:-1,baseZ:null};
  g.userData.charge=(sec=1)=>{bst.chargeT=0;bst.chargeDur=Math.max(.05,sec);bst.releaseT=-1};
  g.userData.hurt=()=>{bst.hurtT=0;if(bst.baseZ==null)bst.baseZ=g.position.z};
  const ballMat=ball.material;
  g.userData.tick=(t,dt=.016)=>{ // 視線隨機飄移（和 AI 預測完全無關）
    // 蓄力：粒子往瞳孔前方聚集，光球越來越大，時間到就閃一下釋放
    if(bst.chargeT>=0){bst.chargeT+=dt;const k=Math.min(1,bst.chargeT/bst.chargeDur);
      orb.material.opacity=.3+.7*k;orb.scale.setScalar(.4+1.6*k+Math.sin(t*40)*.08*k);orbCore.material.opacity=k;orbCore.scale.setScalar(.5+k);
      for(let i=0;i<CP;i++){const r=(1-((bst.chargeT*1.8+i/CP)%1))*1.6;cpPos[i*3]=cpDir[i].x*r;cpPos[i*3+1]=cpDir[i].y*r;cpPos[i*3+2]=1.35+cpDir[i].z*r}cpG.attributes.position.needsUpdate=true;cpts.material.opacity=.9;
      if(k>=1){bst.chargeT=-1;bst.releaseT=0}}
    else if(bst.releaseT>=0){bst.releaseT+=dt;const k=bst.releaseT/.35;orb.material.opacity=Math.max(0,1-k);orb.scale.setScalar(2+k*3);orbCore.material.opacity=Math.max(0,1-k*2);cpts.material.opacity=0;if(k>=1)bst.releaseT=-1}
    else{orb.material.opacity=0;orbCore.material.opacity=0;cpts.material.opacity=0}
    // 受傷：往後震、閃白、瞇眼，約 0.5 秒恢復
    let squint=0;if(bst.hurtT>=0){bst.hurtT+=dt;const k=bst.hurtT/.5,e=Math.max(0,1-k);squint=Math.sin(Math.min(1,k)*Math.PI)*.9;
      g.position.z=bst.baseZ-.5*Math.sin(Math.min(1,k*2.5)*Math.PI)*e+(Math.random()-.5)*.08*e;ballMat.emissive.setRGB(.13+e*1.2,.07+e*1.1,.2+e*1.1);
      if(k>=1){bst.hurtT=-1;g.position.z=bst.baseZ;bst.baseZ=null;ballMat.emissive.setHex(0x221133)}}
    lids.forEach(l=>{l.rotation.x=l.userData.base+l.userData.s*squint*.55});
    eye.rotation.y=Math.sin(t*.7)*.22+Math.sin(t*1.9)*.06;eye.rotation.x=Math.sin(t*.53+1)*.16;
    hl.position.x=-.22+eye.rotation.y*.2;
    rings[0].rotation.z=t*.4;rings[1].rotation.z=-t*.28;
    shards.children.forEach(s=>{const u=s.userData,a=u.a+t*u.sp;s.position.set(Math.cos(a)*u.r,u.y+Math.sin(t+u.a)*.2,Math.sin(a)*u.r*.6-.3);s.rotation.y=t*2+u.a});
    g.position.y=(g.userData.baseY||0)+Math.sin(t*1.3)*.08};
  return g}

/* ================= 角色共用 ================= */
function makeShadow(r,opacity=.55){ // 便宜的圓形影子（不用即時陰影，筆電也跑得動）
  if(!makeShadow.tex){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),gr=x.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(0,0,0,1)');gr.addColorStop(.6,'rgba(0,0,0,.6)');gr.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gr;x.fillRect(0,0,64,64);makeShadow.tex=new THREE.CanvasTexture(c)}
  const m=new THREE.Mesh(new THREE.PlaneGeometry(r*2,r*2),new THREE.MeshBasicMaterial({map:makeShadow.tex,transparent:true,opacity,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.y=.012;m.renderOrder=1;return m}
function limb(len,r0,r1,mat){const g=new THREE.Group(),m=new THREE.Mesh(new THREE.CylinderGeometry(r0,r1,len,10),mat);m.position.y=-len/2;g.add(m);return g} // 樞紐在上端
function box(w,h,d,mat,x=0,y=0,z=0){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);return m}

/* ================= 小兵：原創科幻步兵 =================
   腳底 y=0、正面朝 +Z、總高約 1.25。深灰裝甲＋橘色識別燈，單眼橫條護目鏡，背上有能量背包。
   userData.fire() 開火（後座力＋槍口火光），userData.muzzle 是槍口位置（Object3D），userData.tick(t,dt) */
function makeSentinel(){
  const g=new THREE.Group();g.name='sentinel';
  const armor=new THREE.MeshStandardMaterial({color:0x3a404c,metalness:.75,roughness:.35});
  const armorL=new THREE.MeshStandardMaterial({color:0x5d6574,metalness:.7,roughness:.3});
  const under=new THREE.MeshStandardMaterial({color:0x15171d,metalness:.3,roughness:.8});
  const accent=new THREE.MeshStandardMaterial({color:0x221100,emissive:0xff7a1a,emissiveIntensity:1.6,roughness:.4});
  const gunM=new THREE.MeshStandardMaterial({color:0x1d2027,metalness:.85,roughness:.3});
  const body=new THREE.Group();g.add(body);
  // 腿
  const legs=[];for(const s of[-1,1]){const hip=new THREE.Group();hip.position.set(s*.085,.56,0);body.add(hip);
    const thigh=limb(.26,.055,.048,under);hip.add(thigh);thigh.add(box(.11,.15,.12,armor,0,-.1,.015));
    const knee=new THREE.Group();knee.position.y=-.26;hip.add(knee);knee.add(box(.08,.07,.06,accent,0,0,.06));
    const shin=limb(.25,.048,.042,under);knee.add(shin);shin.add(box(.1,.17,.11,armorL,0,-.12,.02));
    const boot=box(.11,.08,.19,armor,0,-.27,.035);knee.add(boot);legs.push({hip,knee})}
  // 骨盆與腰帶
  body.add(box(.24,.1,.15,under,0,.6,0));body.add(box(.26,.04,.16,armor,0,.64,0));body.add(box(.05,.035,.02,accent,0,.64,.085));
  // 軀幹：胸甲＋腹甲＋背包
  const torso=new THREE.Group();torso.position.y=.66;body.add(torso);
  torso.add(box(.28,.3,.17,under,0,.16,0));
  const chest=new THREE.Mesh(new THREE.CylinderGeometry(.16,.13,.22,6,1),armorL);chest.scale.set(1,1,.62);chest.position.set(0,.22,.02);chest.rotation.y=Math.PI/6;torso.add(chest);
  torso.add(box(.2,.09,.04,armor,0,.06,.085));torso.add(box(.12,.025,.02,accent,0,.25,.115));
  const pack=box(.22,.26,.1,armor,0,.18,-.13);torso.add(pack);pack.add(box(.03,.18,.03,accent,-.07,0,-.055));pack.add(box(.03,.18,.03,accent,.07,0,-.055));
  const ant=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,.25,4),gunM);ant.position.set(.08,.4,-.15);torso.add(ant);
  // 肩甲
  for(const s of[-1,1]){const sh=new THREE.Mesh(new THREE.SphereGeometry(.085,12,8,0,TAU,0,Math.PI/2),armorL);sh.scale.set(1.15,.9,1);sh.position.set(s*.19,.31,0);sh.rotation.z=-s*.35;torso.add(sh);
    sh.add(box(.1,.018,.02,accent,0,.03,.07))}
  // 頭盔：圓頂＋前傾面甲＋橫條護目鏡＋頭冠鰭
  const head=new THREE.Group();head.position.y=.42;torso.add(head);
  const dome=new THREE.Mesh(new THREE.SphereGeometry(.12,20,14),armor);dome.scale.set(.95,1,1.05);dome.position.y=.1;head.add(dome);
  const face=new THREE.Mesh(new THREE.CylinderGeometry(.1,.075,.13,6),armorL);face.position.set(0,.04,.04);face.rotation.y=Math.PI/6;face.scale.set(1,1,.9);head.add(face);
  const visor=new THREE.Mesh(new THREE.TorusGeometry(.112,.022,6,24,1.9),accent);visor.rotation.set(0,0,0);visor.position.set(0,.11,0);visor.rotation.x=Math.PI/2;visor.rotation.z=Math.PI/2-.95;head.add(visor);
  const fin=box(.022,.06,.17,armor,0,.215,-.01);head.add(fin);
  for(const s of[-1,1]){const ear=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.03,10),armorL);ear.rotation.z=Math.PI/2;ear.position.set(s*.12,.09,0);head.add(ear)}
  const grill=box(.07,.035,.03,under,0,-.005,.1);head.add(grill);
  // 手臂與步槍（雙手握槍、槍口朝 +Z）
  const gun=new THREE.Group();gun.position.set(.02,.17,.2);torso.add(gun);
  gun.add(box(.055,.075,.36,gunM,0,0,.04));gun.add(box(.04,.05,.14,armor,0,-.005,-.17));gun.add(box(.035,.09,.05,gunM,0,-.07,-.02));
  gun.add(box(.03,.03,.1,gunM,0,.06,.05));gun.add(box(.012,.012,.05,accent,0,.06,.11));
  const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.016,.02,.16,8),gunM);barrel.rotation.x=Math.PI/2;barrel.position.z=.3;gun.add(barrel);
  gun.add(box(.06,.02,.08,accent,0,-.04,.14));
  const muzzle=new THREE.Object3D();muzzle.position.z=.39;gun.add(muzzle);
  const flash=glow('rgba(255,170,60,.9)',.45,0);flash.position.z=.4;gun.add(flash);
  const arms=[];for(const s of[-1,1]){const sho=new THREE.Group();sho.position.set(s*.19,.28,0);torso.add(sho);
    const up=limb(.2,.042,.038,under);sho.add(up);up.add(box(.075,.12,.08,armor,0,-.08,0));
    const el=new THREE.Group();el.position.y=-.2;sho.add(el);const lo=limb(.19,.038,.034,under);el.add(lo);lo.add(box(.07,.11,.075,armorL,0,-.1,0));
    const hand=box(.05,.05,.05,under,0,-.2,0);el.add(hand);
    // 姿勢：右手握槍托、左手扶槍管
    if(s>0){sho.rotation.set(-.75,0,.18);el.rotation.set(-.95,0,0)}else{sho.rotation.set(-1.05,0,-.35);el.rotation.set(-.55,.0,.55)}
    arms.push({sho,el})}
  g.add(makeShadow(.32));
  const charge=glow('rgba(255,140,40,.9)',.3,0);charge.position.z=.4;gun.add(charge);
  const st={recoil:0,flash:0,aimT:-1,aimDur:.5,aimK:0,ph:0,sp:0,sf:0};
  g.userData.muzzle=muzzle;g.userData.height=1.25;g.userData.speed=0;g.userData.strafe=0;
  g.userData.aim=(sec=.5)=>{st.aimT=0;st.aimDur=Math.max(.05,sec)}; // 舉槍＋槍口蓄力（不畫瞄準線）
  g.userData.fire=()=>{st.recoil=1;st.flash=1;st.aimT=-1;st.aimK=0};
  g.userData.tick=(t,dt=.016)=>{st.recoil=Math.max(0,st.recoil-dt*7);st.flash=Math.max(0,st.flash-dt*12);
    // 走路／側移：speed 0~1、strafe -1~1（正值往自己的右手邊）
    const tsp=Math.min(1,Math.max(0,g.userData.speed||0)),tsf=Math.max(-1,Math.min(1,g.userData.strafe||0));st.sp+=(tsp-st.sp)*Math.min(1,dt*10);st.sf+=(tsf-st.sf)*Math.min(1,dt*10);
    st.ph+=dt*(3+9*st.sp);const sw=Math.sin(st.ph)*st.sp,side=Math.abs(st.sf);
    legs.forEach((L,i)=>{const s2=i?-1:1;L.hip.rotation.x=sw*s2*.7*(1-side*.7);L.hip.rotation.z=-sw*s2*.35*side;L.knee.rotation.x=Math.max(0,s2*Math.sin(st.ph))*.9*st.sp});
    body.position.y=Math.abs(Math.sin(st.ph))*.025*st.sp;body.rotation.z=-st.sf*.06*st.sp;
    if(st.aimT>=0){st.aimT+=dt;st.aimK=Math.min(1,st.aimT/st.aimDur)}
    charge.material.opacity=st.aimK*(.6+.4*Math.sin(t*30));charge.scale.setScalar(.15+st.aimK*.35);
    gun.position.y=.17+st.aimK*.04;
    gun.position.z=.2-st.recoil*.06;torso.rotation.x=-st.recoil*.08;flash.material.opacity=st.flash;flash.scale.setScalar(.35+st.flash*.3);
    torso.position.y=.66+Math.sin(t*2.2)*.006;head.rotation.y=st.aimK>0?0:Math.sin(t*.7)*.18;
    visor.material.emissiveIntensity=1.4+Math.sin(t*4)*.3};
  return g}

/* ================= 玩家：輕裝跑者 =================
   腳底 y=0、正面朝 +Z、總高 0.9（userData.height）。白色流線裝甲＋青色能量核心與護目鏡。
   userData.tick(t,dt,{speed,dash})：speed 0~1 控制跑步擺動與前傾，dash=true 時拉出殘影 */
function makePlayer(){
  const g=new THREE.Group();g.name='player';
  const suit=new THREE.MeshStandardMaterial({color:0xe9eef6,metalness:.35,roughness:.3});
  const dark=new THREE.MeshStandardMaterial({color:0x1b2233,metalness:.4,roughness:.55});
  const neon=new THREE.MeshStandardMaterial({color:0x063040,emissive:0x5ff0ff,emissiveIntensity:2,roughness:.3});
  const body=new THREE.Group();g.add(body);
  const legs=[];for(const s of[-1,1]){const hip=new THREE.Group();hip.position.set(s*.065,.42,0);body.add(hip);
    const th=limb(.2,.045,.04,dark);hip.add(th);th.add(box(.085,.12,.09,suit,0,-.09,.01));
    const kn=new THREE.Group();kn.position.y=-.2;hip.add(kn);const sh=limb(.19,.04,.033,dark);kn.add(sh);sh.add(box(.075,.13,.085,suit,0,-.09,.01));
    kn.add(box(.08,.055,.15,suit,0,-.205,.03));kn.add(box(.082,.012,.02,neon,0,-.18,.1));legs.push({hip,kn})}
  const torso=new THREE.Group();torso.position.y=.44;body.add(torso);
  const tor=new THREE.Mesh(new THREE.CylinderGeometry(.11,.085,.25,10),suit);tor.position.y=.13;tor.scale.z=.75;torso.add(tor);
  const core=new THREE.Mesh(new THREE.SphereGeometry(.035,14,10),neon);core.position.set(0,.17,.075);torso.add(core);
  const coreRing=new THREE.Mesh(new THREE.TorusGeometry(.05,.01,6,20),dark);coreRing.position.copy(core.position);torso.add(coreRing);
  torso.add(box(.17,.04,.13,dark,0,.01,0));
  for(const s of[-1,1])torso.add(box(.01,.2,.01,neon,s*.06,.13,.075));
  // 背後的推進翼
  for(const s of[-1,1]){const w=box(.02,.16,.1,suit,s*.07,.16,-.09);w.rotation.z=s*.35;torso.add(w);w.add(box(.022,.12,.012,neon,0,0,-.05))}
  // 頭盔
  const head=new THREE.Group();head.position.y=.31;torso.add(head);
  const helm=new THREE.Mesh(new THREE.SphereGeometry(.095,20,16),suit);helm.scale.set(.95,1.05,1.05);helm.position.y=.07;head.add(helm);
  const visor=new THREE.Mesh(new THREE.SphereGeometry(.097,20,10,-Math.PI*.38+Math.PI/2,Math.PI*.76,Math.PI*.36,Math.PI*.24),neon);visor.scale.set(.96,1.06,1.07);visor.position.y=.07;head.add(visor);
  const crest=box(.016,.03,.12,neon,0,.17,-.01);head.add(crest);
  head.add(new THREE.Mesh(new THREE.CylinderGeometry(.04,.05,.05,10),dark));
  const arms=[];for(const s of[-1,1]){const sho=new THREE.Group();sho.position.set(s*.135,.22,0);torso.add(sho);
    sho.add(new THREE.Mesh(new THREE.SphereGeometry(.045,10,8),suit));const up=limb(.16,.034,.03,dark);sho.add(up);up.add(box(.06,.09,.06,suit,0,-.07,0));
    const el=new THREE.Group();el.position.y=-.16;sho.add(el);const lo=limb(.15,.03,.026,dark);el.add(lo);lo.add(box(.055,.08,.06,suit,0,-.08,0));el.add(box(.04,.04,.04,neon,0,-.16,0));
    sho.rotation.z=s*.12;arms.push({sho,el,s})}
  const halo=glow('rgba(95,240,255,.55)',.9,.6);halo.position.y=.55;g.add(halo);
  const ring=new THREE.Mesh(new THREE.RingGeometry(.26,.31,40),new THREE.MeshBasicMaterial({color:0x5ff0ff,transparent:true,opacity:.75,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.015;g.add(ring);
  g.add(makeShadow(.28,.6));
  const light=new THREE.PointLight(0x5ff0ff,.7,3);light.position.set(0,.6,.3);g.add(light);
  const ghosts=[];for(let i=0;i<3;i++){const gh=new THREE.Mesh(new THREE.CapsuleGeometry?new THREE.CapsuleGeometry(.11,.5,4,8):new THREE.CylinderGeometry(.11,.11,.7,8),new THREE.MeshBasicMaterial({color:0x5ff0ff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));gh.position.y=.45;g.add(gh);ghosts.push(gh)}
  let ph=0,sp=0;g.userData.height=.9;
  g.userData.tick=(t,dt=.016,o={})=>{const target=Math.min(1,o.speed||0);sp+=(target-sp)*Math.min(1,dt*10);ph+=dt*(4+10*sp);
    const sw=Math.sin(ph)*.75*sp;legs[0].hip.rotation.x=sw;legs[1].hip.rotation.x=-sw;legs[0].kn.rotation.x=Math.max(0,-Math.sin(ph))*1.1*sp;legs[1].kn.rotation.x=Math.max(0,Math.sin(ph))*1.1*sp;
    arms.forEach(a=>{a.sho.rotation.x=-a.s*sw*.9-.1;a.el.rotation.x=-.5-.6*sp});
    body.rotation.x=sp*.22+(o.dash?.25:0);body.position.y=Math.abs(Math.sin(ph))*.03*sp+Math.sin(t*2)*.004*(1-sp);
    core.material.emissiveIntensity=1.8+Math.sin(t*5)*.4;ring.material.opacity=.55+Math.sin(t*3)*.2;
    ghosts.forEach((gh,i)=>{gh.material.opacity=o.dash?.28-i*.08:Math.max(0,gh.material.opacity-dt*3);gh.position.z=-(i+1)*.22})};
  return g}
function makeBullet(pred){const g=new THREE.Group();g.add(new THREE.Mesh(new THREE.SphereGeometry(.09,12,8),new THREE.MeshBasicMaterial({color:pred?0xff5fd2:0xf4f7ff})));
  g.add(glow(pred?'rgba(255,95,210,.6)':'rgba(220,230,255,.5)',.6,.9));return g}

/* ================= 場景一：平常的戰場 ================= */
function makeArena(opts={}){const demo=opts.demo!==false;
  /* 立體戰場：可移動地面是 14×10.5、y=0 的平面，中心在原點，場內沒有任何擋路的物體。
     四周是高 0.5 的金屬走道，小兵站在走道上（面向場中央）。地板有厚度和側面，四角是能量塔。
     userData：boss、sentinels（順序同舊版）、player（demo:false 時為 null）、size=[14,10.5]、walkY=0.5、bulletY=0.45、cam */
  const g=new THREE.Group();g.name='arena';const AW=14,AH=10.5,WALK=.5,WW=1.3;
  const metal=new THREE.MeshStandardMaterial({color:0x1a2236,metalness:.7,roughness:.45});
  const metalD=new THREE.MeshStandardMaterial({color:0x0d121e,metalness:.6,roughness:.6});
  // 地板：有厚度的金屬平台，上面是格線
  const floor=new THREE.Mesh(new THREE.BoxGeometry(AW,1.2,AH),new THREE.MeshStandardMaterial({color:0x111a2e,metalness:.55,roughness:.5}));floor.position.y=-.6;g.add(floor);
  const pts=[];for(let x=-AW/2;x<=AW/2+.01;x+=.7){pts.push(x,.004,-AH/2,x,.004,AH/2)}for(let z=-AH/2;z<=AH/2+.01;z+=.7){pts.push(-AW/2,.004,z,AW/2,.004,z)}
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:0x22396a})));
  const center=new THREE.Mesh(new THREE.RingGeometry(1.4,1.48,64),new THREE.MeshBasicMaterial({color:0x2a5dff,transparent:true,opacity:.45,side:THREE.DoubleSide}));center.rotation.x=-Math.PI/2;center.position.y=.006;g.add(center);
  // 場地邊緣的發光線
  for(const [w,d,x,z] of[[AW,.06,0,-AH/2],[AW,.06,0,AH/2],[.06,AH,-AW/2,0],[.06,AH,AW/2,0]]){const e=new THREE.Mesh(new THREE.BoxGeometry(w,.03,d),emis(0x3a7dff,1.6));e.position.set(x,.015,z);g.add(e)}
  // 四周的走道（比地面高 0.5），內側牆面有發光條紋
  const walks=[[AW+2*WW,WW,0,-AH/2-WW/2],[AW+2*WW,WW,0,AH/2+WW/2],[WW,AH,-AW/2-WW/2,0],[WW,AH,AW/2+WW/2,0]];
  for(const [w,d,x,z] of walks){const wk=new THREE.Mesh(new THREE.BoxGeometry(w,WALK+1.2,d),metal);wk.position.set(x,(WALK-1.2)/2,z);g.add(wk);
    const top=new THREE.Mesh(new THREE.BoxGeometry(w-.06,.03,d-.06),metalD);top.position.set(x,WALK+.015,z);g.add(top);
    // 走道上的軌道
    const rail=new THREE.Mesh(new THREE.BoxGeometry(w>d?w-.4:.12,.05,w>d?.12:d-.4),emis(0x2a6dff,1.3));rail.position.set(x,WALK+.04,z);g.add(rail)}
  for(const [x,z,w,d] of[[0,-AH/2-.005,AW,.01],[0,AH/2+.005,AW,.01],[-AW/2-.005,0,.01,AH],[AW/2+.005,0,.01,AH]]){const s=new THREE.Mesh(new THREE.BoxGeometry(w||.01,.06,d||.01),emis(0x7cf4ff,1.2));s.position.set(x,WALK*.55,z);g.add(s)}
  // 四角的能量塔
  for(const sx of[-1,1])for(const sz of[-1,1]){const px=sx*(AW/2+WW/2),pz=sz*(AH/2+WW/2);
    const base=new THREE.Mesh(new THREE.BoxGeometry(1.1,.5,1.1),metal);base.position.set(px,WALK+.25,pz);g.add(base);
    const p=new THREE.Mesh(new THREE.CylinderGeometry(.22,.32,1.8,6),new THREE.MeshStandardMaterial({color:0x1a2340,metalness:.8,roughness:.35,emissive:0x1b3c99,emissiveIntensity:.6}));p.position.set(px,WALK+1.4,pz);g.add(p);
    const c=new THREE.Mesh(new THREE.OctahedronGeometry(.24),emis(0x7cf4ff,2));c.position.set(px,WALK+2.6,pz);c.userData.spin=true;g.add(c);const gl=glow('rgba(124,244,255,.5)',1.4,.7);gl.position.copy(c.position);g.add(gl)}
  // 下方的支撐與深淵裡的光
  const under=new THREE.Mesh(new THREE.CylinderGeometry(6,3,5,8),metalD);under.position.y=-3.7;g.add(under);
  const abyss=glow('rgba(60,90,255,.25)',30,.35);abyss.position.y=-6;g.add(abyss);
  // 小兵站在走道上，面向場中央（順序：北、南、西、東，和舊版相同）
  const sents=[];for(const [x,z] of[[-3,-AH/2-WW/2],[2.5,AH/2+WW/2],[-AW/2-WW/2,1],[AW/2+WW/2,-1.5]]){const s=makeSentinel();s.position.set(x,WALK,z);s.lookAt(0,WALK,0);g.add(s);sents.push(s)}
  // 魔王浮在北邊上空
  const boss=makeBoss();boss.scale.setScalar(1.25);boss.userData.baseY=3.6;boss.position.set(0,3.6,-AH/2-3.2);boss.rotation.x=.3;g.add(boss);
  let pl=null;const bullets=[];if(demo){pl=makePlayer();pl.position.set(.6,0,1);g.add(pl);
    for(let k=0;k<9;k++){const b=makeBullet(k%3===0);const bs=makeShadow(.12,.5);bs.position.y=-.44;b.add(bs);const a=Math.random()*TAU,r=1.5+Math.random()*4;b.position.set(Math.cos(a)*r,.45,Math.sin(a)*r*.7);b.userData.v=new THREE.Vector3(-Math.cos(a),0,-Math.sin(a)).multiplyScalar(.8);g.add(b);bullets.push(b)}}
  g.add(new THREE.HemisphereLight(0x6680cc,0x0a0c18,.5));
  g.userData.boss=boss;g.userData.sentinels=sents;g.userData.player=pl;g.userData.size=[AW,AH];g.userData.walkY=WALK;g.userData.bulletY=.45;
  let fireT=0;
  g.userData.tick=(t,dt=.016)=>{boss.userData.tick(t,dt);sents.forEach(s=>s.userData.tick(t,dt));
    fireT-=dt;if(demo&&fireT<=0){fireT=.6;sents[Math.random()*4|0].userData.fire()}
    g.children.forEach(c=>{if(c.userData.spin)c.rotation.y=t*1.5});
    if(pl){const px=.6+Math.sin(t*1.2)*1.6,pz=1+Math.sin(t*.8)*1.1,vx=Math.cos(t*1.2)*1.9,vz=Math.cos(t*.8)*.9;pl.position.set(px,0,pz);pl.rotation.y=Math.atan2(vx,vz);pl.userData.tick(t,dt,{speed:Math.min(1,Math.hypot(vx,vz)/2)})}
    bullets.forEach(b=>{b.position.addScaledVector(b.userData.v,dt*2);if(b.position.length()<.8||Math.abs(b.position.x)>AW/2||Math.abs(b.position.z)>AH/2){const a=Math.random()*TAU;b.position.set(Math.cos(a)*6,.45,Math.sin(a)*4.5);b.userData.v.set(-Math.cos(a),0,-Math.sin(a)).multiplyScalar(.8)}})};
  g.userData.cam={pos:[0,9.5,13.5],target:[0,.3,-1]};
  return g}

/* ================= 場景二：讀心空間 ================= */
function makeGate(opts={}){ // 鐵籠：四個籠子外觀完全一樣，不會透露 AI 的預測
  /* 介面（動畫都由 userData.tick(t,dt) 推動）：
     open(sec)  籠門往外打開（sec=0 立刻到位）；reset() 後門是開著的
     close(sec) 籠門甩上，剛好 sec 秒時完全關上，那一刻呼叫 userData.onSlam()（若有設定）並噴火花、震動、鎖扣發光；sec=0 立刻關上、不觸發
     blast()    被雷射擊中：燒紅、火花、籠條往外炸開變形
     籠門朝本地 +Z（makeMindSpace 會把門轉向中央平台）；userData.floorY 是籠內地板高度（本地座標） */
  const g=new THREE.Group();g.name='cage';const R=.95,HH=1.05,N=14,STEP=TAU/N;
  const barMat=new THREE.MeshStandardMaterial({color:0x4a4f5c,metalness:.95,roughness:.32,emissive:0x000000});
  const frameMat=new THREE.MeshStandardMaterial({color:0x2b2f3a,metalness:.9,roughness:.4,emissive:0x1a0a33,emissiveIntensity:.5});
  const lockMat=new THREE.MeshStandardMaterial({color:0x221a10,metalness:.8,roughness:.3,emissive:0xffaa33,emissiveIntensity:.2});
  for(const y of[-HH,HH]){const ring=new THREE.Mesh(new THREE.TorusGeometry(R,.06,8,48),frameMat);ring.rotation.x=Math.PI/2;ring.position.y=y;g.add(ring)}
  const midRing=new THREE.Mesh(new THREE.TorusGeometry(R,.025,6,48,TAU-1.8),frameMat);midRing.rotation.x=Math.PI/2;midRing.rotation.z=5.5*STEP;g.add(midRing);
  const floor=new THREE.Mesh(new THREE.CylinderGeometry(R+.08,R+.14,.12,32),frameMat);floor.position.y=-HH-.06;g.add(floor);
  const rune=new THREE.Mesh(new THREE.RingGeometry(R*.45,R*.6,32),new THREE.MeshBasicMaterial({color:0x7c4dff,transparent:true,opacity:.7,side:THREE.DoubleSide}));rune.rotation.x=-Math.PI/2;rune.position.y=-HH+.01;g.add(rune);
  const dome=new THREE.Mesh(new THREE.SphereGeometry(R,24,8,0,TAU,0,Math.PI/2),new THREE.MeshStandardMaterial({color:0x2b2f3a,metalness:.9,roughness:.4,wireframe:true}));dome.position.y=HH;dome.scale.y=.35;g.add(dome);
  const knob=new THREE.Mesh(new THREE.SphereGeometry(.09,12,8),frameMat);knob.position.y=HH+.33;g.add(knob);
  if(opts.chain!==false){const hook=new THREE.Mesh(new THREE.TorusGeometry(.14,.035,8,20),frameMat);hook.position.y=HH+.48;g.add(hook);
    const chain=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,3,6),frameMat);chain.position.y=HH+2;g.add(chain)}
  // 固定的籠條
  const bars=[];const doorIdx=[2,3,4,5];
  for(let k=0;k<N;k++){if(doorIdx.includes(k))continue;const a=k*STEP;const bar=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,HH*2,8),barMat);
    bar.position.set(Math.cos(a)*R,0,Math.sin(a)*R);bar.userData={a,home:bar.position.clone(),spin:new THREE.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5)};g.add(bar);bars.push(bar)}
  // 籠門：鉸鏈在 a=5.5 格，門板是 4 根籠條＋3 道橫桿＋鎖扣
  const ah=5.5*STEP,a1=1.5*STEP,hinge=new THREE.Vector3(Math.cos(ah)*R,0,Math.sin(ah)*R);
  const post=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,HH*2+.1,10),frameMat);post.position.copy(hinge);g.add(post);
  const post2=post.clone();post2.position.set(Math.cos(a1)*R,0,Math.sin(a1)*R);g.add(post2);
  for(const y of[-HH*.7,0,HH*.7]){const h=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.12,8),lockMat);h.position.copy(hinge);h.position.y=y;g.add(h)}
  const door=new THREE.Group();door.position.copy(hinge);g.add(door);
  const dpts=[];for(const k of doorIdx){const a=k*STEP,p=new THREE.Vector3(Math.cos(a)*R,0,Math.sin(a)*R).sub(hinge);dpts.push(p);
    const bar=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,HH*2-.04,8),barMat);bar.position.copy(p);bar.userData={a,home:p.clone(),spin:new THREE.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5)};door.add(bar);bars.push(bar)}
  const ends=[new THREE.Vector3(0,0,0),...dpts,new THREE.Vector3(Math.cos(a1)*R,0,Math.sin(a1)*R).sub(hinge).multiplyScalar(.97)];
  for(const y of[-HH+.12,0,HH-.12])for(let i=0;i<ends.length-1;i++){const A=ends[i],B=ends[i+1],d=B.clone().sub(A),L=d.length();
    const cb=new THREE.Mesh(new THREE.BoxGeometry(L,.05,.05),frameMat);cb.position.copy(A).add(B).multiplyScalar(.5);cb.position.y=y;cb.rotation.y=-Math.atan2(d.z,d.x);door.add(cb)}
  const lockP=ends[ends.length-1];const lock=box(.12,.2,.08,lockMat);lock.position.set(lockP.x,0,lockP.z);lock.rotation.y=-Math.atan2(lockP.z,lockP.x)+Math.PI/2;door.add(lock);
  const lockGlow=glow('rgba(255,170,60,.9)',.8,0);lockGlow.position.set(Math.cos(a1)*R,0,Math.sin(a1)*R);g.add(lockGlow);
  const OPEN=-1.85;
  const inner=glow('rgba(140,90,255,.35)',2.4,.45);g.add(inner);
  // 火花（關門撞擊、雷射擊中共用）
  const SP=90,spPos=new Float32Array(SP*3),spVel=[];for(let i=0;i<SP;i++)spVel.push(new THREE.Vector3());
  const spG=new THREE.BufferGeometry();spG.setAttribute('position',new THREE.BufferAttribute(spPos,3));
  const sparks=new THREE.Points(spG,new THREE.PointsMaterial({size:.16,color:0xffb040,map:glowTexture('rgba(255,255,255,1)','rgba(255,170,60,.7)'),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0}));g.add(sparks);
  function burst(cx,cy,cz,spread,speed){for(let i=0;i<SP;i++){spPos[i*3]=cx+(Math.random()-.5)*spread;spPos[i*3+1]=cy+(Math.random()-.5)*spread*2;spPos[i*3+2]=cz+(Math.random()-.5)*spread;
    spVel[i].set(Math.random()-.5,Math.random()*.8-.1,Math.random()-.5).normalize().multiplyScalar(speed*(.5+Math.random()))}spG.attributes.position.needsUpdate=true}
  const st={ang:OPEN,anim:null,slamT:-1,heat:0,blastT:-1,shake:0,sparkT:-1,sparkDur:1};
  const setDoor=a=>{st.ang=a;door.rotation.y=a};setDoor(OPEN);
  g.userData.floorY=-HH;g.userData.isClosed=false;
  g.userData.open=(sec=.3)=>{g.userData.isClosed=false;st.slamT=-1;if(!sec){st.anim=null;setDoor(OPEN);return}st.anim={from:st.ang,to:OPEN,t:0,dur:sec,ease:k=>1-Math.pow(1-k,3),slam:false}};
  g.userData.close=(sec=.45)=>{g.userData.isClosed=true;if(!sec){st.anim=null;setDoor(0);return}st.anim={from:st.ang,to:0,t:0,dur:sec,ease:k=>k*k*k,slam:true}}; // 越關越快，最後重重甩上
  g.userData.blast=()=>{st.blastT=0;st.heat=1;st.shake=1;burst(0,0,0,.6,4);st.sparkT=0;st.sparkDur=1.1};
  g.userData.reset=()=>{st.blastT=-1;st.heat=0;st.shake=0;st.slamT=-1;st.anim=null;bars.forEach(b=>{b.position.copy(b.userData.home);b.rotation.set(0,0,0)});setDoor(OPEN);g.userData.isClosed=false;lockGlow.material.opacity=0;lockMat.emissiveIntensity=.2};
  g.userData.tick=(t,dt=.016)=>{
    if(st.anim){const A=st.anim;A.t+=dt;const k=Math.min(1,A.t/A.dur);setDoor(A.from+(A.to-A.from)*A.ease(k));
      if(k>=1){st.anim=null;if(A.slam){st.slamT=0;st.shake=.9;st.sparkT=0;st.sparkDur=.6;burst(Math.cos(a1)*R,0,Math.sin(a1)*R,.25,2.6);if(g.userData.onSlam)g.userData.onSlam()}}}
    if(st.slamT>=0){st.slamT+=dt;const s=st.slamT;setDoor(-.09*Math.sin(s*26)*Math.exp(-s*7)); // 撞上後的小回彈
      lockGlow.material.opacity=Math.max(0,1-s*2);lockMat.emissiveIntensity=.2+Math.max(0,2-s*4);if(s>1.2)st.slamT=-1}
    rune.rotation.z=t*.8;
    if(st.blastT>=0){st.blastT+=dt;const k=Math.min(1,st.blastT/.18),ease=1-Math.pow(1-k,3);
      bars.forEach(b=>{const out=new THREE.Vector3(Math.cos(b.userData.a),0,Math.sin(b.userData.a));b.position.copy(b.userData.home).addScaledVector(out,ease*(.35+.25*Math.sin(b.userData.a*5)));
        b.rotation.set(b.userData.spin.x*ease*.9,0,b.userData.spin.z*ease*.9)});st.heat=Math.max(.35,1-st.blastT*.5)}
    if(st.sparkT>=0){st.sparkT+=dt;for(let i=0;i<SP;i++){spVel[i].y-=dt*6;spPos[i*3]+=spVel[i].x*dt;spPos[i*3+1]+=spVel[i].y*dt;spPos[i*3+2]+=spVel[i].z*dt}spG.attributes.position.needsUpdate=true;
      sparks.material.opacity=Math.max(0,1-st.sparkT/st.sparkDur);if(st.sparkT>st.sparkDur)st.sparkT=-1}else sparks.material.opacity=0;
    barMat.emissive.setRGB(st.heat*1.0,st.heat*.32,st.heat*.05);barMat.emissiveIntensity=1.6;barMat.color.setRGB(.29+st.heat*.4,.31,.36-st.heat*.2);
    st.shake=Math.max(0,st.shake-dt*2.5);const h=g.userData.home;if(h){g.position.x=h.x+(Math.random()-.5)*.1*st.shake;g.position.z=h.z+(Math.random()-.5)*.1*st.shake}
    inner.material.opacity=.45+st.heat*.5};
  return g}
function makeLaser(from,to,color=0xff5fd2){ // 方便用的雷射：從 from 射到 to，userData.tick 會自己淡出
  const g=new THREE.Group(),d=to.clone().sub(from),L=d.length();
  const core=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,L,8),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true}));
  const outer=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,L,12),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false}));
  g.add(core,outer);g.position.copy(from).addScaledVector(d,.5);g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  let life=0;g.userData.tick=(t,dt=.016)=>{life+=dt;const k=Math.max(0,1-life/.6);core.material.opacity=k;outer.material.opacity=.55*k;outer.scale.set(1+Math.sin(life*60)*.15,1,1+Math.sin(life*60)*.15)};g.userData.done=()=>life>.6;return g}
/* ---------- 程式產生的岩漿材質（可無縫拼接的雜訊） ---------- */
function seeded(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
function lavaTextures(size=512){
  const rnd=seeded(7),G=[];const grid=(n)=>{const a=[];for(let i=0;i<n*n;i++)a.push(rnd());return a};
  const oct=[[8,grid(8)],[16,grid(16)],[32,grid(32)],[64,grid(64)]];
  const sm=t=>t*t*(3-2*t);
  const vn=(x,y,n,g)=>{const xi=Math.floor(x),yi=Math.floor(y),xf=sm(x-xi),yf=sm(y-yi),i0=((xi%n)+n)%n,i1=(i0+1)%n,j0=((yi%n)+n)%n,j1=(j0+1)%n;
    const a=g[j0*n+i0],b=g[j0*n+i1],c=g[j1*n+i0],d=g[j1*n+i1];return a+(b-a)*xf+(c-a)*yf+(a-b-c+d)*xf*yf};
  const col=document.createElement('canvas'),emi=document.createElement('canvas');col.width=col.height=emi.width=emi.height=size;
  const cx=col.getContext('2d'),ex=emi.getContext('2d'),ci=cx.createImageData(size,size),ei=ex.createImageData(size,size);
  const hm=new Float32Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){let v=0,amp=.55,tot=0;
    for(const [n,g] of oct){v+=amp*vn(x/size*n,y/size*n,n,g);tot+=amp;amp*=.5}v/=tot;
    const ridge=1-Math.abs(v-.5)*2;               // 接近 0.5 的地方是裂縫中的熔岩
    const lava=Math.pow(Math.max(0,ridge-.5)/.5,1.3),hot=Math.pow(lava,3);
    const crust=1-lava,o=(y*size+x)*4;hm[y*size+x]=Math.pow(crust,.6)*(.55+.45*v);
    // 顏色：冷卻的黑色岩塊
    const r0=8+v*16,g0=6+v*9,b0=6+v*8;ci.data[o]=r0*crust+40*lava;ci.data[o+1]=g0*crust+8*lava;ci.data[o+2]=b0*crust;ci.data[o+3]=255;
    // 發光：裂縫橘紅，越中間越黃白
    const warm=Math.pow(Math.max(0,1-v),1)*.25;ei.data[o]=Math.min(255,235*lava+60*warm*crust);ei.data[o+1]=Math.min(255,55*lava+150*hot+8*warm*crust);ei.data[o+2]=Math.min(255,6*lava+60*hot*hot);ei.data[o+3]=255}
  cx.putImageData(ci,0,0);ex.putImageData(ei,0,0);
  const mk=c=>{const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;return t};
  const height=(u,v)=>{u=((u%1)+1)%1;v=((v%1)+1)%1;const x=u*size,y=(1-v)*size,xi=Math.floor(x)%size,yi=Math.floor(y)%size,xf=x-Math.floor(x),yf=y-Math.floor(y),x1=(xi+1)%size,y1=(yi+1)%size;
    return hm[yi*size+xi]*(1-xf)*(1-yf)+hm[yi*size+x1]*xf*(1-yf)+hm[y1*size+xi]*(1-xf)*yf+hm[y1*size+x1]*xf*yf};
  return{color:mk(col),emissive:mk(emi),height}}
function stoneMat(shade=0x141210){return new THREE.MeshStandardMaterial({color:shade,roughness:.95,metalness:.05,flatShading:true})}
function makeRock(rnd,r){ // 冷卻的玄武岩塊：用雜訊把球體捏成不規則形狀，底部被岩漿映紅
  const geo=new THREE.IcosahedronGeometry(r,2),p=geo.attributes.position,col=[],ph=[rnd()*9,rnd()*9,rnd()*9],v=new THREE.Vector3();
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).normalize();const n=Math.sin(v.x*3.1+ph[0])*Math.sin(v.y*2.7+ph[1])*Math.sin(v.z*3.3+ph[2])+.35*Math.sin(v.x*9+v.z*7+ph[0]);
    const k=r*(1+.28*n);let y=v.y*k*.55;if(y<-r*.15)y=-r*.15-(y+r*.15)*.2;p.setXYZ(i,v.x*k,y,v.z*k);
    const low=Math.max(0,1-(y+r*.15)/(r*.35)),c=new THREE.Color(0x070605).lerp(new THREE.Color(0x1a1512),Math.max(0,v.y)*.8+(n+1)*.15).lerp(new THREE.Color(0xa02000),low*.7);col.push(c.r,c.g,c.b)}
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.computeVertexNormals();
  return new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:.05,flatShading:true}))}
function makePath(len){ // 一條石板路；固定亂數種子，四條路長得完全一樣
  const g=new THREE.Group(),rnd=seeded(42),n=5,seg=len/n;
  for(let i=0;i<n;i++){const w=.95+rnd()*.12,l=seg*.9;const geo=new THREE.BoxGeometry(w,.32,l,4,1,4),p=geo.attributes.position;
    for(let k=0;k<p.count;k++)if(p.getY(k)>0)p.setY(k,p.getY(k)+(rnd()-.5)*.05);geo.computeVertexNormals();
    const pc=[];for(let k=0;k<p.count;k++){const c=new THREE.Color(0x221e1b).multiplyScalar(.7+rnd()*.5);if(p.getY(k)<0)c.lerp(new THREE.Color(0x5a1404),.5);pc.push(c.r,c.g,c.b)}geo.setAttribute('color',new THREE.Float32BufferAttribute(pc,3));
    const slab=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:.05,flatShading:true}));slab.position.set((rnd()-.5)*.06,0,-(i+.5)*seg);slab.rotation.y=(rnd()-.5)*.06;g.add(slab);
    const under=new THREE.Mesh(new THREE.BoxGeometry(w*.85,.5,l*.85),stoneMat(0x2a2522));under.position.copy(slab.position);under.position.y=-.35;g.add(under)}
  const edge=new THREE.Mesh(new THREE.BoxGeometry(1.1,.04,len),new THREE.MeshBasicMaterial({color:0xff6a1a,transparent:true,opacity:.35,blending:THREE.AdditiveBlending,depthWrite:false}));edge.position.set(0,-.2,-len/2);g.add(edge);
  return g}
/* ---------- 讀心空間：岩漿地形版 ----------
   座標（地面是 XZ 平面，鏡頭從前上方往下看）：
   玩家平台中心在原點，平台表面 y=0；四個鐵籠中心 = 上 (0,y,-4.2)、下 (0,y,4.2)、左 (-4.2,y,0)、右 (4.2,y,0)，y=userData.cageY；userData.gates 順序：上、下、左、右 */
function makeMindSpace(opts={}){const demo=opts.demo!==false;
  const g=new THREE.Group();g.name='mind';const D=4.2,CS=.8,CAGE_Y=1.17*CS;
  // 天空：暗紅紫色天球＋星星＋漩渦
  const skyG=new THREE.SphereGeometry(80,32,24),sc=[],v=new THREE.Vector3();for(let i=0;i<skyG.attributes.position.count;i++){v.fromBufferAttribute(skyG.attributes.position,i).normalize();
    const c=new THREE.Color(0x05020c).lerp(new THREE.Color(0x2a0b46),Math.max(0,-v.z)**2).lerp(new THREE.Color(0x4a1206),Math.max(0,.25-v.y)*1.6);sc.push(c.r,c.g,c.b)}
  skyG.setAttribute('color',new THREE.Float32BufferAttribute(sc,3));g.add(new THREE.Mesh(skyG,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false})));
  const sp=[],scol=[];for(let k=0;k<2000;k++){v.set(Math.random()-.5,Math.random()*.6+.05,Math.random()-.5).normalize().multiplyScalar(45+Math.random()*30);sp.push(v.x,v.y,v.z);const c=new THREE.Color().setHSL(.6+Math.random()*.3,.6,.6+Math.random()*.4);scol.push(c.r,c.g,c.b)}
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));sg.setAttribute('color',new THREE.Float32BufferAttribute(scol,3));
  g.add(new THREE.Points(sg,new THREE.PointsMaterial({size:.3,vertexColors:true,map:glowTexture('rgba(255,255,255,1)','rgba(255,255,255,.4)'),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false})));
  const vp=[],vc=[];for(let k=0;k<3500;k++){const arm=k%4,r=Math.pow(Math.random(),.6)*14+1,a=arm/4*TAU+r*.45+(Math.random()-.5)*.6;vp.push(Math.cos(a)*r,Math.sin(a)*r,(Math.random()-.5)*1.5);
    const c=new THREE.Color(0xff5fd2).lerp(new THREE.Color(0x5a2bd8),Math.min(1,r/10));vc.push(c.r,c.g,c.b)}
  const vg=new THREE.BufferGeometry();vg.setAttribute('position',new THREE.Float32BufferAttribute(vp,3));vg.setAttribute('color',new THREE.Float32BufferAttribute(vc,3));
  const vortex=new THREE.Points(vg,new THREE.PointsMaterial({size:.22,vertexColors:true,map:glowTexture('rgba(255,255,255,1)','rgba(255,255,255,.3)'),transparent:true,opacity:.75,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
  vortex.position.set(0,8,-26);g.add(vortex);
  // 魔王巨眼浮在岩漿上空（遠方）
  const boss=makeBoss();boss.scale.setScalar(2.2);boss.position.set(0,3.4,-11.5);boss.userData.baseY=3.4;boss.rotation.x=.3;g.add(boss);
  // 岩漿海：底層顏色＋發光，第二層用不同比例流動做出熔岩在動的感覺
  const tx=lavaTextures();tx.color.repeat.set(13,13);tx.emissive.repeat.set(13,13);
  const lava=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({map:tx.color,emissiveMap:tx.emissive,emissive:0xffffff,emissiveIntensity:1,roughness:.85,metalness:0}));
  lava.rotation.x=-Math.PI/2;lava.position.y=-.9;g.add(lava);
  // 中央 80×80 範圍是有高低起伏的立體岩漿地形：冷卻岩殼隆起，熔岩留在低處的裂縫裡
  const TW=80,TILE=200/13,tc=tx.color.clone(),te=tx.emissive.clone();[tc,te].forEach(q=>{q.needsUpdate=true;q.repeat.set(TW/TILE,TW/TILE);const o=((100-TW/2)/TILE)%1;q.offset.set(o,o)});
  const tg=new THREE.PlaneGeometry(TW,TW,260,260);tg.rotateX(-Math.PI/2);const tp=tg.attributes.position,tuv=tg.attributes.uv;
  for(let i=0;i<tp.count;i++){const u=tuv.getX(i)*TW/TILE+tc.offset.x,v=tuv.getY(i)*TW/TILE+tc.offset.y,edge=Math.max(Math.abs(tp.getX(i)),Math.abs(tp.getZ(i)))/(TW/2);
    const X=Math.abs(tp.getX(i)),Z=Math.abs(tp.getZ(i)),nearCross=(X<1.9&&Z<D+1.9)||(Z<1.9&&X<D+1.9)?1:Math.max(0,1-(Math.min(X<D+1.9?Math.max(0,X-1.9):9,Z<D+1.9?Math.max(0,Z-1.9):9))/1.5);
    tp.setY(i,-.62+tx.height(u,v)*(1.0-.6*nearCross)-Math.max(0,edge-.85)*2.2)}
  tg.computeVertexNormals();
  const terrain=new THREE.Mesh(tg,new THREE.MeshStandardMaterial({map:tc,emissiveMap:te,emissive:0xffffff,emissiveIntensity:1,roughness:.9,metalness:0}));g.add(terrain);
  const flowTex=tx.emissive.clone();flowTex.needsUpdate=true;flowTex.repeat.set(7,7);
  const flow=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshBasicMaterial({map:flowTex,transparent:true,opacity:.2,blending:THREE.AdditiveBlending,depthWrite:false}));
  flow.rotation.x=-Math.PI/2;flow.position.y=-.5;g.add(flow);
  const lavaLight=new THREE.PointLight(0xff5a1a,1.3,14);lavaLight.position.set(0,-.2,0);g.add(lavaLight);
  const hemi=new THREE.HemisphereLight(0x443355,0xff4a10,.35);g.add(hemi);const key=new THREE.DirectionalLight(0xffb070,.55);key.position.set(-6,5,3);g.add(key);
  // 漂浮在岩漿上的冷卻岩塊
  const rnd=seeded(99),rocks=[];for(let k=0;k<26;k++){const a=rnd()*TAU,r=5+rnd()*12;const rk=makeRock(rnd,.4+rnd()*.9);rk.position.set(Math.cos(a)*r,-.45,Math.sin(a)*r);rk.rotation.y=rnd()*TAU;rk.userData.ph=rnd()*TAU;g.add(rk);rocks.push(rk)}
  // 中央平台（玩家站的地方）
  const platRnd=seeded(5),platG=new THREE.CylinderGeometry(1.15,1.35,.5,10,1);const pp=platG.attributes.position;for(let i=0;i<pp.count;i++)if(pp.getY(i)>0)pp.setY(i,pp.getY(i)+(platRnd()-.5)*.05);platG.computeVertexNormals();
  const plat=new THREE.Mesh(platG,stoneMat(0x1e1a17));plat.position.y=-.25;g.add(plat);
  const platBase=new THREE.Mesh(new THREE.CylinderGeometry(1.3,.9,1,10),stoneMat(0x2a2522));platBase.position.y=-.9;g.add(platBase);
  const platRing=new THREE.Mesh(new THREE.RingGeometry(.7,.82,40),new THREE.MeshBasicMaterial({color:0x7cf4ff,side:THREE.DoubleSide,transparent:true,opacity:.8}));platRing.rotation.x=-Math.PI/2;platRing.position.y=.01;g.add(platRing);
  // 四條路＋四個鐵籠（全部一模一樣）
  const gates=[],dirs=[[0,-1],[0,1],[-1,0],[1,0]];
  for(const [dx,dz] of dirs){const path=makePath(D-1.1-1.0);path.position.set(dx*1.1,-.16,dz*1.1);path.rotation.y=Math.atan2(-dx,-dz);g.add(path);
    const pad=new THREE.Mesh(new THREE.CylinderGeometry(1.0,1.15,.5,10),stoneMat(0x1e1a17));pad.position.set(dx*D,-.25,dz*D);g.add(pad);
    const padBase=new THREE.Mesh(new THREE.CylinderGeometry(1.2,.85,1,10),stoneMat(0x2a2522));padBase.position.set(dx*D,-.9,dz*D);g.add(padBase);
    const gt=makeGate({chain:false});gt.scale.setScalar(CS);gt.position.set(dx*D,CAGE_Y,dz*D);gt.rotation.y=Math.atan2(-dx,-dz);gt.userData.home=gt.position.clone();g.add(gt);gates.push(gt)}
  // 往上飄的火星
  const EM=260,emPos=new Float32Array(EM*3),emSp=[];for(let i=0;i<EM;i++){emPos[i*3]=(Math.random()-.5)*24;emPos[i*3+1]=Math.random()*6-.5;emPos[i*3+2]=(Math.random()-.5)*24;emSp.push(.3+Math.random()*.8)}
  const emG=new THREE.BufferGeometry();emG.setAttribute('position',new THREE.BufferAttribute(emPos,3));
  g.add(new THREE.Points(emG,new THREE.PointsMaterial({size:.12,color:0xff9a3a,map:glowTexture('rgba(255,255,255,1)','rgba(255,140,40,.6)'),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})));
  let pl=null;if(demo){pl=makePlayer();g.add(pl)}
  g.userData.fog=new THREE.FogExp2(0x1a0610,.022);g.userData.boss=boss;g.userData.gates=gates;g.userData.player=pl;g.userData.platform=plat;g.userData.cageY=CAGE_Y;g.userData.playerStart=[0,0,0];g.userData.gateCenter=[0,-1.05*CS,0]; // 都是「腳底」位置：平台表面、籠內地板
  g.userData.tick=(t,dt=.016)=>{boss.userData.tick(t,dt);vortex.rotation.z=t*.12;if(pl)pl.userData.tick(t,dt,{speed:0});gates.forEach(x=>x.userData.tick(t,dt));
    flowTex.offset.set(-t*.011,t*.007);flow.material.opacity=.18+Math.sin(t*1.7)*.06;
    lava.material.emissiveIntensity=terrain.material.emissiveIntensity=.95+Math.sin(t*2.3)*.1;lavaLight.intensity=1.2+Math.sin(t*3.1)*.2;platRing.material.opacity=.6+Math.sin(t*3)*.25;
    rocks.forEach(r=>{r.position.y=-.45+Math.sin(t*.8+r.userData.ph)*.04;r.rotation.y+=dt*.03});
    for(let i=0;i<EM;i++){emPos[i*3+1]+=emSp[i]*dt;emPos[i*3]+=Math.sin(t+i)*dt*.2;if(emPos[i*3+1]>6){emPos[i*3+1]=-.5}}emG.attributes.position.needsUpdate=true};
  g.userData.cam={pos:[0,10,11.8],target:[0,1.3,-2.6]};
  return g}

window.MindModels={makeShadow,makeLaser,makeBoss,makeSentinel,makePlayer,makeBullet,makeArena,makeGate,makeMindSpace,glow,std,emis};
})();
