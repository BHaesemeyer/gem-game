import './style.css';
import {N, nb, around, rnd, COIN, GEMS, RELICS, ITEMS, owned, special, runs, moves, fresh, resolve, targetFor, setLevel, newRun, payday, some, stock} from './engine.js';
import {G, P, RL, IT, KIND, KN} from './content.js';

const $=i=>document.getElementById(i),wait=ms=>new Promise(r=>setTimeout(r,ms)),fmt=n=>Math.round(n).toLocaleString('en-US');
const SLOTS=5,ROAD=['Coins','Your first buys','Shapes','Frenzy','A sixth color'];
const icon=p=>`<svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">${P[p].i}</svg>`;
const gem=(c,p,age)=>{const g=G[c],w=50,cy=c===3?63:50;
 return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${g.s}" fill="${p?'#fff':g.b}"/><path d="${g.s}" fill="${g.a}" transform="translate(5 3) scale(.9)"/>${p?`<circle cx="50" cy="${cy}" r="${c===3?27:33}" fill="#fff6e8"/><svg x="${50-(c===3?19:25)}" y="${cy-(c===3?19:25)}" width="${c===3?38:w}" height="${c===3?38:w}" viewBox="0 0 100 100" fill="#26070f" color="#26070f" style="position:static;width:${c===3?38:w}px;height:${c===3?38:w}px">${P[p].i}</svg>${p==='vault'&&age?`<text x="50" y="${cy+20}" text-anchor="middle" font-size="22" font-weight="800" fill="#fff">${2+2*age}</text>`:''}`:`<path d="${g.f}" fill="${c===COIN?g.b:g.a}" stroke="${g.h}" stroke-width="3"/>`}</svg>`};
let S,busy=false,sel=-1,cur=27,hinted=[],els=new Map(),sound=true,ac,dead=0,pick=null;
let saved={rate:2,coin:12};try{saved={...saved,...JSON.parse(localStorage.getItem('gemTune')||'{}')}}catch{}
let armed=null;const coinIcon='<svg class="ci" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#f2b632"/><path d="M35 35H65V65H35Z" fill="#7d4d06"/></svg>';
const cost=n=>`<span class="cost">${coinIcon}${n}</span>`;
const board=$('board');
function tone(f,d=.09,type='triangle',v=.07){if(!sound)return;try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+d)}catch{}}
const pos=(e,i)=>e.style.transform=`translate(${i%N*100}%,${((i/N)|0)*100}%)`;
function draw(){const live=new Set();let add=0;
 S.b.forEach((g,i)=>{live.add(g.id);let e=els.get(g.id);const key=[g.c,g.p,g.p==='vault'?g.age:0].join();
  if(!e){e=document.createElement('div');e.className='gem';e.style.transform=`translate(${i%N*100}%,${(g.from??-1)*100}%)`;els.set(g.id,e);board.append(e);add++}
  if(e.dataset.k!==key){e.innerHTML=gem(g.c,g.p,g.age);e.dataset.k=key}
  e.classList.toggle('sel',i===sel);e.classList.toggle('hint',hinted.includes(i));e.classList.toggle('cur',i===cur)});
 if(add)board.offsetWidth;
 S.b.forEach((g,i)=>{pos(els.get(g.id),i);delete g.from});
 for(const [id,e] of els)if(!live.has(id)){e.remove();els.delete(id)}
 let f=$('fx');if(!f){f=document.createElementNS('http://www.w3.org/2000/svg','svg');f.id='fx';f.setAttribute('viewBox','0 0 8 8')}board.append(f)}
function hud(){$('purse').innerHTML=coinIcon+S.coins;$('giveup').hidden=!(S.on&&S.left<=0&&S.frenzy<=0&&!busy);items();const T=targetFor(S);$('left').textContent=S.frenzy>0?Math.ceil(S.frenzy):Math.ceil(S.left);$('leftl').textContent=S.frenzy>0?'seconds of free moves':S.mode==='time'?'seconds left':S.left===1?'move left':'moves left';
 $('score').textContent=fmt(S.score);$('target').textContent=fmt(T);$('sbar').style.width=Math.min(100,S.score/T*100)+'%';
 $('fz').hidden=S.lvl<3;$('fbar').style.width=Math.min(100,S.meter/20*100)+'%';$('frenzy').disabled=!(S.meter>=20&&!S.used&&S.frenzy<=0&&S.on);
 $('frenzy').textContent=S.used?'Frenzy used this round':S.meter>=20?'Start Frenzy: 10 free seconds':'Frenzy fills when moves chain';
 $('mMoves').setAttribute('aria-pressed',S.mode==='moves');$('mTime').setAttribute('aria-pressed',S.mode==='time');
 $('road').innerHTML=ROAD.map((t,i)=>`<li class="${i<S.lvl?'done':i===S.lvl?'now':''}">${t}</li>`).join('')}
