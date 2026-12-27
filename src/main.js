import './style.css';
import './extras.css';
import {N, nb, around, rnd, COIN, GEMS, RELICS, ITEMS, owned, special, runs, moves, fresh, resolve, targetFor, setLevel, newRun, payday, some, shuffle, stock, reseed, useRandom} from './engine.js';
import {G, COINART, P, RL, IT, KIND, KN} from './content.js';
import {newDaily, isOver, today, dateLabel, untilMidnight, readChallenge} from './daily.js';
import {recordRun} from './stats.js';
import {track} from './track.js';
import {glide, drop, leave, wobble, spot, pop, power, earned, cheer, glint, count, clear} from './juice.js';
import {resultHtml, statsHtml, challengeNote, share} from './panels.js';

const $=i=>document.getElementById(i),wait=ms=>new Promise(r=>setTimeout(r,ms)),fmt=n=>Math.round(n).toLocaleString('en-US');
const SLOTS=5,ROUNDS=5;
// Chance of a special gem per one owned, and of a coin, for every new tile.
const RATE=.02,COINS=.12;
const icon=p=>`<svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">${P[p].i}</svg>`;
// Shapes get a thick round-joined outline in their own color, so every corner is soft.
// A special gem is its plain gem with the icon set straight into the face.
const gem=(c,p,age)=>{if(c===COIN)return `<svg viewBox="0 0 100 100" aria-hidden="true">${COINART}</svg>`;
 const g=G[c],cy=c===3?64:50,h=c===3?20:28;
 return `<svg viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="95" rx="32" ry="5" fill="#22343a" fill-opacity=".13"/><g transform="translate(5 5) scale(.9)" stroke-linejoin="round"><path d="${g.s}" fill="${g.b}" stroke="${g.b}" stroke-width="12"/><path d="${g.s}" fill="${g.a}" stroke="${g.a}" stroke-width="12" transform="translate(6 4) scale(.88)"/><path d="${g.s}" fill="url(#lit)" transform="translate(6 4) scale(.88)"/></g>${p?`<svg x="${50-h}" y="${cy-h}" width="${2*h}" height="${2*h}" viewBox="0 0 100 100" fill="#2b3c43" color="#2b3c43">${P[p].i}</svg>${p==='vault'&&age?`<text x="50" y="${cy+20}" text-anchor="middle" font-size="22" font-weight="700" fill="#fff">${2+2*age}</text>`:''}`:`<path d="${g.f}" fill="${g.h}" fill-opacity=".45" stroke="${g.h}" stroke-opacity=".5" stroke-width="6" stroke-linejoin="round"/>`}</svg>`};
let S,busy=false,sel=-1,cur=27,hinted=[],els=new Map(),sound=true,ac,dead=0,pick=null;
let armed=null;const coinIcon=`<svg class="ci" viewBox="0 0 100 100" aria-hidden="true">${COINART}</svg>`;
const cost=n=>`<span class="cost">${coinIcon}${n}</span>`;
const board=$('board'),isDaily=()=>S.day!=null;
// Soft notes that ease in. Chains climb a five-note scale, so any run of them sounds pleasant.
const note=n=>262*2**((12*Math.floor(n/5)+[0,2,4,7,9][n%5])/12);
function tone(f,d=.35,v=.05){if(!sound)return;try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(ac.destination);o.start();o.stop(t+d)}catch{}}
// Moves every gem to where the board says it is, and returns how long that takes to play.
// how: 'swap' trades two gems; anything else lets them fall.
function draw(how,speed=1){const live=new Set(),pour=S.b.every(g=>!els.has(g.id));let ends=0;
 S.b.forEach((g,i)=>{live.add(g.id);let e=els.get(g.id);const x=i%N,y=(i/N)|0,key=[g.c,g.p,g.p==='vault'?g.age:0].join(),made=!e;
  if(made){e=document.createElement('div');els.set(g.id,e);board.append(e)}
  if(e.dataset.k!==key){e.innerHTML=gem(g.c,g.p,g.age);e.dataset.k=key}
  e.className='gem'+(i===sel?' sel':'')+(hinted.includes(i)?' hint':'')+(i===cur?' cur':'')+(g.p?' power':'');
  if(hinted.includes(i)){const j=hinted[hinted[0]===i?1:0];e.style.setProperty('--nx',(j%N-x)*7+'%');e.style.setProperty('--ny',(((j/N)|0)-y)*7+'%')}
  const was=made?null:e._i;e._i=i;e.style.transform=spot(i);
  if(made&&g.from!=null&&g.from===y)return void delete g.from;
  if(made)ends=Math.max(ends,pour?drop(e,y-8,i,(7-y)*38+x*16,.8):drop(e,g.from??-1,i,x*9,speed));
  else if(was!==i){if(how==='swap'||was%N!==x||was>i){glide(e,was,i,i===cur);ends=230}else ends=Math.max(ends,drop(e,(was/N)|0,i,x*9,speed))}
  delete g.from});
 for(const [id,e] of els)if(!live.has(id)){els.delete(id);leave(e)}
 return ends}
