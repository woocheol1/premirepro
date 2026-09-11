'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,'../client',name),'utf8');

test('subtitle full-view has a loaded controller and a uniquely named accessible dialog',()=>{
  const html=read('index.html');
  assert.ok(html.includes('src="./subtitle-preview-workspace.js"'));
  assert.equal((html.match(/id="subtitlePreviewFullscreen"/g)||[]).length,1);
  assert.equal((html.match(/id="subtitlePreviewPanel"/g)||[]).length,1);
  assert.match(html, /id="subtitlePreviewFullscreen"[^>]*role="dialog"[^>]*aria-modal="true"[^>]*aria-labelledby="subtitlePreviewTitle"[^>]*hidden/);
  assert.match(html, /id="toggleSubtitleFullviewButton"[^>]*aria-controls="subtitlePreviewFullscreen"[^>]*aria-expanded="false"/);
});

test('review tabs link one panel each and place correction directly before titles',()=>{
  const html=read('index.html');
  const tabs=[...html.matchAll(/id="(subtitle\w+Tab)"[^>]*aria-controls="([^"]+)"[^>]*data-subtitle-subtab="([^"]+)"/g)];
  assert.deepEqual(tabs.map(match=>match[3]),['preview','words','actions','insights']);
  for(const tab of tabs){
    assert.ok(!tab[2].includes(' '));
    assert.ok(html.includes('aria-labelledby="'+tab[1]+'"'));
  }
  assert.match(html, /id="subtitleActionsPanel"[^>]*data-subtitle-panel="actions" hidden/);
});
