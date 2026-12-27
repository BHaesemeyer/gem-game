// Game rules only: no page code in here, so tests and the simulator can use it too.
export const N=8,CAP=8,POINT=10;
export const nb=i=>{const x=i%N,y=(i/N)|0,o=[];if(x)o.push(i-1);if(x<N-1)o.push(i+1);if(y)o.push(i-N);if(y<N-1)o.push(i+N);return o};
export const around=(i,r)=>{const x=i%N,y=(i/N)|0,o=[];for(let Y=Math.max(0,y-r);Y<=Math.min(N-1,y+r);Y++)for(let X=Math.max(0,x-r);X<=Math.min(N-1,x+r);X++)if(X!==x||Y!==y)o.push(Y*N+X);return o};
let uid=1;
// All luck in the rules comes from rand(). Free play uses Math.random. A Daily run carries its own
// stream in R.rs, so the same moves on the same day always turn out the same, even after a reload.
let rand=Math.random;
export const useRandom=R=>{rand=R?.rs==null?Math.random:()=>{R.rs=(R.rs+0x6D2B79F5)|0;let t=Math.imul(R.rs^(R.rs>>>15),1|R.rs);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296}};
// Restarts a Daily's stream at each round and shop, so everyone gets the same start there whatever they did before.
export const reseed=(R,stage)=>{if(R.day==null)return;let h=2166136261;for(const c of `${R.day}/${R.lvl}/${stage}`)h=Math.imul(h^c.charCodeAt(0),16777619);R.rs=h|0;useRandom(R)};
export const rnd=n=>Math.floor(rand()*n);
export const COIN=6; // coins are a seventh tile that only matches other coins
// Shop prices, in coins.
export const GEMS={bomb:5,spark:5,beam:5,drill:5,star:4,glass:4,seed:6,bell:6,vault:4,egg:6,hourglass:6,prism:8};
export const ALL=Object.keys(GEMS);
export const RELICS={lens:8,abacus:10,album:8,cross:7,slow:7,snow:8,fuse:8,crown:10,dice:8,purist:7,coin:8,long:7,last:8,four:10,tall:8,keg:10,magnet:7,piggy:7,pockets:10,toll:7,mint:7,well:8,midas:8,iou:0};
export const ITEMS={hammer:1,dynamite:3,candle:4,shuffle:1,rain:3,tonic:3};
// R is the run: {gems:{type:copies}, rate per copy, coinRate, coins, relics:[ids], items:[ids], left, ...}
export const owned=R=>Object.values(R.gems).reduce((a,n)=>a+n,0);
export const special=R=>Math.min(.3,R.rate*owned(R))*(R.relics.includes('dice')?2:1);
export function pickType(R){const w=p=>R.gems[p]*(p==='bomb'&&R.relics.includes('keg')?1.5:1),k=Object.keys(R.gems);let x=rand()*k.reduce((a,p)=>a+w(p),0);for(const p of k)if((x-=w(p))<0)return p;return k[0]||null}
export const roll=R=>rand()<R.coinRate?COIN:rnd(R.colors);
export function mk(R,c=roll(R),force){const p=c===COIN?null:force||(rand()<special(R)?pickType(R):null);if(p)R.seen[p]=(R.seen[p]||0)+1;return {id:uid++,c,p}}
export function runs(b){const out=[];
 for(const [dir,at] of [['h',(l,k)=>l*N+k],['v',(l,k)=>k*N+l]])for(let l=0;l<N;l++)for(let k=0;k<N;){const c=b[at(l,k)].c;let e=k+1;while(e<N&&b[at(l,e)].c===c)e++;
  if(e-k>=3){const cells=[];for(let j=k;j<e;j++)cells.push(at(l,j));out.push({c,cells,dir,len:e-k})}k=e}
 return out}
