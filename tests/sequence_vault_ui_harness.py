from __future__ import annotations

import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


NODE_FIXTURE = r"""
(() => {
  const norm = value => String(value || '').replace(/\//g, '\\').replace(/\\+/g, '\\').replace(/\\$/, '');
  const join = (...parts) => norm(parts.filter(Boolean).join('\\'));
  const parent = value => { const text = norm(value); const index = text.lastIndexOf('\\'); return index > 2 ? text.slice(0, index) : text.slice(0, index + 1); };
  const base = value => { const text = norm(value); return text.slice(text.lastIndexOf('\\') + 1); };
  const root = 'C:\\QA\\TFAgent\\sequence-vault';
  const dirs = new Set(['C:', 'C:\\QA', 'C:\\QA\\TFAgent', root]);
  const files = new Map();
  const addDir = value => { let current = norm(value); while (current && !dirs.has(current)) { dirs.add(current); const next = parent(current); if (next === current) break; current = next; } };
  const addFile = (value, content, size = 4096) => { const key = norm(value); addDir(parent(key)); files.set(key.toLowerCase(), { path: key, content: String(content || ''), size }); };
  const collections = ['클라이언트 광고', '유튜브 시리즈'];
  const names = ['여름 캠페인 메인', '제품 티저 30초', '인터뷰 하이라이트', '브랜드 필름', '서울 브이로그', '튜토리얼 마스터'];
  collections.forEach(addDir);
  names.forEach((name, index) => {
    const collection = collections[index < 3 ? 0 : 1];
    const packagePath = join(root, collection, `package-${index + 1}`);
    addDir(packagePath);
    addFile(join(packagePath, 'sequence.prproj'), 'Premiere project fixture', 120000 + index * 1000);
    addFile(join(packagePath, 'poster.png'), 'PNG fixture', 9000);
    if (index === 0) addFile(join(packagePath, 'collected', 'media', 'source.mov'), 'Nested media fixture', 2 * 1024 * 1024);
    addFile(join(packagePath, 'manifest.json'), JSON.stringify({
      format: 'tf-sequence-package',
      formatVersion: 1,
      packageId: `qa-${index + 1}`,
      collection,
      createdAt: `2026-08-${String(13 - index).padStart(2, '0')}T10:00:00.000Z`,
      mode: index % 2 ? 'media' : 'project',
      verified: true,
      host: { premiereVersion: '25.6.3', premiereBuild: '12', sourceProjectName: 'Campaign.prproj' },
      sequence: {
        name,
        sourceSequenceID: `source-${index + 1}`,
        exportedSequenceID: `export-${index + 1}`,
        durationSeconds: 84 + index * 17,
        frameRate: index % 2 ? 29.97 : 23.976,
        width: index === 5 ? 3840 : 1920,
        height: index === 5 ? 2160 : 1080
      },
      poster: { path: 'poster.png', timeSeconds: 12 + index, timecode: `00:00:${String(12 + index).padStart(2, '0')}:00` },
      artifact: { projectPath: 'sequence.prproj', projectRelativePath: 'sequence.prproj' },
      dependencies: { mediaCount: 8 + index, offlineCount: index === 2 ? 2 : 0, warnings: ['폰트와 서드파티 플러그인은 포함되지 않습니다.'] }
    }));
  });
  const fs = {
    existsSync(value) { const key = norm(value); return dirs.has(key) || files.has(key.toLowerCase()); },
    mkdirSync(value) { addDir(value); },
    readdirSync(value) {
      const key = norm(value);
      const prefix = key + '\\';
      const entries = new Set();
      dirs.forEach(item => { if (item.startsWith(prefix)) { const rest = item.slice(prefix.length); if (rest && !rest.includes('\\')) entries.add(rest); } });
      files.forEach(item => { if (item.path.startsWith(prefix)) { const rest = item.path.slice(prefix.length); if (rest && !rest.includes('\\')) entries.add(rest); } });
      return Array.from(entries);
    },
    statSync(value) {
      const key = norm(value);
      if (dirs.has(key)) return { size: 0, isDirectory: () => true, isFile: () => false };
      const file = files.get(key.toLowerCase());
      if (!file) throw new Error('Missing fixture: ' + value);
      return { size: file.size, isDirectory: () => false, isFile: () => true };
    },
    readFileSync(value) { const file = files.get(norm(value).toLowerCase()); if (!file) throw new Error('Missing fixture: ' + value); return file.content; },
    writeFileSync(value, content) { addFile(value, content); },
    unlinkSync(value) { if (!files.delete(norm(value).toLowerCase())) throw new Error('Missing fixture: ' + value); },
    renameSync(source, target) {
      const sourceKey = norm(source);
      const targetKey = norm(target);
      if (files.has(sourceKey.toLowerCase())) { const file = files.get(sourceKey.toLowerCase()); files.delete(sourceKey.toLowerCase()); addFile(targetKey, file.content, file.size); return; }
      Array.from(dirs).filter(item => item === sourceKey || item.startsWith(sourceKey + '\\')).forEach(item => { dirs.delete(item); dirs.add(targetKey + item.slice(sourceKey.length)); });
      Array.from(files.values()).filter(item => item.path.startsWith(sourceKey + '\\')).forEach(item => { files.delete(item.path.toLowerCase()); addFile(targetKey + item.path.slice(sourceKey.length), item.content, item.size); });
    }
  };
  const path = {
    sep: '\\',
    join,
    resolve(...parts) { let output = ''; parts.forEach(part => { const value = norm(part); output = /^[A-Za-z]:\\/.test(value) ? value : join(output, value); }); return output; },
    dirname: parent,
    basename: base,
    extname(value) { const name = base(value); const index = name.lastIndexOf('.'); return index > 0 ? name.slice(index) : ''; },
    isAbsolute(value) { return /^[A-Za-z]:[\\/]/.test(String(value || '')); },
    relative(from, to) { const start = norm(from); const target = norm(to); return target.toLowerCase().startsWith((start + '\\').toLowerCase()) ? target.slice(start.length + 1) : target; },
    normalize: norm
  };
  window.process = { platform: 'win32', env: { LOCALAPPDATA: 'C:\\QA', TEMP: 'C:\\QA\\Temp', TMP: 'C:\\QA\\Temp' } };
  window.__qaSpawnCalls = [];
  window.require = name => {
    if (name === 'fs') return fs;
    if (name === 'path') return path;
    if (name === 'os') return { homedir: () => 'C:\\QA', tmpdir: () => 'C:\\QA\\Temp' };
    if (name === 'child_process') return { spawn: (command, args) => { window.__qaSpawnCalls.push({ command, args: Array.from(args || []) }); return { on() {}, unref() {} }; } };
    if (name === 'crypto') return { randomBytes: () => ({ toString: () => '0123456789abcdef' }) };
    if (name === 'buffer') return { Buffer: {} };
    if (name === 'http' || name === 'https') return {};
    throw new Error('Unsupported QA module: ' + name);
  };
})();
"""


