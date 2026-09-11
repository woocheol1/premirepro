'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const model = require('../client/subtitle-ng-model');
const codex = require('../client/subtitle-codex-model');
const source = fs.readFileSync(require.resolve('../client/index.js'), 'utf8');
function extract(name) {
  const start = source.indexOf('  function ' + name + '(');
  assert.ok(start >= 0, name);
  const next = source.slice(start + 1).search(/\n  (?:async )?function /);
  return source.slice(start, start + 1 + next);
}
function harness() {
  const entries = [{start:0,end:1,text:'edited first',styleRuns:[{start:0,end:6,bold:true}]},{start:2,end:3,text:'second'}];
  const variant = {kind:'processed',entries,srt:model.formatSrtEntries(entries)};
  const result = {rawSrtText:'original transcript',processedEntries:entries,processedSrt:variant.srt,subtitleVariants:{processed:variant,corrected:{kind:'corrected',entries:structuredClone(entries),srt:variant.srt}},splitSettings:model.normalizeSubtitleSplitSettings({})};
  const context = {state:{subtitleResult:result,subtitlePreviewVariant:'processed',subtitleSplitSettings:result.splitSettings},els:{subtitleFillGapsCheck:{checked:false},subtitleReviewFillGapsCheck:{checked:true}},subtitleNgModel:model,subtitleCodexModel:codex,subtitleRichTextModel:require('../client/subtitle-rich-text-model'),trimText:v=>String(v||'').trim(),readSubtitleText:()=>'',writes:[],saved:null,
    writeProcessedSubtitleSrt:()=> 'edited.srt',writeSubtitleCodexVariantSrt:()=> 'corrected.srt',
    applySubtitleSplitControls:()=>{},persistSubtitleSplitSettings:()=>{},renderSubtitlePreviewForSelectedVariant:()=>{},setSubtitleStatus:()=>{},
    persistCurrentSubtitleHistoryRecord:()=>{context.saved=structuredClone(result);},
    subtitleSplitPayload:()=>context.state.subtitleSplitSettings,
    reflowCurrentSubtitleResult:()=>{throw new Error('Reflow would replace manual edits with the raw transcript');}
  };
  vm.createContext(context);
  for(const name of ['cloneSubtitleEntries','ensureSubtitleVariants','subtitleEntriesForVariant','handleSubtitleSplitSettingChange','handleSubtitleReviewFillGapsChange']) vm.runInContext(extract(name),context);
  if(source.includes('function handleSubtitleFillGapsChange(')) vm.runInContext(extract('handleSubtitleFillGapsChange'),context);
  return context;
}
test('Given edited variants When delivery gap fill toggles Then text, splits and persisted variants survive',()=>{
  const h=harness();
  h.handleSubtitleReviewFillGapsChange();
  assert.equal(h.state.subtitleResult.processedEntries.length,2);
  assert.equal(h.state.subtitleResult.processedEntries[0].text,'edited first');
  assert.equal(h.state.subtitleResult.processedEntries[0].start,0);
  assert.equal(h.state.subtitleResult.processedEntries[0].end,2);
  assert.equal(h.saved.subtitleVariants.corrected.entries[0].text,'edited first');
  assert.equal(h.saved.subtitleVariants.corrected.entries[0].end,2);
  h.els.subtitleReviewFillGapsCheck.checked=false;
  h.handleSubtitleReviewFillGapsChange();
  assert.equal(h.state.subtitleResult.processedEntries[0].end,1);
});
test('Given gap-filled edits When split and merged Then disabling fill preserves the edited boundaries',()=>{
  const original=[{start:0,end:2,text:'one two'},{start:3,end:4,text:'three'},{start:5,end:6,text:'four'}];
  const filled=model.applySubtitleGapFill(original,true);
  const split=model.splitSubtitleEntryAtOffset(filled,0,3);
  const restored=model.applySubtitleGapFill(split.entries,false);
  assert.equal(restored[0].end,split.splitTime);
  assert.equal(restored[1].end,2);
  const merged=model.mergeSubtitleEntryWithNext(filled,0);
  assert.equal(model.applySubtitleGapFill(merged.entries,false)[0].end,4);
  assert.equal(original[0].end,2);
});
test('Given a split inside a filled gap When gap fill is disabled Then every caption retains positive duration',()=>{
  const entries=model.applySubtitleGapFill([{start:0,end:1,text:'one two three four'},{start:5,end:6,text:'next'}],true);
  const split=model.splitSubtitleEntryAtOffset(entries,0,13);
  const restored=model.applySubtitleGapFill(split.entries,false);
  assert.equal(split.ok,true);
  assert.ok(restored.every(entry=>entry.end>entry.start));
  assert.equal(restored[0].end,restored[1].start);
});
test('Given a gap-filled caption When its duration is edited Then toggling fill cannot undo the duration edit',()=>{
  const entries=model.applySubtitleGapFill([{start:0,end:1,text:'one'},{start:4,end:5,text:'two'}],true);
  const edited=model.setSubtitleEntryDuration(entries,0,2,{start:0,end:5});
  assert.equal(edited.ok,true);
  assert.equal(model.applySubtitleGapFill(edited.entries,false)[0].end,2);
});