function hud(){$('s2').hidden=!!S.over;$('restart').hidden=isDaily();if(!$('coins'))$('purse').innerHTML=coinIcon+'<span id="coins"></span>';count($('coins'),S.coins,fmt);document.querySelector('.case').classList.toggle('glowing',S.frenzy>0);$('giveup').hidden=!(S.on&&S.left<=0&&S.frenzy<=0&&!busy);items();const T=targetFor(S);$('left').textContent=S.frenzy>0?Math.ceil(S.frenzy):Math.ceil(S.left);$('leftl').textContent=S.frenzy>0?'seconds of free moves':S.mode==='time'?'seconds left':S.left===1?'move left':'moves left';
 count($('score'),S.score,fmt);$('target').textContent=fmt(T);$('sbar').style.width=Math.min(100,S.score/T*100)+'%';$('sbar').classList.toggle('full',S.score>=T);
 $('fz').hidden=S.lvl<3;$('fbar').style.width=Math.min(100,S.meter/20*100)+'%';$('frenzy').disabled=!(S.meter>=20&&!S.used&&S.frenzy<=0&&S.on);
 $('frenzy').textContent=S.used?'Frenzy used this round':S.meter>=20?'Start Frenzy: 10 free seconds':'Chains fill Frenzy';
 $('road').innerHTML=`<span>Round ${S.lvl+1}${S.lvl<ROUNDS?` of ${ROUNDS}`:''}</span>${S.lvl<ROUNDS?`<span aria-hidden="true">${Array.from({length:ROUNDS},(_,i)=>`<i class="${i<S.lvl?'done':i===S.lvl?'now':''}"></i>`).join('')}</span>`:''}`}
const relicText=r=>`<b>${RL[r].n} <u class="k ${KIND[r]}">${KN[KIND[r]]}</u></b><span>${RL[r].up}</span>${RL[r].dn?`<i>${RL[r].dn}</i>`:''}`;
function relics(){$('relics').innerHTML=`<h2>Relics ${S.relics.length} of ${SLOTS}</h2>`+(S.relics.map(r=>`<div id="r-${r}">${relicText(r)}<em></em></div>`).join('')||'<p>Buy your first in the shop after this round.</p>');}
function items(){$('items').innerHTML=`<h2>Items ${S.items.length} of 3</h2>`+(S.items.length?`<div class="row">${S.items.map((k,i)=>`<button id="i-${i}" aria-pressed="${armed===i}" title="${IT[k].d}">${IT[k].n}</button>`).join('')}</div>`:'<p>One-use helpers from the shop.</p>');S.items.forEach((k,i)=>$('i-'+i).onclick=()=>use(i))}
function bag(){const k=Object.keys(S.gems);$('bag').innerHTML=k.length?k.map(p=>`<div>${icon(p)}<span><b>${P[p].n}${S.gems[p]>1?' ×'+S.gems[p]:''}</b>${P[p].d}</span></div>`).join(''):'<p>None yet. Buy them in the shop and they start dropping onto the board.</p>'}
let ct;function call(t){$('call').innerHTML=`<span>${t}</span>`;$('call').classList.add('on');clearTimeout(ct);ct=setTimeout(()=>$('call').classList.remove('on'),1200)}
const effects=st=>{pop(st.cells,S.b,els);power(st.fx,S.b,{els,keg:S.relics.includes('keg'),cross:S.relics.includes('cross'),timed:S.mode==='time'})};
const spent=()=>S.left<=0&&S.frenzy<=0;
async function swap(i,j){if(busy||!S.on||spent())return;const run=dead;busy=true;sel=-1;hinted=[];cur=j;const b=S.b;[b[i],b[j]]=[b[j],b[i]];draw('swap');await wait(240);if(run!==dead)return;
 if(!runs(b).length){[b[i],b[j]]=[b[j],b[i]];tone(196,.2,.03);cur=i;draw('swap');await wait(240);[i,j].forEach(k=>wobble(els.get(b[k].id)));if(run===dead){busy=false;clockEnd()}return}
 await playOut([i,j],null,S.mode==='time'||S.frenzy>0)}
