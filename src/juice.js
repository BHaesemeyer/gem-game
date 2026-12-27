// Everything that moves: light, sparkle, flying coins and number roll-ups. No game rules in here.
// One canvas floats over the page and only runs while something is on it.
import {G, COINART} from './content.js';
import {N, COIN} from './engine.js';

const quiet=matchMedia('(prefers-reduced-motion:reduce)'),TAU=Math.PI*2;
export const still=()=>quiet.matches;
const R=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)];
const out=t=>1-(1-t)**3,inOut=t=>t<.5?4*t*t*t:1-(2-2*t)**3/2;
const cv=document.createElement('canvas'),cx=cv.getContext('2d');cv.id='sky';cv.setAttribute('aria-hidden','true');document.body.append(cv);
let W=0,H=0,D=1,list=[],raf=0,then=0;
function size(){D=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*D;cv.height=H*D}
addEventListener('resize',size);size();

// Soft round lights are drawn once per color, then stamped.
const glows={},glow=c=>glows[c]??=(()=>{const g=document.createElement('canvas');g.width=g.height=64;const x=g.getContext('2d'),r=x.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,c);r.addColorStop(.35,c+'99');r.addColorStop(1,c+'00');x.fillStyle=r;x.fillRect(0,0,64,64);return g})();
const coinImg=new Image();coinImg.src='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 100 100">${COINART}</svg>`);
const facet=G.map(g=>new Path2D(g.s)),star=new Path2D('M0 -1Q.12 -.12 1 0Q.12 .12 0 1Q-.12 .12 -1 0Q-.12 -.12 0 -1Z'),leaf=new Path2D('M0 -1Q.75 -.2 0 1Q-.75 -.2 0 -1Z');

// Each kind draws itself at p, its age from 0 to 1. The canvas is already moved to x, y.
const KINDS={
 bloom(o,p){const r=o.r*(.35+.65*out(p));cx.globalAlpha=o.a*(1-p)**1.5;cx.drawImage(glow(o.c),-r,-r,2*r,2*r)},
 ring(o,p){cx.globalAlpha=o.a*(1-p)**1.4;cx.strokeStyle=o.c;cx.lineWidth=o.w*(1-.8*p);cx.beginPath();cx.arc(0,0,o.r*out(p),0,TAU);cx.stroke()},
 shard(o,p){cx.globalAlpha=Math.min(1,(1-p)*2.2);cx.rotate(o.rot+o.spin*p);const k=o.r*(1-.55*p)/50;cx.scale(k,k);cx.translate(-50,-50);cx.fillStyle=o.c;cx.strokeStyle=o.c;cx.lineWidth=14;cx.lineJoin='round';cx.fill(facet[o.g]);cx.stroke(facet[o.g]);cx.globalAlpha*=.6;cx.fillStyle=o.h;cx.translate(22,18);cx.scale(.5,.5);cx.fill(facet[o.g])},
 spark(o,p){const k=o.r*Math.sin(Math.PI*Math.min(1,p*1.05));if(k<=0)return;cx.globalAlpha=.55;cx.drawImage(glow(o.c),-k*1.5,-k*1.5,k*3,k*3);cx.globalAlpha=1;cx.rotate(o.rot+p*.6);cx.scale(k,k);cx.fillStyle='#fffdf6';cx.fill(star)},
 leaf(o,p){cx.globalAlpha=Math.min(1,p*6,(1-p)*3)*.95;cx.translate(Math.sin(p*5+o.rot)*o.sway,0);cx.rotate(o.rot+Math.sin(p*6+o.rot)*.9+o.spin*p);cx.scale(o.r*(.35+.65*Math.abs(Math.cos(p*5+o.rot))),o.r);cx.fillStyle=o.c;cx.fill(leaf)},
 ray(o,p){const q=out(Math.min(1,p*2.2)),w=o.w*(1-p)**.8,l=q*o.from,r=q*o.to;if(o.down)cx.rotate(Math.PI/2);cx.globalAlpha=Math.min(1,(1-p)*1.6);const g=cx.createLinearGradient(-l,0,r,0);g.addColorStop(0,o.c+'00');g.addColorStop(.12,o.c+'cc');g.addColorStop(.5,o.h);g.addColorStop(.88,o.c+'cc');g.addColorStop(1,o.c+'00');cx.fillStyle=g;for(const [k,a] of [[1,.35],[.55,.6],[.18,1]]){cx.globalAlpha=a*Math.min(1,(1-p)*1.6);cx.beginPath();cx.ellipse((r-l)/2,0,Math.max(.1,(r+l)/2),Math.max(.1,w*k/2),0,0,TAU);cx.fill()}},
 thread(o,p){const q=inOut(Math.min(1,p*1.8)),n=14;cx.lineCap='round';cx.lineJoin='round';const at=t=>[2*(1-t)*t*o.mx+t*t*o.X,2*(1-t)*t*o.my+t*t*o.Y];cx.beginPath();cx.moveTo(0,0);for(let i=1;i<=n;i++)cx.lineTo(...at(q*i/n));const a=Math.min(1,(1-p)*2);cx.strokeStyle=o.c;cx.globalAlpha=a*.35;cx.lineWidth=o.w*3;cx.stroke();cx.strokeStyle='#fffdf6';cx.globalAlpha=a*.95;cx.lineWidth=o.w;cx.stroke();const [x,y]=at(q),r=o.w*5;cx.globalAlpha=a;cx.drawImage(glow('#fffdf6'),x-r,y-r,2*r,2*r)},
 coin(o,p){const q=inOut(p),u=1-q,x=u*u*0+2*u*q*o.mx+q*q*o.X,y=2*u*q*o.my+q*q*o.Y,r=o.r*(1+.35*Math.sin(Math.PI*p))*(1-.35*q);if(Math.random()<.4)add('spark',{x:o.x+x+R(-r,r)*.6,y:o.y+y+R(-r,r)*.6,r:o.r*.32,c:'#f6dc9a',ms:380,rot:0});cx.translate(x,y);cx.rotate(Math.sin(p*7)*.2);cx.scale(Math.max(.12,Math.abs(Math.cos(p*Math.PI*o.turns))),1);cx.drawImage(coinImg,-r,-r,2*r,2*r)},
 text(o,p){const k=p<.18?.7+.36*out(p/.18):1.06-.06*Math.min(1,(p-.18)*6);cx.globalAlpha=Math.min(1,p*8,(1-p)*3);cx.translate(0,-o.rise*out(p));cx.scale(k,k);cx.font=`700 ${o.r}px Nunito,ui-rounded,system-ui,sans-serif`;cx.textAlign='center';cx.textBaseline='middle';cx.lineJoin='round';cx.lineWidth=o.r*.34;cx.strokeStyle='#fffdf6';cx.strokeText(o.t,0,0);cx.fillStyle='#2f5f5c';cx.fillText(o.t,0,0)}};
