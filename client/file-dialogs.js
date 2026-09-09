(function (root, factory) {
  var api = factory();
  if (root) root.TFAgentFileDialogs = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
}(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  function create(deps) {
    function choose(options) {
      if (!deps.cepFs || typeof deps.cepFs.showOpenDialogEx !== 'function') {
        throw new Error('파일 선택기를 사용할 수 없습니다. 패널을 다시 열어 주세요.');
      }
      deps.focus();
      var result = deps.cepFs.showOpenDialogEx(!!options.multiple, !!options.folder,
        options.title || 'TF agent 파일 선택', options.directory || '', options.extensions || [], '지원 파일', '선택');
      if (!result || result.err) throw new Error('파일 선택 창을 열지 못했습니다: ' + (result ? result.err : '응답 없음'));
      return Array.isArray(result.data) ? result.data : [];
    }

    function openInput(input) {
      if (!deps.cepFs || typeof deps.cepFs.showOpenDialogEx !== 'function') return false;
      try {
        var extensions = String(input.accept || '').split(',').filter(function (value) { return /^\.[a-z0-9]+$/i.test(value); })
          .map(function (value) { return value.slice(1); });
        if (!extensions.length && /image\//.test(input.accept)) extensions = ['png', 'jpg', 'jpeg', 'webp'];
        var paths = choose({ multiple: input.multiple, extensions: extensions });
        if (!paths.length) return true;
        var files = paths.map(function (filePath) {
          var stat = deps.fs.statSync(filePath);
          return { path: filePath, name: deps.path.basename(filePath), size: stat.size, lastModified: stat.mtimeMs };
        });
        // CEP handlers consume filesystem metadata, so large videos are not read into memory.
        Object.defineProperty(input, 'files', { configurable: true, value: files });
        try { input.dispatchEvent(deps.changeEvent()); }
        finally { delete input.files; }
      } catch (error) { deps.onError(input, error); }
      return true;
    }
    return { choose: choose, openInput: openInput };
  }
  return { create: create };
}));
