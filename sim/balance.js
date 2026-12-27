// Shows how far each kind of simulated player gets in Free play, and how often each round is beaten.
// Usage: npm run balance -- 200 (runs per player; the experts are slow, so they play a tenth as many)
// A strong build should get further, but nobody should be unstoppable.
import {PLAYERS, playRun} from './players.js';
import {targetFor} from '../src/engine.js';
const RUNS=+process.argv[2]||200,CAP=40;
console.log('goals',Array.from({length:15},(_,lvl)=>targetFor({lvl,relics:[]})).join(' '));
for(const [name,player] of Object.entries(PLAYERS)){const n=player.plan?Math.max(10,RUNS/10|0):RUNS,ends=[],tried=[],won=[];
 for(let i=0;i<n;i++)ends.push(playRun(player,{cap:CAP,onRound:(R,o)=>{tried[R.lvl]=(tried[R.lvl]||0)+1;won[R.lvl]=(won[R.lvl]||0)+o.won}}).beaten);
 ends.sort((a,b)=>a-b);const at=p=>ends[Math.floor(p*(n-1))];
 console.log(name.padEnd(16),`rounds beaten: typical ${at(.5)}, unlucky ${at(.1)}, lucky ${at(.9)}, best ${at(1)}, unstoppable ${ends.filter(x=>x>=CAP).length}/${n}`,'| beat each round %',tried.slice(0,12).map((t,l)=>Math.round(100*won[l]/t)).join(' '))}