function add(k,o){if(still()||document.hidden||list.length>520)return;list.push({k,age:-(o.wait||0),a:1,rot:0,spin:0,vx:0,vy:0,g:0,...o});if(!raf){then=performance.now();raf=requestAnimationFrame(frame)}}
function frame(now){const dt=Math.min(40,now-then);then=now;cx.setTransform(D,0,0,D,0,0);cx.clearRect(0,0,W,H);
 const live=list;list=[];const keep=[];
 for(const o of live){o.age+=dt;if(o.age>=o.ms){o.done?.();continue}keep.push(o);if(o.age<0)continue;
  const s=dt/1000;o.vy+=(o.fall||0)*s;o.vx*=1-1.6*s;o.x+=o.vx*s;o.y+=o.vy*s;cx.setTransform(D,0,0,D,o.x*D,o.y*D);cx.globalAlpha=1;KINDS[o.k](o,o.age/o.ms)}
 list=keep.concat(list);if(list.length)raf=requestAnimationFrame(frame);else{raf=0;cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,cv.width,cv.height)}}
export function clear(){list=[]}

// ---- Gems on the board ----
const move=(e,a,o)=>still()||!e?null:e.animate(a,o);
export const spot=i=>`translate(${i%N*100}%,${((i/N)|0)*100}%)`;
// Two gems trade places: one lifts over the other.
export function glide(e,from,to,front){move(e,[{transform:spot(from)},{transform:spot(to)}],{duration:230,easing:'cubic-bezier(.45,.05,.25,1)'});
 e.style.zIndex=front?2:1;move(e.firstElementChild,[{transform:'scale(1)'},{transform:`scale(${front?1.14:.88})`},{transform:'scale(1)'}],{duration:260,easing:'ease-in-out'})}
