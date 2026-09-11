'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const install=path.join(process.env.APPDATA,'Adobe/CEP/extensions/com.dnal.premiereagent/client');
const files=['index.html','index.js','styles.css','i18n.js','subtitle-preview-workspace.js'];
const plans=[];
const normalize=text=>text.replace(/\r\n/g,'\n');
function replace(text,oldValue,newValue){
  if(text.includes(newValue))return text;
  if(!text.includes(oldValue))throw Error('Installed section differs: '+oldValue.slice(0,80));
  return text.replace(oldValue,newValue);
}
function section(text,start,end){const a=text.indexOf(start),b=text.indexOf(end,a);if(a<0||b<0)throw Error('Missing section '+start);return text.slice(a,b+end.length);}
for(const file of files){
 const source=normalize(fs.readFileSync(path.join(root,'client',file),'utf8'));
 const target=path.join(install,file);
 const original=fs.existsSync(target)?fs.readFileSync(target,'utf8'):'';
 let next=normalize(original);
 if(file==='index.html'){
  next=replace(next,'    <script defer src="./subtitle-rich-text-renderer.js"></script>','    <script defer src="./subtitle-rich-text-renderer.js"></script>\n    <script defer src="./subtitle-preview-workspace.js"></script>');
  const start='<nav class="subtitle-subtabs"',end='</div><!-- subtitleReviewResultWorkspace -->';
  next=next.replace(section(next,start,end),section(source,start,end));
  if(!next.includes('id="subtitlePreviewFullscreen"'))next=replace(next,'    <div id="ttsResultDetailModal"','    <div id="subtitlePreviewFullscreen" class="subtitle-preview-fullscreen" role="dialog" aria-modal="true" aria-labelledby="subtitlePreviewTitle" hidden></div>\n\n    <div id="ttsResultDetailModal"');
 } else if(file==='index.js'){
  next=replace(next,'  var silenceRangeKeepController = null;','  var silenceRangeKeepController = null;\n  var subtitlePreviewWorkspace = null;');
  next=replace(next,'      "subtitlePreviewHint",','      "subtitlePreviewHint",\n      "subtitlePreviewPanel",\n      "subtitlePreviewFullscreen",\n      "toggleSubtitleFullviewButton",');
  const wiring=section(source,'    wireSubtitleSubtabs();','    wireSubtitlePunctuationControls();');
  next=replace(next,'    wireSubtitleSubtabs();\n    wireSubtitlePunctuationControls();',wiring);
  next=replace(next,'/^(preview|words|insights)$/','/^(preview|words|actions|insights)$/');
  for(const [assignment,condition] of [['state.activeSubtitleSubtab = tab;','tab !== "preview"'],['state.activeSubtitleStage = target;','target !== "review"'],['state.activeTool = active;','active !== "subtitle"']])next=replace(next,'    '+assignment,'    if ('+condition+' && subtitlePreviewWorkspace) { subtitlePreviewWorkspace.close(false); }\n    '+assignment);
  const availability=section(source,'    if (els.toggleSubtitleFullviewButton) {','    if (els.generateSubtitleButton)');
  next=replace(next,'    renderSubtitleRefreshGate();\n    if (els.generateSubtitleButton)','    renderSubtitleRefreshGate();\n'+availability);
  next=replace(next,'function syncFocusedSubtitlePreviewEdit()','function syncFocusedSubtitlePreviewEdit(persist)');
  next=replace(next,'return syncSubtitlePreviewEditFromElement(element, { status: false });','return syncSubtitlePreviewEditFromElement(element, { status: false, persist: persist === true });');
 } else if(file==='styles.css'){
  next=next.replace('--subtitle-preview-height: clamp(144px, 18vh, 200px);','--subtitle-preview-height: clamp(280px, 42vh, 560px);');
  next=next.replace(/(\.subtitle-current-result \{[^}]*?grid-template-rows: )repeat\(5, auto\)/g,'$1repeat(4, auto)');
  next=next.replace(/(\.subtitle-actions-panel \{[^}]*?grid-row: )5;/g,'$14;');
  const marker='/* Expanded editing keeps one live preview and one subtitle scroll area. */';
  const start=source.indexOf(marker);if(start<0)throw Error('Missing expanded styles');
  if(next.includes(marker))next=next.slice(0,next.indexOf(marker));
  next+='\n'+source.slice(start);
 } else if(file==='i18n.js'){
  const labels=section(source,'    ["subtitle.preview.fullview",','    ["subtitle.preview.title",');
  next=replace(next,'    ["subtitle.preview.title",',labels);
 } else {
  if(original&&next!==source)throw Error('Installed workspace controller differs; preserved');
  next=source;
 }
 plans.push({target,original,next:next.replace(/\n/g,original.includes('\r\n')?'\r\n':'\n'),file});
}
for(const item of plans){
 if(item.next===item.original){console.log('Already current: '+item.file);continue;}
 if(item.original)fs.writeFileSync(path.join(__dirname,'installed-before-'+item.file),item.original);
 fs.writeFileSync(item.target,item.next);
 console.log('Updated subtitle UI: '+item.file);
}
