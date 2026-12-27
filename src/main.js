import './style.css';
import {N, nb, around, rnd, COIN, GEMS, RELICS, ITEMS, owned, special, runs, moves, fresh, resolve, targetFor, setLevel, newRun, payday, some, stock} from './engine.js';
import {G, P, RL, IT, KIND, KN} from './content.js';

const $=i=>document.getElementById(i),wait=ms=>new Promise(r=>setTimeout(r,ms)),fmt=n=>Math.round(n).toLocaleString('en-US');
const SLOTS=5,ROUNDS=5;
// Chance of a special gem per one owned, and of a coin, for every new tile.
const RATE=.02,COINS=.12;
const icon=p=>`<svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">${P[p].i}</svg>`;
// Shapes get a thick round-joined outline in their own color, so every corner is soft.
const gem=(c,p,age)=>{const g=G[c],cy=c===3?63:50,h=c===3?19:25,r=c===3?27:33,edge=p?'#fff':g.b;
 return `<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(5 5) scale(.9)" stroke-linejoin="round"><path d="${g.s}" fill="${edge}" stroke="${edge}" stroke-width="12"/><path d="${g.s}" fill="${g.a}" stroke="${g.a}" stroke-width="12" transform="translate(6 4) scale(.88)"/></g>${p?`<circle cx="50" cy="${cy}" r="${r}" fill="#fffdf8"/><svg x="${50-h}" y="${cy-h}" width="${2*h}" height="${2*h}" viewBox="0 0 100 100" fill="#34474d" color="#34474d">${P[p].i}</svg>${p==='vault'&&age?`<text x="50" y="${cy+20}" text-anchor="middle" font-size="22" font-weight="700" fill="#fff">${2+2*age}</text>`:''}`:`<path d="${g.f}" fill="${c===COIN?g.b:g.h}" fill-opacity="${c===COIN?.8:.45}" stroke="${c===COIN?g.b:g.h}" stroke-opacity=".5" stroke-width="6" stroke-linejoin="round"/>`}</svg>`};
let S,busy=false,sel=-1,cur=27,hinted=[],els=new Map(),sound=true,ac,dead=0,pick=null;
let armed=null;const coinIcon='<svg class="ci" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#ecc873"/><path d="M37 37H63V63H37Z" fill="#a67c2d" stroke="#a67c2d" stroke-width="6" stroke-linejoin="round"/></svg>';
const cost=n=>`<span class="cost">${coinIcon}${n}</span>`;
const board=$('board');
// Soft notes that ease in. Chains climb a five-note scale, so any run of them sounds pleasant.
const note=n=>262*2**((12*Math.floor(n/5)+[0,2,4,7,9][n%5])/12);
function tone(f,d=.35,v=.05){if(!sound)return;try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(ac.destination);o.start();o.stop(t+d)}catch{}}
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
 $('frenzy').textContent=S.used?'Frenzy used this round':S.meter>=20?'Start Frenzy: 10 free seconds':'Chains fill Frenzy';
 $('road').innerHTML=`<span>Round ${S.lvl+1}${S.lvl<ROUNDS?` of ${ROUNDS}`:''}</span>${S.lvl<ROUNDS?`<span aria-hidden="true">${Array.from({length:ROUNDS},(_,i)=>`<i class="${i<S.lvl?'done':i===S.lvl?'now':''}"></i>`).join('')}</span>`:''}`}
