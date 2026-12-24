// 自動玩家選籠子的策略；H＝自己過去的選擇，l＝上一次揭曉 {choice,shots,hit}，r＝亂數
const path=require('path'),fs=require('fs');const {apply}=require([path.resolve(__dirname,'../src/core.js'),path.resolve(__dirname,'../boss-src/core.js')].find(f=>fs.existsSync(f)));
function mul(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const pick=(p,r)=>{let u=r()*p.reduce((a,b)=>a+b,0);for(let i=0;i<4;i++)if((u-=p[i])<0)return i;return 3};
const rnd=r=>r()*4|0;
const BOTS={
 '完全隨機':(H,l,r)=>rnd(r),
 '刻意避開 AI 型':(H,l,r)=>{if(!H.length||r()<.15)return rnd(r);const c=[0,0,0,0];H.slice(-10).forEach(a=>c[a]++);const m=Math.max(...c),w=c.map(v=>v===m&&H.length>3?.25:1);w[H.at(-1)]*=.15;if(l)l.shots.forEach(s=>w[s]*=.35);return pick(w,r)}, // 避開自己上次選的、AI 上次猜的、最近最常選的
 '避開再多想一層型':(H,l,r)=>{if(H.length<2||r()<.25)return rnd(r);return l.hit?(r()<.5?H.at(-1):apply(H.at(-1),2)):pick([0,1,2,3].map(i=>l.shots.includes(i)?1.4:i===H.at(-1)?.3:.7),r)}, // 被猜中就賭 AI 不會再猜同一個；沒被猜中就躲到 AI 剛猜過的
 '偏好型（約半數選左）':(H,l,r)=>pick([.2,.1,.5,.2],r),
 '不愛重複型':(H,l,r)=>H.length&&r()<.92?pick([0,1,2,3].map(i=>i===H.at(-1)?0:i===H.at(-2)?.6:1.2),r):rnd(r),
 '輪流型（順時針，三成亂選）':(H,l,r)=>H.length&&r()<.7?apply(H.at(-1),1):rnd(r),
 '反著選型（選 AI 上次猜的相反）':(H,l,r)=>l&&r()<.65?apply(l.shots[0],2):rnd(r),
 '輸就換、贏就留型':(H,l,r)=>!l||r()<.25?rnd(r):l.hit?apply(H.at(-1),r()<.7?2:1):H.at(-1),
};
module.exports={BOTS,mul};