// A gem falls, picks up speed, then squashes a little as it lands. Returns when it lands.
export function drop(e,from,to,wait,speed){const x=to%N,y=(to/N)|0,d=Math.max(1,y-from),ms=(120+92*Math.sqrt(d))*speed;
 move(e,[{transform:`translate(${x*100}%,${from*100}%)`},{transform:spot(to)}],{duration:ms,delay:wait,easing:'cubic-bezier(.42,0,.82,.72)',fill:'backwards'});
 const q=Math.min(1,.45+d*.12);
 move(e.firstElementChild,[{transform:'none',transformOrigin:'50% 100%'},{transform:`scale(${1+.1*q},${1-.13*q})`,transformOrigin:'50% 100%',offset:.28},{transform:`translateY(${-5*q}%) scale(${1-.03*q},${1+.04*q})`,transformOrigin:'50% 100%',offset:.62},{transform:'none',transformOrigin:'50% 100%'}],{duration:300,delay:wait+ms-20,easing:'ease-out'});
 return wait+ms}
export function leave(e){const a=move(e,[{opacity:1},{opacity:0}],{duration:260,easing:'ease-out'});if(a)a.onfinish=()=>e.remove();else e.remove()}
export function wobble(e){move(e?.firstElementChild,[{transform:'rotate(0)'},{transform:'rotate(-7deg)'},{transform:'rotate(5deg)'},{transform:'rotate(-2deg)'},{transform:'rotate(0)'}],{duration:380,easing:'ease-in-out'})}
export function bump(e,k=1.18){move(e,[{transform:'scale(1)'},{transform:`scale(${k})`,offset:.3},{transform:'scale(1)'}],{duration:360,easing:'cubic-bezier(.3,.6,.3,1)'})}

let box,u;const board=()=>document.getElementById('board');
const measure=()=>{box=board().getBoundingClientRect();u=box.width/N};
const at=i=>[box.left+(i%N+.5)*u,box.top+(((i/N)|0)+.5)*u];
const sparks=(x,y,n,c,reach,wait=0)=>{for(let k=0;k<n;k++){const a=R(0,TAU),d=R(.3,1)*reach;add('spark',{x:x+Math.cos(a)*d*.4,y:y+Math.sin(a)*d*.4,vx:Math.cos(a)*d*1.6,vy:Math.sin(a)*d*1.6,r:R(.1,.2)*u,c,ms:R(420,760),wait:wait+R(0,140),rot:R(0,1)})}};
const label=(i,t,wait=0)=>{const [x,y]=at(i),half=t.length*u*.13;add('text',{x:Math.min(box.right-half,Math.max(box.left+half,x)),y,t,r:u*.42,rise:u*.75,ms:950,wait})};

// One wave of pops: gems swell and melt into facets of their own color, rippling outward.
export function pop(cells,b,els){measure();const [ox,oy]=cells.length?at(cells[0]):[0,0],few=cells.length>16;
 cells.forEach(i=>{const g=b[i],e=els.get(g.id),[x,y]=at(i),t=Math.min(110,Math.hypot(x-ox,y-oy)/u*20),c=G[g.c];
  if(!still())e?.firstElementChild.animate([{transform:'scale(1)',opacity:1},{transform:'scale(1.16)',opacity:1,offset:.32},{transform:`scale(.2) rotate(${R(-30,30)}deg)`,opacity:0}],{duration:290,delay:t,easing:'ease-in-out',fill:'forwards'});else e?.classList.add('pop');
  if(g.c===COIN){add('bloom',{x,y,r:u*.9,c:'#f6dc9a',a:.8,ms:480,wait:t+60});return}
  add('bloom',{x,y,r:u*.95,c:c.h,a:.9,ms:460,wait:t+70});
  for(let k=few?3:6;k--;){const a=R(0,TAU),v=R(.8,2.4)*u;add('shard',{x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-u*1.1,fall:u*6.5,r:R(.07,.15)*u,g:g.c,c:pick([c.a,c.a,c.b]),h:c.h,rot:R(0,TAU),spin:R(-4,4),ms:R(480,820),wait:t+90})}
  sparks(x,y,few?1:2,c.h,u*.8,t+80)})}