const relicText=r=>`<b>${RL[r].n} <u class="k ${KIND[r]}">${KN[KIND[r]]}</u></b><span>${RL[r].up}</span>${RL[r].dn?`<i>${RL[r].dn}</i>`:''}`;
function relics(){$('relics').innerHTML=`<h2>Relics ${S.relics.length} of ${SLOTS}</h2>`+(S.relics.map(r=>`<div id="r-${r}">${relicText(r)}<em></em></div>`).join('')||'<p>Buy your first in the shop after this round.</p>');}
function items(){$('items').innerHTML=`<h2>Items ${S.items.length} of 3</h2>`+(S.items.length?`<div class="row">${S.items.map((k,i)=>`<button id="i-${i}" aria-pressed="${armed===i}" title="${IT[k].d}">${IT[k].n}</button>`).join('')}</div>`:'<p>One-use helpers from the shop.</p>');S.items.forEach((k,i)=>$('i-'+i).onclick=()=>use(i))}
function bag(){const k=Object.keys(S.gems);$('bag').innerHTML=k.length?k.map(p=>`<div>${icon(p)}<span><b>${P[p].n}${S.gems[p]>1?' ×'+S.gems[p]:''}</b>${P[p].d}</span></div>`).join(''):'<p>None yet. Buy them in the shop and they start dropping onto the board.</p>'}
let ct;function call(t){$('call').innerHTML=`<span>${t}</span>`;$('call').classList.add('on');clearTimeout(ct);ct=setTimeout(()=>$('call').classList.remove('on'),1200)}
function effects(st){const at=i=>[i%N+.5,((i/N)|0)+.5];$('fx').innerHTML=st.fx.map(e=>{const [x,y]=at(e.i),a=G[e.c].a;
 if(e.p==='bomb'){const r=S.relics.includes('keg')?2.5:1.5;return `<circle cx="${x}" cy="${y}" r="${r}" fill="${a}" fill-opacity=".3" stroke="currentColor" stroke-width=".05"/>`}
 if(e.p==='beam'||e.p==='drill'){const c=S.relics.includes('cross');return (e.p==='beam'||c?`<path d="M0 ${y}H8" stroke="currentColor" stroke-width=".3" stroke-opacity=".6" stroke-linecap="round"/>`:'')+(e.p==='drill'||c?`<path d="M${x} 0V8" stroke="currentColor" stroke-width=".3" stroke-opacity=".6" stroke-linecap="round"/>`:'')}
 if(e.p==='zap'){const [X,Y]=at(e.j);return `<path d="M${x} ${y}L${(x+X)/2+.25} ${(y+Y)/2-.25}L${(x+X)/2-.2} ${(y+Y)/2+.2}L${X} ${Y}" fill="none" stroke="currentColor" stroke-opacity=".8" stroke-width=".08" stroke-linejoin="round"/>`}
 const w={coin:S.relics.includes('mint')?'+2':'+1',star:'+8',bell:'+2 mult',hourglass:S.mode==='time'?'+3 s':'+1 move',vault:'Open!'}[e.p];
 return w?`<text x="${Math.min(7,Math.max(1,x))}" y="${y+.15}" text-anchor="middle" font-size=".46" font-weight="700" fill="#fff" stroke="#34474d" stroke-width=".12" stroke-linejoin="round" paint-order="stroke">${w}</text>`:`<circle cx="${x}" cy="${y}" r=".8" fill="none" stroke="${a}" stroke-width=".14"/>`}).join('')}
const spent=()=>S.left<=0&&S.frenzy<=0;
async function swap(i,j){if(busy||!S.on||spent())return;const run=dead;busy=true;sel=-1;hinted=[];cur=j;const b=S.b;[b[i],b[j]]=[b[j],b[i]];draw();await wait(240);if(run!==dead)return;
 if(!runs(b).length){[b[i],b[j]]=[b[j],b[i]];tone(196,.2,.03);draw();await wait(240);if(run===dead){busy=false;clockEnd()}return}
 await playOut([i,j],null,S.mode==='time'||S.frenzy>0)}
