const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = 'dist/internal/self-contained-runtime-pack';
const out = 'harnesses/offline-installer-release/runs/2026-09-09-package-size-audit';
const manifestBytes = fs.readFileSync(root + '/manifest.json');
const manifest = JSON.parse(manifestBytes.toString('utf8').replace(/^\uFEFF/, ''));
const site = 'runtime-root/TFAgent/runtime/shared-python/Lib/site-packages/';
const files = new Map(manifest.files.map(f => [f.path, f]));
const owners = new Map();
const packages = [];
const firstCsvField = line => {
  if (line[0] !== '"') return line.split(',')[0];
  let value = '';
  for (let i = 1; i < line.length; i++) {
    if (line[i] !== '"') value += line[i];
    else if (line[i + 1] === '"') { value += '"'; i++; }
    else return value;
  }
  throw new Error('Invalid RECORD CSV');
};
for (const entry of fs.readdirSync(root + '/' + site, {withFileTypes:true})) {
  if (!entry.isDirectory() || !entry.name.endsWith('.dist-info')) continue;
  const dir = site + entry.name;
  const metadata = fs.readFileSync(root + '/' + dir + '/METADATA', 'utf8');
  const field = name => (metadata.split(/\r?\n/).find(l => l.startsWith(name + ': ')) || '').slice(name.length + 2);
  const pkg = {name:field('Name'), version:field('Version'), summary:field('Summary'), requires:metadata.split(/\r?\n/).filter(l=>l.startsWith('Requires-Dist: ')).map(l=>l.slice(15)), bytes:0, count:0, missingRecordPaths:0, files:[]};
  const record = root + '/' + dir + '/RECORD';
  if (fs.existsSync(record)) for (const line of fs.readFileSync(record,'utf8').split(/\r?\n/).filter(Boolean)) {
    const relative = path.posix.normalize(site + firstCsvField(line).split(String.fromCharCode(92)).join('/'));
    const file = files.get(relative);
    if (!file) { pkg.missingRecordPaths++; continue; }
    if (!owners.has(relative)) owners.set(relative, []);
    owners.get(relative).push(pkg.name);
    pkg.files.push(relative);
    pkg.bytes += Number(file.bytes);
    pkg.count++;
  }
  packages.push(pkg);
}
packages.sort((a,b)=>b.bytes-a.bytes);
const groups = {};
for (const file of manifest.files) {
  let group;
  if (file.path.startsWith(site)) group = 'Python third-party packages';
  else if (file.path.includes('/runtime/shared-python/')) group = 'Python interpreter and standard library';
  else if (file.path.includes('/models/whisperx/models--')) group = 'Whisper ASR model';
  else if (file.path.includes('/models/whisperx/huggingface/')) group = 'Korean alignment model';
  else if (file.path.includes('/models/supertonic/')) group = 'Supertonic model assets';
  else if (file.path.includes('/models/rembg/models/')) group = 'Cutout model ' + file.path.split('/models/rembg/models/')[1].split('/')[0];
  else if (file.path.includes('/Codex/')) group = 'Codex';
  else if (file.path.includes('/ffmpeg/')) group = 'FFmpeg and ffprobe';
  else group = 'Other runtime files';
  groups[group] = (groups[group] || 0) + Number(file.bytes);
}
const byHash = new Map();
for (const f of manifest.files) { if (!byHash.has(f.sha256)) byHash.set(f.sha256, []); byHash.get(f.sha256).push(f); }
const duplicates = [...byHash.values()].filter(g=>g.length>1).map(g=>({bytes:g[0].bytes, redundantBytes:g[0].bytes*(g.length-1), paths:g.map(f=>f.path)})).sort((a,b)=>b.redundantBytes-a.redundantBytes);
const overlaps = [...owners.entries()].filter(([,v])=>v.length>1);
const unowned = manifest.files.filter(f=>f.path.startsWith(site)&&!owners.has(f.path));
const report = {packId:manifest.packId, manifestSha256:crypto.createHash('sha256').update(manifestBytes).digest('hex'), totalBytes:manifest.installedBytes, files:manifest.files.length, groups, packages, overlaps, unowned, duplicates, largestFiles:[...manifest.files].sort((a,b)=>b.bytes-a.bytes).slice(0,40)};
fs.writeFileSync(out + '/inventory.json', JSON.stringify(report,null,2));
fs.writeFileSync(out + '/packages.csv', 'package,version,bytes,MB,files\n' + packages.map(p=>[p.name,p.version,p.bytes,(p.bytes/1e6).toFixed(3),p.count].join(',')).join('\n') + '\n');
console.log('GROUPS',JSON.stringify(groups));
console.log('PACKAGES',packages.length, 'OVERLAPS',overlaps.length,'UNOWNED',unowned.length,unowned.reduce((s,f)=>s+f.bytes,0));
console.log(packages.slice(0,65).map(p=>p.name+' '+p.version+' '+(p.bytes/1e6).toFixed(2)+' MB').join('\n'));
console.log('DUPLICATE_BYTES',duplicates.reduce((s,d)=>s+d.redundantBytes,0));
console.log(JSON.stringify(duplicates.slice(0,8)));
