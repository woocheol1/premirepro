const test = require('node:test');
const assert = require('node:assert/strict');
const adapter = require('../client/codex-adapter.js');
for (const builder of ['buildImagegenAppServerPrompt', 'buildImagegen2Prompt']) {
  for (const aspectRatio of ['16:9', '9:16']) {
    test(`${builder} requests ${aspectRatio} for every batch variant`, () => {
      for (const variantIndex of [1, 2, 3]) {
        const prompt = adapter[builder]({ aspectRatio, variantIndex, variantCount: 3 });
        const payload = JSON.parse(prompt.split('Payload:\n')[1]);
        assert.equal(payload.aspectRatio, aspectRatio);
        assert.ok(prompt.includes('exactly one edited ' + aspectRatio + ' PNG'));
        assert.equal(payload.variantIndex, variantIndex);
      }
    });
  }
  test(`${builder} defaults to landscape for existing callers`, () => {
    const payload = JSON.parse(adapter[builder]({}).split('Payload:\n')[1]);
    assert.equal(payload.aspectRatio, '16:9');
  });
}
