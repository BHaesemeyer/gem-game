// Plays whole runs with a simple bot and prints score, win rate and coins per round.
// Usage: npm run balance -- 500
// The bot ignores items and Frenzy and buys at random, so treat wins as a low estimate.
import {rnd, COIN, GEMS, RELICS, moves, fresh, resolve, TARGETS, targetFor, setLevel, newRun, payday, stock} from '../src/engine.js';
const RUNS=+process.argv[2]||250;
function rd(R,greed){setLevel(R);R.b=fresh(R);let s=0,k=0,c0=R.coins,at=null;const T=targetFor(R);while(R.left>0&&k++<60){const ms=moves(R.b);let m=ms[0],best=-1;
 for(let t=0;t<7;t++){const q=ms[rnd(ms.length)],v=q.len+q.ps.length*2+(q.cs.includes(COIN)?greed:0);if(v>best){best=v;m=q}}
 [R.b[m.i],R.b[m.j]]=[R.b[m.j],R.b[m.i]];const it=resolve(R.b,R,[m.i,m.j]);let r;while(!(r=it.next()).done);R.left+=r.value.gain-1;s+=r.value.score;R.coins+=r.value.pay;
 if(at===null&&s>=T){at={left:R.left,coins:R.coins}}}
 return {s,at}}
function buy(R){const st=stock(R);const o=[...st.gems.map(g=>['g',g,GEMS[g]]),...st.relics.map(g=>['r',g,RELICS[g]])].sort(()=>Math.random()-.5);let n=0;for(const [t,g,c] of o)if(R.coins>=c){R.coins-=c;n++;if(t==='g')R.gems[g]=(R.gems[g]||0)+1;else if(R.relics.length<5){R.relics.push(g);if(g==='iou')R.coins+=15}}return n}
const q=(a,p)=>Math.round(a.sort((x,y)=>x-y)[Math.floor(p*a.length)]);
for(const greed of [0,2]){const S=[[],[],[],[],[]],C=[[],[],[],[],[]],B=[[],[],[],[],[]],W=[0,0,0,0,0];for(let t=0;t<RUNS;t++){const R=newRun('moves',.02,.12);for(let l=0;l<5;l++){R.lvl=l;const x=rd(R,greed);S[l].push(x.s*TARGETS[l]/targetFor(R));if(x.at){W[l]++;R.left=x.at.left;R.coins=x.at.coins}C[l].push(R.coins);payday(R);B[l].push(buy(R))}}
 for(let l=0;l<5;l++)console.log('greed',greed,'round',l+1,'score',[.1,.25,.5,.75,.9].map(p=>q(S[l],p)).join(' '),'win',(W[l]/RUNS).toFixed(2),'coins',[.1,.5,.9].map(p=>q(C[l],p)).join('/'),'buys',(B[l].reduce((a,b)=>a+b)/RUNS).toFixed(1))}
