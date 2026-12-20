// node scripts/vol-line-bracket/decomp.mjs "$(pwd)"  - 8 markets, high (>=0.50) vs low (<0.20) big-move odds touches
// decomposition: do high-odds touches move more over the next 60 min (range, abs net move, bigout), in day-range units?
import fs from 'node:fs'; import path from 'node:path';
const ROOT=process.argv[2], S=[path.join(ROOT,'analysis/output/vol-term-structure-surface/replay_levels'), path.join(process.env.LOCALAPPDATA,'MacroFXModel','replay_levels_slim')];
const MK=['EURUSD','GOLD','NQ','GBPJPY','DOW','AUDNZD','WTI','USDJPY'];
const acc={hi:[],lo:[]};
for(const m of MK){const seen=new Map();for(const d of S){if(!fs.existsSync(d))continue;for(const f of fs.readdirSync(d).filter(x=>new RegExp('^'+m+'_20\\d\\d\\.json$').test(x)))if(!seen.has(f))seen.set(f,path.join(d,f));}
 for(const f of seen.values()){const J=JSON.parse(fs.readFileSync(f));for(const d of Object.values(J.days)){const u=d.lines?.hl_p50;if(!(u>0))continue;
  for(const e of d.ev||[]){if(e.kind!=='level'||e.big==null)continue;const b=Math.floor(e.t/5);if(d.c[b]==null)continue;const end=Math.min(b+12,d.c.length-1);
   let H=-1e18,L=1e18;for(let i=b+1;i<=end;i++){if(d.h[i]!=null)H=Math.max(H,d.h[i]);if(d.l[i]!=null)L=Math.min(L,d.l[i]);}
   let ce=end;while(ce>b&&d.c[ce]==null)ce--;if(H<-1e17)continue;
   const k=e.big>=500?'hi':e.big<200?'lo':null;if(!k)continue;
   acc[k].push({rng:(H-L)/1000/u,net:Math.abs(d.c[ce]-d.c[b])/1000/u,eff:Math.abs(d.c[ce]-d.c[b])/Math.max(1,H-L),big:e.bigout});}}}}
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)]};
for(const k of ['hi','lo']){const a=acc[k];console.log(k,a.length,'range60 med',med(a.map(x=>x.rng)).toFixed(4),'|net60| med',med(a.map(x=>x.net)).toFixed(4),'net/range med',med(a.map(x=>x.eff)).toFixed(3),'bigout',(a.filter(x=>x.big===1).length/a.filter(x=>x.big!=null).length).toFixed(3));}