async function playOut(sw,pre,free){busy=true;const run=dead,b=S.b,it=resolve(b,S,sw,pre);let r,last=1,n=0,paid=0;
 while(!(r=it.next()).done){const s=r.value,ms=Math.max(170,280-8*n++);
  if(s.t==='pop'){s.cells.forEach(k=>els.get(b[k].id)?.classList.add('pop'));effects(s);tone(note(Math.min(n+s.mult-1,11)));if(s.pay>paid){paid=s.pay;navigator.vibrate?.(25);tone(784,.4,.04)}$('calc').innerHTML=`<b class="value">${fmt(s.val)} value</b> × 10 × <b class="mult">${s.mult} multiplier</b>`;if(s.casc>=3&&s.casc>last){call('Chain '+s.casc);last=s.casc}await wait(ms)}
  else{if(s.t==='reset')call('A fresh board');draw();await wait(s.t==='reset'?500:ms+50)}
  if(run!==dead)return}
 const v=r.value;$('calc').innerHTML=`<b class="value">${fmt(v.val)} value</b> × 10 × <b class="mult">${v.mult} multiplier</b>${v.x!==1?` × <b class="score2">${+v.x.toFixed(2)} final</b>`:''} = ${fmt(v.score)}${v.pay?`, and +${v.pay} coins`:''}`;
 S.relics.forEach(q=>{const e=$('r-'+q)?.querySelector('em');if(!e)return;const n=v.by[q],k=KIND[q];e.textContent=n==null?'':k==='score'||q==='four'?`Last move: × ${n} score`:`Last move: ${n<0?'−':'+'}${fmt(Math.abs(n))} ${k==='mult'?'multiplier':k==='coins'?'coins':'gem value'}`});
 v.hit.forEach(q=>{const e=$('r-'+q);if(e){e.classList.add('fire');setTimeout(()=>e.classList.remove('fire'),450)}});
 if(!free)S.left--;S.left+=v.gain*(S.mode==='time'?3:1);S.coins+=v.pay;
 S.score+=v.score;if(S.lvl>=3&&!S.used&&v.casc>1)S.meter+=v.casc;busy=false;draw();hud();bag();save();
 if(S.score>=targetFor(S))return endRound(true);clockEnd()}
function use(i){if(busy||!S.on)return;const k=S.items[i];if(IT[k].aim){armed=armed===i?null:i;$('tip').textContent=armed===null?'Put away.':`${IT[k].n}: tap a gem.`;return items()}
 S.items.splice(i,1);armed=null;sel=-1;hinted=[];
 if(k==='candle')S.left+=S.mode==='time'?15:5;
 if(k==='tonic'){S.tonic=true;$('tip').textContent='Your next move scores triple.'}
 if(k==='shuffle'){let t=0;do S.b.sort(()=>Math.random()-.5);while((runs(S.b).length||!moves(S.b).length)&&t++<500);if(runs(S.b).length)S.b=fresh(S)}
 if(k==='rain'){some(S.b.filter(g=>g.c!==COIN&&!g.p),6).forEach(g=>g.c=COIN);draw();if(runs(S.b).length)return playOut(null,null,true);if(!moves(S.b).length)S.b=fresh(S)}
 draw();hud();save()}
function clockEnd(){if(!S.on||busy||!spent())return;if((S.mode==='moves'&&S.meter>=20&&!S.used)||S.items.length){$('tip').textContent='No moves left. '+(S.items.length?'An item':'Frenzy')+' can still help, or you can finish here.';return hud()}endRound(false)}
function tick(){if(!S?.on||busy||$('help').open)return;if(S.frenzy>0){S.frenzy-=.1;if(S.frenzy<=0){S.frenzy=0;clockEnd()}hud()}else if(S.mode==='time'&&S.left>0){const w=Math.ceil(S.left);S.left=Math.max(0,S.left-.1);if(Math.ceil(S.left)!==w)hud();clockEnd()}}
setInterval(tick,100);
function show(html){$('play').hidden=!!html;$('panel').hidden=!html;$('panel').innerHTML=html||''}
function endRound(win){S.on=false;hud();if(win){[523,659,784].forEach((f,k)=>setTimeout(()=>tone(f,.6),k*160));const run=dead;setTimeout(()=>run===dead&&shop(),650)}
 else endRun()}
