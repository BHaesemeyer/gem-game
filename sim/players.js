// Simulated players, from someone tapping the first match they see to an expert chasing one build.
// Each plays whole Free play runs, shop included, until a goal is missed.
import {rnd, COIN, GEMS, RELICS, ITEMS, moves, fresh, resolve, targetFor, setLevel, newRun, payday, stock, owned} from '../src/engine.js';

// What each kind of expert buys, best first. Anything not listed is left on the shelf.
const BUILDS={
 allround:{relics:['crown','album','purist','abacus','coin','well','snow','slow','fuse','tall','last','lens'],gems:['prism','star','bell','beam','bomb','drill','glass']},
 moves:{relics:['dice','crown','album','midas','fuse','tall','long'],gems:['hourglass','prism','egg']},
 chain:{relics:['fuse','dice','crown','cross','album','keg'],gems:['prism','beam','drill','bomb','bell','spark']},
 coins:{relics:['pockets','mint','piggy','midas','magnet','crown','well'],gems:['prism','beam','bomb','star']},
 plain:{relics:['purist','crown','coin','snow','abacus','tall','well','four','lens'],gems:[]},
 value:{relics:['dice','crown','album','tall','lens','midas'],gems:['star','bell','vault','prism','glass']},
 bells:{relics:['dice','crown','album','fuse','midas'],gems:['bell','prism']}};
// look: how many of the possible moves they notice. plan: they judge a move by playing it out in their head.
// free: moves they fit into Frenzy. sees: they value special gems and coins.
export const PLAYERS={
 beginner:{look:3,free:4},
 casual:{look:7,free:6,sees:true},
 careful:{look:12,free:8,sees:true,items:true,build:'allround'},
 ...Object.fromEntries(Object.keys(BUILDS).map(b=>['expert '+b,{plan:true,free:12,items:true,rerolls:true,build:b}]))};

function* pick(a,n){for(let k=0;k<n;k++)yield a[rnd(a.length)]}
const swap=(b,m)=>{[b[m.i],b[m.j]]=[b[m.j],b[m.i]]};
const run=(b,R,m)=>{swap(b,m);const it=resolve(b,R,[m.i,m.j]);let r;while(!(r=it.next()).done);return r.value};
function choose(R,p){const ms=moves(R.b);let best=-1,m=ms[0];
 for(const q of p.plan?ms:pick(ms,p.look)){let v;
  // An expert knows what a move does, but not which gems will fall in.
  if(p.plan){const o=run(R.b.map(g=>({...g})),{...R,seen:{},popped:{}},q);v=o.score*(1+.5*Math.min(o.gain,4))+o.pay*targetFor(R)*.015}
  else v=q.len+(p.sees?q.ps.length*2+(q.cs.includes(COIN)?2:0):0);
  if(v>best){best=v;m=q}}
 return m}
const take=(R,k)=>{const i=R.items.indexOf(k);if(i<0)return false;R.items.splice(i,1);return true};
export function playRound(R,p,maxMoves=600){setLevel(R);R.b=fresh(R);R.score=0;let meter=0,used=false,free=0,n=0;const goal=targetFor(R);
 while(R.score<goal){
  if(R.left<=0&&free<=0){if(R.lvl>=3&&!used&&meter>=20){used=true;free=p.free}else if(take(R,'candle'))R.left+=5;else return {won:false,n}}
  if(++n>maxMoves)return {won:true,n,stuck:true};
  if(!R.tonic&&take(R,'tonic'))R.tonic=true;
  const o=run(R.b,R,choose(R,p));if(free>0)free--;else R.left--;
  R.left+=o.gain;R.score+=o.score;R.coins+=o.pay;if(R.lvl>=3&&!used&&o.casc>1)meter+=o.casc}
 return {won:true,n}}
function shop(R,p){const plan=BUILDS[p.build];let again=2;
 for(let visit=0;visit<(p.rerolls?6:1);visit++){const s=stock(R);
  if(!plan){const all=[...s.gems.map(k=>['g',k,GEMS[k]]),...s.relics.map(k=>['r',k,RELICS[k]]),...s.items.map(k=>['i',k,ITEMS[k]])];
   for(const [t,k,c] of all.sort(()=>Math.random()-.5))if(R.coins>=c){if(t==='g')R.gems[k]=(R.gems[k]||0)+1;else if(t==='r'){if(R.relics.length>=5)continue;R.relics.push(k);if(k==='iou')R.coins+=15}else{if(!p.items||R.items.length>=3)continue;R.items.push(k)}R.coins-=c}
   return}
  const rank=k=>{const i=plan.relics.indexOf(k);return i<0?99:i};
  for(const k of s.relics.filter(k=>rank(k)<99).sort((a,b)=>rank(a)-rank(b))){
   if(R.relics.length>=5){const worst=[...R.relics].sort((a,b)=>rank(b)-rank(a))[0];if(rank(worst)<=rank(k)||R.coins+(RELICS[worst]>>1)<RELICS[k])continue;R.relics=R.relics.filter(q=>q!==worst);R.coins+=RELICS[worst]>>1}
   if(R.coins>=RELICS[k]){R.coins-=RELICS[k];R.relics.push(k)}}
  for(const k of plan.gems.filter(k=>s.gems.includes(k)))if(R.coins>=GEMS[k]&&owned(R)<20){R.coins-=GEMS[k];R.gems[k]=(R.gems[k]||0)+1}
  for(const k of ['tonic','candle'])if(p.items&&s.items.includes(k)&&R.items.length<3&&R.coins>=ITEMS[k]&&(R.relics.length>3||R.coins>12)){R.coins-=ITEMS[k];R.items.push(k)}
  if(R.coins<again+5||p.build==='coins'&&R.coins<60)return;R.coins-=again++}}
// Rounds beaten before the first miss. Anyone still going at `cap` is counted as unstoppable.
export function playRun(p,{cap=60,onRound}={}){const R=newRun(.02,.12);
 for(;R.lvl<cap;R.lvl++){const o=playRound(R,p);onRound?.(R,o);if(!o.won)return {beaten:R.lvl,R};if(o.stuck)return {beaten:cap,R,stuck:R.lvl+1};payday(R);shop(R,p)}
 return {beaten:cap,R}}
