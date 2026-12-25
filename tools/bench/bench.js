// node bench.js <game.html> [steps] [profile]
const fs=require('fs');const { chromium } = require('playwright');
(async()=>{ const file=process.argv[2], steps=+(process.argv[3]||6000), prof=process.argv[4]==='prof';
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:800}});const e=[];p.on('pageerror',x=>e.push(x.message));
await p.addInitScript(()=>{ let a=12345; Math.random=function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; });
await p.goto('file://'+file);await p.waitForTimeout(1200);
const code=fs.readFileSync('/home/claude/bench/p17.txt','utf8').trim();
await p.evaluate((code)=>{ alphaSeen=true; const obj=readCode(code); resetRuntime(); titleScreen.hidden=true; inGame=true; curSlot=9; applyLoaded(obj); enterGame();
  try{ admSet("pace","0"); admSet("attn",""); }catch(x){}
  paused=true; autoplay=true; map0on=true; window.__frame=window.requestAnimationFrame; window.requestAnimationFrame=()=>0; },code);
let c=null; if(prof){ c=await p.context().newCDPSession(p); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval',{interval:200}); await c.send('Profiler.start'); }
const r=await p.evaluate((steps)=>{ const t0=performance.now(); let simMs=0, apMs=0;
  for(let i=0;i<steps;i++){ const a=performance.now(); tick(0.25); const m=performance.now(); simMs+=m-a; if(i%4===0){ runAutoplay(); apMs+=performance.now()-m; } }
  const ms=performance.now()-t0;
  let cells=0; for(const v of (S.cells||[])) cells+= typeof v==='number'? v : 0;
  const fp={ money:Math.round(S.money), game:Math.round(S.gameTime||0), map:S.map, c:S.contract.n, W, H, crew:S.tools.length, dirt:Math.round(S.totalDust||0), sold:Math.round(S.totalSold||0), cells:Math.round(cells),
    exact: (()=>{ let h=0; for(let i=0;i<S.cells.length;i++) h=(h*1.0000001 + S.cells[i]*(i+1))%1e15; for(const t of S.tools) h=(h + (t.x||0)*13.7 + (t.y||0)*7.3 + (t.xp||0))%1e15; return String(h)+'|'+S.money+'|'+S.gameTime; })(), pos:S.tools.reduce((h,t)=>(h*31+Math.round((t.x||0)*100)+Math.round((t.y||0)*7))%1e9,7) };
  return {ms:Math.round(ms), simMs:Math.round(simMs), apMs:Math.round(apMs), perGameSec:+(ms/(steps*0.25)).toFixed(3), fp};},steps);
if(prof){ const {profile}=await c.send('Profiler.stop'); fs.writeFileSync('/home/claude/bench/last.cpuprofile',JSON.stringify(profile)); }
console.log(JSON.stringify(r)); if(e.length) console.log('ERR',e.slice(0,3)); await b.close(); })();