// A missed target ends the run for good: the save is cleared and the next run starts at round 1.
function endRun(){S.over=true;save();show(`<h2>That’s the end of this run</h2><p>You reached round ${S.lvl+1} and scored ${fmt(S.score)} of ${fmt(targetFor(S))}. Every run is different, so take a breath and begin again whenever you like.</p><div class="row"><button class="go" id="again">Start from round 1</button></div>`);$('again').onclick=()=>start(S.mode)}
function shop(){S.paid=payday(S);S.shop={...stock(S),reroll:2};shopDraw();scrollTo(0,0);hud();relics()}
function shopDraw(note=''){save();const k=S.shop,{spare,piggy}=S.paid,can=n=>S.coins>=n;
 const row=(t,id,n,pic,name,d,dn,off)=>`<button class="buy" id="${t}-${id}" ${off||!can(n)?'disabled':''}>${pic}<span><b>${name}</b>${d}${dn?`<i>${dn}</i>`:''}</span>${cost(n)}</button>`;
 show(`<div class="till"><h2>${S.lvl===4?'Run complete!':'Shop'}</h2><b class="cost big">${coinIcon}${S.coins}</b></div><p aria-live="polite">${note||[S.lvl===4?'You finished all five rounds. Keep going as long as you like.':'',spare?`+${spare} for unused moves.`:'',piggy?`+${piggy} from your Piggy Bank.`:'','Spend it or save it.'].filter(Boolean).join(' ')}</p>
 <h3>Special gems</h3><div class="pick">${k.gems.map(g=>row('g',g,GEMS[g],icon(g),P[g].n+(S.gems[g]?` (you have ${S.gems[g]})`:''),P[g].d)).join('')||'<p>Sold out.</p>'}</div>
 <h3>Relics, ${S.relics.length} of ${SLOTS}</h3><div class="pick">${k.relics.map(q=>row('b',q,RELICS[q],'',`${RL[q].n} <u class="k ${KIND[q]}">${KN[KIND[q]]}</u>`,RL[q].up,RL[q].dn,S.relics.length>=SLOTS)).join('')||'<p>Sold out.</p>'}</div>
 <h3>Items, ${S.items.length} of 3</h3><div class="pick">${k.items.map(q=>row('n',q,ITEMS[q],'',IT[q].n,IT[q].d,'',S.items.length>=3)).join('')||'<p>Sold out.</p>'}</div>
 ${S.relics.some(q=>q!=='iou')?`<h3>Sell a relic</h3><div class="row drop">${S.relics.filter(q=>q!=='iou').map(q=>`<button id="d-${q}">${RL[q].n} ${cost('+'+(RELICS[q]>>1))}</button>`).join('')}</div>`:''}
 <div class="row foot"><button class="go" id="ok">Start round ${S.lvl+2}</button><button id="reroll" ${can(k.reroll)?'':'disabled'}>New stock ${cost(k.reroll)}</button></div>`);
 const buy=(list,id,n,f,msg)=>{S.coins-=n;S.shop[list]=S.shop[list].filter(q=>q!==id);f();tone(784,.4,.04);hud();relics();bag();shopDraw(msg);$('ok').focus({preventScroll:true})};
 k.gems.forEach(g=>$('g-'+g).onclick=()=>buy('gems',g,GEMS[g],()=>{S.gems[g]=(S.gems[g]||0)+1;S.newGem=g},`${P[g].n} gems will drop from now on.`));
 k.relics.forEach(q=>$('b-'+q).onclick=()=>buy('relics',q,RELICS[q],()=>{S.relics.push(q);if(q==='iou')S.coins+=15},`${RL[q].n} is yours.`));
 k.items.forEach(q=>$('n-'+q).onclick=()=>buy('items',q,ITEMS[q],()=>S.items.push(q),`${IT[q].n} is in your bag.`));
 S.relics.forEach(q=>{const e=$('d-'+q);if(e)e.onclick=()=>{S.coins+=RELICS[q]>>1;S.relics=S.relics.filter(z=>z!==q);hud();relics();shopDraw(`Sold ${RL[q].n}.`)}});
 $('reroll').onclick=()=>{S.coins-=k.reroll;S.shop={...stock(S),reroll:k.reroll+1};hud();shopDraw('Fresh stock.')};
 $('ok').onclick=()=>{S.lvl++;S.shop=null;round();scrollTo(0,0)}}