async function playOut(sw,pre,free){busy=true;if(!S.moved){S.moved=true;track(S,{day:today(),first:true})}const run=dead,b=S.b,it=resolve(b,S,sw,pre);let r,last=1,n=0,paid=0;const hits=new Set();
 while(!(r=it.next()).done){const s=r.value,ms=Math.max(230,330-10*n++);
  if(s.t==='pop'){s.cells.forEach(k=>hits.add(k));effects(s);tone(note(Math.min(n+s.mult-1,11)));if(s.pay>paid){paid=s.pay;navigator.vibrate?.(25);tone(784,.4,.04)}$('calc').innerHTML=`<b class="value">${fmt(s.val)} value</b> × 10 × <b class="mult">${s.mult} multiplier</b>`;if(s.casc>=3&&s.casc>last){call('Chain '+s.casc);last=s.casc}await wait(ms)}
  else{if(s.t==='reset')call('A fresh board');await wait(draw('fall',Math.max(.72,1-.03*n))+(s.t==='reset'?200:70))}
  if(run!==dead)return}
 const v=r.value;if(v.score)earned([...hits],'+'+fmt(v.score));$('calc').innerHTML=`<b class="value">${fmt(v.val)} value</b> × 10 × <b class="mult">${v.mult} multiplier</b>${v.x!==1?` × <b class="score2">${+v.x.toFixed(2)} final</b>`:''} = ${fmt(v.score)}${v.pay?`, and +${v.pay} coins`:''}`;
 S.relics.forEach(q=>{const e=$('r-'+q)?.querySelector('em');if(!e)return;const n=v.by[q],k=KIND[q];e.textContent=n==null?'':k==='score'||q==='four'?`Last move: × ${n} score`:`Last move: ${n<0?'−':'+'}${fmt(Math.abs(n))} ${k==='mult'?'multiplier':k==='coins'?'coins':'gem value'}`});
 v.hit.forEach(q=>{const e=$('r-'+q);if(e){e.classList.add('fire');setTimeout(()=>e.classList.remove('fire'),450)}});
 if(!free)S.left--;S.left+=v.gain*(S.mode==='time'?3:1);S.coins+=v.pay;
 const short=S.score<targetFor(S);S.score+=v.score;if(S.lvl>=3&&!S.used&&v.casc>1)S.meter+=v.casc;busy=false;draw();hud();bag();save();
 if(S.score>=targetFor(S)){if(!isDaily())return endRound();if(short){call('Goal reached');$('tip').textContent='Goal reached. Every move from here adds to your score.'}}clockEnd()}
function use(i){if(busy||!S.on)return;const k=S.items[i];if(IT[k].aim){armed=armed===i?null:i;$('tip').textContent=armed===null?'Put away.':`${IT[k].n}: tap a gem.`;return items()}
 S.items.splice(i,1);armed=null;sel=-1;hinted=[];
 if(k==='candle')S.left+=S.mode==='time'?15:5;
 if(k==='tonic'){S.tonic=true;$('tip').textContent='Your next move scores triple.'}
 if(k==='shuffle'){let t=0;do S.b=shuffle(S.b);while((runs(S.b).length||!moves(S.b).length)&&t++<500);if(runs(S.b).length)S.b=fresh(S)}
 if(k==='rain'){some(S.b.filter(g=>g.c!==COIN&&!g.p),6).forEach(g=>g.c=COIN);draw();if(runs(S.b).length)return playOut(null,null,true);if(!moves(S.b).length)S.b=fresh(S)}
 draw();hud();save()}
