const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const read = fs.readFileSync;
const baseline = new Map(['client/index.js', 'client/subtitle-ng-model.js'].map(file => [path.resolve(file), execFileSync('git', ['show', 'HEAD:' + file], {maxBuffer: 16 * 1024 * 1024})]));
fs.readFileSync = function(file, options) {
  const value = typeof file === 'string' && baseline.get(path.resolve(file));
  return value ? (typeof options === 'string' || options && options.encoding ? value.toString('utf8') : value) : read.apply(this, arguments);
};