HOST_FIXTURE = r"""
() => {
  const result = (ok, data, error) => JSON.stringify({ ok, data: data || {}, error: error || '' });
  window.__adobe_cep__ = window.__adobe_cep__ || {};
  window.__adobe_cep__.evalScript = (script, callback) => {
    const match = String(script || '').match(/PremiereAgent\.([A-Za-z0-9_]+)\s*\(/);
    const name = match ? match[1] : '';
    const argument = String(script || '').match(/PremiereAgent\.[A-Za-z0-9_]+\s*\((.*)\)$/);
    let payload = {};
    if (argument && argument[1]) {
      try { payload = JSON.parse(JSON.parse(argument[1])); } catch (_) {}
    }
    let response;
    if (name === 'getSequenceVaultContext') {
      response = result(true, {
        projectName: 'Campaign.prproj',
        projectPath: 'C:\\QA\\Campaign.prproj',
        projectDocumentID: 'qa-document',
        premiereVersion: '25.6.3',
        premiereBuild: '12',
        playheadTime: 134.267,
        playheadTimecode: '00:02:14:08',
        videoTrackCount: 6,
        audioTrackCount: 4,
        sequence: { name: '캠페인 파이널 시퀀스', sequenceID: 'qa-current', durationSeconds: 248, zeroPointSeconds: 0, frameRate: 23.976, width: 3840, height: 2160 },
        dependencies: { mediaCount: 21, offlineCount: 0, warnings: ['폰트와 서드파티 플러그인은 포함되지 않습니다.'] }
      });
    } else if (name === 'importSequenceVaultProject') {
      window.__sequenceVaultImportPayload = payload;
      response = result(true, {
        importResult: true,
        importedCount: 1,
        dependencyImportedCount: 0,
        primaryImported: { name: '여름 캠페인 메인' },
        destinationBinPath: 'TF 시퀀스 보관함 / 여름 캠페인 메인'
      });
    } else if (name === 'chooseLibraryFolder') {
      window.__sequenceVaultFolderDialogPending = true;
      window.__finishSequenceVaultFolderDialog = () => {
        if (!window.__sequenceVaultFolderDialogPending) return;
        window.__sequenceVaultFolderDialogPending = false;
        callback && callback(result(true, { path: 'C:\\QA\\TFAgent\\sequence-vault', name: 'sequence-vault' }));
      };
      return;
    } else if (name === 'ping') {
      response = result(true, { premiereHost: true, devPreview: true });
    } else {
      response = result(false, { devPreview: true }, 'QA action is not executed');
    }
    setTimeout(() => callback && callback(response), 0);
  };
}
"""


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", required=True)
    parser.add_argument("--evidence-dir", type=Path, required=True)
    args = parser.parse_args()
    evidence = args.evidence_dir.resolve()
    evidence.mkdir(parents=True, exist_ok=True)
    result: dict[str, object] = {}
    console_errors: list[str] = []
    page_errors: list[str] = []
    with sync_playwright() as playwright:
      browser = playwright.chromium.launch(channel="chrome", headless=True)
      page = browser.new_page(viewport={"width": 1536, "height": 1024})
      page.add_init_script(NODE_FIXTURE)
      page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
      page.on("pageerror", lambda error: page_errors.append(str(error)))
      page.goto(args.url, wait_until="networkidle")
      page.wait_for_selector("body.app-ready")
      page.evaluate(HOST_FIXTURE)
      page.locator("#sequenceVaultToolButton").click()
      page.wait_for_function("() => document.getElementById('sequenceVaultDetail').classList.contains('active')")
      page.wait_for_function("() => document.querySelectorAll('.sequence-vault-card').length === 6")
      page.evaluate("""() => {
        window.__qaOriginalSetTimeout = window.setTimeout;
        window.setTimeout = function (callback, delay) {
          const args = Array.prototype.slice.call(arguments, 2);
          return window.__qaOriginalSetTimeout.apply(window, [callback, delay === 20000 ? 25 : delay].concat(args));
        };
      }""")
      page.locator("#chooseSequenceVaultRootButton").click()
      page.wait_for_function("() => window.__sequenceVaultFolderDialogPending === true")
      page.wait_for_timeout(80)
      folder_dialog_wait = page.evaluate("""() => ({
        pending: window.__sequenceVaultFolderDialogPending === true,
        timedOut: document.getElementById('sequenceVaultStatus').textContent.includes('응답 시간이 초과')
      })""")
      page.evaluate("() => window.__finishSequenceVaultFolderDialog()")
      page.wait_for_function("() => document.getElementById('sequenceVaultStatus').textContent.includes('보관 위치를 변경했습니다')")
      page.evaluate("() => { window.setTimeout = window.__qaOriginalSetTimeout; }")
      poster_fixture = """() => {
        const colors = [['#143d4b','#70c8d5'],['#4a3026','#e0a06b'],['#273a28','#8bc68d'],['#312c53','#9aa3ee'],['#4b2631','#e0899e'],['#2b3947','#7eb5dc']];
        document.querySelectorAll('.sequence-vault-card-poster img').forEach((image, index) => {
          const pair = colors[index % colors.length];
          const portrait = index === 0;
          const width = portrait ? 360 : 640;
          const height = portrait ? 640 : 360;
          const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="${pair[0]}"/><circle cx="${width * .42}" cy="${height * .34}" r="${width * .13}" fill="${pair[1]}" opacity=".76"/><rect x="${width * .1}" y="${height * .72}" width="${width * .8}" height="${Math.max(12, height * .035)}" rx="8" fill="#f4f6f7" opacity=".28"/><rect x="${width * .1}" y="${height * .8}" width="${width * .5}" height="${Math.max(8, height * .02)}" rx="6" fill="#f4f6f7" opacity=".18"/></svg>`;
          image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        });
        const inspector = document.getElementById('sequenceVaultInspectorPoster');
        if (inspector) inspector.src = document.querySelector('.sequence-vault-card-poster img')?.src || '';
      }"""
      page.wait_for_function("() => document.querySelectorAll('.sequence-vault-card-folder-button').length === 6")
      page.locator(".sequence-vault-card-select").first.click()
      page.locator(".sequence-vault-card-folder-button").first.click()
      page.wait_for_function("() => window.__qaSpawnCalls.length === 1")
      page.locator("#importSequenceVaultButton").click()
      page.wait_for_function("() => document.getElementById('sequenceVaultStatus').textContent.includes('가져오기 완료')")
      page.locator("#sequenceVaultPosterCustomButton").click()
      page.locator("#sequenceVaultMediaModeButton").click()
      page.evaluate(poster_fixture)
      page.screenshot(path=evidence / "sequence-vault-desktop.png", full_page=True)
      page.set_viewport_size({"width": 1119, "height": 872})
      page.screenshot(path=evidence / "sequence-vault-1119.png", full_page=True)
      capture_layout = page.evaluate("""() => {
        const poster = document.querySelector('.sequence-vault-poster-stage').getBoundingClientRect();
        const options = document.querySelector('.sequence-vault-poster-options').getBoundingClientRect();
        const cards = Array.from(document.querySelectorAll('.sequence-vault-card'));
        const posters = Array.from(document.querySelectorAll('.sequence-vault-card-poster'));
        return {
          posterOptionsOverlap: !(poster.right <= options.left || options.right <= poster.left || poster.bottom <= options.top || options.bottom <= poster.top),
          cardHeights: cards.map(card => Math.round(card.getBoundingClientRect().height)),
          posterHeights: posters.map(item => Math.round(item.getBoundingClientRect().height))
        };
      }""")
      page.locator("#sequenceVaultListViewButton").click()
      page.evaluate(poster_fixture)
      page.set_viewport_size({"width": 760, "height": 900})
      page.screenshot(path=evidence / "sequence-vault-narrow-list.png", full_page=True)
      result = page.evaluate("""() => ({
        ready: document.body.classList.contains('app-ready'),
        active: document.getElementById('sequenceVaultDetail').classList.contains('active'),
        pressed: document.getElementById('sequenceVaultToolButton').getAttribute('aria-pressed'),
        currentName: document.getElementById('sequenceVaultCurrentName').textContent,
        timecode: document.getElementById('sequenceVaultCurrentTimecode').textContent,
        cardCount: document.querySelectorAll('.sequence-vault-card').length,
        cardFolderButtonCount: document.querySelectorAll('.sequence-vault-card-folder-button').length,
        packageFolders: Array.from(document.querySelectorAll('.sequence-vault-card')).map(card => card.dataset.packageFolder),
        folderOpenCall: window.__qaSpawnCalls[0] || null,
        cardFolderSizes: Array.from(document.querySelectorAll('.sequence-vault-card-size')).map(item => item.textContent),
        inspectorFolderSize: Array.from(document.querySelectorAll('#sequenceVaultInspectorMeta dt')).find(item => item.textContent === '폴더 용량')?.nextElementSibling?.textContent || '',
        selectedTitle: document.getElementById('sequenceVaultInspectorTitle').textContent,
        importEnabled: !document.getElementById('importSequenceVaultButton').disabled,
        importStatus: document.getElementById('sequenceVaultStatus').textContent,
        isolatedImportPath: window.__sequenceVaultImportPayload?.isolatedProjectPath || '',
        isolatedImportCleaned: window.__sequenceVaultImportPayload?.isolatedProjectPath ? !require('fs').existsSync(window.__sequenceVaultImportPayload.isolatedProjectPath) : false,
        primaryButtonColor: getComputedStyle(document.getElementById('importSequenceVaultButton')).color,
        importButtonWhiteSpace: getComputedStyle(document.getElementById('importSequenceVaultButton')).whiteSpace,
        importButtonTextFits: (() => { const button = document.getElementById('importSequenceVaultButton'); return button.scrollWidth <= button.clientWidth && button.scrollHeight <= button.clientHeight; })(),
        customTimeEnabled: !document.getElementById('sequenceVaultPosterTimecodeInput').disabled,
        mediaNote: document.getElementById('sequenceVaultModeNote').textContent,
        listView: document.getElementById('sequenceVaultGrid').classList.contains('list-view'),
        listFolderButtonsFit: Array.from(document.querySelectorAll('.sequence-vault-card-folder-button')).every(button => button.scrollWidth <= button.clientWidth && button.scrollHeight <= button.clientHeight),
        listFolderSizesVisible: Array.from(document.querySelectorAll('.sequence-vault-card-size')).every(item => getComputedStyle(item).display !== 'none' && item.getBoundingClientRect().width > 0),
        listRowHeights: Array.from(document.querySelectorAll('.sequence-vault-card')).map(card => Math.round(card.getBoundingClientRect().height)),
        destinationBinName: window.__sequenceVaultImportPayload?.destinationBinName || '',
        viewportWidth: innerWidth,
        documentWidth: document.documentElement.scrollWidth
      })""")
      result["captureLayout"] = capture_layout
      result["folderDialogWait"] = folder_dialog_wait
      page.evaluate("() => { window.confirm = () => true; }")
      page.locator("#removeSequenceVaultButton").click()
      page.wait_for_function("() => document.querySelectorAll('.sequence-vault-card').length === 5")
      result["removedToTrash"] = page.evaluate("""() => ({
        status: document.getElementById('sequenceVaultStatus').textContent,
        trashExists: require('fs').existsSync('C:\\\\QA\\\\TFAgent\\\\sequence-vault\\\\.trash')
      })""")
      browser.close()
    passed = bool(
      result.get("ready")
      and result.get("active")
      and result.get("pressed") == "true"
      and bool(result.get("currentName"))
      and result.get("timecode") == "00:02:14:08"
      and result.get("cardCount") == 6
      and result.get("cardFolderButtonCount") == 6
      and len(set(result.get("packageFolders", []))) == 6
      and all("package-" in str(item) for item in result.get("packageFolders", []))
      and result.get("folderOpenCall", {}).get("command") == "explorer.exe"
      and result.get("folderOpenCall", {}).get("args") == [result.get("packageFolders", [""])[0]]
      and result.get("cardFolderSizes", [""])[0] == "2.1 MB"
      and result.get("inspectorFolderSize") == "2.1 MB"
      and result.get("selectedTitle")
      and result.get("importEnabled")
      and "선택 시퀀스 1개" in str(result.get("importStatus", ""))
      and "selected-import" in str(result.get("isolatedImportPath", ""))
      and result.get("isolatedImportCleaned")
      and result.get("primaryButtonColor") == "rgb(248, 252, 253)"
      and result.get("importButtonWhiteSpace") == "nowrap"
      and result.get("importButtonTextFits")
      and result.get("customTimeEnabled")
      and "영상·음성" in str(result.get("mediaNote", ""))
      and result.get("listView")
      and result.get("listFolderButtonsFit")
      and result.get("listFolderSizesVisible")
      and len(set(result.get("captureLayout", {}).get("cardHeights", []))) == 1
      and len(set(result.get("captureLayout", {}).get("posterHeights", []))) == 1
      and not result.get("captureLayout", {}).get("posterOptionsOverlap")
      and len(set(result.get("listRowHeights", []))) == 1
      and result.get("destinationBinName") == "여름 캠페인 메인"
      and result.get("folderDialogWait", {}).get("pending")
      and not result.get("folderDialogWait", {}).get("timedOut")
      and "복구할 수 있습니다" in str(result.get("removedToTrash", {}).get("status", ""))
      and result.get("removedToTrash", {}).get("trashExists")
      and int(result.get("documentWidth", 0)) <= int(result.get("viewportWidth", 0))
      and not [item for item in console_errors if "local resource" not in item and "404" not in item]
      and not page_errors
    )
    summary = {"passed": passed, "result": result, "consoleErrors": console_errors, "pageErrors": page_errors}
    (evidence / "sequence-vault-ui.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False))
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
