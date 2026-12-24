// 規則檢查：node checks.js
const path=require('path'),fs=require('fs'),assert=require('assert');
const C=require([path.resolve(__dirname,'../src/core.js'),path.resolve(__dirname,'../boss-src/core.js')].find(f=>fs.existsSync(f)));
let leaks=0,seals=0,rev=0,safe=0;
for(let s=0;s<40;s++){const b=new C.Brain(),g=C.createGame({brain:b});let sealSeen='',back=-1,want=-1,shut=0;
 g.on(e=>{if(e.type==='choiceOpen')sealSeen=g.view().mind.seal;if(e.type==='bang')shut++;if(e.type==='reveal'){rev++;assert.equal(shut,e.timeout?0:1,'揭曉前籠門要剛好關一次');shut=0;if(s%4===1)assert(!e.timeout,'人在籠子裡時間到要自動關門');if(s%4===0)assert(e.timeout);if(e.ok&&C.hash(e.text)===sealSeen)seals++}if(e.type==='hurt'&&back>=0&&g.view().t-back<1.5)assert.fail('回到戰場馬上中彈');if(e.type==='battle')back=g.view().t});
 for(let i=0;i<60*400;i++){const v=g.view();if(v.phase==='win'||v.phase==='lose')break;
  if(v.mind&&!['reveal','zoomOut'].includes(v.phase)&&(v.mind.reveal!==null||Object.keys(v.mind).join()!=='index,total,dbl,time,sel,cut,seal,reveal'))leaks++;
  if(v.phase==='choose'&&v.phaseT>.4&&s%4){g.choose(i%4);if(s%4>1&&v.phaseT>.8)g.confirm();else if(s%4===1)want=v.mind.sel}if(v.phase!=='choose')assert(!g.choose(0));g.step(1/60,{mx:Math.sin(i/30),my:Math.cos(i/37)})}
 const j=JSON.parse(JSON.stringify(b)),b2=new C.Brain();assert(b2.load(j));assert.deepStrictEqual(JSON.parse(JSON.stringify(b2)),j)}
assert.equal(leaks,0);assert.equal(seals,rev);console.log('通過：揭曉前資料不含預測、',rev,'題封印全部吻合、籠門流程正確、回戰場 1.5 秒內不會中彈、存檔可還原');