// The special gems each get their own moment.
export function power(fx,b,o){measure();const left=x=>x-box.left+u*.2,right=x=>box.right-x+u*.2,up=y=>y-box.top+u*.2,down=y=>box.bottom-y+u*.2;
 for(const e of fx){const [x,y]=at(e.i),c=G[e.c];
  if(e.p==='bomb'){const r=(o.keg?2.9:1.9)*u;add('bloom',{x,y,r:r*1.15,c:'#ffd9a8',a:.95,ms:620});add('bloom',{x,y,r:r*.7,c:'#fffdf6',a:.95,ms:380});add('ring',{x,y,r,w:u*.22,c:'#fffdf6',ms:560});add('ring',{x,y,r:r*.8,w:u*.12,c:c.a,ms:700,wait:80});for(let k=12;k--;){const a=k/12*TAU+R(-.2,.2);add('leaf',{x,y,vx:Math.cos(a)*r*2.1,vy:Math.sin(a)*r*2.1,fall:u*2,r:u*R(.12,.2),c:pick(['#ffd9a8','#f0ad7d',c.a]),sway:3,rot:a,spin:2,ms:R(600,950)})}jolt(e.i,o.els,b,o.keg?3:2)}
  else if(e.p==='beam'||e.p==='drill'){const ray=d=>{add('ray',{x,y,down:d,from:d?up(y):left(x),to:d?down(y):right(x),w:u*.95,c:c.a,h:'#fffdf6',ms:620});for(let k=0;k<N;k++){const j=d?k*N+e.i%N:((e.i/N)|0)*N+k,[X,Y]=at(j);sparks(X,Y,1,c.h,u*.5,Math.abs(d?Y-y:X-x)/u*28)}};if(e.p==='beam'||o.cross)ray(false);if(e.p==='drill'||o.cross)ray(true)}
  else if(e.p==='zap'){const [X,Y]=at(e.j);thread(x,y,X,Y,'#ffe39a',0)}
  else if(e.p==='prism'){['#f4a9b4','#f6dc9a','#a9dcc0','#a8cdf0','#c9b3ee'].forEach((q,k)=>add('ring',{x,y,r:u*(1.2+k*.4),w:u*.13,c:q,ms:760,wait:k*45}));let k=0;b.forEach((q,j)=>{if(q.c===e.c&&j!==e.i)thread(x,y,...at(j),c.h,k++*14)})}
  else if(e.p==='seed')for(let k=10;k--;){const a=R(0,TAU);add('leaf',{x,y,vx:Math.cos(a)*u*2.6,vy:Math.sin(a)*u*2.6,fall:u*.8,r:u*R(.13,.22),c:pick(['#8fcfa8','#b9e2c3','#5fa980']),sway:5,rot:a,spin:1.5,ms:R(700,1100)})}
  else if(e.p==='bell'){for(let k=0;k<3;k++)add('ring',{x,y,r:u*(1+k*.55),w:u*.1,c:'#fbe9b8',ms:900,wait:k*130});label(e.i,'+2 mult')}
  else if(e.p==='star'){add('bloom',{x,y,r:u*1.7,c:'#fbe9b8',a:1,ms:640});add('spark',{x,y,r:u*1.1,c:'#fbe9b8',ms:620});sparks(x,y,7,'#fbe9b8',u*1.5,60);label(e.i,'+8',90)}
  else if(e.p==='vault'){add('bloom',{x,y,r:u*1.5,c:'#f6dc9a',a:1,ms:700});for(let k=9;k--;)add('spark',{x:x+R(-.4,.4)*u,y,vy:-R(1,2.6)*u,r:u*R(.1,.2),c:'#f6dc9a',ms:R(600,1000),wait:R(0,200)});label(e.i,'Open!',60)}
  else if(e.p==='hourglass'){add('ring',{x,y,r:u*1.3,w:u*.14,c:'#cfe6f2',ms:800});sparks(x,y,5,'#cfe6f2',u*1.2);label(e.i,o.timed?'+3 s':'+1 move',60)}
  else if(e.p==='egg'){add('bloom',{x,y,r:u*1.4,c:'#e4d9f5',a:.9,ms:700});sparks(x,y,8,'#e4d9f5',u*1.7)}
  else if(e.p==='glass')for(let k=9;k--;){const a=R(0,TAU);add('shard',{x,y,vx:Math.cos(a)*u*3,vy:Math.sin(a)*u*3-u,fall:u*7,r:u*R(.08,.17),g:3,c:'#e8f3f6',h:'#ffffff',rot:a,spin:R(-6,6),ms:R(520,860)})}
  else if(e.p==='lost')add('coin',{x,y,X:R(-.3,.3)*u,Y:u*1.1,mx:0,my:-u*.6,r:u*.3,turns:1,ms:420})}
 // Coins that pay fly to the purse, one after another.
 const paid=fx.filter(e=>e.p==='coin'),to=document.querySelector('#purse .ci')?.getBoundingClientRect(),purse=document.getElementById('purse');
 if(to?.width)paid.forEach((e,k)=>{const [x,y]=at(e.i),X=to.left+to.width/2-x,Y=to.top+to.height/2-y;add('coin',{x,y,X,Y,mx:X*.25+R(-1,1)*u,my:Math.min(Y*.55,0)-u*R(.6,1.4),r:u*.42,turns:3,ms:760,wait:90+k*70,done(){bump(purse);const r=u*.8;add('bloom',{x:x+X,y:y+Y,r,c:'#f6dc9a',a:.9,ms:360})}})})}
