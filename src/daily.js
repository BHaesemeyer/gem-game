// The Daily challenge: one run per day, with the same boards and shops for everyone.
// No page code in here, so tests can use it too.
import {newRun} from './engine.js';

export const DAILY_ROUNDS=5;
export const SITE='https://gems.dungeonsanddegenerates.com';
const EPOCH=Date.UTC(2025,0,1),DAY=86400000;
const fmt=n=>Math.round(n).toLocaleString('en-US');

// Days since January 1, 2025 on the player's own calendar, so a new Daily starts at their midnight.
export const today=(now=new Date())=>Math.floor((Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())-EPOCH)/DAY);
export const dateLabel=day=>new Date(EPOCH+day*DAY).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'});
export const untilMidnight=(now=new Date())=>{const s=Math.max(0,Math.floor((new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)-now)/1000)),p=n=>String(n).padStart(2,'0');return `${Math.floor(s/3600)}:${p(Math.floor(s/60)%60)}:${p(s%60)}`};

// A run's score is every round added up. R.rounds holds [status, score] for the rounds already over.
export const newDaily=day=>({...newRun('moves',.02,.12),day,rounds:[]});
export const totalOf=R=>R.rounds.reduce((sum,[,score])=>sum+score,0);
export const clearedOf=R=>R.rounds.filter(([status])=>status==='won').length;
export const isOver=R=>R.rounds.some(([status])=>status==='lost')||R.day!=null&&R.rounds.length>=DAILY_ROUNDS;

// A shared link carries the day and the score to beat, such as /?c=726-48250.
export const challengeLink=R=>`${SITE}/?c=${R.day}-${totalOf(R)}`;
export function readChallenge(search){
 const m=/^(\d{1,5})-(\d{1,9})$/.exec(new URLSearchParams(search).get('c')||'');
 return m?{day:+m[1],score:+m[2]}:null}
export function shareText(R){
 const n=clearedOf(R),lines=R.rounds.map(([status,score],i)=>`${status==='won'?'💎':'🪨'} Round ${i+1} · ${fmt(score)}`);
 return [`Gem Game Daily · ${dateLabel(R.day)}`,`${fmt(totalOf(R))} points · ${n} of ${DAILY_ROUNDS} rounds`,'',...lines,'','Can you beat me?',challengeLink(R)].join('\n')}