const relicText=r=>`<b>${RL[r].n} <u class="k ${KIND[r]}">${KN[KIND[r]]}</u></b><span>${RL[r].up}</span>${RL[r].dn?`<i>${RL[r].dn}</i>`:''}`;
function relics(){$('relics').innerHTML=`<h2>Relics ${S.relics.length} of ${SLOTS}</h2>`+(S.relics.map(r=>`<div id="r-${r}">${relicText(r)}<em></em></div>`).join('')||'<p>Buy your first in the shop after this round.</p>');}
function items(){$('items').innerHTML=`<h2>Items ${S.items.length} of 3</h2>`+(S.items.length?`<div class="row">${S.items.map((k,i)=>`<button id="i-${i}" aria-pressed="${armed===i}" title="${IT[k].d}">${IT[k].n}</button>`).join('')}</div>`:'<p>One-use helpers from the shop.</p>');S.items.forEach((k,i)=>$('i-'+i).onclick=()=>use(i))}
function bag(){const k=Object.keys(S.gems);$('bag').innerHTML=k.length?k.map(p=>`<div>${icon(p)}<span><b>${P[p].n}${S.gems[p]>1?' ×'+S.gems[p]:''}</b>${P[p].d}</span><em>${S.seen[p]||0} seen, ${S.popped[p]||0} popped</em></div>`).join(''):'<p>None yet. Buy them in the shop and they start dropping onto the board.</p>';stats()}
function stats(){const t=S.plain+S.power;$('share').textContent=`Special gems are ${+(special(S)*100).toFixed(1)}% of new gems right now.${t?` This run: ${fmt(t)} gems popped, ${Math.round(S.power/t*100)}% of them by specials or items instead of matches.`:''}`}
let ct;function call(t){$('call').textContent=t;$('call').classList.add('on');clearTimeout(ct);ct=setTimeout(()=>$('call').classList.remove('on'),900)}
function effects(st){const at=i=>[i%N+.5,((i/N)|0)+.5];$('fx').innerHTML=st.fx.map(e=>{const [x,y]=at(e.i),a=G[e.c].a;
 if(e.p==='bomb'){const r=S.relics.includes('keg')?2.5:1.5;return `<circle cx="${x}" cy="${y}" r="${r}" fill="${a}" fill-opacity=".4" stroke="#fff" stroke-width=".07"/>`}
 if(e.p==='beam'||e.p==='drill'){const c=S.relics.includes('cross');return (e.p==='beam'||c?`<path d="M0 ${y}H8" stroke="#fff" stroke-width=".35" stroke-opacity=".8"/>`:'')+(e.p==='drill'||c?`<path d="M${x} 0V8" stroke="#fff" stroke-width=".35" stroke-opacity=".8"/>`:'')}
 if(e.p==='zap'){const [X,Y]=at(e.j);return `<path d="M${x} ${y}L${(x+X)/2+.25} ${(y+Y)/2-.25}L${(x+X)/2-.2} ${(y+Y)/2+.2}L${X} ${Y}" fill="none" stroke="#fff" stroke-width=".1"/>`}
 const w={coin:S.relics.includes('mint')?'+2':'+1',lost:'lost',star:'+8',bell:'+2 mult',hourglass:S.mode==='time'?'+3 s':'+1 move',vault:'Open!'}[e.p];
 return w?`<text x="${Math.min(7,Math.max(1,x))}" y="${y+.15}" text-anchor="middle" font-size=".5" font-weight="800" fill="#fff" stroke="#26070f" stroke-width=".12" paint-order="stroke">${w}</text>`:`<circle cx="${x}" cy="${y}" r=".8" fill="none" stroke="${a}" stroke-width=".14"/>`}).join('')}
const spent=()=>S.left<=0&&S.frenzy<=0;
async function swap(i,j){if(busy||!S.on||spent())return;const run=dead;busy=true;sel=-1;hinted=[];cur=j;const b=S.b;[b[i],b[j]]=[b[j],b[i]];draw();await wait(170);if(run!==dead)return;
 if(!runs(b).length){[b[i],b[j]]=[b[j],b[i]];tone(150,.12,'square',.03);draw();await wait(170);if(run===dead){busy=false;clockEnd()}return}
 await playOut([i,j],null,S.mode==='time'||S.frenzy>0)}