function thread(x,y,X,Y,c,wait){const dx=X-x,dy=Y-y,k=R(-.28,.28);add('thread',{x,y,X:dx,Y:dy,mx:dx/2-dy*k,my:dy/2+dx*k,w:Math.max(1.5,u*.05),c,ms:520,wait});add('spark',{x:X,y:Y,r:u*.42,c,ms:420,wait:wait+240})}
// Gems near a blast lean away from it, then settle.
function jolt(i,els,b,reach){const x=i%N,y=(i/N)|0;b.forEach((g,j)=>{const dx=j%N-x,dy=((j/N)|0)-y,d=Math.hypot(dx,dy);if(!d||d>reach+1.2||d<reach-.6)return;const k=14/d;move(els.get(g.id)?.firstElementChild,[{transform:'none'},{transform:`translate(${dx*k}%,${dy*k}%)`,offset:.3},{transform:'none'}],{duration:420,easing:'ease-out'})})}
// What a move earned rises off the board from where it happened.
export function earned(cells,t){if(!cells.length)return;measure();let x=0,y=0;for(const i of cells){const [a,b]=at(i);x+=a;y+=b}x/=cells.length;y/=cells.length;const half=t.length*u*.17;add('text',{x:Math.min(box.right-half,Math.max(box.left+half,x)),y:Math.max(box.top+u,y),t,r:u*.56,rise:u*1.1,ms:1250})}
// Goal reached: a ripple crosses the board and petals drift down over it.
export function cheer(els,b){measure();b.forEach((g,i)=>{const x=i%N,y=(i/N)|0,t=(x+7-y)*38,e=els.get(g.id);move(e?.firstElementChild,[{transform:'none'},{transform:'translateY(-14%) scale(1.1)',offset:.4},{transform:'none'}],{duration:460,delay:t,easing:'ease-in-out'});if((x+y)%3===0){const [X,Y]=at(i);add('spark',{x:X+u*.2,y:Y-u*.2,r:u*.3,c:G[g.c].h,ms:560,wait:t+120})}});
 for(let k=46;k--;){const c=G[k%6];add('leaf',{x:R(box.left,box.right),y:box.top-R(0,1.5)*u,vy:R(1.2,2.4)*u,fall:u*.5,vx:R(-.4,.4)*u,r:u*R(.12,.24),c:pick([c.a,c.h]),sway:u*.35,rot:R(0,TAU),spin:R(-2,2),ms:R(1500,2300),wait:R(0,500)})}}
// Now and then a resting gem catches the light.
export function glint(){if(raf||still()||document.hidden)return;const e=board();if(!e?.offsetWidth)return;measure();const [x,y]=at(Math.floor(R(0,N*N)));add('spark',{x:x-u*.17,y:y-u*.2,r:u*.24,c:'#fffdf6',ms:900})}
// Numbers roll to their new value.
export function count(e,n,fmt){if(e._n===n)return;const from=e._v??n;e._n=n;cancelAnimationFrame(e._f);if(still()||n===0||e._v==null){e._v=n;e.textContent=fmt(n);return}
 const t0=performance.now(),ms=Math.min(900,350+Math.abs(n-from)**.5*14),step=t=>{const p=Math.min(1,Math.max(0,(t-t0)/ms));e._v=from+(n-from)*out(p);e.textContent=fmt(p<1?Math.round(e._v):n);if(p<1)e._f=requestAnimationFrame(step);else e._v=n};e._f=requestAnimationFrame(step)}