function clockEnd(){if(!S.on||busy||!spent())return;if((S.mode==='moves'&&S.meter>=20&&!S.used)||S.items.length){$('tip').textContent='No moves left. '+(S.items.length?'An item':'Frenzy')+' can still help, or you can finish here.';return hud()}endRound()}
function tick(){if(!S?.on||busy||$('help').open||$('stats').open)return;if(S.frenzy>0){S.frenzy-=.1;if(S.frenzy<=0){S.frenzy=0;clockEnd()}hud()}else if(S.mode==='time'&&S.left>0){const w=Math.ceil(S.left);S.left=Math.max(0,S.left-.1);if(Math.ceil(S.left)!==w)hud();clockEnd()}}
setInterval(tick,100);
function show(html){$('panel').classList.toggle('enter',!!html&&$('panel').hidden);$('play').hidden=!!html;$('panel').hidden=!html;$('panel').innerHTML=html||''}
// Free play moves on as soon as the goal is reached. A Daily round plays every move, for the high score.
function endRound(){const win=S.score>=targetFor(S);S.on=false;S.rounds.push([win?'won':'lost',S.score]);hud();if(win)[523,659,784].forEach((f,k)=>setTimeout(()=>tone(f,.6),k*160));if(win)cheer(els,S.b);
 if(!win)return endRun();const run=dead;setTimeout(()=>{if(run===dead)isOver(S)?endRun():shop()},1250)}
// A missed goal ends the run for good. A Daily also ends after its last round, and stays on its result until the next day.
function endRun(){S.over=true;save();recordRun(S);track(S,{day:today()});result()}
function result(){show(resultHtml(S,challenge));hud();relics();scrollTo(0,0);clock();const on=(id,f)=>{const e=$(id);if(e)e.onclick=f};
 on('again',()=>start(S.mode));on('toFree',()=>go('free'));on('toDaily',()=>go('daily'));on('seeStats',openStats);
 on('share',async()=>{const how=await share(S);$('shareNote').textContent={copied:'Copied. Paste it to a friend.',failed:'Sharing didn’t work in this browser.'}[how]||'';if(how==='shared'||how==='copied')track(S,{day:today(),shared:true})})}
function shop(){S.paid=payday(S);reseed(S,'shop');S.shop={...stock(S),reroll:2};shopDraw();scrollTo(0,0);hud();relics()}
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
function round(){dead++;reseed(S,'round');if(S.rounds.length)track(S,{day:today()});busy=false;armed=null;sel=-1;setLevel(S);S.shop=null;S.score=0;S.meter=0;S.used=false;S.frenzy=0;S.on=true;
 const nw=S.newGem,seen={...S.seen};S.newGem=null;
 const want=S.lvl===2?m=>m.len===4&&!m.cs.includes(COIN):S.lvl===4&&S.colors===6?m=>m.cs.includes(5):nw?m=>m.ps.includes(nw):S.lvl===0?m=>m.cs.includes(COIN):()=>true;let m;
 for(let t=0;t<900&&!m;t++){S.seen={...seen};S.b=fresh(S);if(nw&&S.lvl!==2){const g=S.b[rnd(64)];if(g.c!==COIN)g.p=nw}m=moves(S.b).find(want)}
 m=m||moves(S.b)[0];hinted=[m.i,m.j];lay();
 $('tip').textContent=['Line up gems to score. Line up coins to earn money for the shop. Start with the highlighted pair.',nw?`${P[nw].n} gems are in play. Match the highlighted one to set it off.`:'Line up more coins to afford more next time.','New: four gems in a line leave a special gem behind. Five leave a Prism. Longer coin lines pay a bonus.','New: chains fill Frenzy, 10 seconds of free moves.',S.colors===6?'New: amethysts are mixed in, so matches are rarer.':'Your missing color keeps the sixth one away.'][S.lvl]||'Nothing new this round. Just a bigger goal.';save()}