export function moves(b){const out=[];for(let i=0;i<N*N;i++)for(const j of [i%N<N-1?i+1:-1,i+N<N*N?i+N:-1]){if(j<0||b[i].c===b[j].c)continue;[b[i],b[j]]=[b[j],b[i]];const r=runs(b);if(r.length)out.push({i,j,len:Math.max(...r.map(q=>q.len)),cs:r.map(q=>q.c),ps:r.flatMap(q=>q.cells.map(k=>b[k].p)).filter(Boolean)});[b[i],b[j]]=[b[j],b[i]]}return out}
export function fresh(R){let b,cs;do{cs=[];for(let i=0;i<N*N;i++){let c;do c=roll(R);while((i%N>1&&cs[i-1]===c&&cs[i-2]===c)||(i>=2*N&&cs[i-N]===c&&cs[i-2*N]===c));cs.push(c)}b=cs.map(c=>({c}))}while(!moves(b).length);return cs.map(c=>mk(R,c))}
// One move, one step at a time. Score = gem value x 10 x multiplier. Only natural matches raise the multiplier; power bursts just add gems.
export function* resolve(b,R,swap,pre){const has=r=>R.relics.includes(r),hit=new Set(),kinds=new Set();const by={},plus=(k,n)=>{by[k]=(by[k]||0)+n};let val=0,mult=0,casc=0,gain=0,pay=0,r;
 const last=R.left<=5,room=hasCap(R)?GIVE-(R.given||0):Infinity;
 while(((r=runs(b)).length||pre)&&casc<CAP){casc++;mult++;const done=new Set(),matched=new Map();
  for(const q of r){if(has('abacus')&&q.len>3){mult+=3;plus('abacus',3);hit.add('abacus')}if(q.c===COIN&&q.len>3)pay+=q.len>4?5:2;for(const i of q.cells)matched.set(i,q.dir)}
  let wave=new Set([...matched.keys(),...(pre||[])]),first=true;pre=null;
  while(wave.size){wave.forEach(i=>done.add(i));const next=new Set(),fx=[],conv=[],eggs=[],add=j=>{if(!done.has(j))next.add(j)};
   if(!first&&has('fuse')){mult++;plus('fuse',1);hit.add('fuse')}
   for(const i of wave){const g=b[i],x=i%N,y=(i/N)|0;let v=1;
    if(g.p){kinds.add(g.p);R.popped[g.p]=(R.popped[g.p]||0)+1;fx.push({p:g.p==='hourglass'&&gain>=room?'lost':g.p,c:g.c,i})}
    if(first)R.plain++;else R.power++;
    if(g.c===COIN){if(matched.has(i)&&first||has('magnet')){pay++;fx.push({p:'coin',c:COIN,i});if(!matched.has(i))hit.add('magnet')}else fx.push({p:'lost',c:COIN,i});if(has('mint'))v=0}
    if(g.p&&has('midas')){pay++;plus('midas',1);hit.add('midas')}
    if(g.p==='star')v=8;else if(g.p==='glass')v=4;else if(g.p==='vault')v=2+2*(g.age||0);
    if(has('lens')&&g.c===0){plus('lens',2*v);v*=3;hit.add('lens')}
    if(has('dice')&&!g.p){plus('dice',-v/2);v*=.5}
    if(has('tall')&&matched.has(i)){const k=matched.get(i)==='v'?3:.5;plus('tall',v*(k-1));hit.add('tall');v*=k}
    val+=v;
    if(g.p==='bomb')around(i,has('keg')?2:1).forEach(add);
    else if(g.p==='spark'){for(let k=0;k<3;k++){const j=rnd(N*N);add(j);fx.push({p:'zap',c:g.c,i,j})}}
    else if(g.p==='beam'||g.p==='drill')for(let k=0;k<N;k++){if(g.p==='beam'||has('cross'))add(y*N+k);if(g.p==='drill'||has('cross'))add(k*N+x)}
    else if(g.p==='prism')b.forEach((q,j)=>q.c===g.c&&add(j));
    else if(g.p==='seed')nb(i).forEach(j=>conv.push([j,g.c]));
    else if(g.p==='egg')for(let k=0;k<2;k++)eggs.push(rnd(N*N));
    else if(g.p==='bell')mult+=2;
    else if(g.p==='hourglass'&&gain<room)gain++;
    for(const j of nb(i))if(b[j].p==='glass')add(j)}
   yield {t:'pop',cells:[...wave],fx,val,mult,casc,pay};
   for(const [j,c] of conv)if(!done.has(j)&&!next.has(j))b[j].c=c;
   for(const j of eggs)if(!done.has(j)&&!next.has(j)&&!b[j].p&&b[j].c!==COIN&&owned(R)){b[j].p=pickType(R);R.seen[b[j].p]=(R.seen[b[j].p]||0)+1}
   wave=next;first=false}
  // Four in a line leaves a power gem behind; five leaves a Prism.
  const keepers={};if(R.shapes)for(const q of r)if(q.len>3&&q.c!==COIN){const i=swap&&q.cells.find(k=>swap.includes(k))||q.cells[1];keepers[i]=mk(R,q.c,q.len>4?'prism':pickType(R)||'bomb');keepers[i].from=(i/N)|0;done.delete(i)}
  for(const i in keepers)b[i]=keepers[i];swap=null;
  for(let x=0;x<N;x++){const keep=[];for(let y=N-1;y>=0;y--)if(!done.has(y*N+x))keep.push(b[y*N+x]);let up=0;for(let y=N-1;y>=0;y--)b[y*N+x]=keep[N-1-y]||Object.assign(mk(R),{from:-(++up)})}
  yield {t:'fall',val,mult,casc}}
 R.given=(R.given||0)+gain;
 b.forEach(g=>{if(g.p==='vault')g.age=Math.min(12,(g.age||0)+1)});
 if(has('mint')&&pay){plus('mint',pay);pay*=2;hit.add('mint')}
 let x=1;const used=kinds.size>0;
 if(has('pockets')){const n=Math.floor(R.coins/8);if(n){mult+=n;plus('pockets',n);hit.add('pockets')}}
 if(has('toll')&&R.coins>0){R.coins--;x*=by.toll=1.5;hit.add('toll')}
 if(has('well')){if(R.well){x*=by.well=3;hit.add('well')}R.well=pay>0}
 if(R.tonic){x*=3;R.tonic=false}
 if(has('slow')){if(used){if(R.slow){hit.add('slow');plus('slow',R.slow)}mult+=R.slow;R.slow=0}else R.slow++}
 if(has('snow')){if(R.snow){hit.add('snow');plus('snow',R.snow)}mult+=R.snow;R.snow=casc>1?R.snow+1:0}
 if(has('album')&&used){mult+=kinds.size;plus('album',kinds.size);hit.add('album')}
 if(has('purist')){x*=by.purist=used?.6:3;hit.add('purist')}
 if(has('coin')){x*=by.coin=rand()<.5?3:.5;hit.add('coin')}
 if(has('crown')){x*=by.crown=2;hit.add('crown')}
 if(has('last')){x*=by.last=last?3:.75;if(last)hit.add('last')}
 if(has('four')){x*=by.four=.4;hit.add('four')}
 if(runs(b).length||!moves(b).length){const h=runs(b).length>0;fresh(R).forEach((g,i)=>b[i]=g);yield {t:'reset',hot:h,val,mult,casc}}
 return {val,mult,x,casc,gain,pay,by,hit:[...hit],score:Math.round(val*POINT*mult*x)}}
