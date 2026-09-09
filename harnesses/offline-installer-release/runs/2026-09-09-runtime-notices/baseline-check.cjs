// Read-only comparison of only this task's changed functions.
const fs = require('node:fs');
const cp = require('node:child_process');
const read = fs.readFileSync;
const lf = String.fromCharCode(10), cr = String.fromCharCode(13);
const original = cp.execFileSync('git', ['show', 'HEAD:client/index.js'], {encoding:'utf8', maxBuffer:8*1024*1024}).split(cr).join('');
const names = ['setSubtitleStatus','setTtsStatus','refreshSubtitleEngineStatus','ensureSubtitleEngineReadyForGeneration','ensureTtsEngineReadyForGeneration','subtitleGenerationErrorMessage'];
function span(text, name) {
  const at = text.indexOf('function '+name+'(');
  if (at < 0) throw new Error('Missing baseline function '+name);
  const start = text.lastIndexOf(lf, at)+1;
  return [start, text.indexOf(lf+'  }', at)+4];
}
fs.readFileSync = function(file, options) {
  const data = read.apply(this, arguments);
  if (!String(file).split(String.fromCharCode(92)).join('/').endsWith('/client/index.js') || typeof data !== 'string') return data;
  let result = data.split(cr).join('');
  for (const name of names) {
    const [start,end]=span(result,name), [oldStart,oldEnd]=span(original,name);
    result=result.slice(0,start)+original.slice(oldStart,oldEnd)+result.slice(end);
  }
  return result;
};