setInterval(()=>{if(S?.on&&!busy)glint()},2600);
function lay(){clear();els.forEach(e=>e.remove());els.clear();show('');relics();bag();draw();hud();$('calc').textContent=''}
// Pick up a saved round exactly where it was left.
function resume(){S.b.forEach((g,i)=>g.id='s'+i);lay();$('tip').textContent='Welcome back. Your round is just as you left it.';if(!isDaily()&&S.score>=targetFor(S))endRound();else clockEnd()}
function start(mode,began=true){S={...newRun(mode,RATE,COINS),rounds:[],session:Date.now(),began};useRandom(S);round()}
function startDaily(){S={...newDaily(today()),began:false};useRandom(S);round()}
function tap(i){if(busy||!S.on)return;cur=i;if(armed!==null){const k=S.items.splice(armed,1)[0];armed=null;sel=-1;hinted=[];return void playOut(null,k==='hammer'?[i]:[i,...around(i,1)],true)}if(spent())return;if(sel>=0&&nb(sel).includes(i))return swap(sel,i);sel=sel===i?-1:i;draw()}
let dn=null;const cell=e=>{const r=board.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*N),y=Math.floor((e.clientY-r.top)/r.height*N);return x<0||y<0||x>=N||y>=N?-1:y*N+x};
board.addEventListener('pointerdown',e=>{dn={i:cell(e),x:e.clientX,y:e.clientY}});
addEventListener('pointermove',e=>{if(!dn||dn.i<0)return;const dx=e.clientX-dn.x,dy=e.clientY-dn.y,t=board.clientWidth/N*.45;if(Math.max(Math.abs(dx),Math.abs(dy))<t)return;const j=dn.i+(Math.abs(dx)>Math.abs(dy)?Math.sign(dx):Math.sign(dy)*N),i=dn.i;dn=null;if(armed===null&&nb(i).includes(j))swap(i,j)});
addEventListener('pointerup',()=>{if(dn&&dn.i>=0)tap(dn.i);dn=null});addEventListener('pointercancel',()=>dn=null);
board.addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-N,ArrowDown:N}[e.key];if(d){e.preventDefault();if(busy)return;const j=cur+d;if(!nb(cur).includes(j))return;if(sel===cur)swap(cur,j);else{cur=j;draw()}}else if(e.key==='Enter'||e.key===' '){e.preventDefault();if(armed!==null)tap(cur);else if(!busy){sel=sel===cur?-1:cur;draw()}}});
$('giveup').onclick=()=>endRound();
$('hint').onclick=()=>{if(busy||!S.on)return;const m=moves(S.b);const q=m[Math.floor(Math.random()*m.length)];hinted=[q.i,q.j];draw()};
$('restart').onclick=()=>openHelp('new');$('ask').onclick=()=>openHelp('help');
try{sound=localStorage.getItem('gemSound')!=='off'}catch{}
$('snd').setAttribute('aria-pressed',sound);
$('snd').onclick=()=>{sound=!sound;$('snd').setAttribute('aria-pressed',sound);try{localStorage.setItem('gemSound',sound?'on':'off')}catch{}};
// One dialog, three uses: 'start' before a first game, 'help' from the question mark, 'new' before dropping a run.
let ask='help',pace='moves';
const HOW=[[gem(1),'Swap two neighboring gems to line up three or more of a kind.'],[gem(2,'star'),'Reach the round’s goal before you run out of moves. Chains and longer lines score more.'],[gem(COIN),'Line up coins to earn money. Between rounds, spend it in the shop on special gems, relics and items.'],[gem(5),'If you miss a goal, the run ends and the next one starts from round 1.']];
const HOW_DAILY=[HOW[0],[gem(2,'star'),'Play all your moves. Every point counts, and reaching the goal takes you to the next of 5 rounds.'],HOW[2],[gem(5),'Everyone gets the same boards today. You get one try, and a new Daily opens at midnight.']];
const how=list=>$('how').innerHTML=list.map(([g,t])=>`<li>${g}<span>${t}</span></li>`).join('');
function setPace(m){pace=m;document.querySelectorAll('#pace button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===m))}
function openHelp(kind){ask=kind;const daily=isDaily();how(daily?HOW_DAILY:HOW);const mid=S.lvl>0||S.plain>0||!!S.shop;setPace(S.mode);
 const friend=daily&&kind==='start'?challengeNote(challenge):'';$('friend').textContent=friend;$('friend').hidden=!friend;
 $('helpT').textContent={start:daily?'Today’s Daily':'Welcome to Gem Game',help:'How to play',new:'Start a new run?'}[kind];
 $('helpP').textContent={start:daily?`${dateLabel(S.day)}. The same puzzle for everyone, once a day.`:'A quiet little puzzle. Here’s all you need to know.',help:'Your game is paused while you read.',new:'This run will end, and you’ll begin again from round 1.'}[kind];
 $('how').hidden=kind==='new';$('pace').hidden=daily||kind==='help'||kind==='start'&&mid;
 $('helpGo').textContent={start:'Start',help:'Back to the game',new:'Start new run'}[kind];$('helpNo').hidden=kind!=='new'&&!(daily&&kind==='start');$('helpNo').textContent=kind==='new'?'Keep playing':'Free play instead';
 $('help').showModal();$('help').scrollTop=0;$('helpT').focus({preventScroll:true})}
document.querySelectorAll('#pace button').forEach(b=>b.onclick=()=>setPace(b.dataset.mode));
$('helpNo').onclick=()=>{$('help').close();if(ask==='start')go('free')};
$('helpGo').onclick=()=>{$('help').close();if(ask==='new'&&S.rounds.length)recordRun(S);if(ask==='new'||ask==='start'&&pace!==S.mode)start(pace);else if(ask==='start'){S.began=true;save()}};
$('help').addEventListener('cancel',e=>{if(ask==='start')e.preventDefault()});

$('frenzy').onclick=()=>{if(busy||!S.on||S.meter<20||S.used)return;S.used=true;S.frenzy=10;$('tip').textContent='Free moves! The clock waits while chains play out.';call('Frenzy');hud();save()};
// The run is saved after every move and in the shop. A refresh picks up where you were, so it can't be used to retry a round.
// Free play and the Daily are saved side by side, so switching between them loses nothing.
function save(){try{if(isDaily())localStorage.setItem('gemDaily',JSON.stringify(S));else if(S.over)localStorage.removeItem('gemRun');else localStorage.setItem('gemRun',JSON.stringify(S))}catch{}}
function load(which){try{const d=JSON.parse(localStorage.getItem(which==='daily'?'gemDaily':'gemRun'));if(d?.v!==4||which==='daily'&&d.day!==today())return null;
 if(which==='free'){d.rounds??=Array.from({length:d.lvl},()=>['won',0]);d.session??=Date.now()}return d}catch{return null}}
addEventListener('pagehide',()=>{if(S.on&&!busy)save()});

// ---- Daily, Free play and stats ----
let challenge=null;
function go(which){if(S){if(busy)return;if(S.on)save()}dead++;armed=null;sel=-1;hinted=[];$('help').close();
 for(const b of document.querySelectorAll('#modes button'))b.setAttribute('aria-pressed',b.dataset.go===which);try{localStorage.setItem('gemMode',which)}catch{}
 S=load(which);useRandom(S);
 if(!S||!S.began&&!S.lvl&&!S.plain)which==='daily'?startDaily():start('moves',false);
 else if(S.over){S.on=false;els.forEach(e=>e.remove());els.clear();bag();result()}
 else if(S.shop){S.on=false;relics();bag();hud();shopDraw()}
 else if(S.b&&S.on)resume();else round();
 if(!S.began&&!S.over)openHelp('start')}
document.querySelectorAll('#modes button').forEach(b=>b.onclick=()=>{if(b.getAttribute('aria-pressed')!=='true')go(b.dataset.go)});
function openStats(){$('statsIn').innerHTML=statsHtml();$('stats').showModal();$('stats').scrollTop=0;$('statsT').focus({preventScroll:true})}
$('chart').onclick=openStats;$('statsNo').onclick=()=>$('stats').close();
// Counts down to the next Daily on the result screen, then offers it.
function clock(){const e=$('next');if(!e||!isDaily())return;if(today()===S.day)$('countdown').textContent=untilMidnight();
 else if(!$('newDaily')){e.innerHTML='<button class="go" id="newDaily">Play the new Daily</button>';$('newDaily').onclick=()=>go('daily')}}
setInterval(clock,1000);
// A Daily left waiting on its start prompt overnight becomes the new day's.
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&isDaily()&&!S.began&&S.day!==today())go('daily')});
// A friend's link opens the Daily. The score to beat is remembered until that day is over.
{const c=readChallenge(location.search);try{if(c)localStorage.setItem('gemChallenge',JSON.stringify(c));challenge=c||JSON.parse(localStorage.getItem('gemChallenge'));if(!c&&challenge?.day<today())challenge=null}catch{challenge=c}
 if(c)history.replaceState(null,'',location.pathname);
 let last='free';try{last=localStorage.getItem('gemMode')||last}catch{}
 go(c||last==='daily'?'daily':'free')}
