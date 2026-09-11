'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const destination=path.join(process.env.APPDATA,'Adobe/CEP/extensions/com.dnal.premiereagent/client');
function block(source,name){const start=source.indexOf('  function '+name+'(');if(start<0)throw Error('Missing '+name);const next=source.slice(start+1).search(/\n  (?:async )?function /);if(next<0)throw Error('Missing function end');return source.slice(start,start+1+next);}
const plans=[];
for(const file of ['index.js','subtitle-ng-model.js']){
 const target=path.join(destination,file);
 const current=fs.readFileSync(target,'utf8');
 const normalize=s=>s.replace(/\r\n/g,'\n');
 const baseline=normalize(execFileSync('git',['show','HEAD:client/'+file],{cwd:root,maxBuffer:16*1024*1024}).toString('utf8'));
 const updated=normalize(fs.readFileSync(path.join(root,'client',file),'utf8'));
 let next=normalize(current);
 if(file==='index.js'){
  for(const name of ['handleSubtitleReviewFillGapsChange','cloneSubtitleEntries']){
   const oldBlock=block(baseline,name),newBlock=block(updated,name);
   if(next.includes(newBlock))continue;
   if(!next.includes(oldBlock))throw Error('Installed function changed: '+name);
   next=next.replace(oldBlock,name==='handleSubtitleReviewFillGapsChange'?block(updated,'handleSubtitleFillGapsChange')+'\n'+newBlock:newBlock);
  }
  next=next.replace('on(els.subtitleFillGapsCheck, "change", handleSubtitleSplitSettingChange);','on(els.subtitleFillGapsCheck, "change", handleSubtitleFillGapsChange);');
 }else{
  if(next!==baseline&&next!==updated)throw Error('Installed model has other changes; preserved');
  next=updated;
 }
 plans.push({target,current,next:next.replace(/\n/g,current.includes('\r\n')?'\r\n':'\n'),file});
}
for(const plan of plans){
 if(plan.current===plan.next){console.log('Already current: '+plan.file);continue;}
 fs.writeFileSync(path.join(__dirname,'installed-before-'+plan.file),plan.current);
 fs.writeFileSync(plan.target,plan.next);
 console.log('Patched subtitle hotfix: '+plan.file);
}