// Each round opens on a board where something new is one highlighted swap away.
function round(){dead++;busy=false;armed=null;sel=-1;setLevel(S);S.shop=null;S.score=0;S.meter=0;S.used=false;S.frenzy=0;S.on=true;
 const nw=S.newGem,seen={...S.seen};S.newGem=null;
 const want=S.lvl===2?m=>m.len===4&&!m.cs.includes(COIN):S.lvl===4&&S.colors===6?m=>m.cs.includes(5):nw?m=>m.ps.includes(nw):S.lvl===0?m=>m.cs.includes(COIN):()=>true;let m;
 for(let t=0;t<900&&!m;t++){S.seen={...seen};S.b=fresh(S);if(nw&&S.lvl!==2){const g=S.b[rnd(64)];if(g.c!==COIN)g.p=nw}m=moves(S.b).find(want)}
 m=m||moves(S.b)[0];hinted=[m.i,m.j];lay();
 $('tip').textContent=['Line up gems to score. Line up coins to earn money for the shop. Start with the highlighted pair.',nw?`${P[nw].n} gems are in play. Match the highlighted one to set it off.`:'Line up more coins to afford more next time.','New: four gems in a line leave a special gem behind. Five leave a Prism. Longer coin lines pay a bonus.','New: chains fill Frenzy, 10 seconds of free moves.',S.colors===6?'New: amethysts are mixed in, so matches are rarer.':'Your missing color keeps the sixth one away.'][S.lvl]||'Nothing new this round. Just a bigger goal.';save()}