async function playOut(sw,pre,free){busy=true;const run=dead,b=S.b,it=resolve(b,S,sw,pre);let r,last=1,n=0,paid=0;
 while(!(r=it.next()).done){const s=r.value,ms=Math.max(90,220-10*n++);
  if(s.t==='pop'){s.cells.forEach(k=>els.get(b[k].id)?.classList.add('pop'));effects(s);tone(260*2**(Math.min(n+s.mult,28)/12));if(s.pay>paid){paid=s.pay;navigator.vibrate?.(25);tone(1320,.2,'sine',.08)}$('calc').innerHTML=`<b class="value">${fmt(s.val)} value</b> × 10 × <b class="mult">${s.mult} multiplier</b>`;if(s.casc>=3&&s.casc>last){call('Chain '+s.casc);last=s.casc}await wait(ms)}
  else{if(s.t==='reset')call(s.hot?'Overheated!':'New board');draw();await wait(s.t==='reset'?500:ms+50)}
  if(run!==dead)return}
 const v=r.value;$('calc').innerHTML=`<b class="value">${fmt(v.val)} value</b> × 10 × <b class="mult">${v.mult} multiplier</b>${v.x!==1?` × <b class="score2">${+v.x.toFixed(2)} final</b>`:''} = ${fmt(v.score)}${v.pay?`, and +${v.pay} coins`:''}`;
 S.relics.forEach(q=>{const e=$('r-'+q)?.querySelector('em');if(!e)return;const n=v.by[q],k=KIND[q];e.textContent=n==null?'':k==='score'||q==='four'?`Last move: × ${n} score`:`Last move: ${n<0?'−':'+'}${fmt(Math.abs(n))} ${k==='mult'?'multiplier':k==='coins'?'coins':'gem value'}`});
 v.hit.forEach(q=>{const e=$('r-'+q);if(e){e.classList.add('fire');setTimeout(()=>e.classList.remove('fire'),450)}});
 if(!free)S.left--;S.left+=v.gain*(S.mode==='time'?3:1);S.coins+=v.pay;
 S.score+=v.score;if(S.lvl>=3&&!S.used&&v.casc>1)S.meter+=v.casc;busy=false;draw();hud();bag();
 if(S.score>=targetFor(S))return endRound(true);clockEnd()}
function use(i){if(busy||!S.on)return;const k=S.items[i];if(IT[k].aim){armed=armed===i?null:i;$('tip').textContent=armed===null?'Put away.':`${IT[k].n}: tap a gem.`;return items()}
 S.items.splice(i,1);armed=null;sel=-1;hinted=[];
 if(k==='candle')S.left+=S.mode==='time'?15:5;
 if(k==='tonic'){S.tonic=true;$('tip').textContent='Your next move scores triple. Make it count.'}
 if(k==='shuffle'){let t=0;do S.b.sort(()=>Math.random()-.5);while((runs(S.b).length||!moves(S.b).length)&&t++<500);if(runs(S.b).length)S.b=fresh(S)}
 if(k==='rain'){some(S.b.filter(g=>g.c!==COIN&&!g.p),6).forEach(g=>g.c=COIN);draw();if(runs(S.b).length)return playOut(null,null,true);if(!moves(S.b).length)S.b=fresh(S)}
 draw();hud()}
function clockEnd(){if(!S.on||busy||!spent())return;if((S.mode==='moves'&&S.meter>=20&&!S.used)||S.items.length){$('tip').textContent='You’re out. Use an item'+(S.meter>=20&&!S.used?' or start Frenzy':'')+', or end the round.';return hud()}endRound(false)}
function tick(){if(!S?.on||busy)return;if(S.frenzy>0){S.frenzy-=.1;if(S.frenzy<=0){S.frenzy=0;clockEnd()}hud()}else if(S.mode==='time'&&S.left>0){const w=Math.ceil(S.left);S.left=Math.max(0,S.left-.1);if(Math.ceil(S.left)!==w)hud();clockEnd()}}
setInterval(tick,100);
function show(html){$('play').hidden=!!html;$('panel').hidden=!html;$('panel').innerHTML=html||''}
function endRound(win){S.on=false;hud();if(win){[523,659,784].forEach((f,k)=>setTimeout(()=>tone(f,.25),k*110));const run=dead;setTimeout(()=>run===dead&&shop(),650)}
 else{show(`<h2>So close</h2><p>${fmt(S.score)} of ${fmt(targetFor(S))}. You keep everything you bought if you retry.</p><div class="row"><button class="go" id="retry">Retry round</button><button id="fresh">New run</button></div>`);$('retry').onclick=()=>round();$('fresh').onclick=()=>start(S.mode)}}
