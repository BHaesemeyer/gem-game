// The results screen, the stats panel and sharing.
import {DAILY_ROUNDS, today, dateLabel, totalOf, clearedOf, shareText} from './daily.js';
import {loadHistory, loadFree, computeStats} from './stats.js';

export const TIP_URL='https://ko-fi.com/degeneratedesigner';
const fmt=n=>Math.round(n).toLocaleString('en-US'),plural=(n,w)=>`${fmt(n)} ${w}${n===1?'':'s'}`;
export const tipLink=()=>`<a class="tiplink" href="${TIP_URL}" target="_blank" rel="noopener noreferrer">Enjoying Gem Game? Leave a tip ☕</a>`;

const roundRows=R=>`<ul class="rounds">${R.rounds.map(([status,score],i)=>`<li class="${status}"><span>Round ${i+1}</span><em>${status==='won'?'Beaten':'Missed'}</em><b>${fmt(score)}</b></li>`).join('')}</ul>`;

// What to say about a friend's score, before and after playing.
export function challengeNote(c,R){
 if(!c)return '';
 const now=today();if(R&&c.day!==R.day)return '';
 if(!R&&c.day>now)return `Your friend scored ${fmt(c.score)} on ${dateLabel(c.day)}. That Daily opens for you at midnight.`;
 if(!R&&c.day<now)return `Your friend scored ${fmt(c.score)} on ${dateLabel(c.day)}. That day is over, but today’s Daily is open.`;
 if(!R)return `Your friend scored ${fmt(c.score)} today. Can you beat it?`;
 const d=totalOf(R)-c.score;
 return d>0?`You beat your friend by ${plural(d,'point')}.`:d<0?`Your friend is ahead by ${plural(-d,'point')}. Try again tomorrow.`:'You tied with your friend.'}

export function resultHtml(R,challenge){
 const daily=R.day!=null,n=clearedOf(R),note=daily?challengeNote(challenge,R):'';
 return `<div class="result"><h2>${daily?(n===DAILY_ROUNDS?'Daily complete!':'Nicely played'):`You reached round ${R.lvl+1}`}</h2>
 <p>${daily?`Daily for ${dateLabel(R.day)}, ${plural(n,'round')} beaten`:R.lvl+1>(R.before||0)?(R.before?`Your furthest yet. It was round ${R.before} before.`:'That’s the one to beat next time.'):R.lvl+1===R.before?'That matches your best.':`Your best is round ${R.before}.`}</p>
 <b class="total">${fmt(totalOf(R))}</b><p class="unit">points</p>
 ${note?`<p class="friend">${note}</p>`:''}${roundRows(R)}
 <div class="stack">${daily?'<button class="go" id="share">Share and challenge a friend</button>':'<button class="go" id="again">Start a new run</button>'}
 <button id="seeStats">See your stats</button>${daily?'<button id="toFree">Keep going in Free play</button>':'<button id="toDaily">Play today’s Daily</button>'}</div>
 <p id="shareNote" role="status"></p>${daily?'<p id="next">Next Daily in <b id="countdown"></b></p>':''}${tipLink()}</div>`}

const tile=(value,label)=>`<div><b>${value}</b><span>${label}</span></div>`;
export function statsHtml(){
 const h=loadHistory(),s=computeStats(h),f=loadFree(),top=Math.max(1,...s.recent.map(g=>g.total)),most=Math.max(1,...s.ended);
 const bar=(label,n,max,value)=>`<li><span>${label}</span><i><u style="width:${Math.max(n?3:0,100*n/max)}%"></u></i><b>${value}</b></li>`;
 return `<h3>Daily</h3><div class="tiles">${tile(fmt(s.games),'Played')}${tile(fmt(s.streak),'Day streak')}${tile(fmt(s.maxStreak),'Best streak')}${tile(fmt(s.best),'High score')}${tile(fmt(s.avg),'Average score')}${tile(fmt(s.clears),'Beat all 5')}</div>
 ${s.games?`<h3>Recent scores</h3><ul class="bars">${s.recent.map(g=>bar(dateLabel(g.day).replace(/,.*/,''),g.total,top,fmt(g.total))).reverse().join('')}</ul>
 <h3>Rounds beaten</h3><ul class="bars">${s.ended.map((n,i)=>bar(i===DAILY_ROUNDS?'All 5':i,n,most,fmt(n))).join('')}</ul>`:'<p>Finish a Daily to start your streak.</p>'}
 <h3>Free play</h3><div class="tiles">${tile(fmt(f.runs),'Runs')}${tile(fmt(f.bestScore),'High score')}${tile(fmt(f.bestRound),'Furthest round')}</div>
 <p class="small">These stats live in this browser. <a href="/privacy">Privacy</a></p>`}

// Opens the phone's share sheet, or copies the text where there is none. Says what happened:
// 'shared', 'copied', 'cancelled' or 'failed'.
export async function share(R){
 const text=shareText(R);
 if(navigator.share)try{await navigator.share({text});return 'shared'}catch(e){if(e.name==='AbortError')return 'cancelled'}
 try{await navigator.clipboard.writeText(text);return 'copied'}catch{return 'failed'}}
