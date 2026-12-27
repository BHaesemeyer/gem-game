// The player's own stats, kept in this browser only.
import {today, totalOf, clearedOf, DAILY_ROUNDS} from './daily.js';

const HISTORY='gemHistory',FREE='gemFree';
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}};
const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};

export const loadHistory=()=>{const h=read(HISTORY,[]);return Array.isArray(h)?h:[]};
export const loadFree=()=>({runs:0,bestScore:0,bestRound:0,...read(FREE,{})});

// Adds a finished run. A Daily counts once, however often this is called for it.
export function recordRun(R){
 const total=totalOf(R),cleared=clearedOf(R);
 if(R.day!=null){
  const h=loadHistory();if(h.some(g=>g.day===R.day))return;
  write(HISTORY,[...h,{day:R.day,total,cleared}].sort((a,b)=>a.day-b.day))}
 else{
  const f=loadFree();
  write(FREE,{runs:f.runs+1,bestScore:Math.max(f.bestScore,total),bestRound:Math.max(f.bestRound,R.rounds.length)})}}

export function computeStats(history,now=today()){
 const days=new Set(history.map(g=>g.day)),games=history.length;
 // Today's Daily may still be waiting to be played, so a streak that ends yesterday is alive.
 let streak=0;for(let d=days.has(now)?now:now-1;days.has(d);d--)streak++;
 let best=0;for(const d of days)if(!days.has(d-1)){let n=1;while(days.has(d+n))n++;best=Math.max(best,n)}
 const sum=history.reduce((a,g)=>a+g.total,0);
 const ended=Array.from({length:DAILY_ROUNDS+1},(_,n)=>history.filter(g=>g.cleared===n).length);
 return {games,streak,maxStreak:best,best:Math.max(0,...history.map(g=>g.total)),avg:games?Math.round(sum/games):0,
  clears:ended[DAILY_ROUNDS],ended,recent:history.slice(-7)}}