function shop(){S.paid=payday(S);S.shop={...stock(S),reroll:2};shopDraw();scrollTo(0,0);hud();relics()}
function shopDraw(note=''){save();const k=S.shop,{spare,piggy}=S.paid,can=n=>S.coins>=n;
 const row=(t,id,n,pic,name,d,dn,off)=>`<button class="buy" id="${t}-${id}" ${off||!can(n)?'disabled':''}>${pic}<span><b>${name}</b>${d}${dn?`<i>${dn}</i>`:''}</span>${cost(n)}</button>`;
 show(`<div class="till"><h2>${S.lvl===4?'Run complete!':'Shop'}</h2><b class="cost big">${coinIcon}${S.coins}</b></div><p aria-live="polite">${note||[S.lvl===4?'You beat all five rounds. Keep going for harder targets.':'',spare?`+${spare} for unused moves.`:'',piggy?`+${piggy} from your Piggy Bank.`:'','Spend it or save it.'].filter(Boolean).join(' ')}</p>
 <h3>Special gems</h3><div class="pick">${k.gems.map(g=>row('g',g,GEMS[g],icon(g),P[g].n+(S.gems[g]?` (you have ${S.gems[g]})`:''),P[g].d)).join('')||'<p>Sold out.</p>'}</div>
 <h3>Relics, ${S.relics.length} of ${SLOTS}</h3><div class="pick">${k.relics.map(q=>row('b',q,RELICS[q],'',`${RL[q].n} <u class="k ${KIND[q]}">${KN[KIND[q]]}</u>`,RL[q].up,RL[q].dn,S.relics.length>=SLOTS)).join('')||'<p>Sold out.</p>'}</div>
 <h3>Items, ${S.items.length} of 3</h3><div class="pick">${k.items.map(q=>row('n',q,ITEMS[q],'',IT[q].n,IT[q].d,'',S.items.length>=3)).join('')||'<p>Sold out.</p>'}</div>
 ${S.relics.some(q=>q!=='iou')?`<h3>Sell a relic</h3><div class="row drop">${S.relics.filter(q=>q!=='iou').map(q=>`<button id="d-${q}">${RL[q].n} ${cost('+'+(RELICS[q]>>1))}</button>`).join('')}</div>`:''}
 <div class="row foot"><button class="go" id="ok">Start round ${S.lvl+2}</button><button id="reroll" ${can(k.reroll)?'':'disabled'}>New stock ${cost(k.reroll)}</button></div>`);
 const buy=(list,id,n,f,msg)=>{S.coins-=n;S.shop[list]=S.shop[list].filter(q=>q!==id);f();tone(1320,.2,'sine',.08);hud();relics();bag();shopDraw(msg);$('ok').focus({preventScroll:true})};
 k.gems.forEach(g=>$('g-'+g).onclick=()=>buy('gems',g,GEMS[g],()=>{S.gems[g]=(S.gems[g]||0)+1;S.newGem=g},`${P[g].n} gems will drop from now on.`));
 k.relics.forEach(q=>$('b-'+q).onclick=()=>buy('relics',q,RELICS[q],()=>{S.relics.push(q);if(q==='iou')S.coins+=15},`${RL[q].n} is yours.`));
 k.items.forEach(q=>$('n-'+q).onclick=()=>buy('items',q,ITEMS[q],()=>S.items.push(q),`${IT[q].n} is in your bag.`));
 S.relics.forEach(q=>{const e=$('d-'+q);if(e)e.onclick=()=>{S.coins+=RELICS[q]>>1;S.relics=S.relics.filter(z=>z!==q);hud();relics();shopDraw(`Sold ${RL[q].n}.`)}});
 $('reroll').onclick=()=>{S.coins-=k.reroll;S.shop={...stock(S),reroll:k.reroll+1};hud();shopDraw('Fresh stock.')};
 $('ok').onclick=()=>{S.lvl++;S.shop=null;round();scrollTo(0,0)}}
