const p=JSON.parse(require('fs').readFileSync(process.argv[2]));const byId={};for(const n of p.nodes)byId[n.id]=n;const dt={};
for(let i=0;i<p.samples.length;i++)dt[p.samples[i]]=(dt[p.samples[i]]||0)+(p.timeDeltas[i]||0);
const sub=id=>{const n=byId[id];let t=dt[id]||0;for(const c of n.children||[])t+=sub(c);n._t=t;return t;};const T=sub(p.nodes[0].id);
const self={},incl={};for(const n of p.nodes){const k=n.callFrame.functionName+':'+(n.callFrame.lineNumber+1);self[k]=(self[k]||0)+(dt[n.id]||0);}
// inclusive without double counting recursion: per key, sum over nodes whose ancestors don't have the same key
const par={};for(const n of p.nodes)for(const c of n.children||[])par[c]=n.id;
for(const n of p.nodes){const k=n.callFrame.functionName+':'+(n.callFrame.lineNumber+1);let a=par[n.id],dup=false;while(a){const m=byId[a];if(m.callFrame.functionName+':'+(m.callFrame.lineNumber+1)===k){dup=true;break;}a=par[a];}if(!dup)incl[k]=(incl[k]||0)+n._t;}
const f=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,+process.argv[3]||25).map(([k,v])=>(100*v/T).toFixed(1).padStart(5)+'%  '+k).join('\n');
console.log('SELF\n'+f(self));console.log('INCLUSIVE\n'+f(incl));