function lay(){els.forEach(e=>e.remove());els.clear();show('');relics();bag();draw();hud();$('calc').textContent=''}
// Pick up a saved round exactly where it was left.
function resume(){S.b.forEach((g,i)=>g.id='s'+i);lay();$('tip').textContent='Welcome back. Your round is just as you left it.';if(S.score>=targetFor(S))endRound(true);else clockEnd()}
function start(mode,began=true){S=newRun(mode,RATE,COINS);S.began=began;round()}
function tap(i){if(busy||!S.on)return;cur=i;if(armed!==null){const k=S.items.splice(armed,1)[0];armed=null;sel=-1;hinted=[];return void playOut(null,k==='hammer'?[i]:[i,...around(i,1)],true)}if(spent())return;if(sel>=0&&nb(sel).includes(i))return swap(sel,i);sel=sel===i?-1:i;draw()}
let dn=null;const cell=e=>{const r=board.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*N),y=Math.floor((e.clientY-r.top)/r.height*N);return x<0||y<0||x>=N||y>=N?-1:y*N+x};
board.addEventListener('pointerdown',e=>{dn={i:cell(e),x:e.clientX,y:e.clientY}});
addEventListener('pointermove',e=>{if(!dn||dn.i<0)return;const dx=e.clientX-dn.x,dy=e.clientY-dn.y,t=board.clientWidth/N*.45;if(Math.max(Math.abs(dx),Math.abs(dy))<t)return;const j=dn.i+(Math.abs(dx)>Math.abs(dy)?Math.sign(dx):Math.sign(dy)*N),i=dn.i;dn=null;if(armed===null&&nb(i).includes(j))swap(i,j)});
addEventListener('pointerup',()=>{if(dn&&dn.i>=0)tap(dn.i);dn=null});addEventListener('pointercancel',()=>dn=null);
board.addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-N,ArrowDown:N}[e.key];if(d){e.preventDefault();if(busy)return;const j=cur+d;if(!nb(cur).includes(j))return;if(sel===cur)swap(cur,j);else{cur=j;draw()}}else if(e.key==='Enter'||e.key===' '){e.preventDefault();if(armed!==null)tap(cur);else if(!busy){sel=sel===cur?-1:cur;draw()}}});
$('giveup').onclick=()=>endRound(false);
$('hint').onclick=()=>{if(busy||!S.on)return;const m=moves(S.b);const q=m[rnd(m.length)];hinted=[q.i,q.j];draw()};
$('restart').onclick=()=>S.over?start(S.mode):openHelp('new');$('ask').onclick=()=>openHelp('help');
try{sound=localStorage.getItem('gemSound')!=='off'}catch{}
$('snd').setAttribute('aria-pressed',sound);
$('snd').onclick=()=>{sound=!sound;$('snd').setAttribute('aria-pressed',sound);try{localStorage.setItem('gemSound',sound?'on':'off')}catch{}};
// One dialog, three uses: 'start' before a first game, 'help' from the question mark, 'new' before dropping a run.
let ask='help',pace='moves';
const HOW=[[gem(1),'Swap two neighboring gems to line up three or more of a kind.'],[gem(2,'star'),'Reach the round’s goal before you run out of moves. Chains and longer lines score more.'],[gem(COIN),'Line up coins to earn money. Between rounds, spend it in the shop on special gems, relics and items.'],[gem(5),'If you miss a goal, the run ends and the next one starts from round 1.']];
$('how').innerHTML=HOW.map(([g,t])=>`<li>${g}<span>${t}</span></li>`).join('');
function setPace(m){pace=m;document.querySelectorAll('#pace button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===m))}
function openHelp(kind){ask=kind;const mid=S.lvl>0||S.plain>0||!!S.shop;setPace(S.mode);
 $('helpT').textContent={start:'Welcome to Gem Game',help:'How to play',new:'Start a new run?'}[kind];
 $('helpP').textContent={start:'A quiet little puzzle. Here’s all you need to know.',help:'Your game is paused while you read.',new:'This run will end, and you’ll begin again from round 1.'}[kind];
 $('how').hidden=kind==='new';$('pace').hidden=kind==='help'||kind==='start'&&mid;
 $('helpGo').textContent={start:'Start',help:'Back to the game',new:'Start new run'}[kind];$('helpNo').hidden=kind!=='new';
 $('help').showModal();$('help').scrollTop=0;$('helpT').focus({preventScroll:true})}
document.querySelectorAll('#pace button').forEach(b=>b.onclick=()=>setPace(b.dataset.mode));
$('helpNo').onclick=()=>$('help').close();
$('helpGo').onclick=()=>{$('help').close();if(ask==='new'||ask==='start'&&pace!==S.mode)start(pace);else if(ask==='start'){S.began=true;save()}};
$('help').addEventListener('cancel',e=>{if(ask==='start')e.preventDefault()});

$('frenzy').onclick=()=>{if(busy||!S.on||S.meter<20||S.used)return;S.used=true;S.frenzy=10;$('tip').textContent='Free moves! The clock waits while chains play out.';call('Frenzy');hud();save()};
// The run is saved after every move and in the shop. A refresh picks up where you were, so it can't be used to retry a round.
function save(){try{if(S.over)localStorage.removeItem('gemRun');else localStorage.setItem('gemRun',JSON.stringify(S))}catch{}}
function load(){try{const d=JSON.parse(localStorage.getItem('gemRun'));return d?.v===4?d:null}catch{return null}}
addEventListener('pagehide',()=>{if(S.on&&!busy)save()});
S=load();
if(!S||!S.began&&!S.lvl&&!S.plain)start('moves',false);else{S.rate=RATE;S.coinRate=COINS;if(S.shop){S.on=false;relics();bag();hud();shopDraw()}else if(S.b&&S.on)resume();else round()}
if(!S.began&&!S.over)openHelp('start');
