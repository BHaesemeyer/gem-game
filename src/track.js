// Sends a snapshot of the current run to /api/track (worker/stats.js): on the first move, when a round
// starts or the run ends, and when the result is shared. Keep public/privacy.html in step with it.
// Tracking must never get in the way of the game, so every failure is swallowed.
//
// The player id is random. It is saved only once the server says it may be, which it never does in
// the EU. Until then each run uses its own id, kept in memory only, so a run that is picked up again
// after a reload is no longer tracked.
export const PLAYER='gemPlayer',OFF='gemTrackingOff'; // OFF is set on /privacy
const ids={};
const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const keyOf=R=>R.day==null?'free:'+R.session:'daily:'+R.day;

export function snapshot(R){
 const rounds=R.rounds.map(([status,score])=>[status,score]),over=rounds.some(([s])=>s==='lost')||R.day!=null&&rounds.length===5;
 if(!over)rounds.push(['started',0]);
 return {mode:R.day==null?'free':'daily',session:R.day==null?R.session:0,rounds}}

export function track(R,{day,first=false,shared=false}){
 try{
  if(localStorage.getItem(OFF))return;
  if(first)ids[keyOf(R)]=newId();
  const saved=localStorage.getItem(PLAYER),playerId=saved||ids[keyOf(R)];
  if(!playerId)return;
  fetch('/api/track',{method:'POST',keepalive:true,headers:{'content-type':'application/json'},
   body:JSON.stringify({playerId,idSaved:!!saved,dayIdx:R.day??day,shared,...snapshot(R)})})
  .then(async res=>{if(!res.ok)return;const {saveId}=await res.json();
   if(!saveId)localStorage.removeItem(PLAYER);
   else if(!localStorage.getItem(PLAYER)&&!localStorage.getItem(OFF))localStorage.setItem(PLAYER,playerId)})
  .catch(()=>{})
 }catch{}}