// Goals. The Daily has these five.
export const TARGETS=[1400,2200,3500,5000,6500];
// Free play has no last round. Each goal is a bigger step up than the one before, so a run always ends somewhere,
// however strong the build. Run `npm run balance` after changing these.
export const FREE={first:900,step:1.35,climb:1.05,ease:.8}; // ease: from round 5, when amethysts make matches rarer
export const goalFor=(lvl,daily)=>daily?TARGETS[lvl]:FREE.first*FREE.step**lvl*FREE.climb**(lvl*(lvl-1)/2)*(lvl<4?1:FREE.ease);
export const targetFor=R=>{const goal=goalFor(R.lvl,R.day!=null)*(R.relics.includes('long')?1.25:1)*(R.relics.includes('iou')?1.15:1),unit=10**Math.max(2,Math.floor(Math.log10(goal))-1);return R.day!=null?Math.round(goal/100)*100:Math.round(goal/unit)*unit};
// The most moves Hourglasses can give back in one round. Without a limit, enough of them make a round last forever.
// Dailies up to day 725 were played without it.
export const GIVE=10;
const hasCap=R=>R.day==null||R.day>725;
export const limitFor=R=>20+(R.relics.includes('long')?7:0)-(R.relics.includes('crown')?6:0)-(R.relics.includes('fuse')?3:0);
export const setLevel=R=>{R.shapes=R.lvl>=2;R.colors=(R.lvl>=4?6:5)-(R.relics.includes('four')?1:0);R.slow=R.snow=0;R.well=R.tonic=false;R.given=0;R.left=limitFor(R)};
export const newRun=(rate,coinRate)=>({v:4,rate,coinRate,lvl:0,coins:0,relics:[],gems:{},items:[],seen:{},popped:{},plain:0,power:0});
// End of round: 1 coin per unused move, up to 5, plus Piggy Bank interest.
export const payday=R=>{const spare=Math.max(0,Math.min(5,R.left)),piggy=R.relics.includes('piggy')?Math.min(6,Math.floor(R.coins/4)):0;R.coins+=spare+piggy;return {spare,piggy}};
export const NEEDS={cross:R=>R.gems.beam||R.gems.drill,keg:R=>R.gems.bomb,fuse:owned,dice:owned,album:owned,midas:owned,magnet:owned,purist:owned};
export const shuffle=a=>{const o=[...a];for(let i=o.length-1;i>0;i--){const j=rnd(i+1);[o[i],o[j]]=[o[j],o[i]]}return o};
export const some=(a,n)=>shuffle(a).slice(0,n);
export const stock=R=>({gems:some(ALL,3),relics:shuffle(Object.keys(RELICS)).filter(k=>!R.relics.includes(k)&&(!NEEDS[k]||NEEDS[k](R))).slice(0,3),items:some(Object.keys(ITEMS),2)});