// Each round opens on a board where something new is one highlighted swap away.
function round(){dead++;busy=false;armed=null;sel=-1;setLevel(S);S.shop=null;save();S.score=0;S.meter=0;S.used=false;S.frenzy=0;S.on=true;
 const nw=S.newGem,seen={...S.seen};S.newGem=null;
 const want=S.lvl===2?m=>m.len===4&&!m.cs.includes(COIN):S.lvl===4&&S.colors===6?m=>m.cs.includes(5):nw?m=>m.ps.includes(nw):S.lvl===0?m=>m.cs.includes(COIN):()=>true;let m;
 for(let t=0;t<900&&!m;t++){S.seen={...seen};S.b=fresh(S);if(nw&&S.lvl!==2){const g=S.b[rnd(64)];if(g.c!==COIN)g.p=nw}m=moves(S.b).find(want)}
 m=m||moves(S.b)[0];hinted=[m.i,m.j];els.forEach(e=>e.remove());els.clear();show('');relics();bag();draw();hud();$('calc').textContent='';
 $('tip').textContent=['Line up gems to score. Line up coins to earn money for the shop. Start with the highlighted pair.',nw?`${P[nw].n} gems are in play. Match the highlighted one to set it off.`:'Line up more coins to afford more next time.','New: four gems in a line leave a special gem behind. Five leave a Prism. Longer coin lines pay a bonus.','New: chains fill Frenzy, 10 seconds of free moves.',S.colors===6?'New: amethysts are mixed in, so matches are rarer.':'Your missing color keeps the sixth one away.'][S.lvl]||'Nothing new now. Just a bigger target.'}
function start(mode){S=newRun(mode,saved.rate/100,saved.coin/100);round()}
function tap(i){if(busy||!S.on)return;cur=i;if(armed!==null){const k=S.items.splice(armed,1)[0];armed=null;sel=-1;hinted=[];return void playOut(null,k==='hammer'?[i]:[i,...around(i,1)],true)}if(spent())return;if(sel>=0&&nb(sel).includes(i))return swap(sel,i);sel=sel===i?-1:i;draw()}
let dn=null;const cell=e=>{const r=board.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*N),y=Math.floor((e.clientY-r.top)/r.height*N);return x<0||y<0||x>=N||y>=N?-1:y*N+x};
board.addEventListener('pointerdown',e=>{dn={i:cell(e),x:e.clientX,y:e.clientY}});
addEventListener('pointermove',e=>{if(!dn||dn.i<0)return;const dx=e.clientX-dn.x,dy=e.clientY-dn.y,t=board.clientWidth/N*.45;if(Math.max(Math.abs(dx),Math.abs(dy))<t)return;const j=dn.i+(Math.abs(dx)>Math.abs(dy)?Math.sign(dx):Math.sign(dy)*N),i=dn.i;dn=null;if(armed===null&&nb(i).includes(j))swap(i,j)});
addEventListener('pointerup',()=>{if(dn&&dn.i>=0)tap(dn.i);dn=null});addEventListener('pointercancel',()=>dn=null);
board.addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-N,ArrowDown:N}[e.key];if(d){e.preventDefault();if(busy)return;const j=cur+d;if(!nb(cur).includes(j))return;if(sel===cur)swap(cur,j);else{cur=j;draw()}}else if(e.key==='Enter'||e.key===' '){e.preventDefault();if(armed!==null)tap(cur);else if(!busy){sel=sel===cur?-1:cur;draw()}}});
$('giveup').onclick=()=>endRound(false);$('gift').onclick=()=>{S.coins+=20;hud();if(S.shop)shopDraw('20 test coins added.')};
$('hint').onclick=()=>{if(busy||!S.on)return;const m=moves(S.b);const q=m[rnd(m.length)];hinted=[q.i,q.j];draw()};
$('restart').onclick=()=>start(S.mode);$('mMoves').onclick=()=>start('moves');$('mTime').onclick=()=>start('time');
$('snd').onclick=()=>{sound=!sound;$('snd').setAttribute('aria-pressed',sound)};
for(const [id,k,t] of [['rate','rate','% per special gem owned'],['coinr','coin','% of new tiles are coins']]){const out=()=>$(id+'Out').textContent=saved[k]+t;$(id).value=saved[k];out();$(id).oninput=e=>{saved[k]=+e.target.value;S.rate=saved.rate/100;S.coinRate=saved.coin/100;out();stats();try{localStorage.setItem('gemTune',JSON.stringify(saved))}catch{}}}
$('frenzy').onclick=()=>{if(busy||!S.on||S.meter<20||S.used)return;S.used=true;S.frenzy=10;$('tip').textContent='Free moves! The clock pauses while chains play out.';call('Frenzy!');hud()};
// The run is saved at the start of each round and in the shop, so a refresh never loses more than one round.
function save(){try{localStorage.setItem('gemRun',JSON.stringify(S))}catch{}}
function load(){try{const d=JSON.parse(localStorage.getItem('gemRun'));return d?.v===4?d:null}catch{return null}}
S=load();
if(!S)start('moves');else if(S.shop){S.on=false;relics();bag();hud();shopDraw()}else round();
