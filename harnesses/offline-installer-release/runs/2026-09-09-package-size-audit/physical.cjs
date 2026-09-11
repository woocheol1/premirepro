const fs=require('node:fs');
const dir='harnesses/offline-installer-release/runs/2026-09-09-package-size-audit';
const inv=JSON.parse(fs.readFileSync(dir+'/inventory.json','utf8'));
const m=JSON.parse(fs.readFileSync('dist/internal/self-contained-runtime-pack/manifest.json','utf8').replace(/^\uFEFF/,''));
const site='runtime-root/TFAgent/runtime/shared-python/Lib/site-packages/';
const owners=new Map();
for(const p of inv.packages)for(const f of p.files){if(!owners.has(f))owners.set(f,[]);owners.get(f).push(p.name);}
const rootOwners=new Map();
for(const [f,names]of owners){if(!f.startsWith(site))continue;const root=f.slice(site.length).split('/')[0];if(!rootOwners.has(root))rootOwners.set(root,new Set());for(const n of names)rootOwners.get(root).add(n);}
const groups=new Map();
for(const f of m.files){if(!f.path.startsWith(site))continue;let names=owners.get(f.path);
  if(!names){const parts=f.path.split('/');const i=parts.indexOf('__pycache__');if(i>=0){const file=parts.pop().split('.cpython-')[0]+'.py';parts.splice(i,1);names=owners.get(parts.join('/')+'/'+file);}}
  if(!names){const root=f.path.slice(site.length).split('/')[0];names=[...(rootOwners.get(root)||[])];}
  const name=names&&names.length===1?names[0]:names&&names.length>1&&names.every(n=>n.startsWith('onnxruntime'))?'onnxruntime-gpu':names&&names.length>1?'Shared namespace: '+names.join(' / '):'Unattributed';
  if(!groups.has(name))groups.set(name,{name,bytes:0,files:0});const g=groups.get(name);g.bytes+=f.bytes;g.files++;
}
const result=[...groups.values()].sort((a,b)=>b.bytes-a.bytes);
if(result.reduce((s,g)=>s+g.bytes,0)!==inv.groups['Python third-party packages'])throw Error('Total mismatch');
for(const g of result){const p=inv.packages.find(p=>p.name===g.name);g.version=p?.version||'';g.summary=p?.summary||'';}
fs.writeFileSync(dir+'/physical-packages.json',JSON.stringify(result,null,2));
const csv=v=>'"'+String(v).replaceAll('"','""')+'"';
fs.writeFileSync(dir+'/physical-packages.csv',['Package,Version,Bytes,MB,Files,Summary',...result.map(g=>[g.name,g.version,g.bytes,(g.bytes/1e6).toFixed(3),g.files,g.summary].map(csv).join(','))].join('\n'));
console.log(result.slice(0,45).map(g=>g.name+' '+(g.bytes/1e6).toFixed(3)+' MB').join('\n'));console.log('SUM',result.reduce((s,g)=>s+g.bytes,0));
