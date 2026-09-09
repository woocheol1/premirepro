const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { EventEmitter } = require("node:events");

const repoRoot = path.resolve(__dirname, "..");

function extractFunction(source, name) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return source.match(new RegExp("(?:async\\s+)?function\\s+" + escapedName + "\\s*\\([^\\r\\n]*\\)\\s*\\{([\\s\\S]*?)\\r?\\n  \\}"));
}

function extractElementById(source, id) {
  const idIndex = source.indexOf('id="' + id + '"');
  const start = idIndex >= 0 ? source.lastIndexOf("<", idIndex) : -1;
  const tagMatch = start >= 0 ? source.slice(start).match(/^<([a-z][\w-]*)\b/i) : null;
  if (!tagMatch) return "";
  const tagPattern = new RegExp("<\\/?" + tagMatch[1] + "\\b[^>]*>", "gi");
  tagPattern.lastIndex = start;
  let depth = 0;
  let match;
  while ((match = tagPattern.exec(source))) {
    depth += /^<\//.test(match[0]) ? -1 : 1;
    if (depth === 0) return source.slice(start, tagPattern.lastIndex);
  }
  return "";
}

test("Premiere host script is saved without a UTF-8 BOM", () => {
  const bytes = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"));
  const hasBom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;

  assert.equal(hasBom, false, "host/index.jsx starts with a UTF-8 BOM");
});

test("Premiere host script has valid JavaScript syntax", () => {
  const source = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");

  assert.doesNotThrow(() => {
    new vm.Script(source, { filename: "host/index.jsx" });
  });
});

test("tool sidebar labels wrap fully inside content-height tabs", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const labelRule = css.match(/(?:^|\n)\.tool-nav-copy strong\s*\{([\s\S]*?)\}/);
  const tabRule = css.match(/(?:^|\n)\.tool-nav-button\s*\{([\s\S]*?)\}/);

  assert.ok(labelRule, "tool sidebar label rule is missing");
  assert.ok(tabRule, "tool sidebar tab rule is missing");
  assert.match(labelRule[1], /overflow:\s*visible;/);
  assert.match(labelRule[1], /text-overflow:\s*clip;/);
  assert.match(labelRule[1], /white-space:\s*normal;/);
  assert.match(tabRule[1], /height:\s*max-content;/);
});

test("tool sidebar tabs stack icon above text and use the wider default rail", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const toolsViewRule = css.match(/(?:^|\n)\.tools-view\s*\{([\s\S]*?)\}/);
  const tabRule = css.match(/(?:^|\n)\.tool-nav-button\s*\{([\s\S]*?)\}/);
  const copyRule = css.match(/(?:^|\n)\.tool-nav-copy\s*\{([\s\S]*?)\}/);

  assert.ok(toolsViewRule, "tools view rule is missing");
  assert.ok(tabRule, "tool nav button rule is missing");
  assert.ok(copyRule, "tool nav copy rule is missing");
  assert.match(toolsViewRule[1], /grid-template-columns:\s*var\(--tools-sidebar-w,\s*128px\)\s+minmax\(0,\s*1fr\);/);
  assert.match(tabRule[1], /grid-template-columns:\s*1fr;/);
  assert.match(tabRule[1], /justify-items:\s*center;/);
  assert.match(tabRule[1], /text-align:\s*center;/);
  assert.match(copyRule[1], /width:\s*100%;/);
  assert.match(copyRule[1], /text-align:\s*center;/);
});

test("short panels reduce left tool tabs to compact text-only rows", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const shortPanelRule = css.match(/@media screen and \(max-height:\s*720px\)\s*\{([\s\S]*?)\n\}/);

  assert.ok(shortPanelRule, "short-height tool sidebar rules are missing");
  assert.match(shortPanelRule[1], /\.tool-sidebar\s*\{[\s\S]*?gap:\s*4px;/);
  assert.match(shortPanelRule[1], /\.tool-nav-button\s*\{[\s\S]*?grid-template-rows:\s*1fr;/);
  assert.match(shortPanelRule[1], /\.tool-nav-button\s*\{[\s\S]*?min-height:\s*32px;/);
  assert.match(shortPanelRule[1], /\.tool-nav-icon,\s*\.tool-nav-copy small\s*\{[\s\S]*?display:\s*none;/);
});

test("left tool tabs expose unclipped hover and keyboard tooltips", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const toolButtons = html.match(/<button[^>]*class="[^"]*\btool-nav-button\b[^"]*"[^>]*>/g) || [];
  const tooltipRule = css.match(/(?:^|\n)\.tool-nav-tooltip\s*\{([\s\S]*?)\}/);

  assert.equal(toolButtons.length, 15, "every visible left-panel tool button should be covered");
  assert.doesNotMatch(html, /id="effectToolButton"/);
  toolButtons.forEach((button) => {
    assert.match(button, /data-tool-description="[^"]{12,}"/);
  });
  assert.match(html, /id="toolNavTooltip"[^>]*role="tooltip"[^>]*aria-hidden="true"[^>]*hidden/);
  assert.match(js, /function wireToolNavTooltips\(\)/);
  assert.match(js, /querySelectorAll\("\.tool-nav-button\[data-tool-description\]"\)/);
  assert.match(js, /on\(button,\s*"mouseenter"/);
  assert.match(js, /on\(button,\s*"mouseleave"/);
  assert.match(js, /on\(button,\s*"focus"/);
  assert.match(js, /on\(button,\s*"blur"/);
  assert.match(js, /button\.setAttribute\("aria-describedby",\s*"toolNavTooltip"\)/);
  assert.ok(tooltipRule, "tool navigation tooltip rule is missing");
  assert.match(tooltipRule[1], /position:\s*fixed;/);
  assert.match(tooltipRule[1], /max-width:\s*240px;/);
  assert.match(tooltipRule[1], /pointer-events:\s*none;/);
});

test("left tool tooltip shows a titled two-line message and closes when a tab is selected", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  assert.match(js, /button\.querySelector\("\.tool-nav-copy strong"\)/, "tooltip should reuse the visible tab name");
  assert.match(js, /title\.className\s*=\s*"tool-nav-tooltip-title"/, "tooltip title node is missing");
  assert.match(js, /descriptionNode\.className\s*=\s*"tool-nav-tooltip-description"/, "tooltip description node is missing");
  assert.match(js, /on\(button,\s*"click",\s*function\s*\(\)\s*\{\s*hideTooltip\(button\);\s*\}\);/, "tab selection must dismiss the shared tooltip");
  assert.match(css, /\.tool-nav-tooltip-title\s*\{[\s\S]*?display:\s*block;/, "tooltip title should occupy its own line");
  assert.match(css, /\.tool-nav-tooltip-description\s*\{[\s\S]*?display:\s*block;/, "tooltip description should wrap on the next line");
});

test("audio tool is moved into utility subtabs and exposes speed pitch controls", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const ttsIndex = html.indexOf('id="ttsToolButton"');
  const folderIndex = html.indexOf('id="utilityFolderTabButton"');
  const audioIndex = html.indexOf('id="utilityAudioTabButton"');
  const utilityIndex = html.indexOf('id="utilityToolButton"');
  const libraryIndex = html.indexOf('id="libraryToolButton"');
  const utilityDetailIndex = html.indexOf('id="utilityDetail"');
  const audioPanelIndex = html.indexOf('id="utilityAudioPanel"');
  const mediaDetailIndex = html.indexOf('id="mediaDetail"');

  assert.ok(ttsIndex >= 0, "TTS tab is missing");
  assert.equal(html.indexOf('id="audioToolButton"'), -1, "audio should not remain as a main sidebar tab");
  assert.ok(utilityIndex < ttsIndex, "utility tab should be before TTS in the Codex-backed group");
  assert.ok(libraryIndex > ttsIndex, "library tab should follow TTS");
  assert.ok(audioIndex > folderIndex, "audio subtab should follow folder organization");
  assert.equal(html.indexOf('id="utilityChapterTabButton"'), -1, "chapter marker utility tab should be removed");
  assert.equal(html.indexOf('id="utilitySubtitleRemovalTabButton"'), -1, "subtitle removal utility tab should be removed");
  assert.ok(audioPanelIndex > utilityDetailIndex, "audio panel should live inside utility detail");
  assert.ok(mediaDetailIndex > audioPanelIndex, "media detail should follow the utility audio panel");
  assert.doesNotMatch(html, /id="audioDetail"/);
  assert.match(html, /id="audioSpeedRange"/);
  assert.match(html, /id="audioSpeedInput"/);
  assert.match(html, /id="audioPitchValue"/);
  assert.match(html, /id="applyAudioSpeedPitchButton"/);
  assert.match(html, /id="audioPitchCopyButton"/);
  assert.match(html, /id="audioResultList"/);
  assert.match(js, /TFAgentAudioToolModel/);
  assert.match(js, /"utilityAudioTabButton"/);
  assert.doesNotMatch(js, /"audioToolButton"/);
  assert.match(js, /on\(els\.utilityAudioTabButton,\s*"click",\s*function \(\) \{ setUtilitySubtab\("audio"\); \}\)/);
  assert.doesNotMatch(js, /toggleToolButton\(els\.audioToolButton/);
  assert.match(css, /\.audio-workspace/);
  assert.match(css, /\.audio-speed-grid/);
});

test("cutout follows audio in utility and exposes the complete alpha workflow", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "cutout.css"), "utf8");
  const folderIndex = html.indexOf('id="utilityFolderTabButton"');
  const audioIndex = html.indexOf('id="utilityAudioTabButton"');
  const cutoutIndex = html.indexOf('id="utilityCutoutTabButton"');
  const cutoutPanelIndex = html.indexOf('id="utilityCutoutPanel"');

  assert.ok(folderIndex >= 0);
  assert.ok(audioIndex > folderIndex);
  assert.ok(cutoutIndex > audioIndex, "cutout subtab should follow audio");
  assert.ok(cutoutPanelIndex > cutoutIndex);
  assert.match(html, /utilityCutoutTabButton[\s\S]*?<strong>누끼<\/strong>/);
  assert.match(html, /id="cutoutFileInput"[^>]*accept="image\/png,image\/jpeg,image\/webp"/);
  assert.match(html, /id="cutoutOriginalPreview"/);
  assert.match(html, /id="cutoutResultPreview"/);
  assert.match(html, /id="runCutoutButton"/);
  assert.match(html, /id="addCutoutToTimelineButton"/);
  assert.match(html, /id="captureCutoutFrameButton"/);
  assert.doesNotMatch(html, /id="cutoutAutoAddCheck"|완료 후 타임라인 자동 추가/);
  assert.doesNotMatch(html, /id="installCutoutRuntimeButton"|설정에서 엔진 확인/);
  assert.match(html, /data-cutout-stage="file"[\s\S]*data-cutout-stage="process"[\s\S]*data-cutout-stage="alpha"[\s\S]*data-cutout-stage="timeline"/);
  assert.match(js, /setUtilitySubtab\("cutout"\)/);
  assert.match(js, /\["folder",\s*"audio",\s*"cutout"\]/);
  assert.match(css, /\.cutout-preview-grid/);
  assert.match(css, /\.cutout-checkerboard/);
  assert.match(css, /\.cutout-empty\[hidden\][\s\S]*?display:\s*none;/);
  assert.match(css, /@media \(max-width:\s*760px\)/);
});

test("utility tab does not expose the removed anchor point subtab", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");

  assert.doesNotMatch(html, /id="utilityAnchorTabButton"/);
  assert.doesNotMatch(html, /id="utilityAnchorPanel"/);
  assert.doesNotMatch(html, /data-utility-anchor-position/);
  assert.doesNotMatch(html, /앵커 포인트/);
  assert.doesNotMatch(js, /utilityAnchor|UtilityAnchor|setUtilitySubtab\("anchor"\)|hostJsonCall\("inspectUtilityAnchorSelection"|hostJsonCall\("applyUtilityAnchorPoint"/);
  assert.doesNotMatch(css, /utility-anchor/);
  assert.doesNotMatch(host, /utilityAnchor|UtilityAnchor|inspectUtilityAnchorSelection|applyUtilityAnchorPoint/);

  const visualSelectionMatch = host.match(/function selectedClipLooksVideo\(selectedClip\) \{([\s\S]*?)\n  function selectedTimelineClipsFromSequenceSelection/);
  assert.ok(visualSelectionMatch, "visual selection helper is missing");
  assert.match(visualSelectionMatch[1], /projectItem/);
  assert.match(visualSelectionMatch[1], /getMGTComponent|graphic|graphics|mgt/i);
});

test("subtitle Codex runner uses the shared portable CLI discovery policy", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const candidatesMatch = js.match(/function codexRunnerCandidatePaths\(\) \{([\s\S]*?)\n  function findCodexRunner/);

  assert.ok(candidatesMatch, "codexRunnerCandidatePaths is missing");
  assert.match(candidatesMatch[1], /CODEX_BIN/);
  assert.match(js, /function pushCodexRunnerCandidate\(candidates,\s*candidate\)/);
  assert.match(js, /function isValidCodexRunner\(command\)/);
  assert.match(js, /--version/);
  assert.match(js, /\.cmd",\s*"\.exe",\s*"\.bat",\s*"\.ps1"/);
  assert.match(candidatesMatch[1], /firstCommandPath\("codex"\)/);
  assert.match(candidatesMatch[1], /CODEX_INSTALL_DIR/);
  assert.match(candidatesMatch[1], /APPDATA[\s\S]*npm[\s\S]*codex\.cmd/);
  assert.match(candidatesMatch[1], /LOCALAPPDATA[\s\S]*OpenAI[\s\S]*Codex[\s\S]*bin[\s\S]*codex\.exe/);
  assert.match(candidatesMatch[1], /npm_config_prefix/);
  assert.match(candidatesMatch[1], /HOME[\s\S]*\.npm-global[\s\S]*codex/);
  assert.match(candidatesMatch[1], /HOME[\s\S]*\.local[\s\S]*codex/);
  assert.match(candidatesMatch[1], /\/opt\/homebrew\/bin\/codex/);
  assert.match(candidatesMatch[1], /\/usr\/local\/bin\/codex/);
  assert.match(candidatesMatch[1], /readConfiguredCodexPath/);
  assert.match(js, /Library[\s\S]*Application Support[\s\S]*TFAgent[\s\S]*settings\.json/);
  assert.match(js, /\.config[\s\S]*TFAgent[\s\S]*settings\.json/);
  assert.ok(
    candidatesMatch[1].indexOf("CODEX_BIN") < candidatesMatch[1].indexOf("readConfiguredCodexPath"),
    "environment override should be checked before settings files"
  );
  assert.ok(
    candidatesMatch[1].indexOf("readConfiguredCodexPath") < candidatesMatch[1].indexOf("firstCommandPath(\"codex\")"),
    "settings file override should be checked before PATH"
  );
  assert.ok(
    candidatesMatch[1].indexOf("firstCommandPath(\"codex\")") < candidatesMatch[1].indexOf("CODEX_INSTALL_DIR"),
    "PATH should be checked before standalone install directories"
  );
  assert.ok(
    candidatesMatch[1].indexOf("CODEX_INSTALL_DIR") < candidatesMatch[1].indexOf("APPDATA"),
    "standalone install directories should be checked before Windows npm shim paths"
  );
  assert.ok(
    candidatesMatch[1].indexOf("APPDATA") < candidatesMatch[1].indexOf("npm_config_prefix"),
    "Windows npm shim paths should be checked before cross-platform npm prefix paths"
  );
  assert.ok(
    candidatesMatch[1].indexOf("readConfiguredCodexPath") < candidatesMatch[1].indexOf("APPDATA"),
    "settings file override should be checked before common install paths"
  );
});

test("Given the settings panel, When it opens, Then Codex CLI is included in the unified installation status", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

  assert.match(html, /data-runtime-component="codex"/);
  assert.doesNotMatch(html, /id="codexConnectionStatus"|id="checkCodexConnectionButton"/);
  assert.doesNotMatch(html, /class="settings-section codex-connection-settings"/);
  assert.match(js, /function openSettingsPanel\(\)[\s\S]*refreshRuntimeSetupStatus\(\)/);
  assert.doesNotMatch(js, /function openSettingsPanel\(\)[\s\S]*checkCodexConnectionStatus\(\)/);
});

test("Given a narrow localized settings header, When the close label is rendered, Then it stays on one line", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const rule = css.match(/#closeSettingsButton\s*\{([\s\S]*?)\}/);

  assert.ok(rule, "settings close button rule is missing");
  assert.match(rule[1], /white-space:\s*nowrap/);
  assert.match(rule[1], /flex:\s*0 0 auto/);
});

test("legacy bridge Codex batch runners avoid injectable cmd command strings", () => {
  const bridge = fs.readFileSync(path.join(repoRoot, "bridge", "server.js"), "utf8");
  const spawnWrappedMatch = bridge.match(/function spawnWrapped\(command,\s*args,\s*options\) \{([\s\S]*?)\n\}/);

  assert.ok(spawnWrappedMatch, "spawnWrapped is missing");
  assert.match(bridge, /function writeWindowsBatchWrapper\(command,\s*args,\s*cwd\)/);
  assert.match(bridge, /function quoteWindowsBatchFileArg\(value\)/);
  assert.match(bridge, /Unsafe Codex CLI command argument/);
  assert.match(spawnWrappedMatch[1], /writeWindowsBatchWrapper\(command,\s*args/);
  assert.match(spawnWrappedMatch[1], /spawn\(comspec,\s*\["\/d",\s*"\/s",\s*"\/c",\s*wrapper\.path\]/);
  assert.doesNotMatch(bridge, /quoteCmdLine/);
  assert.doesNotMatch(spawnWrappedMatch[1], /quoteCmdLine\(\[command\]\.concat\(args\)\)/);
  assert.match(bridge, /API_KEY\|ACCESS_TOKEN\|REFRESH_TOKEN\|ID_TOKEN/);
});

test("multicam tool tab exposes speaker mapping, analysis review, and apply workflow", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const subtitleIndex = html.indexOf('id="subtitleToolButton"');
  const multicamIndex = html.indexOf('id="multicamToolButton"');
  const ttsIndex = html.indexOf('id="ttsToolButton"');
  const trackPanelMatch = html.match(/<section class="silence-block multicam-track-panel"[\s\S]*?<section class="silence-block multicam-review-panel"/);
  const trackPanelHtml = trackPanelMatch ? trackPanelMatch[0] : "";

  assert.ok(multicamIndex > subtitleIndex, "multicam tab should be below subtitle");
  assert.ok(ttsIndex > multicamIndex, "TTS tab should follow multicam");
  assert.ok(trackPanelMatch, "multicam track/speaker mapping panel is missing");
  assert.match(html, /id="multicamDetail"/);
  assert.match(html, /id="multicamSequenceStatus"/);
  assert.match(html, /id="multicamSourceModeInput"/);
  assert.doesNotMatch(trackPanelHtml, /class="multicam-map-tabs"/);
  assert.doesNotMatch(trackPanelHtml, /role="tablist"/);
  assert.doesNotMatch(html, /id="multicamAudioTracksTabButton"/);
  assert.doesNotMatch(html, /id="multicamVideoTracksTabButton"/);
  assert.doesNotMatch(html, /id="multicamAudioTracksPanel"/);
  assert.doesNotMatch(html, /id="multicamVideoTracksPanel"/);
  assert.doesNotMatch(html, /id="multicamSpeakersTabButton"/);
  assert.doesNotMatch(html, /data-multicam-map-tab/);
  assert.doesNotMatch(html, /id="multicamTrackList"/);
  assert.doesNotMatch(html, /id="multicamVideoTrackList"/);
  assert.match(html, /id="multicamSpeakerMapList"/);
  assert.match(html, /id="multicamSegmentList"/);
  assert.match(html, /id="analyzeMulticamButton"/);
  assert.match(html, /id="previewMulticamButton"/);
  assert.match(html, /id="applyMulticamButton"/);
  assert.match(js, /TFAgentMulticamModel/);
  assert.match(js, /"multicamToolButton"/);
  assert.match(js, /speakerMappingCapacity:\s*fallbackSpeakerCapacity/);
  assert.match(js, /nextSpeakerMappingForContext:\s*function/);
  assert.doesNotMatch(js, /activeMulticamMapTab/);
  assert.doesNotMatch(js, /setMulticamMapTab/);
  assert.doesNotMatch(js, /multicamAudioTracksTabButton/);
  assert.doesNotMatch(js, /multicamVideoTracksTabButton/);
  assert.doesNotMatch(js, /multicamSpeakersTabButton/);
  assert.doesNotMatch(js, /"multicamTrackList"/);
  assert.doesNotMatch(js, /"multicamVideoTrackList"/);
  assert.match(js, /on\(els\.multicamToolButton,\s*"click",\s*openMulticamWorkflow\)/);
  assert.match(js, /hostJsonCall\("listMulticamSequence"/);
  assert.match(js, /hostJsonCall\("analyzeMulticamSpeakers"/);
  assert.match(js, /hostJsonCall\("applyMulticamCutPlan"/);
  assert.match(js, /hostJsonCall\("seekTimeline"/);
  assert.match(css, /\.multicam-workspace/);
  assert.match(css, /\.multicam-map-panel/);
  assert.match(css, /\.multicam-speaker-map-list/);
  assert.match(css, /\.multicam-segment-list/);
});

test("multicam track refresh uses active sequence tracks for speaker mapping", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const refreshMatch = js.match(/async function refreshMulticamTracks\(options\) \{([\s\S]*?)\n  async function analyzeMulticamSpeakers/);
  const tracksMatch = js.match(/function renderMulticamTracks\(\) \{([\s\S]*?)\n  function renderMulticamSpeakerMappings/);
  const mappingMatch = js.match(/function renderMulticamSpeakerMappings\(\) \{([\s\S]*?)\n  function renderMulticamSegments/);

  assert.doesNotMatch(html, /id="refreshMulticamTracksButton"/);
  assert.match(js, /applySelectedMulticamSequence[\s\S]*?refreshMulticamTracks\(\{\s*allowDuringBusy:\s*true,\s*expectedSequenceKey:\s*selected\.sequenceKey\s*\}\)/);
  assert.ok(refreshMatch, "refreshMulticamTracks is missing");
  assert.ok(tracksMatch, "renderMulticamTracks is missing");
  assert.ok(mappingMatch, "renderMulticamSpeakerMappings is missing");
  assert.doesNotMatch(html, /id="multicamTrackList"/);
  assert.doesNotMatch(html, /id="multicamVideoTrackList"/);
  assert.doesNotMatch(js, /function renderMulticamTrackListPanel/);
  assert.match(refreshMatch[1], /previousContext\s*=\s*state\.multicamContext/);
  assert.match(refreshMatch[1], /previousMappings\s*=\s*readMulticamSpeakerMappingsFromDom\(\)/);
  assert.doesNotMatch(refreshMatch[1], /state\.multicamSpeakerMappings\s*=\s*\[\]/);
  assert.match(refreshMatch[1], /reconcileSpeakerMappingsForContext\(previousMappings,\s*previousContext,\s*data\)/);
  assert.doesNotMatch(tracksMatch[1], /renderMulticamTrackListPanel/);
  assert.match(mappingMatch[1], /data-sequence-key/);
  assert.match(mappingMatch[1], /multicamSpeakerSelectField\("비디오",\s*videoSelect\)/);
  assert.match(mappingMatch[1], /multicamSpeakerSelectField\("오디오",\s*audioSelect\)/);
  assert.match(js, /speakerMappings:\s*state\.multicamSpeakerMappings/);
});

test("multicam renders non-empty cut candidates without leaking segment metadata scope", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const start = js.indexOf("  function renderMulticamSegments() {");
  const end = js.indexOf("\n  function refreshMulticamActionAvailability()", start);
  const fakeNode = () => ({
    children: [],
    setAttribute() {},
    appendChild(child) {
      this.children.push(child);
    }
  });
  const sandbox = {
    state: {
      multicamSpeakerMappings: [
        { speakerId: "speaker-1", speakerLabel: "Speaker 1", videoTrackIndex: 0, audioTrackIndex: 0 }
      ],
      multicamSegments: [
        {
          id: "seg-1",
          start: 1,
          end: 2,
          speakerId: "speaker-1",
          speakerLabel: "Speaker 1",
          videoTrackIndex: 0,
          audioTrackIndex: 0,
          confidence: 0.9,
          snrDb: 12,
          leadDb: 3
        }
      ]
    },
    els: {
      multicamSegmentList: fakeNode(),
      multicamSegmentSummary: fakeNode()
    },
    document: { createElement: fakeNode },
    formatSeconds: String,
    refreshMulticamActionAvailability() {}
  };

  assert.notEqual(start, -1, "renderMulticamSegments is missing");
  assert.notEqual(end, -1, "renderMulticamSegments boundary is missing");
  vm.runInNewContext(`"use strict";\n${js.slice(start, end)}; result = renderMulticamSegments;`, sandbox, {
    filename: "client/index.js"
  });

  assert.doesNotThrow(() => sandbox.result());
  assert.equal(sandbox.els.multicamSegmentList.children.length, 1);
  assert.match(sandbox.els.multicamSegmentList.children[0].children[1].children[1].textContent, /SNR 12\.0 dB/);
});

test("multicam starts with an explicit sequence recognition stage", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const openMatch = js.match(/function openMulticamWorkflow\(\) \{([\s\S]*?)\n  function openProjectMediaWorkflow/);

  assert.match(html, /id="multicamWorkflowSteps"/);
  assert.match(html, /data-multicam-stage="recognize"/);
  assert.match(html, /data-multicam-stage="map"/);
  assert.match(html, /data-multicam-stage="review"/);
  assert.match(html, /data-multicam-stage="apply"/);
  assert.match(html, /id="refreshMulticamSequencesButton"[^>]*>시퀀스 목록 갱신<\/button>/);
  assert.match(html, /id="applyMulticamSequenceButton"[^>]*>이 시퀀스로 작업<\/button>/);
  assert.doesNotMatch(html, /id="refreshMulticamTracksButton"/);
  assert.ok(openMatch, "openMulticamWorkflow is missing");
  assert.doesNotMatch(openMatch[1], /refreshMulticamTracks\(\)/);
});

test("multicam requires an explicitly applied project sequence before showing workflow controls", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

  assert.match(html, /id="multicamDetail"[^>]*sequence-workflow-pending/);
  assert.match(html, /id="multicamSequenceController"/);
  assert.match(html, /id="multicamSequenceSelect"/);
  assert.match(html, /id="refreshMulticamSequencesButton"[^>]*>시퀀스 목록 갱신<\/button>/);
  assert.match(html, /id="applyMulticamSequenceButton"[^>]*>이 시퀀스로 작업<\/button>/);
  assert.match(html, /id="multicamWorkflowContent"/);
  assert.doesNotMatch(html, /id="repairMulticamEngineButton"/);
  assert.doesNotMatch(html, /id="multicamRangeModeInput"/);
  assert.match(js, /hostJsonCall\("listProjectSequences"/);
  assert.match(js, /hostJsonCall\("openProjectSequence"/);
  assert.match(js, /function renderMulticamSequenceGate\(\)/);
  assert.match(js, /async function applySelectedMulticamSequence\(\)/);
  assert.match(js, /state\.multicamRangeMode\s*=\s*"full"/);
});

test("multicam rechecks a late audio model and shares the subtitle stepper treatment", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  assert.match(html, /class="subtitle-workflow-stepper multicam-workflow-steps"/);
  assert.match(html, /class="subtitle-workflow-step multicam-workflow-step active"/);
  assert.match(html, /<small>활성 시퀀스·파일 오디오<\/small>/);
  assert.match(css, /\.subtitle-workflow-stepper\.multicam-workflow-steps\s*\{[\s\S]*?grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
  assert.doesNotMatch(css, /\.multicam-workflow-steps li\s*\{/);
  assert.match(js, /function resolveMulticamAudioModel\(\)/);
  assert.match(js, /async function ensureMulticamAudioModel\(\)/);
  assert.match(js, /async function reloadMulticamAudioEngine\(\)/);
  assert.match(js, /function retryMulticamAudioModelLoad\(\)/);
  assert.doesNotMatch(html, /id="repairMulticamEngineButton"/);
  assert.doesNotMatch(js, /on\(els\.repairMulticamEngineButton/);
});

test("multicam RMS analysis reads decoded PCM instead of ffmpeg text metadata", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const runMatch = js.match(/function runFfmpegMulticamAudioAnalysis\(request, cancelToken\) \{([\s\S]*?)\n  function setSubtitleStage/);

  assert.ok(runMatch, "multicam ffmpeg analysis runner is missing");
  assert.match(runMatch[1], /"-ac",\s*"1"/);
  assert.match(runMatch[1], /"-ar",\s*"16000"/);
  assert.match(runMatch[1], /"-f",\s*"s16le"/);
  assert.match(runMatch[1], /child\.stdout\.on\("data"/);
  assert.match(runMatch[1], /frames\.push/);
  assert.doesNotMatch(runMatch[1], /parseRmsFrames\(stderr/);
});

test("multicam workflow compares mapped microphone loudness and keeps diarization unavailable", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const detailMatch = html.match(/<div id="multicamDetail"[\s\S]*?<div id="ttsDetail"/);
  const analyzeMatch = host.match(/function analyzeMulticamSpeakers\(payload\) \{([\s\S]*?)\n  function normalizeMulticamReviewedSegments/);
  const collectMatch = host.match(/function collectMulticamAudioSegments\(sequence, mappings, range\) \{([\s\S]*?)\n  function analyzeMulticamSpeakers/);
  const audioAnalyzeMatch = js.match(/async function refineMulticamSegmentsWithTrackAudio\(([\s\S]*?)\n  function updateMulticamSegmentFromMapping/);

  assert.ok(detailMatch, "multicam detail is missing");
  assert.ok(analyzeMatch, "host multicam analyzer is missing");
  assert.ok(collectMatch, "host multicam audio candidate collector is missing");
  assert.ok(audioAnalyzeMatch, "client multicam track-audio analyzer is missing");
  assert.match(html, /<script defer src="\.\/multicam-audio-model\.js"><\/script>/);
  assert.match(detailMatch[0], /상대 음량/);
  assert.match(detailMatch[0], /컷 후보 생성/);
  assert.match(detailMatch[0], /id="multicamDominanceDbInput"/);
  assert.match(detailMatch[0], /id="multicamMinShotInput"/);
  assert.match(detailMatch[0], /value="videoOnly"/);
  assert.match(detailMatch[0], /value="switchVideoAndAudio"/);
  assert.match(detailMatch[0], /value="diarization"[^>]*disabled/);
  assert.doesNotMatch(detailMatch[0], /화자 자동 감지 완료/);
  assert.doesNotMatch(detailMatch[0], />화자 분석</);
  assert.match(js, /트랙 간 상대 음량과 음성 활동을 ffmpeg로 분석/);
  assert.match(audioAnalyzeMatch[0], /runFfmpegMulticamAudioAnalysis/);
  assert.match(audioAnalyzeMatch[0], /sourceSilencesToSpeechTimelineRanges/);
  assert.match(audioAnalyzeMatch[0], /ensureMulticamAudioModel/);
  assert.match(audioAnalyzeMatch[0], /audioModel\.buildSpeakerSegments/);
  assert.match(audioAnalyzeMatch[0], /analysisMethod\s*=\s*"relativeTrackLoudness"/);
  assert.doesNotMatch(audioAnalyzeMatch[0], /confidence:\s*0\.86/);
  assert.match(host, /diarization:\s*false/);
  assert.match(analyzeMatch[1], /throw new Error\("Speaker diarization setup is required/);
  assert.match(analyzeMatch[1], /analysisMethod:\s*"trackAudioCandidate"/);
  assert.match(analyzeMatch[1], /mapped audio track clip candidates/);
  assert.match(analyzeMatch[1], /if \(sourceMode === "diarization" \|\| requireDiarization\) \{[\s\S]*?throw new Error\("Speaker diarization setup is required[\s\S]*?\}[\s\S]*?segments = collectMulticamAudioSegments\(sequence, mappings, range\)/);
  assert.match(collectMatch[1], /mediaPath:\s*mediaPath/);
  assert.match(collectMatch[1], /sourceIn:\s*sourceIn/);
  assert.match(collectMatch[1], /sourceOut:\s*sourceIn \+ \(\(overlapEnd - clipStart\) \* sourceScale\)/);
});

test("multicam track and speaker mapping rows stay readable in narrow panels", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const trackRowRule = css.match(/\.multicam-track-row\s*\{([\s\S]*?)\n\}/);
  const speakerRowRule = css.match(/\.multicam-speaker-row\s*\{([\s\S]*?)\n\}/);
  const speakerSelectGroupRule = css.match(/\.multicam-speaker-select-group\s*\{([\s\S]*?)\n\}/);
  const responsiveSpeakerIndex = css.lastIndexOf(".multicam-speaker-select-group");
  const smallMediaStart = css.lastIndexOf("@media (max-width: 620px)", responsiveSpeakerIndex);
  const smallMediaEnd = css.indexOf("\n}", responsiveSpeakerIndex);
  const smallMediaRule = smallMediaStart >= 0 && smallMediaEnd >= 0
    ? css.slice(smallMediaStart, smallMediaEnd + 2)
    : "";

  assert.ok(trackRowRule, "multicam track row CSS is missing");
  assert.ok(speakerRowRule, "multicam speaker row CSS is missing");
  assert.ok(speakerSelectGroupRule, "multicam speaker select group CSS is missing");
  assert.doesNotMatch(css, /\.multicam-map-tabs/);
  assert.doesNotMatch(css, /\.multicam-map-tab/);
  assert.match(css, /\.multicam-track-badge/);
  assert.match(css, /\.multicam-track-main/);
  assert.match(css, /\.multicam-track-meta/);
  assert.match(css, /\.multicam-speaker-select-group/);
  assert.match(css, /\.multicam-speaker-select-field/);
  assert.match(trackRowRule[1], /grid-template-columns:\s*minmax\(38px,\s*auto\)\s+minmax\(0,\s*1fr\)\s+minmax\(72px,\s*auto\);/);
  assert.match(speakerRowRule[1], /grid-template-columns:\s*auto minmax\(0,\s*1fr\);/);
  assert.match(speakerSelectGroupRule[1], /grid-column:\s*1 \/ -1;/);
  assert.match(speakerSelectGroupRule[1], /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/);
  assert.match(css, /\.multicam-track-main strong,\s*\.multicam-track-main span,\s*\.multicam-track-meta\s*\{[\s\S]*text-overflow:\s*ellipsis;[\s\S]*white-space:\s*nowrap;/);
  assert.ok(smallMediaRule, "small-panel media rule is missing");
  assert.match(smallMediaRule, /\.multicam-speaker-select-group\s*\{[\s\S]*grid-column:\s*1 \/ -1;/);
  assert.match(smallMediaRule, /\.multicam-speaker-select-group\s*\{[\s\S]*grid-template-columns:\s*1fr;/);
});

test("utility tool tab exposes folder organization preview before apply", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const folderPanelStart = html.indexOf('<section id="utilityFolderPanel"');
  const folderPanelEnd = html.indexOf('<section id="utilityAudioPanel"', folderPanelStart);
  const folderPanel = html.slice(folderPanelStart, folderPanelEnd);
  const utilitySubtabIndex = html.indexOf('class="utility-subtab-strip"');
  const utilityStatusBlockIndex = html.indexOf('class="silence-block utility-status-block');
  const utilityIndex = html.indexOf('id="utilityToolButton"');
  const libraryIndex = html.indexOf('id="libraryToolButton"');

  assert.ok(libraryIndex > utilityIndex, "library tab should follow utility");
  assert.equal(html.indexOf('id="audioToolButton"'), -1, "audio should not appear as a separate utility peer");
  assert.match(html, /id="utilityDetail"/);
  assert.match(html, /id="utilityFolderTabButton"/);
  assert.doesNotMatch(html, /id="utilityChapterTabButton"/);
  assert.doesNotMatch(html, /id="utilitySubtitleRemovalTabButton"/);
  assert.doesNotMatch(html, /id="utilityOrganizeModeInput"/);
  assert.ok(
    utilityStatusBlockIndex > folderPanelStart && utilityStatusBlockIndex < folderPanelEnd,
    "project scan/status block should live inside the folder organization panel"
  );
  assert.ok(
    utilityStatusBlockIndex > utilitySubtabIndex,
    "project scan/status block should not sit above the utility subtabs"
  );
  assert.match(folderPanel, /id="scanUtilityProjectButton"/);
  assert.match(folderPanel, /id="utilityProjectStatus"/);
  assert.match(folderPanel, /id="utilityItemCount"/);
  assert.match(folderPanel, /id="utilityModeStatus"/);
  assert.match(folderPanel, /id="utilityLastResult"/);
  assert.match(folderPanel, /class="silence-block utility-status-block utility-folder-hero"/);
  assert.match(folderPanel, /id="openUtilityOrganizationMethodButton"/);
  assert.match(folderPanel, /id="utilityFolderCriteriaTabButton"/);
  assert.match(folderPanel, /id="utilityFolderPreviewTabButton"/);
  assert.match(folderPanel, /id="utilityFolderCriteriaPanel"/);
  assert.match(folderPanel, /id="utilityFolderPreviewPanel"[^>]*hidden/);
  assert.match(folderPanel, /번호별 폴더 정리 설정/);
  assert.match(folderPanel, /기본 기준 · 번호/);
  assert.match(folderPanel, />정리 폴더 이름</);
  assert.match(folderPanel, /id="utilityRootBinNameInput"[^>]*value="Forder"[^>]*placeholder="Forder"/);
  assert.doesNotMatch(folderPanel, /기존 정리 폴더 다시 사용/);
  assert.match(folderPanel, /시퀀스는 현재 위치 유지/);
  assert.match(folderPanel, /경로 없는 항목은 현재 폴더명 사용/);
  assert.match(folderPanel, /기존 Project 폴더도 함께 보관/);
  assert.match(folderPanel, /빈 폴더 제거/);
  assert.doesNotMatch(folderPanel, /빈 폴더도 미리 만들기/);
  assert.doesNotMatch(folderPanel, /오프라인\/경로 없음 항목 별도 폴더/);
  assert.doesNotMatch(folderPanel, />[^<]*Bin[^<]*</);
  assert.doesNotMatch(folderPanel, /id="utilityReuseBinsCheck"/);
  assert.doesNotMatch(folderPanel, /id="utilitySkipSequencesCheck"[^>]*checked/);
  assert.match(folderPanel, /id="utilityGroupPathlessByFolderCheck"[^>]*checked/);
  assert.doesNotMatch(folderPanel, /id="utilityArchiveExistingFoldersCheck"[^>]*checked/);
  assert.doesNotMatch(folderPanel, /id="utilityRemoveEmptyBinsCheck"[^>]*checked/);
  assert.doesNotMatch(folderPanel, /id="utilityCreateEmptyBinsCheck"/);
  assert.doesNotMatch(folderPanel, /id="utilityOfflineBinCheck"/);
  assert.doesNotMatch(html, /id="utilityConfirmApplyCheck"/);
  assert.doesNotMatch(html, /미리보기 확인 후 적용 허용/);
  assert.match(html, /id="utilityOrganizationMethodModal"[^>]*aria-modal="true"[^>]*hidden/);
  assert.match(html, /id="closeUtilityOrganizationMethodButton"/);
  assert.match(html, />고급 설정 확인</);
  assert.match(html, />미리보기 검토</);
  assert.match(html, />검토한 계획 적용</);
  assert.match(html, /id="scanUtilityProjectButton"/);
  assert.match(html, /id="previewUtilityOrganizationButton"/);
  assert.match(html, /id="applyUtilityOrganizationButton"/);
  assert.match(html, /id="utilityCreatedFoldersPreviewTabButton"/);
  assert.match(html, /id="utilityPlannedMovesPreviewTabButton"/);
  assert.match(html, /id="utilityCreatedFoldersPreviewPanel"/);
  assert.match(html, /id="utilityPlannedMovesPreviewPanel"/);
  assert.match(js, /"utilityToolButton"/);
  assert.match(js, /on\(els\.utilityToolButton,\s*"click",\s*openUtilityWorkflow\)/);
  assert.match(js, /hostJsonCall\("scanUtilityProjectLibrary"/);
  assert.match(js, /hostJsonCall\("previewUtilityFolderOrganization"/);
  assert.match(js, /hostJsonCall\("applyUtilityFolderOrganization"/);
  assert.match(js, /showUtilityApplyConfirmModal/);
  assert.match(js, /utility-confirm-overlay/);
  assert.match(js, /function setUtilityFolderTab\(tab\)/);
  assert.match(js, /function openUtilityOrganizationMethodModal\(\)/);
  assert.match(js, /function closeUtilityOrganizationMethodModal\(\)/);
  assert.match(js, /setUtilityFolderTab\("preview"\)/);
  assert.doesNotMatch(js, /utilityConfirmApplyCheck/);
  assert.match(js, /UTILITY_REUSE_EXISTING_FOLDERS_DEFAULT\s*=\s*true/);
  assert.match(js, /UTILITY_CREATE_EMPTY_FOLDERS_DEFAULT\s*=\s*false/);
  assert.match(js, /UTILITY_SKIP_SEQUENCES_DEFAULT\s*=\s*false/);
  assert.match(js, /UTILITY_GROUP_PATHLESS_BY_FOLDER_DEFAULT\s*=\s*true/);
  assert.match(js, /UTILITY_ARCHIVE_EXISTING_FOLDERS_DEFAULT\s*=\s*false/);
  assert.match(js, /UTILITY_REMOVE_EMPTY_BINS_DEFAULT\s*=\s*false/);
  assert.match(js, /UTILITY_INCLUDE_OFFLINE_DEFAULT\s*=\s*false/);
  assert.match(js, /var mode = "numbered"/);
  assert.match(js, /reuseExistingBins:\s*UTILITY_REUSE_EXISTING_FOLDERS_DEFAULT/);
  assert.match(js, /skipSequences:\s*skipSequences/);
  assert.match(js, /groupPathlessByProjectFolder:\s*els\.utilityGroupPathlessByFolderCheck/);
  assert.match(js, /archiveExistingFolders:\s*els\.utilityArchiveExistingFoldersCheck/);
  assert.match(js, /removeEmptyBins:\s*removeEmptyBins/);
  assert.match(js, /Project panel 폴더 정리를 적용할까요\?/);
  assert.match(js, /기존 Project 폴더는 현재 위치에 그대로 유지합니다/);
  assert.match(js, /정리 폴더 안의 '기존 폴더'로 모읍니다/);
  assert.match(js, /기존 폴더 보관/);
  assert.match(js, /function setUtilityPreviewTab\(tab\)/);
  assert.match(js, /utilityCreatedFoldersPreviewPanel/);
  assert.match(js, /utilityPlannedMovesPreviewPanel/);
  assert.match(html, /생성할 폴더/);
  assert.match(js, /이동 예정 항목/);
  assert.match(js, /개 기존 폴더/);
  assert.match(js, /previewOnly:\s*!!previewOnly/);
  assert.match(css, /\.utility-workspace/);
  assert.match(css, /\.utility-subtab-strip/);
  assert.match(css, /\.utility-folder-tab-strip/);
  assert.match(css, /\.utility-folder-tabpanel\[hidden\]/);
  assert.match(css, /\.utility-folder-settings-panel/);
  assert.match(css, /\.utility-option-card/);
  assert.match(css, /\.utility-guide-overlay/);
  assert.match(css, /\.utility-guide-dialog/);
  assert.match(css, /\.utility-workflow-steps/);
  assert.match(css, /\.utility-workflow-step/);
  assert.match(css, /\.utility-preview-list/);
  assert.match(css, /\.utility-preview-tab-strip/);
  assert.match(css, /\.utility-preview-tab/);
  assert.match(css, /\.utility-folder-panel \.utility-preview-panel\s*\{[\s\S]*?grid-template-rows:\s*auto auto auto minmax\(0, 1fr\);/);
  assert.match(css, /\.utility-confirm-dialog/);
});

test("paste sidebar action opens image selection modal before timeline insert", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const mediaIndex = html.indexOf('id="mediaToolButton"');
  const pasteIndex = html.indexOf('id="pasteToolButton"');
  const sidebarEnd = html.indexOf("</aside>", pasteIndex);
  const pasteActionMatch = js.match(/async function handlePasteSidebarAction\(\) \{([\s\S]*?)\n  async function /);
  const videoTrackMatch = host.match(/function findEmptyVideoTrackIndexForSequence\([\s\S]*?\n  function /);
  const libraryAddMatch = host.match(/function addLibraryAssetToTimeline\(jsonString\) \{([\s\S]*?)\n  function addPastedImageToTimeline/);
  const videoInsertMatch = host.match(/\} else \{\s*track = itemAt\(videoTracks, videoTrackIndex\);([\s\S]*?)\n    \}\n    return \{/);

  assert.ok(pasteIndex > mediaIndex, "Paste action should be after media and at the bottom of the tool sidebar");
  assert.ok(sidebarEnd > pasteIndex, "Paste action should live inside the tool sidebar");
  assert.doesNotMatch(html.slice(pasteIndex + 1, sidebarEnd), /id="[^"]*ToolButton"/, "Paste should be the last sidebar tool action");
  assert.match(html, /<strong>Paste<\/strong>/);
  assert.match(html, /최근 스크린샷 선택/);
  assert.match(html, /id="pasteImageModal"/);
  assert.match(html, /id="pasteImageCandidateList"/);
  assert.match(html, /id="addSelectedPasteImageButton"/);
  assert.match(html, /id="refreshPasteImageCandidatesButton"/);
  assert.match(html, /id="closePasteImageModalButton"/);
  assert.match(html, /최근 스크린샷 선택/);
  assert.doesNotMatch(html, /id="pasteDetail"/);
  assert.doesNotMatch(html, /id="pasteClipboardImageButton"/);
  assert.doesNotMatch(html, /id="pasteStatus"|id="pasteLastImageInfo"|id="pasteError"/);
  assert.match(js, /"pasteToolButton"/);
  assert.match(js, /"pasteImageModal"/);
  assert.match(js, /"pasteImageCandidateList"/);
  assert.match(js, /"addSelectedPasteImageButton"/);
  assert.doesNotMatch(js, /"pasteClipboardImageButton"/);
  assert.match(js, /on\(els\.pasteToolButton,\s*"click",\s*handlePasteSidebarAction\)/);
  assert.doesNotMatch(js, /on\(els\.pasteToolButton,\s*"click",\s*openPasteWorkflow\)/);
  assert.doesNotMatch(js, /setToolDetail\("paste"\)/);
  assert.doesNotMatch(js, /toggleToolButton\(els\.pasteToolButton,\s*active === "paste"\)/);
  assert.doesNotMatch(js, /toggleToolDetail\(els\.pasteDetail/);
  assert.match(js, /function inspectClipboardContent\(\)/);
  assert.match(js, /async function inspectClipboardWithBrowserApi\(\)/);
  assert.match(js, /async function inspectClipboardWithPowerShell\(\)/);
  assert.match(js, /hasImage/);
  assert.match(js, /hasText/);
  assert.match(js, /표시할 최근 스크린샷이 없습니다/);
  assert.match(js, /스크린샷 후보 수집 실패/);
  assert.match(js, /function confirmPasteClipboardImage\(inspection\)/);
  assert.match(js, /showPanelConfirm\(\{/);
  assert.match(js, /function openPasteImageModal\(\)/);
  assert.match(js, /async function refreshPasteImageCandidates\(\)/);
  assert.match(js, /function pasteClipboardImage\(savedCandidate\)/);
  assert.match(js, /function saveClipboardImageToPng/);
  assert.match(js, /paste-images/);
  assert.match(js, /tf-paste-[\s\S]*\.png/);
  assert.match(js, /hostJsonCall\("addPastedImageToTimeline"/);
  assert.match(js, /targetBinName:\s*PASTE_PROJECT_BIN_NAME/);
  assert.match(js, /requireEmptyTimelineTrack:\s*true/);
  assert.match(js, /preferEmptyVideoTrack:\s*true/);
  assert.match(js, /allowCreateVideoTrack:\s*true/);
  assert.doesNotMatch(js, /Clipboard\.Clear|clearData\(\)/);
  assert.match(css, /\.paste-action-button/);
  assert.match(css, /\.paste-action-running/);
  assert.match(host, /PASTE_BIN_NAME\s*=\s*"TF agent Paste"/);
  assert.match(host, /function addPastedImageToTimeline\(jsonString\)/);
  assert.match(host, /targetBinName\s*=\s*PASTE_BIN_NAME/);
  assert.match(host, /requireEmptyTimelineTrack\s*=\s*true/);
  assert.match(host, /preferEmptyVideoTrack\s*=\s*true/);
  assert.match(host, /allowCreateVideoTrack\s*=\s*true/);
  assert.match(host, /forceNewVideoTrack\s*=\s*true/);
  assert.match(host, /booleanValue\(payload\.forceNewVideoTrack,\s*false\)/);
  assert.match(host, /createVideoTrackIfSupported\(sequence,\s*videoTracks\)/);
  assert.ok(libraryAddMatch, "Library timeline insertion wrapper is missing");
  assert.match(libraryAddMatch[0], /var forceNewVideoTrack = mediaType !== "audio" && booleanValue\(payload\.forceNewVideoTrack,\s*false\)/);
  assert.ok(videoInsertMatch, "Video timeline insertion branch is missing");
  assert.match(videoInsertMatch[0], /else if \(forceNewVideoTrack \|\| preferEmptyVideoTrack\)/);
  assert.match(videoInsertMatch[0], /clip = track\.insertClip\(item,\s*seconds\)/);
  assert.ok(
    videoInsertMatch[0].indexOf("forceNewVideoTrack || preferEmptyVideoTrack") < videoInsertMatch[0].indexOf("sequence.insertClip"),
    "Forced-new Paste video track insertion should call the selected empty track directly before sequence.insertClip can fall back to V1"
  );
  assert.match(host, /function findEmptyVideoTrackIndexForSequence\(sequence,\s*videoTracks,\s*start,\s*durationSeconds,\s*preferredIndex,\s*requireEmpty,\s*allowCreate\)/);
  assert.match(host, /function createVideoTrackIfSupported\(sequence,\s*videoTracks\)/);
  assert.match(host, /addTracks\(1,\s*before,\s*0\)/);
  assert.doesNotMatch(host, /addTracks\(1,\s*before - 1,\s*0\)/);
  assert.match(host, /app\.enableQE\(\)/);
  assert.match(host, /qe\.project\.getActiveSequence\(\)/);
  assert.match(host, /qeSequence\.addTracks\(1,\s*before,\s*0\)/);
  assert.match(host, /videoTracks = safeValue\(function \(\) \{ return sequence\.videoTracks; \}, videoTracks\)/);
  assert.match(videoInsertMatch[0], /else if \(forceNewVideoTrack \|\| preferEmptyVideoTrack\) \{[\s\S]*!track \|\| !track\.insertClip[\s\S]*throw new Error/);
  assert.ok(
    videoInsertMatch[0].indexOf("forceNewVideoTrack || preferEmptyVideoTrack") < videoInsertMatch[0].indexOf("sequence.insertClip"),
    "Forced-new Paste insertion must fail closed before generic sequence.insertClip can ripple V1"
  );
  assert.ok(videoTrackMatch, "Paste video track lookup wrapper is missing");
  assert.match(videoTrackMatch[0], /findEmptyVideoTrackIndex\(videoTracks/);
  assert.match(videoTrackMatch[0], /createVideoTrackIfSupported\(sequence,\s*videoTracks\)/);
  assert.match(videoTrackMatch[0], /빈 비디오 트랙을 찾거나 만들지 못했습니다/);
  assert.match(host, /addLibraryAssetToTimeline\(stringify\(payload\)\)/);
  assert.doesNotMatch(host.match(/function addPastedImageToTimeline\(jsonString\)[\s\S]*?\n  function /)?.[0] || "", /overwriteClip/);
  assert.match(host, /addPastedImageToTimeline:\s*function/);
  assert.ok(pasteActionMatch, "Paste sidebar action handler is missing");
  assert.ok(pasteActionMatch[0].indexOf("openPasteImageModal") < pasteActionMatch[0].indexOf("refreshPasteImageCandidates"), "Paste should open the selection modal before collecting candidates");
  assert.equal(pasteActionMatch[0].includes("pasteClipboardImage()"), false, "Paste sidebar click should not immediately save/import/insert without a modal selection");
});

test("library timeline add moves to the next empty placement instead of failing at the playhead", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const payloadMatch = js.match(/function libraryTimelinePayload\(includeTimelineOptions,\s*targetAsset\) \{([\s\S]*?)\n  function revealSelectedLibraryAsset/);
  const addMatch = host.match(/function addLibraryAssetToTimeline\(jsonString\) \{([\s\S]*?)\n  function addPastedImageToTimeline/);
  const placementMatch = host.match(/function findNextTimelinePlacementSeconds\([\s\S]*?\n  function addLibraryAssetToTimeline/);

  assert.ok(payloadMatch, "library timeline payload helper is missing");
  assert.ok(addMatch, "library timeline host add helper is missing");
  assert.ok(placementMatch, "library next-placement helper is missing");
  assert.match(payloadMatch[1], /mode\s*=\s*"insert"/);
  assert.match(payloadMatch[1], /requireEmptyTimelineTrack\s*=\s*true/);
  assert.match(payloadMatch[1], /allowMoveToNextTimelineGap\s*=\s*true/);
  assert.match(addMatch[1], /allowMoveToNextTimelineGap/);
  assert.ok(
    addMatch[1].indexOf("findNextTimelinePlacementSeconds") < addMatch[1].indexOf("findEmptyAudioTrackIndex"),
    "library add should resolve a safe placement before selecting empty audio tracks"
  );
  assert.match(host, /function timelineTrackGroupHasEmptySlot\([\s\S]*?findEmptyTrackIndex\([\s\S]*?true\)/);
  assert.match(placementMatch[0], /timelineTrackGroupHasEmptySlot/);
  assert.match(placementMatch[0], /nextTimelineTrackOverlapEnd/);
  assert.match(host, /function nextTimelineTrackOverlapEnd\([\s\S]*?clipStart < endSeconds && clipEnd > startSeconds/);
});

test("paste image selection modal collects recent screenshots only and inserts selected candidate", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const screenshotCollectMatch = js.match(/async function collectScreenshotImageCandidates\(\) \{([\s\S]*?)\n  async function /);
  const refreshMatch = js.match(/async function refreshPasteImageCandidates\(\) \{([\s\S]*?)\n  async function /);
  const addSelectedMatch = js.match(/async function addSelectedPasteImageToTimeline\(\) \{([\s\S]*?)\n  async function /);
  const pasteMatch = js.match(/async function pasteClipboardImage\(savedCandidate\) \{([\s\S]*?)\n  function /);
  const renderCandidateMatch = js.match(/function renderPasteImageCandidateList\(\) \{([\s\S]*?)\n  function handlePasteCandidateListClick/);

  assert.match(html, /id="pasteImageModal"/);
  assert.match(html, /id="pasteImageCandidateList"/);
  assert.match(html, /id="pasteImagePreviewModal"/);
  assert.match(html, /id="pasteImagePreviewImage"/);
  assert.match(html, /id="closePasteImagePreviewButton"/);
  assert.match(html, /role="listbox"/);
  assert.match(html, /선택 스크린샷 추가/);
  assert.match(html, /새로고침/);
  assert.match(html, /최근 스크린샷/);
  assert.doesNotMatch(html, /id="pasteImageModalLimitNotice"/);
  assert.doesNotMatch(html, /id="pasteImageCandidateLimitHelp"/);
  assert.doesNotMatch(html, /클립보드 이미지와 최근 Paste 이미지는 제외/);
  assert.doesNotMatch(html, /새 캡쳐 포함/);
  assert.doesNotMatch(js, /개를 최신순으로 불러왔습니다/);
  assert.match(css, /\.paste-image-modal-overlay/);
  assert.match(css, /\.paste-image-candidate-grid/);
  assert.match(css, /\.paste-image-candidate-list/);
  assert.match(css, /\.paste-image-candidate-card\.selected/);
  assert.match(css, /\.paste-image-candidate-badge/);
  assert.match(css, /\.paste-image-candidate-card\.latest/);
  assert.match(css, /\.paste-image-candidate-preview/);
  assert.match(css, /\.paste-image-preview-modal-overlay/);
  assert.match(css, /\.paste-image-preview-image/);
  assert.match(css, /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /overflow-y:\s*auto/);
  assert.match(css, /height:\s*188px/);

  assert.match(js, /function renderPasteImageCandidateList\(\)/);
  assert.ok(renderCandidateMatch, "Paste candidate renderer is missing");
  assert.match(renderCandidateMatch[0], /pasteImageCandidateDateLabel\(candidate\)/);
  assert.match(renderCandidateMatch[0], /paste-image-candidate-badge/);
  assert.match(renderCandidateMatch[0], /paste-image-candidate-title-row/);
  assert.match(renderCandidateMatch[0], /paste-image-candidate-preview/);
  assert.match(renderCandidateMatch[0], /data-paste-candidate-preview/);
  assert.match(renderCandidateMatch[0], /확대보기/);
  assert.match(renderCandidateMatch[0], /titleRow\.appendChild\(title\)[\s\S]*?titleRow\.appendChild\(previewButton\)[\s\S]*?copy\.appendChild\(titleRow\)/);
  assert.match(css, /\.paste-image-candidate-title-row\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\) auto;[\s\S]*?align-items:\s*center;/);
  assert.match(css, /\.paste-image-candidate-preview\s*\{[\s\S]*?justify-self:\s*end;/);
  assert.match(renderCandidateMatch[0], /i === 0 \? "최신 캡쳐" : "스크린샷"/);
  assert.doesNotMatch(renderCandidateMatch[0], /candidate\.mimeType|formatBytes\(candidate\.sizeBytes\)/);
  assert.doesNotMatch(js, /function collectRecentPasteImageCandidates\(/);
  assert.doesNotMatch(js, /method:\s*"recent-paste-image"/);
  assert.match(js, /SCREENSHOT_CANDIDATE_LIMIT\s*=\s*6/);
  assert.match(js, /SCREENSHOT_CANDIDATE_MAX_LIMIT\s*=\s*10/);
  assert.match(js, /SCREENSHOT_REFRESH_SETTLE_MS\s*=\s*180/);
  assert.match(js, /function openPasteImagePreview\(/);
  assert.match(js, /function closePasteImagePreview\(/);
  assert.match(js, /function defaultScreenshotFolders\(\)/);
  assert.match(js, /function collectRecentScreenshotCandidates\(/);
  assert.match(js, /function sortPasteImageCandidatesByCaptureTime\(/);
  assert.match(js, /function mergePasteImageCandidatesByPath\(/);
  assert.match(js, /method:\s*"screenshot-folder"/);
  assert.match(js, /sourceLabel:\s*"스크린샷"/);
  assert.match(js, /Pictures/);
  assert.match(js, /Screenshots/);
  assert.match(js, /OneDriveConsumer|OneDriveCommercial/);
  assert.ok(screenshotCollectMatch, "Screenshot-only candidate collector is missing");
  assert.match(screenshotCollectMatch[0], /limit\s*=\s*normalizePasteScreenshotLimit\(state\.pasteScreenshotLimit\)/);
  assert.match(screenshotCollectMatch[0], /collectRecentScreenshotCandidates\(\{\},\s*limit\)/);
  assert.match(screenshotCollectMatch[0], /await delay\(SCREENSHOT_REFRESH_SETTLE_MS\)/);
  assert.match(screenshotCollectMatch[0], /mergePasteImageCandidatesByPath\(firstScan\.concat\(secondScan\),\s*limit\)/);
  assert.ok(refreshMatch, "Paste candidate refresh handler is missing");
  assert.match(refreshMatch[0], /collectScreenshotImageCandidates\(\)/);
  assert.doesNotMatch(refreshMatch[0], /collectClipboardImageCandidates\(\)/);
  assert.match(js, /function selectedPasteImageCandidate\(\)/);
  assert.ok(addSelectedMatch, "Selected candidate insert handler is missing");
  assert.match(addSelectedMatch[0], /selected = selectedPasteImageCandidate\(\)/);
  assert.match(addSelectedMatch[0], /pasteClipboardImage\(selected\)/);

  assert.ok(pasteMatch, "Paste insert function should accept a saved candidate");
  assert.match(pasteMatch[0], /saved = savedCandidate \|\| await saveClipboardImageToPng\(\)/);
  assert.match(pasteMatch[0], /payload = pasteTimelinePayload\(saved\)/);
  assert.match(pasteMatch[0], /hostJsonCall\("addPastedImageToTimeline",\s*payload/);
  assert.match(js, /PASTE_IMAGE_DIR_NAME = "paste-images"/);
  assert.match(js, /"tf-paste-" \+ pasteTimestamp\(new Date\(\)\) \+ "\.png"/);
  assert.match(js, /fallbackUniqueMediaFileName/);
});

test("paste images do not register the paste cache as a library source folder", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const pasteMatch = js.match(/async function pasteClipboardImage\(savedCandidate\) \{([\s\S]*?)\n  function /);
  const manualConnectMatch = js.match(/async function connectLibraryFolderPath\(\) \{([\s\S]*?)\n  function /);

  assert.ok(pasteMatch, "Paste insert function is missing");
  assert.doesNotMatch(pasteMatch[0], /connectPasteFolderToLibrary|addLibraryFolder|saveLibraryFolders|state\.activeLibraryFolder|state\.libraryCurrentPath/);
  assert.doesNotMatch(js, /Paste Images/);

  assert.ok(manualConnectMatch, "Manual library folder connect handler is missing");
  assert.match(js, /on\(els\.connectLibraryFolderPathButton,\s*"click",\s*connectLibraryFolderPath\)/);
  assert.match(manualConnectMatch[0], /addLibraryFolder\(normalized,\s*libraryBaseName\(normalized\)\)/);
});

test("utility folder organization host plans non-destructive Project panel moves", () => {
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const applyMatch = host.match(/function applyUtilityFolderOrganization\(payload\) \{([\s\S]*?)\n  function importPaths/);
  const planMatch = host.match(/function utilityOrganizationPlan\(payload, shouldApply\) \{([\s\S]*?)\n  function scanUtilityProjectLibrary/);
  const pathlessGroupMatch = host.match(/function utilityProjectFolderGroupName\(item\) \{([\s\S]*?)\n  \}/);

  assert.match(host, /function scanUtilityProjectLibrary\(payload\)/);
  assert.match(host, /function previewUtilityFolderOrganization\(payload\)/);
  assert.match(host, /function applyUtilityFolderOrganization\(payload\)/);
  assert.match(host, /scanUtilityProjectLibrary:\s*function/);
  assert.match(host, /previewUtilityFolderOrganization:\s*function/);
  assert.match(host, /applyUtilityFolderOrganization:\s*function/);
  ["aep", "aepx", "aet", "ffx", "prproj", "prfpset", "prpreset", "sqpreset", "mogrt"].forEach((ext) => {
    assert.match(host, new RegExp('"' + ext + '"'));
  });
  assert.ok(applyMatch, "applyUtilityFolderOrganization body is missing");
  assert.ok(planMatch, "utilityOrganizationPlan body is missing");
  assert.match(applyMatch[1], /plannedMoves/);
  assert.match(planMatch[1], /moveBin/);
  assert.match(host, /function utilityExistingRootFolderCandidates\(root,\s*targetRoot,\s*rootBinName\)/);
  assert.match(host, /function utilityArchiveExistingFolders\(root,\s*targetRoot,\s*result\)/);
  assert.match(host, /safeBinName\("기존 폴더",\s*"Existing Folders"\)/);
  assert.match(planMatch[1], /targetBins\.push\(\{ name:\s*archiveName,\s*path:\s*result\.archiveFolderPath,\s*count:\s*archiveCandidates\.length,\s*archive:\s*true \}\)/);
  assert.match(planMatch[1], /utilityArchiveExistingFolders\(root,\s*targetRoot,\s*result\)/);
  assert.match(planMatch[1], /archivedExistingFolders/);
  assert.match(host, /reuseExistingBins:\s*true/);
  assert.match(host, /skipSequences:\s*booleanValue\(firstValue\(payload\s*\|\|\s*\{\},\s*\["skipSequences"\],\s*false\),\s*false\)/);
  assert.match(host, /function utilityProjectFolderGroupName\(item\)/);
  assert.ok(pathlessGroupMatch, "pathless Project folder grouping function is missing");
  const pathlessGroup = new Function(
    "safeValue",
    "trimText",
    "safeBinName",
    `${pathlessGroupMatch[0]}; return utilityProjectFolderGroupName;`
  )(
    (read, fallback) => { try { return read(); } catch (_) { return fallback; } },
    (value) => String(value || "").trim(),
    (value, fallback) => String(value || fallback || "프로젝트 항목").trim()
  );
  assert.equal(pathlessGroup({ treePath: "브랜드 필름.prproj\\소스\\조정 레이어" }), "소스");
  assert.equal(pathlessGroup({ treePath: "조정 레이어" }), "프로젝트 항목");
  assert.match(host, /groupPathlessByProjectFolder:\s*booleanValue\(firstValue\(payload\s*\|\|\s*\{\},\s*\["groupPathlessByProjectFolder"\],\s*true\),\s*true\)/);
  assert.match(host, /archiveExistingFolders:\s*booleanValue\(firstValue\(payload\s*\|\|\s*\{\},\s*\["archiveExistingFolders"\],\s*false\),\s*false\)/);
  assert.match(planMatch[1], /options\.archiveExistingFolders \? utilityExistingRootFolderCandidates/);
  assert.match(planMatch[1], /shouldApply && options\.archiveExistingFolders/);
  assert.match(host, /options\.groupPathlessByProjectFolder \? utilityProjectFolderGroupName\(item\) : "프로젝트 항목"/);
  assert.doesNotMatch(host, /return fileState\.hasPath \? "Offline or Missing" : "No Path"/);
  assert.doesNotMatch(host, /function uniqueChildBinName\(/);
  assert.doesNotMatch(applyMatch[1], /\.remove\s*\(/);
  assert.doesNotMatch(applyMatch[1], /File\.remove|Folder\.remove/);
  assert.doesNotMatch(planMatch[1], /\.remove\s*\(/);
  assert.doesNotMatch(planMatch[1], /File\.remove|Folder\.remove/);
});

test("utility folder apply does not re-disable the panel with an immediate rescan", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const applyMatch = js.match(/async function applyUtilityFolderOrganization\(\) \{([\s\S]*?)\n  function formatUtilityOrganizationResult/);

  assert.ok(applyMatch, "applyUtilityFolderOrganization body is missing");
  assert.match(applyMatch[1], /setUtilityBusy\(false\)/);
  assert.doesNotMatch(applyMatch[1], /scanUtilityProjectLibrary\(\)/);
});

test("utility chapter marker stays disabled while its source remains archived", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const archivedHtml = fs.readFileSync(path.join(repoRoot, "client", "utility-chapter.disabled.html"), "utf8");
  const archivedJs = fs.readFileSync(path.join(repoRoot, "client", "utility-chapter.disabled.js"), "utf8");
  const archivedCss = fs.readFileSync(path.join(repoRoot, "client", "utility-chapter.disabled.css"), "utf8");
  const analyzeMatch = archivedJs.match(/async function analyzeUtilityChapterMarkers\(\) \{([\s\S]*?)\n  async function previewUtilityChapterMarkers/);
  const applyMatch = archivedJs.match(/async function applyUtilityChapterMarkers\(\) \{([\s\S]*?)\n  function seekUtilityChapterMarker/);
  const promptMatch = archivedJs.match(/function buildUtilityChapterCodexPrompt\(([\s\S]*?)\n  function extractUtilityChapterJson/);

  assert.match(html, /id="utilityFolderTabButton"/);
  assert.doesNotMatch(html, /utilityChapterTabButton|utilityChapterPanel|scanUtilityCaptionMarkersButton/);
  assert.doesNotMatch(js, /utilityChapter|UtilityChapter|scanUtilityCaptionMarkers/);
  assert.doesNotMatch(css, /\.utility-chapter/);
  assert.match(archivedHtml, /id="utilityChapterPanel"/);
  assert.match(archivedHtml, /id="scanUtilityCaptionMarkersButton"/);
  assert.match(archivedHtml, /id="analyzeUtilityChapterMarkersButton"/);
  assert.match(archivedHtml, /id="previewUtilityChapterMarkersButton"/);
  assert.match(archivedHtml, /id="applyUtilityChapterMarkersButton"/);
  assert.match(archivedHtml, /id="utilityChapterMarkerList"/);
  assert.match(archivedHtml, /id="utilityChapterRangeInput"/);
  assert.match(archivedHtml, /id="utilityChapterTargetCountInput"/);
  assert.match(archivedHtml, /id="utilityChapterMinGapInput"/);
  assert.match(archivedHtml, /id="utilityChapterMarkerColorInput"/);
  assert.match(archivedJs, /function utilityChapterScanFromSubtitleResult\(\)/);
  assert.match(archivedJs, /hostJsonCall\("scanUtilityCaptionMarkers"/);
  assert.match(archivedJs, /hostJsonCall\("previewUtilityChapterMarkers"/);
  assert.match(archivedJs, /hostJsonCall\("applyUtilityChapterMarkers"/);
  assert.match(archivedJs, /hostJsonCall\("seekTimeline"/);
  assert.ok(promptMatch, "archived Codex prompt builder is missing");
  assert.match(promptMatch[0], /captionText/);
  assert.match(promptMatch[0], /timeRange/);
  assert.ok(analyzeMatch, "archived chapter analysis function is missing");
  assert.match(analyzeMatch[1], /runCodexCli/);
  assert.match(analyzeMatch[1], /validateUtilityChapterAnalysis/);
  assert.match(analyzeMatch[1], /state\.utilityChapterReview/);
  assert.doesNotMatch(analyzeMatch[1], /applyUtilityChapterMarkers/);
  assert.ok(applyMatch, "archived chapter marker apply function is missing");
  assert.match(applyMatch[1], /reviewedChapters/);
  assert.match(applyMatch[1], /filterUtilityReviewedChapters/);
  assert.match(archivedCss, /\.utility-chapter-panel/);
  assert.match(archivedCss, /\.utility-chapter-source-card/);
  assert.match(archivedCss, /\.utility-chapter-list/);
});

test("utility chapter marker host stays unevaluated while its implementation remains archived", () => {
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const archivedHost = fs.readFileSync(path.join(repoRoot, "host", "utility-chapter.disabled.jsx"), "utf8");
  const applyMatch = archivedHost.match(/function applyUtilityChapterMarkers\(payload\) \{([\s\S]*)$/);
  const previewMatch = archivedHost.match(/function previewUtilityChapterMarkers\(payload\) \{([\s\S]*?)\n  function applyUtilityChapterMarkers/);

  assert.doesNotMatch(host, /scanUtilityCaptionMarkers|previewUtilityChapterMarkers|applyUtilityChapterMarkers/);
  assert.match(archivedHost, /function scanUtilityCaptionMarkers\(payload\)/);
  assert.match(archivedHost, /function previewUtilityChapterMarkers\(payload\)/);
  assert.match(archivedHost, /function applyUtilityChapterMarkers\(payload\)/);
  assert.ok(previewMatch, "archived previewUtilityChapterMarkers body is missing");
  assert.ok(applyMatch, "archived applyUtilityChapterMarkers body is missing");
  assert.match(previewMatch[1], /reviewedChapters/);
  assert.match(applyMatch[1], /sequenceKey/);
  assert.match(applyMatch[1], /Active sequence changed/);
  assert.match(applyMatch[1], /markers\.createMarker/);
  assert.doesNotMatch(applyMatch[1], /fake|stub|mock/i);
  assert.doesNotMatch(applyMatch[1], /\.remove\s*\(/);
});

test("archived utility Codex and subtitle removal jobs retain their process caps", () => {
  const productionJs = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const chapterJs = fs.readFileSync(path.join(repoRoot, "client", "utility-chapter.disabled.js"), "utf8");
  const subtitleRemovalJs = fs.readFileSync(path.join(repoRoot, "client", "utility-subtitle-removal.disabled.js"), "utf8");
  const chapterMatch = chapterJs.match(/async function analyzeUtilityChapterMarkers\(\) \{([\s\S]*?)\n  function readCodexOutputText/);
  const subtitleAreaMatch = subtitleRemovalJs.match(/async function analyzeUtilitySubtitleAreas\(\) \{([\s\S]*?)\n  function utilitySubtitleRemovalConfigForClip/);
  const sampleMatch = subtitleRemovalJs.match(/async function extractUtilitySubtitleRemovalFrameSamples\(clips\) \{([\s\S]*?)\n  function extractUtilitySubtitleRemovalJson/);
  const ffmpegMatch = subtitleRemovalJs.match(/async function runUtilitySubtitleRemovalFfmpeg\(task\) \{([\s\S]*?)\n  async function runUtilitySubtitleRemoval/);

  assert.doesNotMatch(productionJs, /UTILITY_SUBTITLE_REMOVAL_HARD_TIMEOUT_MS|analyzeUtilityChapterMarkers|analyzeUtilitySubtitleAreas/);
  assert.match(subtitleRemovalJs, /UTILITY_SUBTITLE_REMOVAL_HARD_TIMEOUT_MS\s*=\s*Math\.max\(HOST_ACTION_TIMEOUT_MS,\s*30 \* 60 \* 1000\)/);
  assert.ok(chapterMatch, "archived chapter Codex analysis is missing");
  assert.match(chapterMatch[1], /softTimeoutMs:\s*SUBTITLE_CODEX_TIMEOUT_MS/);
  assert.match(chapterMatch[1], /timeoutMs:\s*SUBTITLE_CODEX_HARD_TIMEOUT_MS/);
  assert.ok(subtitleAreaMatch, "archived subtitle removal Codex analysis is missing");
  assert.match(subtitleAreaMatch[1], /softTimeoutMs:\s*SUBTITLE_CODEX_TIMEOUT_MS/);
  assert.match(subtitleAreaMatch[1], /timeoutMs:\s*SUBTITLE_CODEX_HARD_TIMEOUT_MS/);
  assert.match(subtitleAreaMatch[1], /setUtilitySubtitleRemovalProgress\("codex"/);
  assert.ok(sampleMatch, "archived subtitle removal frame sampling is missing");
  assert.match(sampleMatch[1], /softTimeoutMs:\s*HOST_ACTION_TIMEOUT_MS/);
  assert.match(sampleMatch[1], /timeoutMs:\s*UTILITY_SUBTITLE_REMOVAL_HARD_TIMEOUT_MS/);
  assert.ok(ffmpegMatch, "archived subtitle removal ffmpeg runner is missing");
  assert.match(ffmpegMatch[1], /softTimeoutMs:\s*HOST_ACTION_TIMEOUT_MS/);
  assert.match(ffmpegMatch[1], /timeoutMs:\s*UTILITY_SUBTITLE_REMOVAL_HARD_TIMEOUT_MS/);
  assert.match(ffmpegMatch[1], /existsSync\(task\.outputPath\)/);
});

test("audio speed pitch utility applies the calculated values to selected clips", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

  assert.match(js, /AUDIO_SPEED_DEFAULT_PERCENT\s*=\s*100/);
  assert.match(js, /AUDIO_SPEED_MIN_PERCENT\s*=\s*50/);
  assert.match(js, /AUDIO_SPEED_MAX_PERCENT\s*=\s*200/);
  assert.match(js, /var audioToolModel = ensureAudioToolModel\(window\.TFAgentAudioToolModel \|\| requireOptionalAudioToolModel\(\)\)/);
  assert.match(js, /function ensureAudioToolModel\(model\)/);
  assert.match(js, /typeof next\.buildAudioPitchDisplayGuide !== "function"/);
  assert.match(js, /function audioPitchRatioForSpeed\(speedPercent\)/);
  assert.match(html, /id="applyAudioSpeedPitchButton"/);
  assert.match(html, /id="audioApplyHint"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(js, /on\(els\.applyAudioSpeedPitchButton,\s*"click",\s*applyAudioSpeedPitchToSelection\)/);
  assert.match(js, /async function applyAudioSpeedPitchToSelection\(\)/);
  assert.match(js, /hostJsonCall\("applyActions",\s*\{[\s\S]*?actions:\s*\[payload\]/);
  assert.match(js, /renderAudioResult\(result\)/);
  assert.match(js, /setAudioApplyHint\("클립을 선택해 주세요\.",\s*true\)/);
  assert.match(html, /id="audioPitchCopyButton"/);
  assert.match(js, /function copyAudioPitchGuide\(\)/);
});

test("audio utility starts with a collapsed pitch guide and synchronized speed presets", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const presetValues = Array.from(html.matchAll(/data-audio-speed-preset="(\d+)"/g), (match) => match[1]);

  assert.deepEqual(presetValues, ["80", "90", "100", "110", "120", "130", "140", "150"]);
  assert.match(html, /id="audioPitchPanel"[^>]*audio-pitch-guide-collapsed/);
  assert.match(html, /id="toggleAudioPitchGuideButton"[^>]*aria-controls="audioPitchGuideContent"[^>]*aria-expanded="false"/);
  assert.match(html, /id="audioPitchGuideContent"[^>]*hidden/);
  assert.match(js, /audioPitchGuideCollapsed:\s*true/);
  assert.match(js, /on\(els\.audioSpeedPresets,\s*"click",\s*handleAudioSpeedPresetClick\)/);
  assert.match(js, /on\(els\.toggleAudioPitchGuideButton,\s*"click",\s*toggleAudioPitchGuide\)/);
  assert.match(js, /function renderAudioSpeedPresets\(\)/);
  assert.match(js, /setAttribute\("aria-pressed",\s*isActive \? "true" : "false"\)/);
  assert.match(js, /function applyAudioPitchGuideCollapsedState\(\)/);
  assert.match(js, /els\.audioPitchGuideContent\.hidden\s*=\s*isCollapsed/);
  assert.match(css, /\.audio-speed-presets\s*\{[\s\S]*?grid-template-columns:\s*repeat\(8,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.audio-speed-preset\[aria-pressed="true"\]/);
  assert.match(css, /\.audio-speed-preset:active\s*\{[\s\S]*?transform:\s*scale\(0\.97\)/);
});

test("audio pitch value guide renders with speed controls on the same utility audio screen", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const syncMatch = js.match(/function syncAudioSpeedControls\(source\) \{([\s\S]*?)\n  function audioApplyActionResult/);
  const audioPanelRule = css.match(/(?:^|\n)\.utility-audio-panel\s*\{([\s\S]*?)\}/);
  const audioWorkspaceRule = css.match(/(?:^|\n)\.audio-workspace\s*\{([\s\S]*?)\}/);
  const guidePanelRule = css.match(/(?:^|\n)\.audio-pitch-guide-panel\s*\{([\s\S]*?)\}/);
  const guideGridRule = css.match(/(?:^|\n)\.audio-pitch-guide-grid\s*\{([\s\S]*?)\}/);
  const tableRule = css.match(/(?:^|\n)\.audio-pitch-reference-table\s*\{([\s\S]*?)\}/);
  const summaryRule = css.match(/(?:^|\n)\.audio-pitch-summary-grid\s*\{([\s\S]*?)\}/);
  const instructionRule = css.match(/(?:^|\n)\.audio-pitch-instruction-grid\s*\{([\s\S]*?)\}/);
  const resultEmptyRule = css.match(/(?:^|\n)\.audio-result-list\.empty\s*\{([\s\S]*?)\}/);

  assert.doesNotMatch(html, /id="audioToolButton"/, "audio should not remain in the sidebar");
  assert.match(html, /id="utilityAudioTabButton"[\s\S]*?>\s*오디오\s*</);
  assert.doesNotMatch(html, /id="audioSpeedTabButton"/);
  assert.doesNotMatch(html, /id="audioPitchTabButton"/);
  assert.match(html, /id="audioSpeedRange"/);
  assert.match(html, /id="audioSpeedInput"/);
  assert.match(html, /id="applyAudioSpeedPitchButton"/);
  assert.match(html, /id="audioPitchCurrentSpeed"/);
  assert.match(html, /id="audioPitchRecommendedValue"/);
  assert.match(html, /id="audioPitchEffectName"/);
  assert.match(html, /id="audioPitchEffectPath"/);
  assert.match(html, /id="audioPitchKoreanGuide"/);
  assert.match(html, /id="audioPitchEnglishGuide"/);
  assert.match(html, /Pitch Shifter/);
  assert.match(html, /Effects &gt; Audio Effects &gt; Pitch Shifter/);
  assert.match(html, /Premiere Pro 타임라인에서 오디오 클립을 선택/);
  assert.match(html, /Apply to selected clips/);
  assert.match(html, /id="audioPitchReferenceTable"/);
  assert.doesNotMatch(html, /id="audioPitchChart"/);
  assert.doesNotMatch(html, /id="audioPitchChartMarker"/);
  assert.match(html, /<section id="audioPitchPanel" class="silence-block audio-pitch-guide-panel audio-pitch-guide-collapsed"/);
  assert.match(html, /id="audioPitchGuideContent"[^>]*hidden/);
  assert.doesNotMatch(js, /"audioSpeedTabButton"/);
  assert.doesNotMatch(js, /"audioPitchTabButton"/);
  assert.doesNotMatch(js, /function setAudioSubtab\(tab\)/);
  assert.match(js, /function renderAudioPitchGuide\(\)/);
  assert.ok(syncMatch, "syncAudioSpeedControls is missing");
  assert.match(syncMatch[1], /renderAudioPitchGuide\(\)/);
  assert.doesNotMatch(js, /on\(els\.audioSpeedTabButton/);
  assert.doesNotMatch(js, /on\(els\.audioPitchTabButton/);
  assert.ok(audioPanelRule, "utility audio panel CSS is missing");
  assert.match(audioPanelRule[1], /grid-template-rows:\s*minmax\(0,\s*1fr\)\s+auto;/);
  assert.ok(audioWorkspaceRule, "audio workspace CSS is missing");
  assert.match(audioWorkspaceRule[1], /grid-template-columns:\s*minmax\(0,\s*1\.35fr\)\s+minmax\(248px,\s*0\.65fr\);/);
  assert.match(audioWorkspaceRule[1], /grid-template-areas:[\s\S]*?"control result"[\s\S]*?"guide guide";/);
  assert.match(audioWorkspaceRule[1], /grid-template-areas:\s*"sequence sequence"\s*"selection selection"\s*"control result"\s*"guide guide";/);
  assert.match(audioWorkspaceRule[1], /grid-template-rows:\s*repeat\(4,\s*max-content\);/);
  assert.doesNotMatch(html, /속도 조절 \+ 피치 자동 적용/);
  assert.doesNotMatch(html, /id="audioSelectionSummary"/);
  assert.doesNotMatch(html, /id="audioApiStatus"/);
  assert.doesNotMatch(html, /id="refreshAudioSelectionButton"/);
  assert.match(html, /class="audio-selection-auto-status"[^>]*>자동 감지</);
  assert.match(audioWorkspaceRule[1], /align-content:\s*start;/);
  assert.match(audioWorkspaceRule[1], /overflow-x:\s*hidden;/);
  assert.match(audioWorkspaceRule[1], /overflow-y:\s*auto;/);
  assert.doesNotMatch(audioWorkspaceRule[1], /minmax\(120px,\s*1fr\)/);
  assert.ok(guidePanelRule, "audio pitch guide panel CSS is missing");
  assert.match(guidePanelRule[1], /min-height:\s*0;/);
  assert.match(guidePanelRule[1], /overflow:\s*visible;/);
  assert.ok(guideGridRule, "audio pitch guide responsive grid CSS is missing");
  assert.match(guideGridRule[1], /grid-template-columns:\s*minmax\(240px,\s*0\.68fr\)\s+minmax\(420px,\s*1\.32fr\);/);
  assert.match(guideGridRule[1], /grid-template-areas:\s*"summary table"\s*"instructions instructions";/);
  assert.ok(summaryRule, "audio pitch summary grid CSS is missing");
  assert.match(summaryRule[1], /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/);
  assert.ok(instructionRule, "audio pitch instruction grid CSS is missing");
  assert.match(instructionRule[1], /grid-area:\s*instructions;/);
  assert.match(instructionRule[1], /grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(220px,\s*1fr\)\);/);
  assert.ok(tableRule, "audio pitch reference table CSS is missing");
  assert.match(tableRule[1], /grid-area:\s*table;/);
  assert.match(tableRule[1], /max-height:\s*min\(32vh,\s*240px\);/);
  assert.match(tableRule[1], /overflow:\s*auto;/);
  assert.ok(resultEmptyRule, "audio empty result CSS is missing");
  assert.match(resultEmptyRule[1], /min-height:\s*64px;/);
  assert.doesNotMatch(resultEmptyRule[1], /min-height:\s*120px;/);
});

test("audio tab summarizes selected clips without repeated detail rows", () => {
  // Given: the audio utility surface and Premiere host implementation.
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const inspectMatch = host.match(/function inspectSelectedAudioClips\(\) \{([\s\S]*?)\n  \}/);

  // When: a user opens the audio tab and changes the timeline clip selection.
  // Then: the panel exposes one compact selection summary while the host keeps exact clip state.
  assert.match(html, /id="audioSelectedClipList"[^>]*aria-live="polite"/);
  assert.doesNotMatch(html, /id="refreshAudioSelectionButton"/);
  assert.match(html, /class="audio-selection-auto-status"[^>]*>자동 감지</);
  assert.match(html, /현재 선택 클립 정보/);
  assert.match(html, /id="audioSelectionCount"/);
  assert.match(js, /async function refreshAudioSelectionStatus\(options\)/);
  assert.match(js, /function renderAudioSelectionStatus\(\)/);
  assert.match(js, /function startAudioSelectionWatcher\(\)/);
  assert.match(js, /function stopAudioSelectionWatcher\(\)/);
  assert.match(js, /setInterval\([\s\S]*?refreshAudioSelectionStatus\(\{ silent: true \}\)/);
  assert.match(js, /개 오디오 클립 선택됨/);
  assert.doesNotMatch(js, /audio-selected-clip-identity/);
  assert.match(css, /\.audio-selection-panel\s*\{[^}]*padding:\s*7px 9px;/);
  assert.match(css, /\.audio-selected-clip-item\s*\{[^}]*min-height:\s*35px;/);
  assert.doesNotMatch(js, /on\(els\.refreshAudioSelectionButton/);
  assert.match(js, /state\.activeUtilitySubtab === "audio"[\s\S]*?startAudioSelectionWatcher\(\)/);
  assert.ok(inspectMatch, "selected audio clip inspection is missing");
  assert.match(inspectMatch[1], /speedPercent:/);
  assert.match(inspectMatch[1], /pitchApplied:/);
  assert.match(inspectMatch[1], /pitchRatio:/);
  assert.match(inspectMatch[1], /pitchEffectCount:/);
});

test("Premiere host exposes audio speed pitch action without fake success or duplicate pitch effects", () => {
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const applyMatch = host.match(/function applyAudioSpeedPitch\(action\) \{([\s\S]*?)\n  function applyAction/);
  const ensureMatch = host.match(/function ensurePitchEffect\(target\) \{([\s\S]*?)\n  function setPitchComponentValue/);
  const parameterMatch = host.match(/function findPitchParameter\(component\) \{([\s\S]*?)\n  function qeTrackItemMatchesTarget/);
  const setValueMatch = host.match(/function setPitchComponentValue\(component, pitchParamValue\) \{([\s\S]*?)\n  function applyPitchToTarget/);
  const applyPitchMatch = host.match(/function applyPitchToTarget\(target, pitchParamValue\) \{([\s\S]*?)\n  function applyAudioSpeedPitch/);

  assert.ok(applyMatch, "applyAudioSpeedPitch action is missing");
  assert.ok(ensureMatch, "ensurePitchEffect helper is missing");
  assert.ok(parameterMatch, "pitch parameter resolver is missing");
  assert.ok(setValueMatch, "pitch value setter is missing");
  assert.ok(applyPitchMatch, "pitch apply helper is missing");
  assert.match(host, /type === "applyAudioSpeedPitch"/);
  assert.match(host, /function selectedAudioClipTargets\(sequence\)/);
  assert.match(host, /function applySpeedWithQe\(target,\s*speedPercent\)/);
  assert.match(host, /function qeTrackItemMatchesTarget\(qeClip,\s*target\)/);
  assert.match(host, /return Math\.abs\(qeStart - targetStart\) <= 0\.08;/);
  assert.match(host, /function refreshAudioTargetClip\(target\)/);
  assert.match(host, /function findPitchComponentAfterAdd\(target,\s*beforeCount\)/);
  assert.match(host, /function componentCountForClip\(clip\)/);
  assert.match(host, /function findExistingPitchComponents\(clip\)/);
  assert.match(host, /function findExistingPitchComponent\(clip\)/);
  assert.match(host, /function addAudioPitchEffectWithQe\(target,\s*effectName\)/);
  assert.match(host, /var names = \["피치 변환",\s*effectName \|\| "Pitch Shifter"/);
  assert.match(host, /componentText\.indexOf\("피치"\) >= 0/);
  assert.doesNotMatch(host, /function pitchControlsForRatio\(pitchRatio\)/);
  assert.match(host, /function qePitchComponentForTarget\(target\)/);
  assert.doesNotMatch(host, /function qePitchRatioParameterNames\(qeComponent\)/);
  assert.doesNotMatch(host, /function setPitchWithQeComponent\(qeComponent,\s*pitchParamValue\)/);
  assert.match(host, /app\.enableQE\(\)/);
  assert.match(host, /qeTrack\.numItems/);
  assert.match(host, /qeTarget\.clip\.getComponentAt\(i\)/);
  assert.match(host, /qeComponent\.getParamList\(\)/);
  assert.doesNotMatch(host, /setQePitchControl\(qeComponent/);
  assert.doesNotMatch(applyPitchMatch[1], /qeComponent\.setParamValue|setPitchWithQeComponent/);
  assert.match(setValueMatch[1], /parameter\.property\.setValue\(parameterValue,\s*1\)/);
  assert.match(setValueMatch[1], /typeof parameter\.property\.getValue === "function"/);
  assert.match(host, /for \(i = 0; i < ensured\.components\.length; i \+= 1\)/);
  assert.match(host, /setPitchComponentValue\(component,\s*pitchParamValue\)/);
  assert.match(host, /Math\.abs\(readBack - parameterValue\) <= 0\.005/);
  assert.doesNotMatch(host, /accepted\s*=\s*accepted \|\| returnValue !== false/);
  assert.doesNotMatch(host, /setQePitchControl\(qeComponent,\s*\["반음"/);
  assert.doesNotMatch(host, /setQePitchControl\(qeComponent,\s*\["센트"/);
  assert.match(host, /beforeCount\s*=\s*Number\(safeValue[\s\S]*afterCount\s*=\s*Number\(safeValue/);
  assert.match(host, /if \(!resolved\.ok && afterCount <= beforeCount\)/);
  assert.match(host, /qeTarget\.clip\.setSpeed\(factor,\s*""\s*,\s*false,\s*false,\s*true\)/);
  assert.doesNotMatch(host, /setSpeed(?:\.apply)?\([^\n]*false,\s*true,\s*(?:true|false)/);
  assert.match(host, /function applyLinkedVideoSpeedWithQe\(sequence,\s*target,\s*speedPercent,\s*seenVideoItems\)/);
  assert.match(host, /linkedVideoTrackIndicesForAudioTarget\(sequence,\s*target\)/);
  assert.match(applyMatch[1], /applyLinkedVideoSpeedWithQe\(sequence,\s*target,\s*speedPercent,\s*seenVideoItems\)/);
  assert.ok(
    ensureMatch[1].indexOf("findExistingPitchComponent") < ensureMatch[1].indexOf("addAudioPitchEffectWithQe"),
    "host must look for an existing pitch component before adding a new one"
  );
  assert.ok(
    ensureMatch[1].indexOf("componentCountForClip") < ensureMatch[1].indexOf("addAudioPitchEffectWithQe") &&
      ensureMatch[1].indexOf("addAudioPitchEffectWithQe") < ensureMatch[1].indexOf("findPitchComponentAfterAdd"),
    "host must re-resolve components after adding Pitch Shifter"
  );
  assert.match(applyMatch[1], /context = audioSelectionContext\(\)/);
  assert.match(applyMatch[1], /targets = context\.targets/);
  assert.match(applyMatch[1], /openProjectSequence\(\{ sequenceID: sequenceIdentity\(sequence\)\.sequenceID \}\)/);
  assert.match(applyMatch[1], /선택된 오디오 클립이 필요합니다/);
  assert.match(applyMatch[1], /unsupported:\s*skipped > 0/);
  assert.doesNotMatch(applyMatch[1], /applied:\s*targets\.length/);
  assert.ok(
    applyMatch[1].indexOf("applyPitchToTarget") < applyMatch[1].indexOf("applySpeedWithQe"),
    "host must add and configure Pitch Shifter before changing clip duration"
  );
  assert.match(parameterMatch[1], /text\.indexOf\("ratio"\)/);
  assert.doesNotMatch(parameterMatch[1], /units:\s*"semitones"|units:\s*"cents"/);
  assert.doesNotMatch(setValueMatch[1], /Math\.log\(value\) \/ Math\.LN2/);
  assert.match(setValueMatch[1], /parameter\.property\.setValue\(parameterValue,\s*1\)/);
  assert.doesNotMatch(setValueMatch[1], /parameter\.property\.setValue\(value,\s*true\)/);
});

test("Premiere host converts the requested Pitch Shifter display ratio to its normalized parameter value", () => {
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const conversionMatch = host.match(/function pitchRatioToParameterValue\(pitchRatio\) \{([\s\S]*?)\n  \}/);
  const setterMatch = host.match(/function setPitchComponentValue\(component, pitchParamValue\) \{([\s\S]*?)\n  function applyPitchToTarget/);

  assert.ok(conversionMatch, "Pitch Shifter ratio conversion is missing; writing 0.83 directly displays 1.7450 in Premiere");
  assert.ok(setterMatch, "Pitch Shifter value setter is missing");
  assert.match(conversionMatch[1], /\(value - 0\.5\) \/ 1\.5/);
  assert.match(setterMatch[1], /parameterValue = pitchRatioToParameterValue\(value\)/);
  assert.match(setterMatch[1], /parameter\.property\.setValue\(parameterValue,\s*1\)/);
  assert.match(setterMatch[1], /Math\.abs\(readBack - parameterValue\) <= 0\.005/);
});

test("Premiere host exposes multicam sequence, seek, and safe cut application functions", () => {
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const applyMatch = host.match(/function applyMulticamCutPlan\(payload\) \{([\s\S]*?)\n  function applyAction/);
  const trackSetMatch = host.match(/function multicamTrackSet\(mappings,\s*editPolicy\) \{([\s\S]*?)\n  function razorMulticamTracksAt/);
  const disableMatch = host.match(/function disableMulticamNonSpeakerClips\(sequence,\s*segment,\s*mappings,\s*stats\) \{([\s\S]*?)\n  function applyMulticamCutPlan/);

  assert.match(host, /listMulticamSequence:\s*function/);
  assert.match(host, /analyzeMulticamSpeakers:\s*function/);
  assert.match(host, /applyMulticamCutPlan:\s*function/);
  assert.match(host, /function listMulticamSequence\(/);
  assert.match(host, /function analyzeMulticamSpeakers\(/);
  assert.match(host, /function applyMulticamCutPlan\(payload\)/);
  assert.match(host, /ensureMulticamPayloadMatchesSequence/);
  assert.match(host, /Active sequence changed\. Refresh multicam tracks and analyze again\./);
  assert.match(host, /razorMulticamMappedTracks/);
  assert.match(host, /disableMulticamNonSpeakerClips/);
  assert.ok(applyMatch, "applyMulticamCutPlan function body is missing");
  assert.ok(trackSetMatch, "multicam track set policy is missing");
  assert.ok(disableMatch, "multicam disable policy is missing");
  assert.match(trackSetMatch[1], /editPolicy === "switchVideoAndAudio"/);
  assert.match(disableMatch[1], /stats\.editPolicy === "switchVideoAndAudio"/);
  assert.match(applyMatch[1], /editPolicy !== "videoOnly" && editPolicy !== "switchVideoAndAudio"/);
  assert.match(applyMatch[1], /audioPreserved:\s*editPolicy === "videoOnly"/);
  assert.doesNotMatch(applyMatch[1], /applied:\s*segments\.length/);
  assert.match(applyMatch[1], /disabledClips/);
});

test("Premiere host rejects invalid multicam tracks and duplicate microphones while allowing shared cameras", () => {
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const normalizeMatch = host.match(/function normalizeMulticamMappings\(payload, sequence\) \{([\s\S]*?)\n  function multicamMappingBySpeakerId/);

  assert.ok(normalizeMatch, "normalizeMulticamMappings is missing");
  assert.match(host, /function rawMulticamTrackIndex\(value, fallback\)/);
  assert.match(normalizeMatch[1], /videoTrackIndex = rawMulticamTrackIndex/);
  assert.match(normalizeMatch[1], /audioTrackIndex = rawMulticamTrackIndex/);
  assert.match(host, /function multicamAudioTrackIndexExists\(indexes, trackIndex\)/);
  assert.match(normalizeMatch[1], /if \(videoTrackIndex >= videoCount \|\| !multicamAudioTrackIndexExists\(audioIndexes, audioTrackIndex\)\)/);
  assert.match(normalizeMatch[1], /audioKey = String\(audioTrackIndex\)/);
  assert.match(normalizeMatch[1], /if \(seenAudioTracks\[audioKey\]\)/);
  assert.doesNotMatch(normalizeMatch[1], /seenVideoTracks/);
  assert.doesNotMatch(normalizeMatch[1], /integerNumber\(firstValue\(mapping, \["videoTrackIndex", "videoTrack"\], i\),\s*i,\s*0,\s*Math\.max\(0, videoCount - 1\)\)/);
});

test("panel removes generic Codex chat and local bridge workspace UI", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const forbiddenIds = [
    "bridgeStatus",
    "conversationSelect",
    "newChatButton",
    "deleteChatButton",
    "chatTabButton",
    "statusTabButton",
    "chatView",
    "statusView",
    "codexPill",
    "messages",
    "promptInput",
    "sendButton",
    "stopButton",
    "refreshAgentsFromStatusButton",
    "codexPath",
    "codexVersion",
    "codexAuth",
    "refreshAgentsButton",
    "chatgptLoginButton",
    "modelInput",
    "apiKeyInput",
    "apiKeyLoginButton",
    "binaryOverrideInput",
    "sandboxInput"
  ];

  for (const id of forbiddenIds) {
    assert.doesNotMatch(html, new RegExp(`id="${id}"`), `${id} should not be rendered`);
  }
  assert.doesNotMatch(html, /Local bridge|provider-strip|composer|workspace-tabs|chat-view|status-view/i);
});

test("panel startup no longer connects to Codex bridge or chat APIs", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const forbidden = [
    /BRIDGE_ORIGIN/,
    /BRIDGE_PORT/,
    /HISTORY_STORAGE_KEY/,
    /DEFAULT_BRIDGE_TIMEOUT_MS/,
    /START_RUN_TIMEOUT_MS/,
    /connectBridge\(/,
    /function connectBridge/,
    /scheduleBridgeRetry/,
    /startBridge/,
    /apiFetch/,
    /EventSource/,
    /\/api\/runs/,
    /\/api\/conversations/,
    /\/api\/auth\/codex/,
    /detectCodexVersion/,
    /setMode\("chat"\)/,
    /refreshAgents/,
    /starting codex/i
  ];

  for (const pattern of forbidden) {
    assert.doesNotMatch(js, pattern, `${pattern} should be removed`);
  }
  assert.match(js, /function detectHost\(\)/);
  assert.match(js, /function evalHost\(script, timeoutMs\)/);
  assert.match(js, /function addMessage\(role, content\) \{[\s\S]*?return null;/);
});

test("subtitle tab exposes compact Codex correction and translation controls", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  assert.match(html, /subtitle-codex-model\.js/);
  assert.match(html, /id="subtitleCodexStatus"/);
  assert.match(html, /id="correctSubtitleButton"/);
  assert.match(html, /id="subtitleCorrectionLanguageInput"/);
  assert.match(html, /id="subtitlePreferredTermsInput"/);
  assert.match(html, />유사어·유의어 단어</);
  assert.match(html, /올바른 표기를 콤마로 구분/);
  assert.match(html, /placeholder="뉴스, 제품, 행사"/);
  assert.doesNotMatch(html, /이고진/);
  assert.match(html, /id="subtitleCleanupFillersButton"[^>]*aria-pressed="false"/);
  assert.match(html, />추임새 정리</);
  assert.match(html, /<option value="ko" selected>[\s\S]*?한국어/);
  assert.match(html, /<option value="en">[\s\S]*?영어/);
  assert.match(html, /<option value="ja">[\s\S]*?일본어/);
  assert.match(html, /<option value="zh-Hans">[\s\S]*?중국어 간체/);
  assert.match(html, /<option value="es">[\s\S]*?스페인어/);
  assert.match(html, /id="subtitleTranslationLanguageInput"/);
  assert.match(html, /id="translateSubtitleButton"/);
  assert.doesNotMatch(html, /id="subtitleCaptionVariantInput"/);
  assert.match(html, />보정 시작</);
  assert.match(html, />번역 시작</);
  assert.match(js, /TFAgentSubtitleCodexModel/);
  assert.match(js, /"subtitleCodexStatus"/);
  assert.match(js, /"subtitleCorrectionLanguageInput"/);
  assert.match(js, /"subtitlePreferredTermsInput"/);
  assert.match(js, /"subtitleCleanupFillersButton"/);
  assert.match(js, /on\(els\.correctSubtitleButton,\s*"click",\s*correctCurrentSubtitleWithCodex\)/);
  assert.match(js, /on\(els\.subtitleCorrectionLanguageInput,\s*"change",\s*handleSubtitleCorrectionLanguageChange\)/);
  assert.match(js, /on\(els\.subtitlePreferredTermsInput,\s*"input",\s*handleSubtitlePreferredTermsInput\)/);
  assert.match(js, /on\(els\.subtitleCleanupFillersButton,\s*"click",\s*toggleSubtitleCleanupFillers\)/);
  assert.match(js, /on\(els\.translateSubtitleButton,\s*"click",\s*translateCurrentSubtitleWithCodex\)/);
  assert.doesNotMatch(js, /handleSubtitleCaptionVariantChange|subtitleReviewCaptionModeInput/);
  assert.match(css, /\.subtitle-codex-block/);
  assert.match(css, /\.subtitle-codex-layout/);
  assert.match(css, /\.subtitle-preferred-terms-field/);
  assert.match(css, /\.subtitle-cleanup-fillers-button\[aria-pressed="true"\]/);
});

test("subtitle correction language selection drives Codex prompt and corrected metadata", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const correctionMatch = js.match(/async function correctCurrentSubtitleWithCodex\(\) \{([\s\S]*?)\n  async function translateCurrentSubtitleWithCodex/);
  const availabilityMatch = js.match(/function refreshSubtitleActionAvailability\(\) \{([\s\S]*?)\n  function setTtsStatus/);

  assert.ok(correctionMatch, "correctCurrentSubtitleWithCodex is missing");
  assert.ok(availabilityMatch, "refreshSubtitleActionAvailability is missing");
  assert.match(js, /subtitleCorrectionLanguage:\s*subtitleCodexModel\.DEFAULT_CORRECTION_LANGUAGE \|\| "ko"/);
  assert.match(js, /subtitlePreferredTerms:\s*""/);
  assert.match(js, /subtitleCleanupFillers:\s*false/);
  assert.match(js, /function subtitleCorrectionLanguageMeta\(languageId\)/);
  assert.match(js, /function handleSubtitleCorrectionLanguageChange\(\)/);
  assert.match(js, /function handleSubtitlePreferredTermsInput\(\)/);
  assert.match(js, /function toggleSubtitleCleanupFillers\(\)/);
  assert.match(availabilityMatch[1], /subtitleCorrectionLanguageInput\.disabled = subtitleBusy \|\| codexBusy/);
  assert.match(availabilityMatch[1], /subtitleCorrectionLanguageInput\.value = subtitleCodexModel\.normalizeCorrectionLanguage\(state\.subtitleCorrectionLanguage\)/);
  assert.match(availabilityMatch[1], /subtitlePreferredTermsInput\.disabled = subtitleBusy \|\| codexBusy/);
  assert.match(availabilityMatch[1], /subtitleCleanupFillersButton\.disabled = subtitleBusy \|\| codexBusy/);
  assert.match(availabilityMatch[1], /subtitleCleanupFillersButton\.setAttribute\("aria-pressed", state\.subtitleCleanupFillers \? "true" : "false"\)/);
  assert.match(correctionMatch[1], /var language = subtitleCorrectionLanguageMeta\(state\.subtitleCorrectionLanguage\)/);
  assert.match(correctionMatch[1], /var preferredTerms = subtitleCodexModel\.normalizeCorrectionTerms\(state\.subtitlePreferredTerms\)/);
  assert.match(correctionMatch[1], /var cleanupFillers = !!state\.subtitleCleanupFillers/);
  assert.match(correctionMatch[1], /buildSubtitleCorrectionPrompt\(entries,\s*\{\s*language:\s*language\.id,\s*preferredTerms:\s*preferredTerms,\s*cleanupFillers:\s*cleanupFillers\s*\}\)/);
  assert.match(correctionMatch[1], /language\.label \+ " 자막 문맥 보정/);
  assert.match(correctionMatch[1], /cleanupFillers:\s*cleanupFillers/);
  assert.match(correctionMatch[1], /language:\s*language\.id/);
  assert.match(correctionMatch[1], /languageLabel:\s*language\.label/);
  assert.match(correctionMatch[1], /preferredTerms:\s*preferredTerms/);
});

test("subtitle review actions and delivery controls live in separate stage panels", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const correctionMatch = js.match(/async function correctCurrentSubtitleWithCodex\(\) \{([\s\S]*?)\n  async function translateCurrentSubtitleWithCodex/);
  const captionImportMatch = js.match(/async function importGeneratedSubtitle\(\) \{([\s\S]*?)\n  function loadFeatureDefaults/);
  const reviewPanelIndex = html.indexOf('data-subtitle-stage-panel="review"');
  const deliveryPanelIndex = html.indexOf('data-subtitle-stage-panel="deliver"');
  const commandDockIndex = html.indexOf('class="subtitle-command-dock"', deliveryPanelIndex);
  const reviewPanel = html.slice(reviewPanelIndex, deliveryPanelIndex);
  const deliveryPanel = html.slice(deliveryPanelIndex, commandDockIndex);
  const nextActionsIndex = html.indexOf('id="subtitleActionsPanel"');
  const groupSlice = (source, group, nextGroup) => {
    const start = source.indexOf(`data-subtitle-next-action-group="${group}"`);
    const end = nextGroup
      ? source.indexOf(`data-subtitle-next-action-group="${nextGroup}"`, start)
      : source.length;
    assert.notEqual(start, -1, `${group} group is missing`);
    assert.ok(end > start, `${group} group should end before the next workflow area`);
    return source.slice(start, end);
  };
  const captionGroup = groupSlice(deliveryPanel, "caption", "file");
  const fileGroup = groupSlice(deliveryPanel, "file");
  const reviewGridRule = css.match(/\.subtitle-review-action-grid\s*\{([\s\S]*?)\}/);
  const deliveryGridRule = css.match(/\.subtitle-delivery-grid\s*\{([\s\S]*?)\}/);
  const deliveryCardRule = css.match(/\.subtitle-delivery-grid \.subtitle-delivery-card\s*\{([\s\S]*?)\}/);
  const groupRule = css.match(/\.subtitle-next-action-group\s*\{([\s\S]*?)\}/);
  const refineGridRule = css.match(/\.subtitle-refine-grid\s*\{([\s\S]*?)\}/);
  const commandRowRule = css.match(/\.subtitle-refine-command-row\s*\{([\s\S]*?)\}/);
  const commandFieldRule = css.match(/\.subtitle-refine-command-row \.field\s*\{([\s\S]*?)\}/);
  const buttonRule = css.match(/\.subtitle-next-action-controls button,\s*\.subtitle-refine-command-row > button,\s*\.subtitle-file-button-grid button\s*\{([\s\S]*?)\}/);
  const fileGridRule = css.match(/\.subtitle-file-button-grid\s*\{([\s\S]*?)\}/);

  assert.ok(nextActionsIndex >= 0, "subtitle review actions should be present");
  assert.doesNotMatch(reviewPanel, /id="subtitleHistoryPanel"|data-subtitle-subtab="history"/);
  assert.match(html, /id="subtitleActionsPanel"[^>]*data-subtitle-panel="preview"/);
  assert.doesNotMatch(html, /data-subtitle-subtab="actions"/);
  assert.match(reviewPanel, /class="subtitle-next-action-grid subtitle-review-action-grid"/);
  assert.match(reviewPanel, />검수·보정</);
  assert.doesNotMatch(reviewPanel, /id="subtitleCaptionModeInput"|id="applySubtitleCaptionButton"|id="exportSubtitleSrtButton"/);
  assert.match(deliveryPanel, />캡션·내보내기</);
  assert.doesNotMatch(deliveryPanel, /id="correctSubtitleButton"|id="translateSubtitleButton"/);
  assert.match(reviewPanel, /id="subtitleCorrectionLanguageInput"/);
  assert.match(reviewPanel, /id="subtitleCleanupFillersButton"/);
  assert.match(reviewPanel, /id="correctSubtitleButton"/);
  assert.match(reviewPanel, /class="field compact-field subtitle-preferred-terms-field"[\s\S]*?id="subtitlePreferredTermsInput"/);
  assert.match(reviewPanel, /id="subtitleTranslationLanguageInput"/);
  assert.match(reviewPanel, /id="translateSubtitleButton"/);
  assert.match(captionGroup, /id="subtitleCaptionModeInput"/);
  assert.match(captionGroup, /id="subtitleReviewFillGapsCheck"/);
  assert.match(captionGroup, /id="applySubtitleCaptionButton"/);
  assert.match(fileGroup, /id="exportSubtitleSrtButton"/);
  assert.match(fileGroup, /id="exportSubtitleBackupButton"/);
  assert.match(fileGroup, /id="importSubtitleBackupButton"/);
  assert.match(html, /class="subtitle-action-section subtitle-refine-section"/);
  assert.match(reviewPanel, /class="subtitle-refine-command-row"[\s\S]*?id="subtitleCorrectionLanguageInput"[\s\S]*?id="subtitleTranslationLanguageInput"[\s\S]*?id="correctSubtitleButton"[\s\S]*?id="translateSubtitleButton"[\s\S]*?id="subtitleCleanupFillersButton"/);
  assert.match(captionGroup, />Premiere 캡션</);
  assert.match(captionGroup, />자막 캡션 적용</);
  assert.ok(reviewGridRule, "subtitle review action grid CSS rule is missing");
  assert.match(reviewGridRule[1], /grid-template-columns:\s*minmax\(0,\s*1fr\);/);
  assert.ok(deliveryGridRule, "subtitle delivery grid CSS rule is missing");
  assert.match(deliveryGridRule[1], /grid-template-columns:\s*minmax\(0,\s*1fr\);/);
  assert.ok(deliveryCardRule, "subtitle delivery card CSS rule is missing");
  assert.match(deliveryCardRule[1], /grid-column:\s*auto;/);
  assert.match(deliveryCardRule[1], /grid-row:\s*auto;/);
  assert.ok(groupRule, "subtitle next action group CSS rule is missing");
  assert.match(groupRule[1], /min-width:\s*0;/);
  assert.match(groupRule[1], /grid-template-columns:\s*minmax\(74px,\s*0\.36fr\)\s+minmax\(0,\s*1fr\);/);
  assert.ok(refineGridRule, "subtitle refine grid CSS rule is missing");
  assert.match(refineGridRule[1], /grid-template-columns:\s*minmax\(0,\s*1fr\);/);
  assert.match(refineGridRule[1], /gap:\s*6px;/);
  assert.match(refineGridRule[1], /padding:\s*8px;/);
  assert.ok(commandRowRule, "subtitle one-line command row CSS rule is missing");
  assert.match(commandRowRule[1], /grid-template-columns:\s*minmax\(148px,\s*1fr\)\s+minmax\(148px,\s*1fr\)\s+minmax\(76px,\s*auto\)\s+minmax\(76px,\s*auto\)\s+minmax\(104px,\s*auto\);/);
  assert.ok(commandFieldRule, "subtitle one-line language field CSS rule is missing");
  assert.match(commandFieldRule[1], /grid-template-columns:\s*auto\s+minmax\(100px,\s*1fr\);/);
  assert.match(commandFieldRule[1], /align-items:\s*center;/);
  assert.match(css, /\.subtitle-refine-command-row > button\s*\{[\s\S]*?min-width:\s*76px;/);
  assert.match(css, /@media \(max-width:\s*620px\)[\s\S]*?\.subtitle-refine-command-row\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/);
  assert.ok(buttonRule, "subtitle next action button stability rule is missing");
  assert.match(buttonRule[1], /min-width:\s*0;/);
  assert.match(buttonRule[1], /white-space:\s*nowrap;/);
  assert.match(buttonRule[1], /transform 180ms cubic-bezier\(0\.23,\s*1,\s*0\.32,\s*1\)/);
  assert.ok(fileGridRule, "subtitle file button grid CSS rule is missing");
  assert.match(fileGridRule[1], /display:\s*grid;/);
  assert.match(fileGridRule[1], /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/);
  assert.match(css, /\.subtitle-next-action-group\.subtitle-delivery-caption-action\s*\{[\s\S]*?grid-template-columns:\s*minmax\(88px,\s*0\.48fr\)\s+minmax\(144px,\s*1fr\)\s+minmax\(152px,\s*auto\)\s+minmax\(112px,\s*auto\);/);
  assert.match(css, /\.subtitle-next-action-controls button:active:not\(:disabled\),\s*\.subtitle-refine-command-row > button:active:not\(:disabled\),[\s\S]*?transform:\s*scale\(0\.97\);/);
  assert.match(css, /@media \(hover:\s*hover\) and \(pointer:\s*fine\)/);
  assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.subtitle-next-action-controls button/);
  assert.match(js, /var hideDock = !!\(state\.subtitleCaptionApplied && state\.subtitleResult\);/);
  assert.match(js, /subtitleCommandDock\.hidden = hideDock/);
  assert.match(css, /\.subtitle-command-dock\.is-status-only\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\);/);
  assert.match(js, /on\(els\.correctSubtitleButton,\s*"click",\s*correctCurrentSubtitleWithCodex\)/);
  assert.match(js, /on\(els\.translateSubtitleButton,\s*"click",\s*translateCurrentSubtitleWithCodex\)/);
  assert.match(js, /on\(els\.applySubtitleCaptionButton,\s*"click",\s*importGeneratedSubtitle\)/);
  assert.ok(correctionMatch, "correctCurrentSubtitleWithCodex is missing");
  assert.ok(captionImportMatch, "importGeneratedSubtitle is missing");
  assert.match(correctionMatch[1], /var cleanupFillers = !!state\.subtitleCleanupFillers/);
  assert.match(correctionMatch[1], /cleanupFillers:\s*cleanupFillers/);
  assert.match(captionImportMatch[1], /state\.subtitleCaptionApplied = true;[\s\S]*?refreshSubtitleCommandDock\(\)/);
});

test("subtitle Codex adapter is scoped to subtitles and runs prompts through stdin", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const runnerMatch = js.match(/function findCodexRunner\(\) \{([\s\S]*?)\n  function runCodexCli/);
  const runMatch = js.match(/function runCodexCli\(runner, prompt, options\) \{([\s\S]*?)\n  function subtitleCodexPromptEntries/);

  assert.ok(runnerMatch, "findCodexRunner is missing");
  assert.ok(runMatch, "runCodexCli is missing");
  assert.match(js, /firstCommandPath\("codex"\)/);
  assert.match(runnerMatch[1], /cmd\|bat\|ps1/);
  assert.match(runMatch[1], /"exec"/);
  assert.match(runMatch[1], /"--model",\s*CODEX_MODEL/);
  assert.match(runMatch[1], /model_reasoning_effort=" \+ CODEX_REASONING_EFFORT/);
  assert.match(js, /var CODEX_MODEL = "gpt-5\.6-terra";/);
  assert.match(js, /var CODEX_REASONING_EFFORT = "medium";/);
  assert.match(runMatch[1], /"--skip-git-repo-check"/);
  assert.match(runMatch[1], /"--ephemeral"/);
  assert.match(runMatch[1], /var args = \[\s*"--ask-for-approval",\s*"never",\s*"exec"/);
  assert.doesNotMatch(runMatch[1], /"exec"[\s\S]{0,500}"--ask-for-approval"/);
  assert.match(runMatch[1], /"--output-last-message"/);
  assert.match(js, /function readCompletedOutputFile\(outputFile\) \{[\s\S]*readFileSync\(outputFile,\s*"utf8"\)/);
  assert.match(js, /function killCodexProcessTree\(child\)/);
  assert.match(runMatch[1], /killCodexProcessTree\(child\)/);
  assert.match(js, /function writeWindowsBatchWrapper\(command,\s*args,\s*cwd\)/);
  assert.match(js, /function cleanupWindowsBatchWrapper\(wrapper\)/);
  assert.match(js, /function quoteWindowsBatchFileArg\(value\)/);
  assert.match(runMatch[1], /batchWrapper = writeWindowsBatchWrapper\(command,\s*args,\s*cwd \|\| undefined\)/);
  assert.match(runMatch[1], /node\.childProcess\.spawn\("cmd\.exe",\s*\["\/d",\s*"\/s",\s*"\/c",\s*batchWrapper\.path\]/);
  assert.match(js, /function isWindowsPowerShellScript\(command\)/);
  assert.match(js, /function windowsPowerShellArgs\(command,\s*args\)/);
  assert.match(runMatch[1], /node\.childProcess\.spawn\("powershell\.exe",\s*windowsPowerShellArgs\(command,\s*args\)/);
  assert.match(runMatch[1], /child\.stdin\.end\(prompt,\s*"utf8"\)/);
  assert.match(js, /SUBTITLE_CODEX_HARD_TIMEOUT_MS\s*=\s*Math\.max\(SUBTITLE_CODEX_TIMEOUT_MS,\s*30 \* 60 \* 1000\)/);
  assert.match(runMatch[1], /softTimeoutMs/);
  assert.match(runMatch[1], /onSoftTimeout/);
  assert.match(runMatch[1], /readCompletedOutputFile\(outputFile\)/);
  assert.match(runMatch[1], /outputRecoveredAfterTimeout:\s*true/);
  assert.match(runMatch[1], /stdout \+= String\(chunk \|\| ""\)/);
  assert.doesNotMatch(runMatch[1], /stdout = appendLimitedText\(stdout/);
  assert.doesNotMatch(js, /function connectBridge/);
  assert.doesNotMatch(js, /EventSource/);
  assert.doesNotMatch(js, /\/api\/runs/);
});

test("subtitle Codex controls use grouped layout and expose actionable failure messages", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const correctionMatch = js.match(/async function correctCurrentSubtitleWithCodex\(\) \{([\s\S]*?)\n  async function translateCurrentSubtitleWithCodex/);
  const translationMatch = js.match(/async function translateCurrentSubtitleWithCodex\(\) \{([\s\S]*?)\n  function subtitleEntriesForSelectedImportVariant/);

  assert.match(html, /subtitle-codex-layout/);
  assert.match(html, /class="subtitle-refine-command-row"/);
  assert.match(html, /class="subtitle-next-action-group subtitle-delivery-caption-action subtitle-delivery-card"/);
  assert.match(css, /\.subtitle-codex-layout/);
  assert.match(css, /\.subtitle-codex-action-group/);
  assert.match(css, /\.subtitle-codex-copy #subtitleCodexStatus/);
  assert.ok(correctionMatch, "correctCurrentSubtitleWithCodex is missing");
  assert.ok(translationMatch, "translateCurrentSubtitleWithCodex is missing");
  assert.match(correctionMatch[1], /subtitleCodexErrorMessage\(error\)/);
  assert.match(correctionMatch[1], /setSubtitleCodexStage\("failed",\s*"문맥 보정 실패 · " \+ userMessage/);
  assert.match(translationMatch[1], /subtitleCodexErrorMessage\(error\)/);
  assert.match(translationMatch[1], /setSubtitleCodexStage\("failed",\s*"번역 실패 · " \+ userMessage/);
});

test("subtitle tab groups creation preview and postprocessing in workflow order", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const generateIndex = html.indexOf('id="generateSubtitleButton"');
  const progressIndex = html.indexOf('id="subtitleProgress"');
  const workbenchIndex = html.indexOf('class="subtitle-workbench"');
  const previewTabsIndex = html.indexOf('id="subtitlePreviewVariantTabs"');
  const correctIndex = html.indexOf('id="correctSubtitleButton"');
  const captionModeIndex = html.indexOf('id="subtitleCaptionModeInput"');
  const applyIndex = html.indexOf('id="applySubtitleCaptionButton"');
  const deliveryPanelIndex = html.indexOf('data-subtitle-stage-panel="deliver"');

  assert.match(html, /class="silence-block subtitle-flow-setup"/);
  assert.match(html, /class="subtitle-workbench"/);
  assert.match(html, /class="silence-block subtitle-current-result"/);
  assert.match(html, /class="[^"]*subtitle-next-actions[^"]*"/);
  assert.match(html, /data-subtitle-next-action-group="file"/);
  assert.doesNotMatch(html, /id="subtitleHistoryPanel"|data-subtitle-subtab="history"/);
  assert.ok(generateIndex >= 0 && generateIndex < progressIndex, "generation action should sit before progress feedback");
  assert.ok(progressIndex >= 0 && progressIndex < workbenchIndex, "progress feedback should stay in the creation step");
  assert.ok(previewTabsIndex >= 0 && previewTabsIndex < correctIndex, "postprocessing should follow the result preview");
  assert.ok(deliveryPanelIndex >= 0 && deliveryPanelIndex < captionModeIndex, "delivery controls should stay inside the delivery stage");
  assert.ok(captionModeIndex >= 0 && captionModeIndex < applyIndex, "caption creation should follow caption mode selection");
  assert.ok(applyIndex >= 0, "caption creation action should be present in delivery");
  assert.match(css, /\.subtitle-flow-setup/);
  assert.match(css, /\.subtitle-workbench/);
  assert.match(css, /\.subtitle-current-result/);
  assert.match(css, /\.subtitle-next-actions/);
  assert.match(css, /\.subtitle-file-actions/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*\.subtitle-workbench/);
});

test("subtitle review keeps one generation action and a compact viewport-aware preview toolbar", () => {
  // Given
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  // When
  const generationActions = [...html.matchAll(/>자막 생성<\/button>/g)];

  // Then
  assert.equal(generationActions.length, 1, "the creation-stage action must not be duplicated in the bottom dock");
  assert.doesNotMatch(html, /id="subtitleDockActionButton"/);
  assert.match(html, /class="subtitle-preview-toolbar"/);
  assert.match(html, /class="subtitle-preview-control-group"[\s\S]*?>표시본<\/span>/);
  assert.match(html, /class="subtitle-preview-control-group"[\s\S]*?>편집<\/span>/);
  assert.match(css, /--subtitle-preview-height:\s*clamp\(144px,\s*18vh,\s*200px\);/);
  assert.match(css, /\.subtitle-preview-toolbar\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/);
  assert.doesNotMatch(css, /\.subtitle-preview\s*\{[^}]*min-height:\s*320px;/);
});

test("subtitle tab combines creation and separates review from delivery in three workflow steps", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const createTabIndex = html.indexOf('data-subtitle-stage-tab="create"');
  const reviewTabIndex = html.indexOf('data-subtitle-stage-tab="review"');
  const deliverTabIndex = html.indexOf('data-subtitle-stage-tab="deliver"');
  const createPanelIndex = html.indexOf('data-subtitle-stage-panel="create"');
  const reviewPanelIndex = html.indexOf('data-subtitle-stage-panel="review"');
  const deliverPanelIndex = html.indexOf('data-subtitle-stage-panel="deliver"');
  const commandDockIndex = html.indexOf('class="subtitle-command-dock"', deliverPanelIndex);
  const createPanel = html.slice(createPanelIndex, reviewPanelIndex);
  const reviewPanel = html.slice(reviewPanelIndex, deliverPanelIndex);
  const deliverPanel = html.slice(deliverPanelIndex, commandDockIndex);
  const workflowSteps = [...html.matchAll(/data-subtitle-workflow-step="([^"]+)"/g)].map((match) => match[1]);

  assert.match(html, /class="subtitle-workflow-stepper"/);
  assert.deepEqual(workflowSteps, ["create", "review", "deliver"]);
  assert.ok(createTabIndex >= 0, "subtitle creation stage tab is missing");
  assert.ok(reviewTabIndex > createTabIndex, "result postprocessing step should follow creation");
  assert.ok(deliverTabIndex > reviewTabIndex, "delivery step should follow review");
  assert.ok(createPanelIndex > deliverTabIndex, "creation stage panel should follow the workflow stepper");
  assert.ok(reviewPanelIndex > createPanelIndex, "review stage panel should follow creation");
  assert.ok(deliverPanelIndex > reviewPanelIndex, "delivery stage panel should follow review");
  assert.match(createPanel, /class="silence-block subtitle-flow-setup"/);
  assert.match(createPanel, /id="subtitleSourceList"/);
  assert.match(createPanel, /id="subtitleLanguageInput"/);
  assert.match(createPanel, /id="subtitleModelInput"/);
  assert.match(createPanel, /id="subtitleSplitModeInput"/);
  assert.match(createPanel, /id="generateSubtitleButton"/);
  assert.match(createPanel, /id="subtitleProgress"/);
  assert.doesNotMatch(createPanel, /id="subtitlePreviewVariantTabs"/);
  assert.match(reviewPanel, /class="subtitle-workbench"/);
  assert.match(reviewPanel, /class="silence-block subtitle-current-result"/);
  assert.match(reviewPanel, /class="[^"]*subtitle-next-actions[^"]*"/);
  assert.match(reviewPanel, /id="subtitlePreviewVariantTabs"/);
  assert.match(reviewPanel, /data-subtitle-subtab="preview"/);
  assert.match(reviewPanel, /data-subtitle-subtab="words"/);
  assert.match(reviewPanel, /data-subtitle-subtab="insights"/);
  assert.doesNotMatch(reviewPanel, /data-subtitle-subtab="history"|id="subtitleHistoryPanel"/);
  assert.doesNotMatch(reviewPanel, /data-subtitle-subtab="actions"/);
  assert.doesNotMatch(reviewPanel, /data-subtitle-subtab="ngCandidates"/);
  assert.match(reviewPanel, /id="subtitleActionsPanel"[^>]*data-subtitle-panel="preview"/);
  assert.match(reviewPanel, /id="correctSubtitleButton"/);
  assert.match(reviewPanel, /id="translateSubtitleButton"/);
  assert.match(reviewPanel, /id="openSubtitleDeliveryButton"/);
  assert.doesNotMatch(reviewPanel, /id="applySubtitleCaptionButton"|id="exportSubtitleSrtButton"|id="importSubtitleBackupButton"/);
  assert.match(deliverPanel, /class="silence-block subtitle-delivery-panel"/);
  assert.match(deliverPanel, /id="subtitleCaptionModeInput"/);
  assert.match(deliverPanel, /id="subtitleReviewFillGapsCheck"/);
  assert.match(deliverPanel, /id="applySubtitleCaptionButton"/);
  assert.match(deliverPanel, /id="exportSubtitleSrtButton"/);
  assert.match(deliverPanel, /id="exportSubtitleBackupButton"/);
  assert.match(deliverPanel, /id="importSubtitleBackupButton"/);
  assert.doesNotMatch(deliverPanel, /id="correctSubtitleButton"|id="translateSubtitleButton"|id="subtitlePreviewVariantTabs"/);
  assert.match(js, /function wireSubtitleStageTabs\(\)/);
  assert.match(js, /function setSubtitleStagePanel\(stage,\s*options\)/);
  assert.match(js, /return \/\^\(review\|deliver\)\$\/\.test\(String\(step \|\| ""\)\) \? String\(step\) : "create";/);
  assert.match(js, /var target = \/\^\(create\|review\|deliver\)\$\//);
  assert.match(js, /wireSubtitleStageTabs\(\)/);
  assert.match(js, /querySelectorAll\("\[data-subtitle-workflow-step\]"\)/);
  assert.match(css, /\.subtitle-workflow-stepper\s*\{[\s\S]*?grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/);
  assert.match(css, /\.subtitle-workflow-step\.active\s*\{/);
  assert.match(css, /\.subtitle-stage-tab\.active\s*\{/);
  assert.match(css, /\.subtitle-stage-panel\s*\{/);
  assert.match(css, /\.subtitle-stage-panel\[hidden\]\s*\{[\s\S]*display:\s*none;/);
});

test("subtitle review provides a direct move to the delivery caption action", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const reviewPanelIndex = html.indexOf('data-subtitle-stage-panel="review"');
  const deliverPanelIndex = html.indexOf('data-subtitle-stage-panel="deliver"');
  const reviewPanel = html.slice(reviewPanelIndex, deliverPanelIndex);
  const deliverPanel = html.slice(deliverPanelIndex, html.indexOf('class="subtitle-command-dock"', deliverPanelIndex));

  const resultHeadingIndex = reviewPanel.indexOf('class="section-heading subtitle-result-heading"');
  const reviewSubtabsIndex = reviewPanel.indexOf('class="subtitle-subtabs"');
  const deliveryButtonIndex = reviewPanel.indexOf('id="openSubtitleDeliveryButton"');
  assert.ok(resultHeadingIndex >= 0 && resultHeadingIndex < deliveryButtonIndex && deliveryButtonIndex < reviewSubtabsIndex, "delivery navigation should sit compactly in the result heading");
  assert.match(reviewPanel, /id="openSubtitleDeliveryButton" class="subtitle-delivery-cta"[^>]*aria-label="3단계 캡션·내보내기로 이동"/);
  assert.match(reviewPanel, /class="subtitle-delivery-cta-kicker">다음 단계<\/span>[\s\S]*?>캡션·내보내기<\/span>[\s\S]*?class="subtitle-delivery-cta-arrow"/);
  assert.doesNotMatch(reviewPanel, /subtitle-preview-delivery-action/);
  assert.doesNotMatch(reviewPanel, /id="subtitleReviewFillGapsCheck"|id="applySubtitleCaptionButton"/);
  assert.match(deliverPanel, /id="subtitleReviewFillGapsCheck"/);
  assert.match(deliverPanel, />자막 사이 빈 공간 채우기</);
  assert.match(deliverPanel, /id="applySubtitleCaptionButton"[^>]*>자막 캡션 적용<\/button>/);
  assert.match(css, /\.subtitle-result-heading-actions \.subtitle-delivery-cta\s*\{[\s\S]*?display:\s*inline-flex;[\s\S]*?min-height:\s*32px !important;[\s\S]*?transform 140ms cubic-bezier\(0\.23, 1, 0\.32, 1\)/);
  assert.match(css, /\.subtitle-result-heading-actions \.subtitle-delivery-cta:active:not\(:disabled\)\s*\{[\s\S]*?transform:\s*scale\(0\.97\);/);
  assert.match(css, /@media \(max-width: 620px\) \{[\s\S]*?\.subtitle-result-heading\s*\{[\s\S]*?flex-direction:\s*column;/);
  assert.match(js, /on\(els\.subtitleReviewFillGapsCheck,\s*"change",\s*handleSubtitleReviewFillGapsChange\)/);
  assert.match(js, /els\.subtitleReviewFillGapsCheck\.checked = normalized\.fillGaps === true/);
  assert.match(js, /on\(els\.applySubtitleCaptionButton,\s*"click",\s*importGeneratedSubtitle\)/);
  assert.match(js, /els\.applySubtitleCaptionButton\.disabled = subtitleBusy \|\| codexBusy \|\| !hasSubtitleResult/);
  assert.match(js, /function openSubtitleDeliveryFromReview\(\)/);
  assert.match(js, /on\(els\.openSubtitleDeliveryButton,\s*"click",\s*openSubtitleDeliveryFromReview\)/);
});

test("subtitle delivery caption controls use a compact responsive command row", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  assert.match(css, /\.subtitle-next-action-group\.subtitle-delivery-caption-action\s*\{[\s\S]*?grid-template-columns:\s*minmax\(88px,\s*0\.48fr\)\s*minmax\(144px,\s*1fr\)\s*minmax\(152px,\s*auto\)\s*minmax\(112px,\s*auto\);/);
  assert.match(css, /\.subtitle-delivery-caption-action \.subtitle-review-fill-gap-field\s*\{[\s\S]*?grid-column:\s*auto;[\s\S]*?width:\s*auto;/);
  assert.match(css, /@media \(max-width: 620px\) \{[\s\S]*?\.subtitle-next-action-group\.subtitle-delivery-caption-action\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\);/);
});

test("subtitle insights analyze the current result and Frame AI has no nested tabs", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const reviewPanelIndex = html.indexOf('data-subtitle-stage-panel="review"');
  const reviewPanel = html.slice(reviewPanelIndex, html.indexOf('id="ttsDetail"', reviewPanelIndex));
  const framePanelIndex = html.indexOf('id="frameAiImagePanel"');
  const framePanel = html.slice(framePanelIndex, html.indexOf('id="utilityDetail"', framePanelIndex));
  const subtitleAnalyzeMatch = js.match(/async function analyzeCurrentSubtitleInsights\(\) \{([\s\S]*?)\n  function renderSubtitleInsightResult/);
  const freshSubtitleMatch = js.match(/async function refreshActiveSubtitleResultForAnalysis\(actionLabel\) \{([\s\S]*?)\n  function subtitleInsightEntries/);

  assert.match(reviewPanel, /data-subtitle-subtab="insights"[\s\S]*?>제목\/설명</);
  assert.match(reviewPanel, /data-subtitle-panel="insights"/);
  assert.match(reviewPanel, /id="analyzeSubtitleInsightsButton"/);
  assert.doesNotMatch(reviewPanel, /id="refreshSubtitleInsightsButton"/);
  assert.match(reviewPanel, /id="subtitleInsightTitleList"/);
  assert.match(reviewPanel, /id="subtitleInsightDescription"/);
  assert.match(reviewPanel, /id="subtitleInsightKeywordList"/);
  assert.match(js, /"subtitleInsightStatus"/);
  assert.match(js, /subtitleInsight:\s*null/);
  assert.ok(freshSubtitleMatch, "fresh active caption helper is missing");
  assert.match(freshSubtitleMatch[1], /ensureFreshSubtitleTargetsForAction\(actionLabel \|\| "자막 분석"\)/);
  assert.match(freshSubtitleMatch[1], /hostJsonCall\("readSequenceCaptions",\s*\{[\s\S]*target:\s*target \|\| \{\}/);
  assert.match(freshSubtitleMatch[1], /fallbackSubtitleResultForAnalysis/);
  assert.ok(subtitleAnalyzeMatch, "subtitle insight analysis flow is missing");
  assert.match(subtitleAnalyzeMatch[1], /result = state\.subtitleResult/);
  assert.doesNotMatch(subtitleAnalyzeMatch[1], /refreshActiveSubtitleResultForAnalysis/);
  assert.match(subtitleAnalyzeMatch[1], /subtitleCodexModel\.buildSubtitleInsightPrompt/);
  assert.match(subtitleAnalyzeMatch[1], /runSubtitleCodexTask/);
  assert.match(subtitleAnalyzeMatch[1], /subtitleCodexModel\.validateSubtitleInsightAnalysis/);

  assert.match(framePanel, /class="frame-ai-content"/);
  assert.doesNotMatch(framePanel, /frame-ai-subtabs|data-frame-ai-subtab|data-frame-ai-panel/);
  assert.doesNotMatch(framePanel, /id="frameAiThumbnailPanel"|>썸네일</);
  assert.doesNotMatch(js, /activeFrameAiSubtab|function wireFrameAiSubtabs|function setFrameAiSubtab/);
  assert.match(css, /\.subtitle-insight-panel/);
  assert.match(css, /\.frame-ai-content/);
  assert.doesNotMatch(css, /\.frame-ai-subtabs|\.frame-ai-subtab|\.frame-ai-thumbnail-panel/);
});

test("subtitle insights fall back to the current subtitle result when Premiere caption APIs are unavailable", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const freshSubtitleMatch = js.match(/async function refreshActiveSubtitleResultForAnalysis\(actionLabel\) \{([\s\S]*?)\n  function subtitleInsightEntries/);

  assert.ok(freshSubtitleMatch, "fresh active caption helper is missing");
  assert.match(js, /function fallbackSubtitleResultForAnalysis\(context,\s*reason\)/);
  assert.match(js, /function currentSubtitleResultForAnalysis\(context\)/);
  assert.match(freshSubtitleMatch[1], /data\.supported === false[\s\S]*fallbackSubtitleResultForAnalysis\(context/);
  assert.match(freshSubtitleMatch[1], /!\(data\.captions && data\.captions\.length\)[\s\S]*fallbackSubtitleResultForAnalysis\(context/);
  assert.match(js, /currentSubtitleResultCaptionCount\(\)/);
  assert.match(js, /subtitleTargetMatchesCurrentSequence\(result\.target,\s*context\)/);
});

test("subtitle insight panel exposes platform-ready social copy sections", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const reviewPanelIndex = html.indexOf('data-subtitle-stage-panel="review"');
  const reviewPanel = html.slice(reviewPanelIndex, html.indexOf('id="ttsDetail"', reviewPanelIndex));
  const renderMatch = js.match(/function renderSubtitleInsightResult\(\) \{([\s\S]*?)\n  function setSubtitleInsightStatus/);

  assert.match(reviewPanel, /id="subtitleInsightCommonMessage"/);
  assert.match(reviewPanel, /id="subtitleInsightPlatformTabs"/);
  assert.match(reviewPanel, /data-subtitle-insight-platform="all"/);
  assert.match(reviewPanel, /data-subtitle-insight-platform="youtube"/);
  assert.match(reviewPanel, /data-subtitle-insight-platform="shorts"/);
  assert.match(reviewPanel, /data-subtitle-insight-platform="instagram"/);
  assert.match(reviewPanel, /data-subtitle-insight-platform="tiktok"/);
  assert.match(reviewPanel, /id="subtitleInsightPlatformOutput"/);
  assert.match(js, /activeSubtitleInsightPlatform:\s*"all"/);
  assert.match(js, /function wireSubtitleInsightPlatformTabs/);
  assert.match(js, /function setSubtitleInsightPlatform/);
  assert.match(js, /function renderSubtitleInsightPlatformOutput/);
  assert.match(js, /function formatSubtitleInsightPlatformCopy/);
  assert.match(js, /function subtitleInsightHasTitles/);
  assert.match(js, /function formatSubtitleInsightTitlesCopy/);
  assert.match(js, /data-copy-subtitle-platform/);
  assert.ok(renderMatch, "subtitle insight renderer is missing");
  assert.match(renderMatch[1], /titleCandidatesByIntent/);
  assert.match(renderMatch[1], /platformOutputs/);
  assert.match(css, /\.subtitle-insight-platform-tabs/);
  assert.match(css, /\.subtitle-insight-platform-card/);
  assert.match(css, /\.subtitle-insight-copy-block/);
});

test("subtitle result workbench keeps preview and actions compact and responsive", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const workbenchRule = css.match(/\.subtitle-workbench\s*\{([\s\S]*?)\}/);
  const resultRule = css.match(/\.subtitle-current-result\s*\{([\s\S]*?)\}/);
  const nextActionsRule = css.match(/\.subtitle-next-actions\s*\{\s*display:\s*grid;([\s\S]*?)\}/);
  const actionPanelRule = css.match(/\.subtitle-actions-panel\s*\{([\s\S]*?)\}/);
  const panelRule = css.match(/#subtitlePreviewPanel\s*\{([\s\S]*?)\}/);
  const previewRule = [...css.matchAll(/\.subtitle-preview\s*\{([\s\S]*?)\}/g)]
    .find((match) => /overflow-y:\s*auto;/.test(match[1]));

  assert.ok(workbenchRule, "subtitle workbench CSS rule is missing");
  assert.ok(resultRule, "subtitle current result CSS rule is missing");
  assert.ok(nextActionsRule, "subtitle next actions CSS rule is missing");
  assert.ok(actionPanelRule, "subtitle action rail CSS rule is missing");
  assert.ok(panelRule, "subtitle preview subpanel CSS rule is missing");
  assert.ok(previewRule, "subtitle preview CSS rule is missing");
  assert.match(workbenchRule[1], /grid-template-columns:\s*minmax\(0,\s*1fr\);/);
  assert.match(workbenchRule[1], /justify-content:\s*stretch;/);
  assert.match(workbenchRule[1], /align-items:\s*stretch;/);
  assert.match(workbenchRule[1], /max-height:\s*none;/);
  assert.match(workbenchRule[1], /overflow:\s*visible;/);
  assert.match(resultRule[1], /grid-template-columns:\s*minmax\(0,\s*1fr\);/);
  assert.match(resultRule[1], /grid-template-rows:\s*repeat\(5,\s*auto\);/);
  assert.match(resultRule[1], /align-content:\s*start;/);
  assert.match(resultRule[1], /min-height:\s*0;/);
  assert.match(resultRule[1], /max-height:\s*none;/);
  assert.match(resultRule[1], /overflow:\s*hidden;/);
  assert.match(nextActionsRule[1], /max-height:\s*none;/);
  assert.match(nextActionsRule[1], /overflow-y:\s*visible;/);
  assert.match(actionPanelRule[1], /grid-column:\s*1\s*\/\s*-1;/);
  assert.match(actionPanelRule[1], /grid-row:\s*5;/);
  assert.match(panelRule[1], /grid-row:\s*4;/);
  assert.match(panelRule[1], /grid-template-rows:\s*none;/);
  assert.match(panelRule[1], /min-height:\s*0;/);
  assert.match(panelRule[1], /overflow:\s*hidden;/);
  assert.match(previewRule[1], /height:\s*var\(--subtitle-preview-height\);/);
  assert.match(previewRule[1], /min-height:\s*0;/);
  assert.match(previewRule[1], /max-height:\s*none;/);
  assert.match(previewRule[1], /overflow-y:\s*auto;/);
  assert.match(css, /@media \(max-width: 1180px\)[\s\S]*\.subtitle-current-result\s*\{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\);[\s\S]*\.subtitle-actions-panel\s*\{[\s\S]*grid-row:\s*5;/);
  assert.match(css, /\.subtitle-refine-command-row\s*\{[\s\S]*?grid-template-columns:\s*minmax\(148px,\s*1fr\)\s+minmax\(148px,\s*1fr\)\s+minmax\(76px,\s*auto\)\s+minmax\(76px,\s*auto\)\s+minmax\(104px,\s*auto\);/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*\.subtitle-current-result\s*\{[\s\S]*max-height:\s*none;/);
  assert.match(css, /@media \(max-width: 980px\)[\s\S]*\.subtitle-next-action-grid\s*\{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\);/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*\.subtitle-preview\s*\{[\s\S]*height:\s*var\(--subtitle-preview-height\);[\s\S]*min-height:\s*0;/);
  assert.match(css, /@media \(max-width: 760px\)\s*\{\s*\.subtitle-workbench,\s*\.subtitle-sequence-link,[\s\S]*?grid-template-columns:\s*1fr;/);
});

test("subtitle correction and translation keep original, corrected, and translated states separated", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const applyMatch = js.match(/function applySubtitleCodexVariant\(kind, entries, meta\) \{([\s\S]*?)\n  async function correctCurrentSubtitleWithCodex/);
  const switchMatch = js.match(/function applySubtitleVariantToCurrentResult\(kind\) \{([\s\S]*?)\n  function applySubtitleCodexVariant/);
  const correctionMatch = js.match(/async function correctCurrentSubtitleWithCodex\(\) \{([\s\S]*?)\n  async function translateCurrentSubtitleWithCodex/);
  const translationMatch = js.match(/async function translateCurrentSubtitleWithCodex\(\) \{([\s\S]*?)\n  function subtitleEntriesForSelectedImportVariant/);

  assert.ok(applyMatch, "applySubtitleCodexVariant is missing");
  assert.ok(switchMatch, "applySubtitleVariantToCurrentResult is missing");
  assert.ok(correctionMatch, "correctCurrentSubtitleWithCodex is missing");
  assert.ok(translationMatch, "translateCurrentSubtitleWithCodex is missing");
  assert.match(js, /subtitleCaptionVariant:\s*"processed"/);
  assert.match(js, /subtitlePreviewVariant:\s*"processed"/);
  assert.match(applyMatch[1], /result\.subtitleVariants/);
  assert.match(applyMatch[1], /\[kind\]/);
  assert.match(applyMatch[1], /state\.subtitlePreviewVariant\s*=\s*kind/);
  assert.doesNotMatch(switchMatch[1], /result\.processedEntries\s*=/);
  assert.doesNotMatch(switchMatch[1], /result\.processedSrt\s*=/);
  assert.match(correctionMatch[1], /buildSubtitleCorrectionPrompt/);
  assert.match(correctionMatch[1], /validateSubtitleCodexOutput/);
  assert.match(correctionMatch[1], /applySubtitleCodexVariant\("corrected"/);
  assert.match(correctionMatch[1], /buildSubtitleCorrectionDiff\(entries,\s*validation\.entries/);
  assert.match(correctionMatch[1], /showSubtitleCorrectionDiffModal\(\)/);
  assert.match(translationMatch[1], /buildSubtitleTranslationPrompt/);
  assert.match(translationMatch[1], /validateSubtitleCodexOutput/);
  assert.match(translationMatch[1], /applySubtitleCodexVariant\("translated"/);
  assert.doesNotMatch(translationMatch[1], /state\.subtitleCaptionVariant\s*=\s*"translated"/);
});

test("subtitle preview exposes version tabs and correction diff modal controls", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  assert.match(html, /id="subtitlePreviewVariantTabs"/);
  assert.match(html, /data-subtitle-preview-variant="processed"[\s\S]*?>원본</);
  assert.match(html, /data-subtitle-preview-variant="corrected"[\s\S]*?>보정본</);
  assert.match(html, /data-subtitle-preview-variant="translated"[\s\S]*?>번역본</);
  assert.match(html, /data-subtitle-preview-variant="bilingual"[\s\S]*?>이중 언어</);
  assert.match(html, /id="showSubtitleCorrectionDiffButton"/);
  assert.match(js, /"subtitlePreviewVariantTabs"/);
  assert.match(js, /"showSubtitleCorrectionDiffButton"/);
  assert.match(js, /on\(els\.subtitlePreviewVariantTabs,\s*"click",\s*handleSubtitlePreviewVariantTabClick\)/);
  assert.match(js, /on\(els\.showSubtitleCorrectionDiffButton,\s*"click",\s*showSubtitleCorrectionDiffModal\)/);
  assert.match(js, /function buildSubtitleCorrectionDiff\(sourceEntries,\s*correctedEntries/);
  assert.match(js, /function showSubtitleCorrectionDiffModal\(/);
  assert.doesNotMatch(js, /function selectSubtitlePreviewVariant\(kind\) \{[\s\S]*?state\.subtitleCaptionMode\s*=\s*"translated"[\s\S]*?\n  function subtitleLanguageMeta/);
  assert.match(js, /function selectSubtitlePreviewVariant\(kind\) \{[\s\S]*state\.subtitlePreviewDisplayMode\s*=\s*"bilingual"/);
  assert.match(js, /function selectSubtitlePreviewVariant\(kind\) \{[\s\S]*state\.subtitleCaptionVariant\s*=\s*id/);
  assert.match(js, /function bilingualSubtitlePreviewEntries\(result\)/);
  assert.match(js, /mainEntries\[i\]\.text \+ "\\n" \+ translatedEntries\[i\]\.text/);
  assert.match(js, /className = "subtitle-preview-main-line"/);
  assert.match(js, /className = "subtitle-preview-translated-line"/);
  assert.match(css, /\.subtitle-preview-tabs/);
  assert.match(css, /\.subtitle-preview-text\.is-bilingual/);
  assert.match(css, /\.subtitle-preview-translated-line/);
  assert.match(css, /\.subtitle-correction-diff-overlay/);
  assert.match(css, /\.subtitle-correction-diff-row/);
});

test("subtitle status details live in the status modal instead of the persistent sequence controller", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const controller = extractElementById(html, "subtitleRefreshGate");
  const modal = extractElementById(html, "subtitleStatusModal");

  assert.ok(controller, "subtitle sequence controller is missing");
  assert.ok(modal, "subtitle status modal is missing");
  assert.match(controller, /class="[^"]*subtitle-sequence-controller[^"]*"/);
  assert.match(controller, /id="subtitleSequenceSelect"/);
  assert.match(controller, /id="refreshSubtitleSequencesButton"/);
  assert.doesNotMatch(controller, /subtitleActiveTimelineName|subtitleSequenceSyncStatus|subtitleRefreshGateTitle|subtitleRefreshGateMessage/);
  assert.match(html, /id="refreshSubtitleStatusButton"[^>]*aria-haspopup="dialog"[^>]*aria-controls="subtitleStatusModal"/);
  assert.match(modal, /id="subtitleActiveTimelineName"/);
  assert.match(modal, /id="subtitleSelectedSequenceSummary"/);
  assert.match(modal, /id="subtitleStatusWhisperx"/);
  assert.match(modal, /id="subtitleStatusGpu"/);
  assert.match(modal, /id="subtitleStatusCodex"/);
  assert.match(modal, /id="subtitleStatusResult"/);
  assert.match(js, /on\(els\.refreshSubtitleStatusButton,\s*"click",\s*openSubtitleStatusModal\)/);
  assert.match(js, /function renderSubtitleStatusModal\(\)/);
  assert.match(js, /els\.subtitleStatusWhisperx\.textContent = text/);
  assert.doesNotMatch(html, /id="subtitleEngineStatus"|id="subtitleGpuNotice"|class="subtitle-engine-strip"/);
  assert.match(js, /function refreshSubtitleModalStatus\(\)/);
  assert.match(js, /function closeSubtitleStatusModal\(\)/);
  assert.match(css, /\.subtitle-status-modal-overlay/);
  assert.match(css, /\.subtitle-status-grid/);
});

test("subtitle history persists Codex variants and correction diff metadata", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const saveMatch = js.match(/function saveSubtitleHistoryRecord\(record\) \{([\s\S]*?)\n  function loadSubtitleHistoryRecords/);
  const normalizeMatch = js.match(/function normalizeSubtitleHistoryRecord\(record, context, recordPath\) \{([\s\S]*?)\n  function createSubtitleHistoryRecord/);
  const backupMatch = js.match(/function subtitleBackupPayload\(result\) \{([\s\S]*?)\n  function writeSubtitleBackupFile/);

  assert.ok(saveMatch, "saveSubtitleHistoryRecord is missing");
  assert.ok(normalizeMatch, "normalizeSubtitleHistoryRecord is missing");
  assert.ok(backupMatch, "subtitleBackupPayload is missing");
  assert.match(saveMatch[1], /writeSubtitleHistoryVariantFiles\(record\)/);
  assert.match(js, /function writeSubtitleHistoryVariantFiles\(record\)/);
  assert.match(js, /"corrected\.srt"/);
  assert.match(js, /"translated\.srt"/);
  assert.match(js, /"correction-diff\.json"/);
  assert.match(normalizeMatch[1], /normalizeSubtitleHistoryVariants\(record,\s*files/);
  assert.match(normalizeMatch[1], /readSubtitleCorrectionDiff\(files\.correctionDiffPath/);
  assert.match(backupMatch[1], /subtitleCorrectionDiff:\s*result\.subtitleCorrectionDiff/);
  assert.match(backupMatch[1], /subtitleCorrectionLanguage:\s*state\.subtitleCorrectionLanguage \|\| "ko"/);
  assert.match(normalizeMatch[1], /subtitleCorrectionLanguage:\s*subtitleCodexModel\.normalizeCorrectionLanguage/);
  assert.match(js, /persistCurrentSubtitleHistoryRecord\(\)/);
});

test("subtitle import payload supports Korean, translated, bilingual, and split-track modes", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const entriesMatch = js.match(/function subtitleEntriesForSelectedImportVariant\(result\) \{([\s\S]*?)\n  function captionEntriesForImport/);
  const captionMatch = js.match(/function captionEntriesForImport\(result\) \{([\s\S]*?)\n  function bilingualCaptionEntriesForImport/);
  const bilingualMatch = js.match(/function bilingualCaptionEntriesForImport\(result\) \{([\s\S]*?)\n  function captionActionsForImport/);
  const actionsMatch = js.match(/function captionActionsForImport\(result\) \{([\s\S]*?)\n  function subtitleCaptionTrackName/);
  const createMatch = js.match(/async function createCaptionTrackFromSubtitleResult\(result\) \{([\s\S]*?)\n  async function importGeneratedSubtitle/);

  assert.match(html, /id="subtitleCaptionModeInput"/);
  assert.match(html, /value="korean"[\s\S]*?>메인 언어만</);
  assert.match(html, /value="translated"[\s\S]*?>번역 언어만</);
  assert.match(html, /value="bilingual"[\s\S]*?>이중 언어 2줄</);
  assert.doesNotMatch(html, /value="separate"|언어별 트랙 분리/);
  assert.match(js, /subtitleCaptionMode:\s*"korean"/);
  assert.match(js, /function normalizeSubtitleCaptionMode\(value\)/);
  assert.ok(entriesMatch, "subtitleEntriesForSelectedImportVariant is missing");
  assert.ok(captionMatch, "captionEntriesForImport is missing");
  assert.ok(bilingualMatch, "bilingualCaptionEntriesForImport is missing");
  assert.ok(actionsMatch, "captionActionsForImport is missing");
  assert.ok(createMatch, "createCaptionTrackFromSubtitleResult is missing");
  assert.match(entriesMatch[1], /state\.subtitlePreviewVariant/);
  assert.match(entriesMatch[1], /subtitleEntriesForVariant\(result,\s*previewVariant\)/);
  assert.doesNotMatch(entriesMatch[1], /subtitlePreferredKoreanVariant\(result\)/);
  assert.match(js, /function subtitlePreferredKoreanVariant\(result\) \{[\s\S]*state\.subtitleCaptionVariant/);
  assert.match(captionMatch[1], /subtitleEntriesForVariant\(result,\s*subtitlePreferredKoreanVariant\(result\)\)/);
  assert.doesNotMatch(captionMatch[1], /subtitleEntriesForSelectedImportVariant\(result\)/);
  assert.match(bilingualMatch[1], /korean\[i\]\.text \+ "\\n" \+ translated\[i\]\.text/);
  assert.match(actionsMatch[1], /state\.subtitleCaptionMode/);
  assert.match(actionsMatch[1], /mode === "translated"/);
  assert.match(actionsMatch[1], /mode === "bilingual"/);
  assert.doesNotMatch(actionsMatch[1], /mode === "separate"/);
  assert.match(actionsMatch[1], /throw new Error\("번역본 자막이 없습니다/);
  assert.match(createMatch[1], /actions:\s*captionActionsForImport\(result\)/);
});

test("translated preview keeps quick caption apply bilingual and preserves the original", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const applyMatch = js.match(/function applySubtitleCodexVariant\(kind, entries, meta\) \{([\s\S]*?)\n  async function correctCurrentSubtitleWithCodex/);
  const selectMatch = js.match(/function selectSubtitlePreviewVariant\(kind\) \{([\s\S]*?)\n  function subtitleLanguageMeta/);
  const syncMatch = js.match(/function syncSubtitlePreviewForCaptionImport\(result\) \{([\s\S]*?)\n  function subtitleEntriesForSelectedImportVariant/);
  const captionMatch = js.match(/function captionEntriesForImport\(result\) \{([\s\S]*?)\n  function bilingualCaptionEntriesForImport/);

  assert.ok(applyMatch, "applySubtitleCodexVariant is missing");
  assert.ok(selectMatch, "selectSubtitlePreviewVariant is missing");
  assert.ok(syncMatch, "syncSubtitlePreviewForCaptionImport is missing");
  assert.ok(captionMatch, "captionEntriesForImport is missing");
  assert.match(applyMatch[1], /kind === "translated"[\s\S]*state\.subtitleCaptionMode = "bilingual"/);
  assert.match(applyMatch[1], /kind === "translated"[\s\S]*state\.subtitlePreviewDisplayMode = "bilingual"/);
  assert.doesNotMatch(applyMatch[1], /state\.subtitleCaptionMode = "translated"/);
  assert.doesNotMatch(selectMatch[1], /state\.subtitleCaptionMode = "translated"/);
  assert.doesNotMatch(syncMatch[1], /state\.subtitleCaptionMode = "translated"/);
  assert.match(syncMatch[1], /state\.subtitlePreviewDisplayMode !== "bilingual"[\s\S]*applySubtitleVariantToCurrentResult\(previewVariant\)/);
  assert.match(captionMatch[1], /subtitleEntriesForVariant\(result,\s*subtitlePreferredKoreanVariant\(result\)\)/);
});

test("chat and bridge CSS is removed from the feature-only panel", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const forbidden = [
    /\.status-line\b/,
    /\.history-select\b/,
    /\.workspace-tabs\b/,
    /\.workspace-tab\b/,
    /\.chat-view\b/,
    /\.provider-strip\b/,
    /\.provider-tab\b/,
    /\.messages\b/,
    /\.welcome\b/,
    /\.composer\b/,
    /\.mode-toggle\b/,
    /\.mode-button\b/,
    /\.send-button\b/,
    /\.status-view\b/,
    /\.status-board\b/,
    /\.status-card\b/,
    /\.status-action\b/
  ];

  for (const pattern of forbidden) {
    assert.doesNotMatch(css, pattern, `${pattern} should be removed`);
  }
});

test("library tab keeps the catalog command bar without a bottom detail panel", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const layoutRule = css.match(/(?:^|\n)\.asset-library-layout\s*\{([\s\S]*?)\}/);
  const catalogMainRule = css.match(/\.library-catalog-view \.library-main-panel,\s*\n\.library-catalog-view\.library-preview-stack \.library-main-panel\s*\{([\s\S]*?)\}/);

  assert.match(html, /class="library-toolbar-primary"/);
  assert.match(html, /class="library-toolbar-controls"/);
  assert.doesNotMatch(html, /id="toggleLibraryPreviewLayoutButton"|>좌우 보기<|>상하 보기</);
  assert.doesNotMatch(html, /id="libraryPreviewTitle"|id="libraryPreviewMeta"|id="libraryAssetInspector"|library-preview-panel/);
  assert.ok(layoutRule, "library layout rule is missing");
  assert.match(layoutRule[1], /grid-template-columns:\s*var\(--library-sidebar-w,\s*204px\)\s+6px\s+minmax\(0,\s*1fr\);/);
  assert.ok(catalogMainRule, "catalog main panel rule is missing");
  assert.match(catalogMainRule[1], /grid-template-rows:\s*auto auto minmax\(0,\s*1fr\);/);
  assert.match(catalogMainRule[1], /grid-template-areas:[\s\S]*?"meta"[\s\S]*?"toolbar"[\s\S]*?"grid";/);
  assert.doesNotMatch(catalogMainRule[1], /"preview"/);
  assert.doesNotMatch(js, /"toggleLibraryPreviewLayoutButton"/);
  assert.doesNotMatch(js, /function toggleLibraryPreviewLayout\(\)/);
});

test("library status shares the path row and command buttons never wrap", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const toolbarStart = html.indexOf('<div class="library-toolbar">');
  const metaStart = html.indexOf('<div class="library-meta-row">', toolbarStart);
  const statusStart = html.indexOf('id="libraryStatus"', toolbarStart);
  const gridStart = html.indexOf('<div class="library-grid-region">', metaStart);
  const metaRule = css.match(/\.library-catalog-view \.library-meta-row\s*\{([\s\S]*?)\}/);
  const buttonRule = css.match(/\.library-catalog-view \.library-toolbar-primary > button\s*\{([\s\S]*?)\}/);

  assert.ok(toolbarStart >= 0 && metaStart > toolbarStart, "library toolbar or metadata row is missing");
  assert.ok(statusStart > metaStart && statusStart < gridStart, "library status should sit in the metadata row");
  assert.ok(metaRule, "catalog metadata row rule is missing");
  assert.match(metaRule[1], /grid-template-columns:\s*auto minmax\(0,\s*0\.85fr\) minmax\(180px,\s*1\.15fr\);/);
  assert.ok(buttonRule, "library command button wrapping rule is missing");
  assert.match(buttonRule[1], /white-space:\s*nowrap;/);
  assert.match(css, /@media \(max-width:\s*620px\)[\s\S]*?\.library-catalog-view \.library-command-status\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*-1;/);
});

test("library selection stays in the catalog without opening a short-viewport detail area", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const selectionFn = js.match(/function selectLibraryAsset\(asset\) \{([\s\S]*?)\n  function assetStillVisible/);

  assert.doesNotMatch(html, /toggleLibraryInfoButton|libraryAssetInspector|libraryPreviewResizer/);
  assert.ok(selectionFn, "library selection function is missing");
  assert.match(selectionFn[1], /updateLibraryAssetSelection\(\)/);
  assert.doesNotMatch(selectionFn[1], /renderLibraryPreview\(\)/);
  assert.match(css, /@media \(max-width:\s*620px\)[\s\S]*?\.library-catalog-view \.asset-grid/);
});

test("library selection stays in the catalog without restoring the removed project import toolbar action", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const selectionFn = js.match(/function selectLibraryAsset\(asset\) \{([\s\S]*?)\n  function assetStillVisible/);
  const favoritesFn = js.match(/function toggleLibraryFavoritesView\(\) \{([\s\S]*?)\n  function libraryAssetCardMetaText/);

  assert.match(html, /class="library-toolbar-primary"[\s\S]*?id="toggleLibraryFavoritesButton"[^>]*aria-pressed="false"[^>]*>즐겨찾기 보기<\/button>/);
  assert.doesNotMatch(html, /id="importLibraryAssetButton"/);
  assert.match(js, /"toggleLibraryFavoritesButton"/);
  assert.match(js, /on\(els\.toggleLibraryFavoritesButton,\s*"click",\s*toggleLibraryFavoritesView\)/);
  assert.match(html, /id="libraryStatus"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.doesNotMatch(html, /library-preview-panel|libraryAssetInspector/);
  assert.ok(selectionFn, "library selection function is missing");
  assert.match(selectionFn[1], /setLibraryActionAvailability\(!!asset\)/);
  assert.ok(favoritesFn, "favorite view toggle is missing");
  assert.match(favoritesFn[1], /state\.libraryFavoritesOnly\s*=\s*!state\.libraryFavoritesOnly/);
  assert.match(favoritesFn[1], /renderLibraryExtensionFilter\(\)/);
  assert.match(favoritesFn[1], /renderLibraryAssets\(\)/);
  assert.match(js, /toggleLibraryFavoritesButton\.setAttribute\("aria-pressed", state\.libraryFavoritesOnly \? "true" : "false"\)/);
});

test("library toolbar pins the current folder as a reusable source folder", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const toolbarControls = html.match(/<div class="library-toolbar-controls">([\s\S]*?)<\/div>\s*<\/div>/);
  const pinTargetFn = js.match(/function currentLibrarySourcePinTarget\(\) \{([\s\S]*?)\n  function refreshLibraryPathPinButton/);
  const pinFn = js.match(/async function pinCurrentLibraryPathAsSourceFolder\(\) \{([\s\S]*?)\n  function /);
  const addFolderFn = js.match(/function addLibraryFolder\(folderPath, name\) \{([\s\S]*?)\n  function removeActiveLibraryFolder/);
  const pathControlsFn = js.match(/function renderLibraryPathControls\(\) \{([\s\S]*?)\n  function libraryExtension/);

  assert.ok(toolbarControls, "library toolbar controls are missing");
  assert.doesNotMatch(toolbarControls[1], /id="toggleLibraryPreviewLayoutButton"|>좌우 보기<|>상하 보기</);
  assert.match(toolbarControls[1], /id="pinLibraryCurrentPathButton"[\s\S]*?>현재 폴더 등록<\/button>/);
  assert.doesNotMatch(toolbarControls[1], />소스 고정<\/button>/);
  assert.match(css, /\.library-source-pin-button/);
  assert.match(js, /"pinLibraryCurrentPathButton"/);
  assert.match(js, /on\(els\.pinLibraryCurrentPathButton,\s*"click",\s*pinCurrentLibraryPathAsSourceFolder\)/);
  assert.match(js, /function currentLibrarySourcePinTarget\(\)/);
  assert.ok(pinTargetFn, "current folder pin target resolver is missing");
  assert.match(pinTargetFn[0], /pathInsideLibraryRoot\(current, root\)/);
  assert.match(pinTargetFn[0], /findLibraryFolder\(current\)/);
  assert.doesNotMatch(pinTargetFn[0], /current\s*===\s*root/);
  assert.ok(pinFn, "pin current folder action is missing");
  assert.match(pinFn[0], /currentLibrarySourcePinTarget\(\)/);
  assert.match(pinFn[0], /findLibraryFolder\(target\)/);
  assert.match(pinFn[0], /addLibraryFolder\(target,\s*libraryBaseName\(target\)\)/);
  assert.match(pinFn[0], /await refreshLibraryAssets\(\)/);
  assert.ok(addFolderFn, "library source folder connection action is missing");
  assert.match(addFolderFn[0], /state\.librarySourceTab = "folders"/);
  assert.ok(pathControlsFn, "library path controls renderer is missing");
  assert.match(pathControlsFn[0], /refreshLibraryPathPinButton\(\)/);
});

test("library sidebar omits favorites and project organize controls", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

  assert.doesNotMatch(html, /library-organize-panel|libraryOrganizeModeInput|libraryOrganizeRootInput|organizeProjectLibraryButton/);
  assert.doesNotMatch(css, /library-organize-panel|library-organize-controls/);
  assert.doesNotMatch(js, /"libraryOrganizeModeInput"|"libraryOrganizeRootInput"|"organizeProjectLibraryButton"/);
  assert.doesNotMatch(js, /on\(els\.organizeProjectLibraryButton,\s*"click",\s*organizeProjectLibrary\)/);
  assert.doesNotMatch(html, /library-favorites-panel|libraryFavoriteSummary|libraryFavoriteGroupInput|addLibraryFavoriteGroupButton|removeLibraryFavoriteGroupButton|libraryFavoritesOnlyButton|전체 자산 보기/);
  assert.doesNotMatch(css, /library-favorites-panel|library-favorite-controls|library-favorites-toggle/);
  assert.doesNotMatch(js, /"libraryFavoriteSummary"|"libraryFavoriteGroupInput"|"addLibraryFavoriteGroupButton"|"removeLibraryFavoriteGroupButton"|"libraryFavoritesOnlyButton"/);
  assert.doesNotMatch(js, /function (?:changeLibraryFavoriteGroup|addLibraryFavoriteGroup|removeLibraryFavoriteGroup|toggleLibraryFavoritesOnly|renderLibraryFavoriteControls)\(/);
});

test("library source sidebar switches between source folders and filesystem drives", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const driveDetectFn = js.match(/function detectLibraryDrives\(\) \{([\s\S]*?)\n  function refreshLibraryDrives/);
  const driveActivateFn = js.match(/function setActiveLibraryDrive\(folderPath\) \{([\s\S]*?)\n  function currentLibrarySourcePinTarget/);
  const driveRenderFn = js.match(/function renderLibraryDrives\(\) \{([\s\S]*?)\n  function makeLibraryFolderHandler/);
  const sourceTabFn = js.match(/function setLibrarySourceTab\(tab, focusTab\) \{([\s\S]*?)\n  function renderLibrarySourceTabs/);
  const sourceTabRenderFn = js.match(/function renderLibrarySourceTabs\(\) \{([\s\S]*?)\n  function handleLibrarySourceTabKeydown/);
  const normalizeFn = js.match(/function normalizePath\(value\) \{([\s\S]*?)\n  function dataRoot/);

  assert.match(html, /class="library-source-tab-strip"[^>]*role="tablist"/);
  assert.match(html, /id="libraryFoldersTabButton"[^>]*role="tab"[^>]*aria-selected="true"[^>]*aria-controls="libraryFoldersTabPanel"/);
  assert.match(html, /id="libraryDrivesTabButton"[^>]*role="tab"[^>]*aria-selected="false"[^>]*aria-controls="libraryDrivesTabPanel"/);
  assert.match(html, /id="libraryFoldersTabPanel"[^>]*role="tabpanel"[^>]*aria-labelledby="libraryFoldersTabButton"/);
  assert.match(html, /id="libraryDrivesTabPanel"[^>]*role="tabpanel"[^>]*aria-labelledby="libraryDrivesTabButton"[^>]*hidden/);
  assert.match(html, /id="libraryFoldersTabPanel"[\s\S]*?id="libraryFolderPathInput"[\s\S]*?id="libraryDrivesTabPanel"[\s\S]*?id="libraryDriveList"/);
  assert.match(css, /\.library-source-tab-strip\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.library-source-tab-button\.active,[\s\S]*?\.library-source-tab-button\[aria-selected="true"\]\s*\{[\s\S]*?border-color:\s*var\(--accent\)/);
  assert.match(css, /\.library-source-tab-button:focus-visible\s*\{[\s\S]*?outline:\s*2px solid var\(--cyan\)/);
  assert.match(css, /\.library-source-tab-panel\[hidden\]\s*\{[\s\S]*?display:\s*none/);
  assert.match(css, /\.library-drives-tab-panel\s*\{[\s\S]*?grid-template-areas:\s*"folders"/);
  assert.match(css, /\.library-folder-list,\s*\n\.library-drive-list\s*\{/);
  assert.match(js, /"libraryDriveList"[\s\S]*?"libraryDriveSummary"[\s\S]*?"libraryFoldersTabButton"[\s\S]*?"libraryDrivesTabPanel"/);
  assert.match(js, /on\(els\.libraryFoldersTabButton,\s*"click",[\s\S]*?setLibrarySourceTab\("folders"\)/);
  assert.match(js, /on\(els\.libraryDrivesTabButton,\s*"click",[\s\S]*?setLibrarySourceTab\("drives"\)/);
  assert.match(js, /on\(els\.libraryFoldersTabButton,\s*"keydown",\s*handleLibrarySourceTabKeydown\)/);
  assert.match(js, /on\(els\.refreshLibraryButton,\s*"click",\s*refreshLibraryCatalog\)/);
  assert.ok(sourceTabFn, "library source tab setter is missing");
  assert.match(sourceTabFn[0], /saveLibrarySessionState\(\)/);
  assert.ok(sourceTabRenderFn, "library source tab renderer is missing");
  assert.match(sourceTabRenderFn[0], /setAttribute\("aria-selected"/);
  assert.match(sourceTabRenderFn[0], /libraryFoldersTabPanel\.hidden = drivesActive/);
  assert.match(sourceTabRenderFn[0], /libraryDrivesTabPanel\.hidden = !drivesActive/);
  assert.match(js, /function handleLibrarySourceTabKeydown\(event\)[\s\S]*?"ArrowLeft"[\s\S]*?"ArrowRight"[\s\S]*?setLibrarySourceTab\(target,\s*true\)/);
  assert.ok(driveDetectFn, "filesystem drive detector is missing");
  assert.match(driveDetectFn[0], /Get-PSDrive -PSProvider FileSystem/);
  assert.match(driveDetectFn[0], /String\.fromCharCode\(i\) \+ ":\\\\"/);
  assert.ok(driveActivateFn, "drive activation handler is missing");
  assert.match(driveActivateFn[0], /state\.activeLibraryFolder = normalized/);
  assert.match(driveActivateFn[0], /state\.libraryCurrentPath = normalized/);
  assert.match(driveActivateFn[0], /state\.librarySourceTab = "drives"/);
  assert.match(driveActivateFn[0], /refreshLibraryAssets\(\)/);
  assert.doesNotMatch(driveActivateFn[0], /addLibraryFolder\(/);
  assert.ok(driveRenderFn, "drive list renderer is missing");
  assert.match(driveRenderFn[0], /library-drive-button/);
  assert.match(driveRenderFn[0], /setActiveLibraryDrive\(drivePath\)/);
  assert.ok(normalizeFn, "path normalizer is missing");
  assert.match(normalizeFn[0], /return text\.charAt\(0\)\.toUpperCase\(\) \+ ":\\\\"/);
  const normalizeSource = normalizeFn[0].slice(0, normalizeFn[0].lastIndexOf("\n  function dataRoot"));
  const normalizePath = vm.runInNewContext("(" + normalizeSource + ")", { URL });
  assert.equal(normalizePath("d:\\"), "D:\\");
  assert.equal(normalizePath("/"), "/");
});

test("library toolbar dropdown controls are not clipped in narrow panels", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const layoutRule = css.match(/(?:^|\n)\.asset-library-layout\s*\{([\s\S]*?)\}/);
  const mainRule = css.match(/(?:^|\n)\.library-main-panel\s*\{([\s\S]*?)\}/);
  const toolbarRule = css.match(/(?:^|\n)\.library-toolbar\s*\{([\s\S]*?)\}/);
  const controlsRule = css.match(/(?:^|\n)\.library-toolbar-controls\s*\{([\s\S]*?)\}/);

  assert.ok(layoutRule, "library layout rule is missing");
  assert.ok(mainRule, "library main panel rule is missing");
  assert.ok(toolbarRule, "library toolbar rule is missing");
  assert.ok(controlsRule, "library toolbar controls rule is missing");
  assert.match(layoutRule[1], /overflow:\s*visible;/);
  assert.match(mainRule[1], /overflow:\s*visible;/);
  assert.match(toolbarRule[1], /overflow:\s*visible;/);
  assert.match(toolbarRule[1], /z-index:\s*3;/);
  assert.match(controlsRule[1], /repeat\(auto-fit,\s*minmax\(92px,\s*1fr\)\)/);
  assert.doesNotMatch(controlsRule[1], /minmax\(70px,\s*0\.8fr\)/);
});

test("library preview media plays with audio enabled after user playback", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const previewFn = js.match(/function renderLibraryPreview\(\)[\s\S]*?\n  function canPreviewImage/);
  const configureFn = js.match(/function configureLibraryPreviewMedia\(media\)[\s\S]*?\n  function renderLibraryPreview/);

  assert.ok(configureFn, "library preview media audio configuration is missing");
  assert.match(configureFn[0], /media\.muted\s*=\s*false/);
  assert.match(configureFn[0], /media\.defaultMuted\s*=\s*false/);
  assert.match(configureFn[0], /media\.volume\s*=\s*1/);
  assert.match(configureFn[0], /addEventListener\("play"/);
  assert.ok(previewFn, "library preview renderer is missing");
  assert.match(previewFn[0], /configureLibraryPreviewMedia\(media\)/);
});

test("library video cards preview immediately on hover without a play control", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const cardFn = js.match(/function libraryAssetButton\(asset\)[\s\S]*?\n  function libraryCardHoverPreviewEnabled/);
  const startFn = js.match(/function startLibraryCardVideoPreview\(card,\s*thumb,\s*asset\)[\s\S]*?\n  function stopLibraryCardVideoPreview/);
  const sourceFn = js.match(/function playLibraryCardVideoSource\(card,\s*thumb,\s*asset,\s*sourcePath,\s*isProxy\)[\s\S]*?\n  function startLibraryCardVideoPreview/);
  const previewFn = js.match(/function renderLibraryPreview\(\)[\s\S]*?\n  function canPreviewImage/);
  const videoHoverHandler = cardFn && cardFn[0].match(/button\.addEventListener\("mouseenter", function \(\) \{[\s\S]*?startLibraryCardVideoPreview\(button,\s*thumb,\s*asset\);[\s\S]*?\n        \}\);/);

  assert.ok(cardFn, "library video card renderer is missing");
  assert.ok(startFn, "in-card video preview starter is missing");
  assert.ok(sourceFn, "in-card video source player is missing");
  assert.ok(previewFn, "library preview renderer is missing");
  assert.ok(videoHoverHandler, "video hover handler is missing");
  assert.doesNotMatch(cardFn[0], /asset-play|toggleLibraryCardVideoPreview/);
  assert.match(cardFn[0], /addEventListener\("mouseenter"/);
  assert.match(cardFn[0], /startLibraryCardVideoPreview\(button,\s*thumb,\s*asset\)/);
  assert.doesNotMatch(videoHoverHandler[0], /selectLibraryAsset/);
  assert.match(sourceFn[0], /document\.createElement\("video"\)/);
  assert.match(sourceFn[0], /media\.muted = true/);
  assert.match(sourceFn[0], /media\.loop = true/);
  assert.match(sourceFn[0], /media\.playsInline = true/);
  assert.match(sourceFn[0], /media\.play\(\)/);
  assert.match(previewFn[0], /카드 위에 마우스를 올리면 바로 미리보기가 재생됩니다/);
  assert.doesNotMatch(css, /\.asset-play/);
  assert.match(css, /\.asset-hover-video\s*\{/);
  assert.match(css, /\.video-previewing \.asset-hover-video\s*\{[\s\S]*?opacity:\s*1;/);
  assert.match(css, /\.asset-video-progress > span\s*\{[\s\S]*?transform:\s*scaleX\(0\)/);
});

test("library MOV hover previews transcode an H264 proxy when Chromium cannot decode the source", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const sourceFn = js.match(/function playLibraryCardVideoSource\(card,\s*thumb,\s*asset,\s*sourcePath,\s*isProxy\)[\s\S]*?\n  function startLibraryCardVideoPreview/);

  assert.ok(sourceFn, "library video source player is missing");
  assert.match(js, /LIBRARY_VIDEO_PROXY_DIR_NAME\s*=\s*"library-proxies\/video"/);
  assert.match(js, /function ensureLibraryVideoPreviewProxy\(asset\)/);
  assert.match(js, /findFfmpegBinary\(\)/);
  assert.match(js, /"-c:v",\s*"libx264"/);
  assert.match(js, /"-pix_fmt",\s*"yuv420p"/);
  assert.match(js, /"-movflags",\s*"\+faststart"/);
  assert.match(sourceFn[0], /asset\.ext !== "mov"[\s\S]*?ensureLibraryVideoPreviewProxy\(asset\)/);
  assert.match(js, /function captureLibraryVideoThumbnail\(asset\)[\s\S]*?captureVideoThumbnail\(asset\)[\s\S]*?asset\.ext !== "mov"[\s\S]*?ensureLibraryVideoPreviewProxy\(asset\)[\s\S]*?captureVideoThumbnail\(\{\s*path:\s*proxyPath\s*\}\)/);
  assert.match(js, /generateVideoThumbQueue[\s\S]*?captureLibraryVideoThumbnail\(asset\)/);
});

test("library files without previews use extension-specific document icons", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const visualFn = js.match(/function libraryFileVisual\(asset\)[\s\S]*?\n  function createLibraryFileVisual/);
  const cardFn = js.match(/function libraryAssetButton\(asset\)[\s\S]*?\n  function libraryCardHoverPreviewEnabled/);

  assert.ok(visualFn, "library file visual mapping is missing");
  assert.ok(cardFn, "library asset card renderer is missing");
  ["prproj", "aep", "mogrt", "ffx", "psd", "ai", "svg", "srt", "c4d", "pdf"].forEach((ext) => {
    assert.match(visualFn[0], new RegExp(`ext === "${ext}"`), `${ext} needs an explicit visual mapping`);
  });
  assert.match(visualFn[0], /\["ttf", "otf", "ttc", "otc", "woff", "woff2", "eot"\]\.indexOf\(ext\)/, "font extensions need a shared visual mapping");
  assert.match(cardFn[0], /data-file-theme/);
  assert.match(cardFn[0], /!isFolder && !isParent && asset\.kind !== "video" && !audioPreview && !thumbImage[\s\S]*?createLibraryFileVisual\(fileVisual\)/);
  assert.match(cardFn[0], /asset\.kind === "audio"[\s\S]*?createLibraryAudioCardPreview\(button, thumb, asset\)/);
  assert.match(cardFn[0], /kind\.textContent = fileVisual\.label/);
  assert.match(css, /\.library-catalog-view \.asset-file-page\s*\{[\s\S]*?clip-path:\s*polygon/);
  assert.match(css, /\.library-catalog-view \.asset-file-extension\s*\{/);
  assert.match(css, /\[data-file-theme="ae"\][\s\S]*?--asset-file-color:\s*var\(--file-ae\)/);
  assert.match(css, /\[data-file-theme="pdf"\][\s\S]*?--asset-file-color:\s*var\(--file-pdf\)/);
  assert.match(css, /\[data-file-theme="font"\][\s\S]*?--asset-file-color:\s*var\(--file-font\)/);
  assert.equal(fs.existsSync(path.join(repoRoot, "client", "assets", "library", "file-extension-icon-atlas.png")), true);
});

test("library audio cards use a waveform icon without striped thumbnail backgrounds", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const visualFn = js.match(/function libraryFileVisual\(asset\)[\s\S]*?\n  function createLibraryFileVisual/);
  const createFn = js.match(/function createLibraryFileVisual\(visual\)[\s\S]*?\n  function libraryAssetButton/);
  const audioThumbRule = css.match(/\.library-catalog-view \.asset-card\[data-kind="audio"\] \.asset-thumb\s*\{[\s\S]*?\n\}/);

  assert.ok(visualFn, "library file visual mapping is missing");
  assert.ok(createFn, "library file visual renderer is missing");
  ["wav", "mp3", "aif", "aiff", "m4a", "aac", "flac", "ogg", "oga", "wma"].forEach((ext) => {
    assert.match(visualFn[0], new RegExp(`"${ext}"`), `${ext} needs the audio waveform visual`);
  });
  assert.match(visualFn[0], /audioExtensions\.indexOf\(ext\)/);
  assert.match(visualFn[0], /visual\.icon = "audio"/);
  assert.match(createFn[0], /createElementNS\("http:\/\/www\.w3\.org\/2000\/svg",\s*"svg"\)/);
  assert.ok(audioThumbRule, "library audio cards need a scoped thumbnail background override");
  assert.match(audioThumbRule[0], /background:\s*#262626/);
  assert.doesNotMatch(audioThumbRule[0], /repeating-linear-gradient/);
});

test("library asset info actions add to the timeline or reveal the source file without covering the preview", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const cardFn = js.match(/function libraryAssetButton\(asset\)[\s\S]*?\n  function libraryCardHoverPreviewEnabled/);

  assert.doesNotMatch(html, /libraryPreviewResizer|library-preview-panel|libraryAssetInspector|libraryTimelineStatus/);
  assert.ok(cardFn, "library asset card renderer is missing");
  assert.match(cardFn[0], /asset-card-action-row/);
  assert.match(cardFn[0], /asset-action-filename/);
  assert.match(cardFn[0], /actionFilename\.textContent = asset\.name \|\| ""/);
  assert.match(cardFn[0], /asset-timeline-add-button/);
  assert.match(cardFn[0], /asset-reveal-button/);
  assert.match(cardFn[0], /timelineButtonFullLabel\.textContent = "타임라인 추가"/);
  assert.match(cardFn[0], /timelineButtonShortLabel\.textContent = "추가"/);
  assert.doesNotMatch(cardFn[0], /PDF 첫 페이지|렌더본 추가|asset\.ext === "pdf"/);
  assert.match(cardFn[0], /revealButton\.textContent = "위치"/);
  assert.match(cardFn[0], /actionRow\.appendChild\(timelineButton\)[\s\S]*?actionRow\.appendChild\(revealButton\)[\s\S]*?info\.appendChild\(actionRow\)/);
  assert.match(cardFn[0], /timelineButton\.addEventListener\("click"[\s\S]*?addLibraryAssetToTimeline\(asset\)/);
  assert.match(cardFn[0], /revealButton\.addEventListener\("click"[\s\S]*?revealLibraryAsset\(asset\)/);
  assert.match(cardFn[0], /button\.addEventListener\("dblclick"[\s\S]*?addLibraryAssetToTimeline\(asset\)/);
  assert.match(js, /async function addLibraryAssetToTimeline\(asset\)/);
  assert.match(js, /function revealLibraryAsset\(asset\)[\s\S]*?revealPathInExplorer\(asset\.path,\s*setLibraryStatus\)/);
  assert.match(css, /\.asset-card-action-row\s*\{[\s\S]*?inset:\s*0;[\s\S]*?opacity:\s*0;/);
  assert.match(css, /\.asset-timeline-add-button,\s*\n\.library-catalog-view \.asset-reveal-button\s*\{/);
  assert.match(css, /\.library-catalog-view \.asset-info\s*\{[\s\S]*?padding:\s*4px 6px 5px;/);
  assert.doesNotMatch(css, /\.library-catalog-view \.asset-info\s*\{[\s\S]*?padding-right:\s*44px;/);
  assert.doesNotMatch(css.match(/\.library-catalog-view \.asset-card-action-row\s*\{[\s\S]*?\n\}/)[0], /bottom:\s*calc\(100%|top:\s*50%|left:\s*50%|translate\(-50%/);
  assert.match(css, /\.asset-card-action-row\s*\{[\s\S]*?background:\s*#262626;/);
  assert.match(css, /\.asset-card:hover \.asset-card-action-row[\s\S]*?opacity:\s*1;/);
  assert.match(css, /\.asset-grid\.view-list \.asset-action-filename\s*\{[\s\S]*?display:\s*block;[\s\S]*?text-overflow:\s*ellipsis;/);
  assert.match(css, /\.asset-grid\.view-list \.timeline-add-label-full\s*\{[\s\S]*?display:\s*none;[\s\S]*?\.asset-grid\.view-list \.timeline-add-label-short\s*\{[\s\S]*?display:\s*inline;/);
  assert.match(css, /@media screen and \(max-width:\s*620px\)[\s\S]*?\.timeline-add-label-full\s*\{[\s\S]*?display:\s*none;[\s\S]*?\.timeline-add-label-short\s*\{[\s\S]*?display:\s*inline;/);
  assert.match(css, /@media screen and \(max-width:\s*620px\)[\s\S]*?\.asset-grid\.view-list \.asset-card-action-row\s*\{[\s\S]*?width:\s*calc\(100% \+ 52px\)/);
});

test("Given a library asset card, When it is hovered, Then no native filename or path tooltip covers the preview", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const cardFn = js.match(/function libraryAssetButton\(asset\)[\s\S]*?\n  function libraryCardHoverPreviewEnabled/);

  assert.ok(cardFn, "library asset card renderer is missing");
  assert.match(cardFn[0], /button\.setAttribute\("aria-label",/);
  assert.doesNotMatch(cardFn[0], /\bbutton\.title\s*=/);
  assert.doesNotMatch(cardFn[0], /\bbutton\.title\s*\+=/);
});

test("library location action passes the exact source path as a separate Windows Explorer select argument", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const revealFn = js.match(/function revealPathInExplorer\(filePath,\s*statusFn\)[\s\S]*?\n  function requireAudioAnalyzer/);

  assert.ok(revealFn, "library file location helper is missing");
  assert.match(revealFn[0], /spawn\("explorer\.exe",\s*\["\/select,",\s*filePath\]/);
  assert.doesNotMatch(revealFn[0], /"\/select,"\s*\+\s*filePath/);
});

test("library project imports preserve source bins while timeline adds use TFagent extension bins", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const payloadFn = js.match(/function libraryTimelinePayload\(includeTimelineOptions,\s*targetAsset\)[\s\S]*?\n  function revealSelectedLibraryAsset/);
  const timelineBinFn = js.match(/function libraryTimelineBinPath\(asset\) \{([\s\S]*?)\n  function libraryTimelinePayload/);
  const targetFn = host.match(/function targetLibraryBin\(payload\)[\s\S]*?\n  function importLibraryItem/);

  assert.ok(payloadFn, "library payload builder is missing");
  assert.ok(timelineBinFn, "library timeline Bin helper is missing");
  assert.ok(targetFn, "Premiere library bin resolver is missing");
  assert.match(js, /function libraryProjectBinPath\(asset\)/);
  assert.match(timelineBinFn[1], /return \["TFagent",\s*extension \? extension\.toUpperCase\(\) : "FILE"\];/);
  assert.match(payloadFn[0], /targetBinPath:\s*includeTimelineOptions\s*\?\s*libraryTimelineBinPath\(asset\)\s*:\s*libraryProjectBinPath\(asset\)/);
  assert.match(targetFn[0], /payload\.targetBinPath/);
  assert.match(targetFn[0], /ensureChildBin\(bin,\s*segments\[i\]\)/);
});

test("library browse mode is fixed to a hidden folder view", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const browseField = html.match(/<label class="field library-browse-mode-field"[^>]*>([\s\S]*?)<\/label>/);
  const loadViewFn = js.match(/function loadLibraryViewSettings\(persistedView\) \{([\s\S]*?)\n  function loadLibrarySessionState/);
  const settingsPayloadFn = js.match(/function libraryViewSettingsPayload\(\) \{([\s\S]*?)\n  function setLibraryPage/);

  assert.ok(browseField, "hidden library browse field is missing");
  assert.match(browseField[0], /\shidden(?:\s|>)/);
  assert.match(browseField[1], /id="libraryBrowseModeInput"[^>]*disabled/);
  assert.match(browseField[1], /<option value="folder" selected>폴더보기<\/option>/);
  assert.doesNotMatch(browseField[1], /value="all"|전체보기/);
  assert.ok(loadViewFn, "library view settings loader is missing");
  assert.match(loadViewFn[1], /state\.libraryBrowseMode\s*=\s*"folder";/);
  assert.doesNotMatch(loadViewFn[1], /stored\.browseMode/);
  assert.ok(settingsPayloadFn, "library view settings payload is missing");
  assert.match(settingsPayloadFn[1], /browseMode:\s*"folder"/);
  assert.match(css, /\.library-browse-mode-field\[hidden\]\s*\{[\s\S]*?display:\s*none;/);
  assert.match(css, /\.library-catalog-view \.library-toolbar-controls\s*\{[\s\S]*?grid-template-columns:\s*repeat\(3,\s*minmax\(84px,\s*1fr\)\);/);
});

test("library compact catalog never reserves space for a selection dock", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  assert.match(html, /id="libraryDetail" class="[^"]*library-catalog-view/);
  assert.match(js, /catalogVersion:\s*3/);
  assert.doesNotMatch(html, /library-preview-panel|libraryPreviewResizer/);
  assert.doesNotMatch(css, /\.library-catalog-view\.library-preview-stack\.library-has-selection \.library-main-panel/);
});

test("library size control and bottom view switch support card and list views", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const applyFn = js.match(/function applyLibraryViewSettings\(\)[\s\S]*?\n  function libraryPreviewInfoAutoCollapsed/);
  const toolbar = html.match(/<div class="library-toolbar">([\s\S]*?)<div class="library-meta-row">/);
  const pager = html.match(/<div class="library-pager"[\s\S]*?<\/div>/);

  assert.match(html, /id="libraryThumbSizeRange"[^>]*min="68"[^>]*max="340"[^>]*step="8"/);
  assert.doesNotMatch(html, /libraryThumbSizeValue|library-size-head|libraryThumbSizeScale|library-size-scale|libraryThumbSizeSteps|<datalist/);
  assert.ok(applyFn, "library view settings renderer is missing");
  assert.match(applyFn[0], /--asset-card-min/);
  assert.match(applyFn[0], /--asset-thumb-h/);
  assert.match(applyFn[0], /--asset-compact-thumb-h/);
  assert.match(applyFn[0], /--asset-list-thumb-w/);
  assert.match(applyFn[0], /--asset-list-thumb-h/);
  assert.match(applyFn[0], /--asset-title-size/);
  assert.match(applyFn[0], /--asset-meta-size/);
  assert.match(js, /function libraryThumbSizeStageLabel\(value\)/);
  assert.match(js, /function renderLibraryThumbSizeFeedback\(value\)/);
  assert.match(js, /function normalizeLibraryThumbSize\(value\)[\s\S]*?clampNumberValue\(value, 220, 68, 340\)[\s\S]*?68 \+ \(Math\.round\(\(clamped - 68\) \/ 8\) \* 8\)/);
  assert.match(js, /state\.libraryThumbSize = normalizeLibraryThumbSize\(stored && stored\.catalogVersion === 3 \? stored\.size : 220\)/);
  assert.match(js, /function resetLibraryThumbSize\(\)[\s\S]*?libraryThumbSizeRange\.value = "220"[\s\S]*?updateLibraryViewSettings\(\)/);
  assert.match(js, /on\(els\.libraryThumbSizeRange,\s*"dblclick",\s*resetLibraryThumbSize\)/);
  assert.match(js, /aria-valuetext/);
  assert.match(js, /localStorage\.setItem\(LIBRARY_VIEW_STORAGE_KEY/);
  assert.match(css, /\.asset-grid\.view-list \.asset-card\s*\{[\s\S]*?var\(--asset-list-thumb-w/);
  assert.match(css, /\.asset-grid\.view-list \.asset-thumb\s*\{[\s\S]*?var\(--asset-list-thumb-h/);
  assert.match(css, /\.library-catalog-view \.asset-grid\.view-list\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(css, /\.library-catalog-view \.library-size-field\s*\{[\s\S]*?grid-template-rows:\s*16px;/);
  assert.match(css, /@media \(max-width:\s*620px\)[\s\S]*?\.library-catalog-view \.library-size-field\s*\{[\s\S]*?display:\s*grid;[\s\S]*?grid-column:\s*1\s*\/\s*-1;/);
  assert.ok(toolbar, "library toolbar is missing");
  assert.doesNotMatch(toolbar[1], /id="libraryThumbSizeRange"/);
  assert.ok(pager, "library pager is missing");
  assert.match(pager[0], /id="libraryThumbSizeRange"/);
  assert.match(pager[0], /id="libraryContainPreviewButton"[^>]*>전체<\/button>/);
  assert.match(pager[0], /id="libraryCoverPreviewButton"[^>]*>채움<\/button>/);
  assert.match(pager[0], /id="libraryCardViewButton"[^>]*>카드형<\/button>/);
  assert.match(pager[0], /id="libraryListViewButton"[^>]*>리스트형<\/button>/);
  assert.doesNotMatch(html, /id="libraryViewModeInput"|<option value="compact">/);
  assert.match(js, /function setLibraryViewMode\(mode\)[\s\S]*?state\.libraryViewMode = mode === "list" \? "list" : "thumb"/);
  assert.match(js, /libraryCardViewButton[\s\S]*?aria-pressed/);
  assert.match(js, /libraryListViewButton[\s\S]*?aria-pressed/);
  assert.doesNotMatch(html, /id="libraryPageSizeInput"|>60개<|>120개<|>240개</);
  assert.match(css, /\.library-pager\s*\{[\s\S]*?grid-template-columns:[^;]*minmax\(132px,\s*220px\)/);
  assert.match(css, /\.library-view-switch,\s*\.library-preview-fit-switch\s*\{[\s\S]*?display:\s*grid;[\s\S]*?grid-template-columns:\s*repeat\(2,\s*auto\)/);
  assert.match(css, /\.library-view-switch button\[aria-pressed="true"\],\s*\.library-preview-fit-switch button\[aria-pressed="true"\]\s*\{[\s\S]*?box-shadow:\s*inset 0 0 0 1px var\(--accent\)/);
  assert.match(css, /\.library-catalog-view \.asset-card strong\s*\{[\s\S]*?font-size:\s*var\(--asset-title-size,\s*10\.5px\)/);
  assert.match(css, /\.library-catalog-view \.asset-card em\s*\{[\s\S]*?font-size:\s*var\(--asset-meta-size,\s*9px\)/);
  assert.match(html, /id="libraryCurrentPathLabel" class="library-path-label"/);
  assert.doesNotMatch(html, /id="libraryAssetSummary"/);
  assert.doesNotMatch(js, /libraryAssetSummaryText|els\.libraryAssetSummary/);
  assert.match(js, /function renderLibraryPathControls\(\)[\s\S]*?libraryCurrentPathLabel\.textContent = label/);
  assert.match(css, /\.library-catalog-view \.library-meta-row\s*\{[\s\S]*?display:\s*grid;/);
  assert.match(css, /\.library-catalog-view \.asset-grid\s*\{[\s\S]*?gap:\s*0;[\s\S]*?background:\s*#262626/);
  assert.match(css, /\.library-catalog-view \.asset-card\s*\{[\s\S]*?border-radius:\s*0;[\s\S]*?padding:\s*0;/);
  assert.match(css, /\.library-catalog-view \.asset-card::after\s*\{[\s\S]*?inset:\s*0;[\s\S]*?z-index:\s*20;[\s\S]*?border:\s*1px solid transparent;[\s\S]*?pointer-events:\s*none;/);
  assert.match(css, /\.library-catalog-view \.asset-card:hover::after,[\s\S]*?\.library-catalog-view \.asset-card\.active::after,[\s\S]*?\.library-catalog-view \.asset-card:focus-visible::after\s*\{[\s\S]*?border-color:\s*#2d9bf0;/);
  assert.match(js, /folderIcon\.src = isParent \? "\.\/assets\/library\/up-thumbnail\.png" : "\.\/assets\/library\/folder-thumbnail\.png"/);
  assert.match(css, /\.library-catalog-view \.asset-folder-icon\s*\{[\s\S]*?object-fit:\s*cover/);
  assert.equal(fs.existsSync(path.join(repoRoot, "client", "assets", "library", "folder-thumbnail.png")), true);
  assert.equal(fs.existsSync(path.join(repoRoot, "client", "assets", "library", "up-thumbnail.png")), true);
});

test("library catalog keeps the asset browser usable in narrow and short windows", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const shortStart = css.lastIndexOf("@media screen and (max-width: 980px) and (max-height: 640px)");
  const narrowStart = css.lastIndexOf("@media screen and (max-width: 620px)", shortStart);
  const compactStart = css.lastIndexOf("@media screen and (max-width: 980px) {", narrowStart);
  const compactCss = css.slice(compactStart, narrowStart);
  const narrowCss = css.slice(narrowStart, shortStart);
  const shortCss = css.slice(shortStart);

  assert.ok(compactStart >= 0 && narrowStart > compactStart, "compact library breakpoint is missing");
  assert.match(compactCss, /grid-template-rows:\s*clamp\(142px,\s*22vh,\s*188px\)\s+minmax\(0,\s*1fr\)/);
  assert.match(compactCss, /\.library-folder-panel\s*\{[\s\S]*?grid-template-areas:\s*"heading"\s*"folders"/);
  assert.match(compactCss, /\.library-folders-tab-panel\s*\{[\s\S]*?grid-template-areas:\s*"folders path"\s*"folders actions"/);
  assert.match(compactCss, /\.library-toolbar-controls\s*\{[\s\S]*?repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(compactCss, /\.library-sidebar-resizer\s*\{[\s\S]*?display:\s*none;/);

  assert.ok(shortStart > narrowStart, "short-window library breakpoint is missing");
  assert.match(narrowCss, /\.library-toolbar-controls\s*\{[\s\S]*?repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(narrowCss, /\.library-pager\s*\{[\s\S]*?grid-template-rows:\s*30px 30px 20px;[\s\S]*?min-height:\s*100px/);
  assert.match(narrowCss, /\.library-preview-fit-switch\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*-1;[\s\S]*?grid-row:\s*2/);
  assert.match(narrowCss, /\.library-size-field\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*-1;[\s\S]*?grid-row:\s*3/);
  assert.match(shortCss, /grid-template-rows:\s*clamp\(132px,\s*23vh,\s*148px\)\s+minmax\(0,\s*1fr\)/);
});

test("library folder cards connect as sources when dropped on the source list", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const cardFn = js.match(/function libraryAssetButton\(asset\)[\s\S]*?\n  function libraryCardHoverPreviewEnabled/);
  const dropFn = js.match(/async function dropLibraryFolderOnSourceList\(event\)[\s\S]*?\n  function /);

  assert.match(html, /id="libraryFolderList"[^>]*aria-label="[^"]*우측 폴더[^"]*"/);
  assert.ok(cardFn, "library asset card renderer is missing");
  assert.match(cardFn[0], /button\.draggable = true/);
  assert.match(cardFn[0], /addEventListener\("dragstart"/);
  assert.match(js, /setData\(LIBRARY_FOLDER_DRAG_TYPE,\s*asset\.path\)/);
  assert.match(js, /on\(els\.libraryFolderList,\s*"dragover",\s*dragLibraryFolderOverSourceList\)/);
  assert.match(js, /on\(els\.libraryFolderList,\s*"drop",\s*dropLibraryFolderOnSourceList\)/);
  assert.ok(dropFn, "library source drop handler is missing");
  assert.match(dropFn[0], /addLibraryFolder\(folderPath,\s*libraryBaseName\(folderPath\)\)/);
  assert.match(dropFn[0], /await refreshLibraryAssets\(\)/);
  assert.match(css, /\.library-folder-list\.library-drop-target\s*\{/);
  assert.match(css, /\.asset-card\.library-folder-dragging\s*\{/);
});

test("library source folders can be reordered by drag and persist their order", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const renderFn = js.match(/function renderLibraryFolders\(\)[\s\S]*?\n  function makeLibraryFolderHandler/);
  const dropFn = js.match(/function dropLibrarySourceFolder\(event,\s*targetButton,\s*targetPath\)[\s\S]*?\n  function /);

  assert.ok(renderFn, "library source folder renderer is missing");
  assert.ok(dropFn, "library source folder reorder drop handler is missing");
  assert.match(renderFn[0], /button\.draggable = true/);
  assert.match(renderFn[0], /button\.setAttribute\("data-folder-path",\s*folder\.path\)/);
  assert.match(renderFn[0], /startLibrarySourceFolderDrag\(event,\s*this,\s*this\.getAttribute\("data-folder-path"\)\)/);
  assert.match(renderFn[0], /dropLibrarySourceFolder\(event,\s*this,\s*this\.getAttribute\("data-folder-path"\)\)/);
  assert.match(dropFn[0], /state\.libraryFolders = next/);
  assert.match(dropFn[0], /saveLibraryFolders\(\)/);
  assert.match(dropFn[0], /renderLibraryFolders\(\)/);
  assert.match(css, /\.library-folder-button\.library-source-dragging\s*\{/);
  assert.match(css, /\.library-folder-button\.library-source-drop-before\s*\{/);
  assert.match(css, /\.library-folder-button\.library-source-drop-after\s*\{/);
});

test("library GIF video and MOGRT assets expose AEVIEWER-style hover previews", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const cardFn = js.match(/function libraryAssetButton\(asset\)[\s\S]*?\n  function libraryCardHoverPreviewEnabled/);
  const mogrtFn = js.match(/function resolveLibraryMogrtPreview\(asset\)[\s\S]*?\n  function /);

  assert.ok(cardFn, "library asset card renderer is missing");
  assert.ok(mogrtFn, "MOGRT preview resolver is missing");
  assert.match(js, /function startLibraryCardGifPreview\(card,\s*thumb,\s*asset\)/);
  assert.match(js, /function stopLibraryCardGifPreview\(card\)/);
  assert.match(cardFn[0], /asset\.ext === "gif"/);
  assert.match(cardFn[0], /startLibraryCardGifPreview\(button,\s*thumb,\s*asset\)/);
  assert.match(js, /function hydrateLibraryMogrtPreviews\(assets\)/);
  assert.match(js, /ZipFile\]::OpenRead/);
  assert.match(js, /thumb\|thumbnail\|preview/);
  assert.match(js, /asset\.ext === "mogrt"/);
  assert.match(css, /\.asset-hover-gif\s*\{/);
  assert.match(css, /\.gif-previewing \.asset-hover-gif\s*\{[\s\S]*?opacity:\s*1;/);
  assert.match(css, /\.asset-card\.mogrt-previewing\s+\.asset-kind/);
});

test("library source folders activate before scanning and refresh after chooser busy state clears", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const chooseFn = js.match(/async function chooseLibraryFolder\(\)[\s\S]*?\n  async function handleLibraryDirectoryInput/);
  const addFn = js.match(/function addLibraryFolder\(folderPath,\s*name\)[\s\S]*?\n  function removeActiveLibraryFolder/);
  const activeFn = js.match(/function setActiveLibraryFolder\(folderPath\)[\s\S]*?\n  function currentLibrarySourcePinTarget/);
  const refreshFn = js.match(/async function refreshLibraryAssets\(\)[\s\S]*?\n  function scanLibraryFolder/);

  assert.ok(chooseFn, "library chooser handler is missing");
  assert.ok(addFn, "library source folder activation is missing");
  assert.ok(activeFn, "library source folder selection is missing");
  assert.ok(refreshFn, "library refresh handler is missing");
  assert.match(chooseFn[0], /shouldRefresh = true/);
  assert.match(chooseFn[0], /finally\s*\{[\s\S]*?setLibraryBusy\(false\)[\s\S]*?\}[\s\S]*?if \(shouldRefresh\)\s*\{[\s\S]*?await refreshLibraryAssets\(\)/);
  assert.match(addFn[0], /state\.libraryAssets = \[\]/);
  assert.match(addFn[0], /state\.selectedLibraryAsset = null/);
  assert.match(addFn[0], /renderLibraryFolders\(\)[\s\S]*?renderLibraryAssets\(\)[\s\S]*?renderLibraryPreview\(\)/);
  assert.doesNotMatch(activeFn[0], /normalized === state\.activeLibraryFolder/);
  assert.match(activeFn[0], /state\.libraryPage = 1/);
  assert.match(refreshFn[0], /await waitForLibraryUiPaint\(\)[\s\S]*?scanLibraryFolder/);
});

test("vault opens its automatic folder and library prefers the CEP picker", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const sequenceVaultInit = js.match(/function initializeSequenceVault\(\)[\s\S]*?\n  function openSequenceVaultWorkflow/);
  const libraryChooser = js.match(/async function chooseLibraryFolder\(\)[\s\S]*?\n  async function handleLibraryDirectoryInput/);

  assert.ok(sequenceVaultInit, "sequence vault initialization is missing");
  assert.ok(libraryChooser, "library folder chooser is missing");
  assert.match(js, /var HOST_DIALOG_TIMEOUT_MS\s*=\s*0;/);
  assert.doesNotMatch(sequenceVaultInit[0], /chooseLibraryFolder/);
  assert.match(sequenceVaultInit[0], /openFolder:\s*openFolderInExplorer/);
  assert.match(libraryChooser[0], /fileDialogs\.choose\(\{ folder: true/);
  assert.match(libraryChooser[0], /evalHost\("PremiereAgent\.chooseLibraryFolder\(\)",\s*HOST_DIALOG_TIMEOUT_MS\)/);
});

test("library design asset previews use safe SVG inspection and metadata fallbacks", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

  assert.match(js, /LIBRARY_SVG_PROXY_DIR_NAME\s*=\s*"library-proxies\/svg"/);
  assert.match(js, /LIBRARY_SVG_MAX_TEXT_BYTES\s*=\s*2\s*\*\s*1024\s*\*\s*1024/);
  assert.match(js, /LIBRARY_AEPX_MAX_TEXT_BYTES\s*=\s*512\s*\*\s*1024/);
  assert.match(js, /function unsafeSvgReason\(svgText\)/);
  assert.match(js, /script element/);
  assert.match(js, /foreignObject element/);
  assert.match(js, /event handler attribute/);
  assert.match(js, /javascript URL/);
  assert.match(js, /linked resource reference/);
  assert.match(js, /external resource reference/);
  assert.match(js, /external CSS import/);
  assert.match(js, /DOMParser/);
  assert.match(js, /parseFromString\(String\(svgText \|\| ""\),\s*"image\/svg\+xml"\)/);
  assert.match(js, /function renderLibrarySpecialPreview\(preview,\s*asset\)/);
  assert.match(js, /renderLibrarySvgPreview\(preview,\s*asset\)/);
  assert.match(js, /renderLibraryAiPreview\(preview,\s*asset\)/);
  assert.match(js, /renderLibraryAfterEffectsPreview\(preview,\s*asset\)/);
  assert.match(js, /document\.createElement\("img"\)[\s\S]*?media\.src = localFileUrl\(asset\.path\)/);
  assert.doesNotMatch(js, /innerHTML\s*=\s*(?:inspection\.text|read\.text|svgText)/);
});

test("library PSD, PDF, and PDF-compatible AI cards hydrate real cached thumbnails automatically", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const refreshFn = js.match(/async function refreshLibraryAssets\(\)[\s\S]*?\n  function scanLibraryFolder/);
  const renderFn = js.match(/function renderLibraryAssets\(\)[\s\S]*?\n  function filteredLibraryAssets/);
  const ensureFn = js.match(/function ensureLibraryDesignPreview\(asset\)[\s\S]*?\n  function updateLibraryDesignPreviewNode/);
  const updateFn = js.match(/function updateLibraryDesignPreviewNode\(assetPath,\s*proxyPath\)[\s\S]*?\n  function hydrateLibraryDesignPreviews/);
  const queueFn = js.match(/function generateLibraryDesignPreviewQueue\(queue,\s*runId,\s*index\)[\s\S]*?\n  function libraryMogrtProxyDirectory/);

  assert.ok(html.indexOf("./lib/pdf.min.js") < html.indexOf("./index.js"));
  assert.ok(
    html.indexOf("./lib/pdf.worker.min.js") > html.indexOf("./lib/pdf.min.js")
      && html.indexOf("./lib/pdf.worker.min.js") < html.indexOf("./index.js"),
    "PDF.js worker must preload after the main bundle so CEP fake-worker setup never requires a file URL"
  );
  assert.ok(html.indexOf("./library-design-preview-model.js") < html.indexOf("./index.js"));
  assert.match(js, /LIBRARY_DESIGN_PROXY_DIR_NAME\s*=\s*"library-proxies\/design"/);
  assert.match(js, /libraryDesignPreviewModel\s*=\s*window\.TFAgentLibraryDesignPreviewModel/);
  assert.ok(refreshFn, "library refresh function is missing");
  assert.match(refreshFn[0], /pruneLibraryDesignPreviewCache\(\)/);
  assert.match(refreshFn[0], /state\.libraryDesignThumbs\s*=\s*\{\}/);
  assert.ok(renderFn, "library asset renderer is missing");
  assert.match(renderFn[0], /hydrateLibraryDesignPreviews\(pageAssets\)/);
  assert.ok(ensureFn, "PSD, AI, and PDF preview resolver is missing");
  assert.match(js, /function isLibraryDesignPreviewAsset\(asset\)[\s\S]*?asset\.ext === "pdf"/);
  assert.match(ensureFn[0], /asset\.ext === "psd"[\s\S]*?findFfmpegBinary\(\)/);
  assert.match(js, /function createLibraryPdfCanvasFactory\(\)/);
  assert.match(ensureFn[0], /pdfjsLib\.getDocument\(\{[\s\S]*?canvasFactory:\s*createLibraryPdfCanvasFactory\(\)/);
  assert.match(ensureFn[0], /function renderPdfPage\(\)[\s\S]*?%PDF-[\s\S]*?pdfjsLib\.getDocument/);
  assert.match(ensureFn[0], /asset\.ext === "ai" \|\| asset\.ext === "pdf"[\s\S]*?return renderPdfPage\(\)/);
  assert.ok(updateFn, "design preview card updater is missing");
  assert.match(updateFn[0], /querySelector\("\.asset-file-visual"\)[\s\S]*?removeChild/);
  assert.match(updateFn[0], /localFileUrl\(proxyPath\)/);
  assert.ok(queueFn, "design preview hydration queue is missing");
  assert.match(queueFn[0], /catch\(function \(error\)[\s\S]*?setLibraryStatus\([\s\S]*?미리보기 생성 실패/);
});

test("library SVG uses a timeline proxy, AI keeps its original path, and PDF remains preview-only", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const addFn = js.match(/async function addLibraryAssetToTimeline\(asset\)[\s\S]*?\n  async function addSelectedLibraryAssetToTimeline/);
  const supportedFn = js.match(/function libraryTimelineSupported\(asset\)[\s\S]*?\n  function libraryTimelineUnsupportedReason/);
  const actionFn = js.match(/function setLibraryActionAvailability\(hasAsset\)[\s\S]*?\n  function setLibraryStatus/);
  const resultFn = js.match(/function formatLibraryTimelineResult\(data\)[\s\S]*?\n  function formatLibraryOrganizeResult/);

  assert.ok(addFn, "library timeline action is missing");
  assert.ok(supportedFn, "library timeline support gate is missing");
  assert.ok(actionFn, "library action availability gate is missing");
  assert.match(js, /async function librarySvgTimelinePayload\(asset,\s*basePayload\)/);
  assert.match(js, /async function createSvgProxyPng\(asset,\s*inspection\)/);
  assert.match(js, /svgTextToPngDataUrl\(inspection\.text,\s*inspection\)/);
  assert.match(js, /payload\.path\s*=\s*proxyPath/);
  assert.match(js, /payload\.assetType\s*=\s*"image"/);
  assert.match(js, /payload\.extension\s*=\s*"png"/);
  assert.match(js, /payload\.sourceExtension\s*=\s*"svg"/);
  assert.match(addFn[0], /libraryTimelineSupported\(target\)/);
  assert.match(addFn[0], /target\.ext === "svg"[\s\S]*?librarySvgTimelinePayload\(target,\s*payload\)/);
  assert.ok(addFn[0].indexOf("librarySvgTimelinePayload") < addFn[0].indexOf('hostJsonCall("addLibraryAssetToTimeline"'));
  assert.match(js, /if \(asset\.ext === "ai"\)[\s\S]*?supported:\s*true,[\s\S]*?state:\s*"direct"[\s\S]*?Illustrator 원본/);
  assert.match(js, /if \(asset\.ext === "pdf"\)[\s\S]*?supported:\s*false,[\s\S]*?label:\s*"타임라인 미지원"[\s\S]*?위치/);
  assert.doesNotMatch(addFn[0], /target\.ext === "pdf"|libraryDesignTimelinePayload/);
  assert.doesNotMatch(addFn[0], /target\.ext === "ai"[\s\S]*?libraryDesignTimelinePayload\(target,\s*payload\)/);
  assert.match(host, /sourcePath:\s*String\(payload\.sourcePath \|\| ""\)/);
  assert.match(host, /renderedProxy:\s*!!\(payload\.sourcePath[\s\S]*?normalizeMediaPath\(payload\.path\)\)/);
  assert.ok(resultFn, "library timeline result formatter is missing");
  assert.match(resultFn[0], /result\.renderedProxy[\s\S]*?result\.sourceExtension[\s\S]*?result\.sourcePath/);
  assert.match(js, /asset\.ext === "aep" \|\| asset\.ext === "aepx"/);
  assert.match(actionFn[0], /var availability = libraryTimelineAvailability\(asset\)/);
  assert.match(actionFn[0], /var timelineSupported = usableAsset && availability\.supported === true/);
  assert.match(actionFn[0], /els\.addLibraryAssetButton\.disabled = !timelineSupported/);
});

test("library timeline availability gates the card hover action without a bottom status panel", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const supportedFn = js.match(/function libraryTimelineSupported\(asset\)[\s\S]*?\n  function libraryTimelineUnsupportedReason/);
  const cardFn = js.match(/function libraryAssetButton\(asset\)[\s\S]*?\n  function hydrateVideoThumbnails/);

  assert.doesNotMatch(html, /id="libraryTimelineStatus"|id="libraryAssetInspector"/);
  assert.ok(supportedFn, "library timeline support gate is missing");
  assert.ok(cardFn, "library asset card renderer is missing");
  assert.match(js, /function libraryTimelineAvailability\(asset\)/);
  assert.match(js, /function libraryTimelineActionBlockedMessage\(asset\)/);
  assert.match(js, /return libraryTimelineAvailability\(asset\)\.supported === true/);
  ["prproj", "prfpset", "prpreset", "sqpreset", "aet", "ffx"].forEach((ext) => {
    assert.match(js, new RegExp(`asset\\.ext === "${ext}"`), `${ext} should have an explicit no-direct-timeline reason`);
  });
  assert.doesNotMatch(cardFn[0], /asset-timeline-badge/);
  assert.doesNotMatch(cardFn[0], /timelineBadge/);
  assert.match(cardFn[0], /timelineAvailability\.supported === true[\s\S]*?asset-timeline-add-button/);
  assert.doesNotMatch(css, /\.asset-timeline-badge/);
  assert.match(css, /\.asset-timeline-add-button/);
});

test("library timeline add targets empty tracks instead of existing clips", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const payloadMatch = js.match(/function libraryTimelinePayload\(includeTimelineOptions,\s*targetAsset\) \{([\s\S]*?)\n  function revealSelectedLibraryAsset/);
  const hostAddMatch = host.match(/function addLibraryAssetToTimeline\(jsonString\) \{([\s\S]*?)\n  function addPastedImageToTimeline/);
  const videoInsertMatch = host.match(/\} else \{\s*track = itemAt\(videoTracks, videoTrackIndex\);([\s\S]*?)\n    \}\n    return \{/);

  assert.ok(payloadMatch, "library timeline payload builder is missing");
  assert.ok(hostAddMatch, "library host timeline add function is missing");
  assert.ok(videoInsertMatch, "library host video insert branch is missing");
  assert.match(payloadMatch[1], /payload\.preferEmptyVideoTrack\s*=\s*asset\.kind !== "audio"/);
  assert.match(payloadMatch[1], /payload\.preferEmptyAudioTrack\s*=\s*asset\.kind === "video" \|\| asset\.kind === "audio"/);
  assert.match(payloadMatch[1], /payload\.requireEmptyTimelineTrack\s*=\s*true/);
  assert.match(payloadMatch[1], /payload\.allowCreateVideoTrack\s*=\s*asset\.kind !== "audio"/);
  assert.match(hostAddMatch[1], /var preferEmptyVideoTrack = mediaType !== "audio" && booleanValue\(payload\.preferEmptyVideoTrack,\s*false\)/);
  assert.match(videoInsertMatch[0], /else if \(forceNewVideoTrack \|\| preferEmptyVideoTrack\)/);
  assert.match(videoInsertMatch[0], /trackHasOverlap\(track,\s*seconds,\s*seconds \+ durationSeconds\)/);
  assert.ok(
    videoInsertMatch[0].indexOf("forceNewVideoTrack || preferEmptyVideoTrack") < videoInsertMatch[0].indexOf("sequence.insertClip"),
    "empty-track library insertion should call the selected track before sequence.insertClip can fall back to an occupied track"
  );
});

test("library search state survives tool tab switches during the Premiere session", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

  assert.match(js, /LIBRARY_SESSION_STORAGE_KEY/);
  assert.match(js, /librarySearchQuery:\s*""/);
  assert.match(js, /libraryTypeFilter:\s*"all"/);
  assert.match(js, /function loadLibrarySessionState\(\)/);
  assert.match(js, /function saveLibrarySessionState\(\)/);
  assert.match(js, /sessionStorage\.getItem\(LIBRARY_SESSION_STORAGE_KEY\)/);
  assert.match(js, /sessionStorage\.setItem\(LIBRARY_SESSION_STORAGE_KEY/);
  assert.match(js, /on\(els\.librarySearchButton, "click", function \(\)[\s\S]*?state\.librarySearchQuery\s*=/);
  assert.match(js, /function openLibraryWorkflow\(\)[\s\S]*?applyLibrarySessionControls\(\)[\s\S]*?renderLibraryAssets\(\)/);
  assert.match(js, /function filteredLibraryAssets\(\)[\s\S]*?var query = lowerText\(state\.librarySearchQuery \|\| ""\)/);
});

test("library search scope exposes one trigger with two exclusive menu choices", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");

  assert.match(html, /id="librarySearchScopeButton"[^>]*aria-haspopup="menu"[^>]*aria-controls="librarySearchScopeMenu"/);
  assert.match(html, /id="librarySearchScopeMenu"[^>]*role="menu"[^>]*hidden/);
  assert.match(html, /role="menuitemradio"[^>]*data-library-search-scope="descendants"/);
  assert.match(html, /role="menuitemradio"[^>]*data-library-search-scope="current"/);
});

test("library search scope defaults to descendants and persists across panel restarts", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

  assert.match(js, /librarySearchScope:\s*"descendants"/);
  assert.match(js, /state\.librarySearchScope = librarySearchScopeValue\(stored && stored\.searchScope\)/);
  assert.match(js, /function libraryViewSettingsPayload\(\)[\s\S]*?searchScope:\s*librarySearchScopeValue\(state\.librarySearchScope\)/);
});

test("library search scope uses descendant results only for an active recursive query", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

  assert.match(js, /function librarySearchUsesDescendants\(\)[\s\S]*?state\.librarySearchScope === "descendants"/);
  assert.match(js, /function currentLibraryAssetSource\(\)[\s\S]*?librarySearchUsesDescendants\(\)[\s\S]*?return state\.librarySearchAssets/);
  assert.match(js, /function scheduleLibrarySearchAssets\(\)/);
  assert.match(js, /function refreshLibrarySearchAssets\(\)/);
  assert.match(js, /handleLibrarySearchScopeKeydown/);
  assert.match(js, /handleLibrarySearchScopeOutsidePointer/);
});

test("library asset selection does not rerender the whole asset page", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const selectionMatch = js.match(/function selectLibraryAsset\(asset\) \{([\s\S]*?)\n  function assetStillVisible/);
  const updateMatch = js.match(/function updateLibraryAssetSelection\(\) \{([\s\S]*?)\n  function selectLibraryAsset/);

  assert.ok(selectionMatch, "selectLibraryAsset is missing");
  assert.ok(updateMatch, "updateLibraryAssetSelection is missing");
  assert.match(selectionMatch[1], /updateLibraryAssetSelection\(\)/);
  assert.doesNotMatch(selectionMatch[1], /renderLibraryPreview\(\)/);
  assert.doesNotMatch(selectionMatch[1], /renderLibraryAssets\(\)/);
  assert.match(updateMatch[1], /querySelectorAll\("\.asset-card"\)/);
  assert.match(updateMatch[1], /classList\.toggle\("active"/);
});

test("silence workflow combines settings and scan into three guided stages", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const flowMatch = html.match(/<div class="silence-step-flow"[\s\S]*?<\/div>/);
  const stepMatches = [...html.matchAll(/<button[^>]+class="silence-step[^"]*"[^>]+data-silence-step="([^"]+)"/g)];

  assert.ok(flowMatch, "silence step flow is missing");
  assert.deepEqual(stepMatches.map((match) => match[1]), ["select", "scan", "review"]);
  assert.match(flowMatch[0], /<span>1<\/span>\s*<span class="silence-step-copy"><strong id="silenceSelectStepLabel">분석 범위<\/strong><small>선택·인\/아웃·전체<\/small><\/span>/);
  assert.match(flowMatch[0], /<span>2<\/span>\s*<span class="silence-step-copy"><strong>무음 설정·스캔<\/strong><small>기준·여백·탐지<\/small><\/span>/);
  assert.match(flowMatch[0], /<span>3<\/span>\s*<span class="silence-step-copy"><strong>검토·제거<\/strong><small>구간 확인·적용<\/small><\/span>/);
  assert.doesNotMatch(flowMatch[0], /data-silence-step="settings"|<span>4<\/span>/);
  assert.doesNotMatch(flowMatch[0], /data-silence-step="apply"/);
  assert.match(js, /function wireSilenceStepTabs\(\)/);
  assert.match(js, /function goToSilenceStep\(step\)/);
  assert.match(js, /var order = \["select", "scan", "review"\]/);
  assert.match(js, /targetStep === "scan"[\s\S]*?setSilenceAdvancedOpen\(true\)/);
  assert.doesNotMatch(js, /targetStep === "settings"|settings-active/);
  assert.match(html, /class="silence-review-stack"/);
  assert.match(html, /class="silence-command-dock"/);
  assert.match(css, /\.silence-step-flow\s*\{[\s\S]*?grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\)/);
});

test("silence settings stay compact and command dock uses buttons above progress", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const dock = extractElementById(html, "silenceActions");

  assert.match(html, /class="db-head silence-threshold-strip"/);
  assert.match(html, /class="field db-field silence-threshold-field"/);
  assert.match(html, /class="field compact-field silence-threshold-input"/);
  assert.match(css, /\.silence-threshold-strip\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)\s+84px;/);
  assert.match(css, /\.silence-advanced-grid\s*\{[\s\S]*?grid-template-columns:\s*minmax\(132px,\s*1\.35fr\)/);
  assert.ok(dock, "silence command dock is missing");
  assert.ok(dock.indexOf("silence-command-actions") < dock.indexOf("silence-command-status"));
  assert.match(dock, /id="scanSilenceButton"/);
  assert.match(dock, /id="applySilenceButton"/);
  assert.match(dock, /id="cancelSilenceScanButton"[^>]*hidden/);
  assert.doesNotMatch(dock, /id="openSettingsFromSilenceButton"/);
  assert.match(dock, /id="silenceScanProgress"[^>]*aria-valuenow="0"(?![^>]*hidden)/);
  assert.match(css, /\.silence-command-dock\s*\{[\s\S]*?grid-template-rows:\s*auto auto;/);
  assert.match(css, /\.silence-command-actions\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/);
  assert.match(css, /\.silence-command-status\s*\{[\s\S]*?grid-row:\s*2;/);
});

test("silence workflow refreshes timeline ranges inside the analysis panel and clears stale sequence state", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const flowMatch = html.match(/<div class="silence-step-flow"[\s\S]*?<\/div>/);
  const refreshMatch = html.match(/<button[^>]+id="refreshSilenceTargetsButton"[\s\S]*?<\/button>/);
  const clearMatch = js.match(/function clearSilenceTargetsForSequenceChange\((?:options)?\) \{([\s\S]*?)\n  async function refreshSilenceTargets/);
  const refreshFn = js.match(/async function refreshSilenceTargets\(options\) \{([\s\S]*?)\n  function renderSilenceTargets/);
  const scanFn = js.match(/async function scanSilenceRemoval\(\) \{([\s\S]*?)\n  function rangeSourceLabel/);
  const seekFn = js.match(/async function seekSilenceRange\(rangeId, options\) \{([\s\S]*?)\n  async function applySilenceRemoval/);
  const applyFn = js.match(/async function applySilenceRemoval\(\) \{([\s\S]*?)\n  function silenceRemovalPayload/);

  assert.equal(refreshMatch, null, "duplicate timeline range refresh button should be removed");
  assert.doesNotMatch(flowMatch ? flowMatch[0] : "", /id="refreshSilenceTargetsButton"/);
  assert.doesNotMatch(html, /id="refreshSilenceSequenceButton"|class="silence-step-actions"/);
  assert.doesNotMatch(js, /refreshSilenceTargetsButton/);
  assert.match(js, /on\(els\.applySilenceSequenceButton,\s*"click",\s*applySelectedSilenceSequenceFromButton\)/);
  assert.match(css, /\.silence-step-flow\s*\{[\s\S]*?grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\);/);
  assert.doesNotMatch(css, /\.silence-step-actions\s*\{|\.silence-refresh-step/);
  assert.match(js, /silenceTargetSequenceKey:\s*""/);
  assert.ok(clearMatch, "silence sequence clear function is missing");
  assert.match(clearMatch[1], /state\.silenceTargets = \[\]/);
  assert.match(clearMatch[1], /state\.silencePreview = null/);
  assert.match(clearMatch[1], /state\.silenceTargetSequenceKey = ""/);
  assert.match(js, /async function ensureCurrentSilenceTargets\(options\)/);
  assert.ok(scanFn, "scanSilenceRemoval is missing");
  assert.match(scanFn[1], /selectedRange = selectedSilenceAnalysisRange\(\)/);
  assert.match(scanFn[1], /state\.silenceScanInProgress = true[\s\S]*?await ensureCurrentSilenceTargets\(\{[\s\S]*?force:\s*!!\(selectedRange && selectedRange\.mode === "selected"\)[\s\S]*?preserveTargets:\s*true[\s\S]*?scanCancelToken:\s*scanCancelToken/);
  assert.ok(scanFn[1].indexOf("await ensureCurrentSilenceTargets") < scanFn[1].indexOf("payload = silenceRemovalPayload()"));
  assert.ok(scanFn[1].indexOf("payload = silenceRemovalPayload()") < scanFn[1].indexOf("targets = selectedSilenceTargets()"));
  assert.ok(seekFn, "seekSilenceRange is missing");
  assert.match(seekFn[1], /sequenceKey:\s*silenceSequenceKeyFromTargets\(state\.silencePreview \? state\.silencePreview\.targets : \[\]\)/);
  assert.ok(refreshFn, "refreshSilenceTargets is missing");
  assert.match(refreshFn[1], /clearSilenceTargetsForSequenceChange\(\{ keepSelectedSequence: true \}\)/);
  assert.match(refreshFn[1], /sequenceKey = silenceSequenceKeyFromResult\(result\.data\)/);
  assert.match(refreshFn[1], /state\.silenceTargetSequenceKey = sequenceKey/);
  assert.ok(applyFn, "applySilenceRemoval is missing");
  assert.match(applyFn[1], /!silenceTargetsValidatedForSelection\(\)/);
  assert.match(applyFn[1], /이전 시퀀스의 스캔 결과로는 적용하지 않습니다/);
  assert.match(applyFn[1], /await ensureCurrentSilencePreviewForAction\(\)/);
  assert.match(applyFn[1], /handleSilenceSequenceChangedError\(result && result\.error\)/);
});

test("silence tab uses the subtitle-style sequence controller without retired work-mode cards", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const openMatch = js.match(/function openSilenceWorkflow\(\) \{([\s\S]*?)\n  function openLibraryWorkflow/);
  const refreshSequencesMatch = js.match(/async function refreshSilenceSequences\(options\) \{([\s\S]*?)\n  async function openSelectedSilenceSequenceForRefresh/);
  const openSelectedMatch = js.match(/async function openSelectedSilenceSequenceForRefresh\(\) \{([\s\S]*?)\n  function silenceTargetsValidatedForSelection/);
  const refreshTargetsMatch = js.match(/async function refreshSilenceTargets\(options\) \{([\s\S]*?)\n  function renderSilenceTargets/);
  const renderGateMatch = js.match(/function renderSilenceRefreshGate\(\) \{([\s\S]*?)\n  function handleSilenceSequenceSelectionChange/);
  const selectionMatch = js.match(/function handleSilenceSequenceSelectionChange\(\) \{([\s\S]*?)\n  function refreshSilenceSequencesFromButton/);
  const actionMatch = js.match(/function updateSilenceActionAvailability\(\) \{([\s\S]*?)\n  function formatTimeLabel/);
  const scanMatch = js.match(/async function scanSilenceRemoval\(\) \{([\s\S]*?)\n  function rangeSourceLabel/);
  const detectHostMatch = js.match(/function detectHost\(\) \{([\s\S]*?)\n  function setWorkspaceTab/);

  assert.doesNotMatch(html, /id="silenceRefreshGate"|id="refreshSilenceGateButton"/);
  assert.doesNotMatch(html, /id="silenceWorkModeTitle"|id="silenceWorkModeDescription"|id="silenceSequenceModeButton"|id="silenceClipModeButton"/);
  assert.match(html, /id="silenceSequenceController"[^>]*class="subtitle-refresh-gate subtitle-sequence-link subtitle-sequence-controller"/);
  assert.match(html, /id="silenceDetail"[^>]*class="[^"]*sequence-workflow-pending[^"]*"/);
  assert.match(html, /<span>무음 제거 작업 시퀀스<\/span>[\s\S]*?id="silenceSequenceSelect"/);
  assert.match(html, /id="refreshSilenceSequencesButton"[^>]*>시퀀스 목록 갱신<\/button>/);
  assert.doesNotMatch(html, /id="syncSilenceToActiveButton"/);
  assert.match(html, /id="applySilenceSequenceButton"[^>]*>이 시퀀스로 작업<\/button>/);
  assert.doesNotMatch(html, /id="selectSilenceCurrentClipButton"/);
  assert.doesNotMatch(html, /id="selectSilenceFullRangeButton"/);
  assert.match(html, /id="silenceAnalysisRangePanel"/);
  assert.doesNotMatch(html, /id="refreshSilenceTargetsButton"|타임라인 구간 새로고침/);
  assert.match(html, /id="silenceReviewLayout"/);
  assert.match(html, /id="silenceActions"/);
  assert.match(js, /silenceProjectSequences:\s*\[\]/);
  assert.match(js, /silenceSelectedSequenceKey:\s*""/);
  assert.match(js, /silenceValidatedSequenceKey:\s*""/);
  assert.doesNotMatch(js, /"silenceRefreshGate"/);
  assert.doesNotMatch(js, /"silenceWorkModeTitle"|"silenceWorkModeDescription"|"silenceSequenceModeButton"|"silenceClipModeButton"/);
  assert.match(js, /"silenceSequenceController"/);
  assert.match(js, /"silenceSequenceSelect"/);
  assert.match(js, /"refreshSilenceSequencesButton"/);
  assert.doesNotMatch(js, /"syncSilenceToActiveButton"/);
  assert.match(js, /"applySilenceSequenceButton"/);
  assert.doesNotMatch(js, /"selectSilenceCurrentClipButton"/);
  assert.match(js, /displayRanges\s*=\s*\[selectedRange\s*\|\|\s*\{[\s\S]*?title:\s*"현재 선택 클립"/);
  assert.doesNotMatch(js, /"selectSilenceFullRangeButton"/);
  assert.match(js, /on\(els\.silenceToolButton,\s*"click",\s*openSilenceWorkflow\)/);
  assert.doesNotMatch(js, /refreshSilenceTargetsButton/);
  assert.match(js, /on\(els\.refreshSilenceSequencesButton,\s*"click",\s*refreshSilenceSequencesFromButton\)/);
  assert.match(js, /function refreshSilenceSequencesFromButton\(\) \{\s*return refreshSilenceSequences\(\{ preferActive: true \}\);\s*\}/);
  assert.doesNotMatch(js, /syncSilenceToActiveSequence/);
  assert.match(js, /on\(els\.applySilenceSequenceButton,\s*"click",\s*applySelectedSilenceSequenceFromButton\)/);
  assert.match(js, /on\(els\.silenceSequenceSelect,\s*"change",\s*handleSilenceSequenceSelectionChange\)/);
  assert.match(js, /radio\.addEventListener\("click", function \(\) \{[\s\S]*?selectSilenceCurrentClipRange\(\)/);
  assert.doesNotMatch(js, /on\(els\.refreshSilenceGateButton|on\(els\.silenceSequenceModeButton|on\(els\.silenceClipModeButton|on\(els\.selectSilenceFullRangeButton/);
  assert.ok(openMatch, "openSilenceWorkflow is missing");
  assert.match(openMatch[1], /refreshSilenceSequences\(\{\s*silent:\s*true\s*\}\)/);
  assert.doesNotMatch(openMatch[1], /refreshSilenceTargets|autoApply/);
  assert.ok(detectHostMatch, "detectHost is missing");
  assert.match(detectHostMatch[1], /state\.hostPremiere = true/);
  assert.match(detectHostMatch[1], /state\.activeTool === "silence"/);
  assert.match(detectHostMatch[1], /openSilenceWorkflow\(\)/);
  assert.doesNotMatch(js, /refreshSilenceSequencesAndAutoApply|autoApplySelectedSilenceSequence/);
  assert.ok(refreshSequencesMatch, "refreshSilenceSequences is missing");
  assert.match(refreshSequencesMatch[1], /hostJsonCall\("listProjectSequences"/);
  assert.match(refreshSequencesMatch[1], /state\.silenceProjectSequences = list/);
  assert.match(refreshSequencesMatch[1], /settings\.preferActive === true && activeKey/);
  assert.match(refreshSequencesMatch[1], /clearSilenceTargetsForSequenceChange\(\{ keepSelectedSequence: true \}\)/);
  assert.match(js, /function silenceSelectedSequenceKey\(\) \{\s*return state\.silenceSelectedSequenceKey \|\| "";\s*\}/);
  assert.match(js, /!state\.silenceSelectedSequenceKey[\s\S]*state\.silenceTargetSequenceKey !== state\.silenceSelectedSequenceKey/);
  assert.ok(openSelectedMatch, "openSelectedSilenceSequenceForRefresh is missing");
  assert.match(openSelectedMatch[1], /hostJsonCall\("openProjectSequence"/);
  assert.match(openSelectedMatch[1], /state\.silenceCurrentSequenceKey !== selected\.sequenceKey[\s\S]*setSilenceStatus\(/);
  assert.match(openSelectedMatch[1], /현재 활성 시퀀스가 아닙니다/);
  assert.match(openSelectedMatch[1], /선택 시퀀스로 전환한 뒤 A1 클립 목록을 불러옵니다/);
  assert.doesNotMatch(openSelectedMatch[1], /state\.subtitleCurrentSequenceKey|setSubtitleStatus/);
  assert.ok(refreshTargetsMatch, "refreshSilenceTargets is missing");
  assert.match(refreshTargetsMatch[1], /await openSelectedSilenceSequenceForRefresh\(\)/);
  assert.match(refreshTargetsMatch[1], /sequenceKey = silenceSequenceKeyFromResult\(result\.data\)/);
  assert.match(refreshTargetsMatch[1], /state\.silenceTargetSequenceKey = sequenceKey/);
  assert.match(refreshTargetsMatch[1], /setSilenceValidatedSequenceFromData\(result\.data\)/);
  assert.match(refreshTargetsMatch[1], /clearSilenceTargetsForSequenceChange\(\{ keepSelectedSequence: true \}\)/);
  assert.ok(renderGateMatch, "renderSilenceRefreshGate is missing");
  assert.doesNotMatch(renderGateMatch[1], /"선택 시퀀스 적용"|els\.silenceRefreshGate/);
  assert.match(renderGateMatch[1], /els\.silenceClipGate\.hidden = !clipMode/);
  assert.match(renderGateMatch[1], /classList\.toggle\("is-verified",\s*!needsGate\)/);
  assert.match(renderGateMatch[1], /silenceDetail\.classList\.toggle\("sequence-workflow-pending",\s*!clipMode && needsGate\)/);
  assert.match(renderGateMatch[1], /hideForClipGate = clipMode && needsGate/);
  assert.match(renderGateMatch[1], /els\.silenceReviewLayout\.hidden = hideForClipGate/);
  assert.match(renderGateMatch[1], /els\.silenceActions\.hidden = hideForClipGate/);
  assert.ok(selectionMatch, "silence sequence selection handler is missing");
  assert.doesNotMatch(selectionMatch[1], /refreshSilenceTargets|autoApply/);
  assert.ok(actionMatch, "updateSilenceActionAvailability is missing");
  assert.match(actionMatch[1], /!silenceTargetsValidatedForSelection\(\)/);
  assert.ok(scanMatch, "scanSilenceRemoval is missing");
  assert.match(scanMatch[1], /!silenceTargetsValidatedForSelection\(\)/);
  assert.match(css, /\.subtitle-source-heading/);
  assert.match(css, /\.silence-detail\.sequence-workflow-pending \.silence-step-flow,[\s\S]*?\.silence-detail\.sequence-workflow-pending \.silence-command-dock\s*\{\s*display:\s*none/);
});

test("silence review panels can be resized horizontally", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const layoutRule = css.match(/\.silence-review-layout\s*\{([\s\S]*?)\}/);
  const resizerRule = css.match(/\.silence-panel-resizer\s*\{([\s\S]*?)\}/);
  const responsiveStart = css.lastIndexOf("@media (max-width: 980px)");
  const responsiveEnd = css.indexOf("@media (max-width: 760px)", responsiveStart);
  const responsive980 = css.slice(responsiveStart, responsiveEnd);

  assert.match(html, /id="silencePanelResizer"/);
  assert.match(html, /class="silence-panel-resizer"/);
  assert.ok(layoutRule, "silence review layout rule is missing");
  assert.match(layoutRule[1], /grid-template-columns:\s*minmax\(440px,\s*var\(--silence-target-panel-w,\s*440px\)\)\s+6px\s+minmax\(0,\s*1fr\);/);
  assert.ok(resizerRule, "silence panel resizer rule is missing");
  assert.match(resizerRule[1], /cursor:\s*col-resize;/);
  assert.ok(responsiveStart >= 0 && responsiveEnd > responsiveStart, "980px responsive block is missing");
  assert.match(responsive980, /\.silence-review-layout\s*\{[\s\S]*?grid-template-columns:\s*1fr;/);
  assert.match(responsive980, /\.silence-panel-resizer\s*\{[\s\S]*?display:\s*none;/);
  assert.match(js, /"silencePanelResizer"/);
  assert.match(js, /function beginSilencePanelResize\(event\)/);
  assert.match(js, /--silence-target-panel-w/);
});

test("silence review exposes expanded list controls and subtitle context toggles", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const loadSettings = js.match(/function loadSilenceLayoutSettings\(\) \{([\s\S]*?)\n  function applySilenceLayoutSettings/);

  assert.match(html, /id="toggleSilenceListExpandedButton"/);
  assert.match(html, /id="silenceContextBeforeCheck"/);
  assert.match(html, /id="silenceContextAfterCheck"/);
  assert.match(js, /"toggleSilenceListExpandedButton"/);
  assert.match(js, /"silenceContextBeforeCheck"/);
  assert.match(js, /"silenceContextAfterCheck"/);
  assert.match(js, /silenceListExpanded:\s*false/);
  assert.match(js, /silenceSubtitleContextBefore:\s*true/);
  assert.match(js, /silenceSubtitleContextAfter:\s*true/);
  assert.ok(loadSettings, "silence layout settings loader is missing");
  assert.match(loadSettings[1], /state\.silenceSubtitleContextBefore\s*=\s*true;/);
  assert.match(loadSettings[1], /state\.silenceSubtitleContextAfter\s*=\s*true;/);
  assert.doesNotMatch(loadSettings[1], /stored\.contextBefore|stored\.contextAfter/);
  assert.match(js, /on\(els\.toggleSilenceListExpandedButton,\s*"click",\s*toggleSilenceListExpanded\)/);
  assert.match(js, /on\(els\.silenceContextBeforeCheck,\s*"change",\s*handleSilenceContextToggleChange\)/);
  assert.match(js, /on\(els\.silenceContextAfterCheck,\s*"change",\s*handleSilenceContextToggleChange\)/);
  assert.match(js, /function applySilenceListExpandedState\(\)/);
  assert.match(js, /classList\.toggle\("silence-list-expanded",\s*!!state\.silenceListExpanded\)/);
  assert.match(js, /function handleSilenceContextToggleChange\(\)/);
  assert.match(js, /if \(!before && !after\)/);
  assert.match(css, /\.silence-detail\.silence-list-expanded\s+\.silence-review-layout/);
  assert.match(css, /\.silence-detail\.silence-list-expanded\s+\.silence-target-block/);
  assert.match(css, /\.silence-context-toggles/);
});

test("detected silence review starts collapsed after sequence or clip selection", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const clearTargets = js.match(/function clearSilenceTargetsForSequenceChange\(options\) \{([\s\S]*?)\n  function handleSilenceSequenceChangedError/);

  assert.match(html, /id="silenceReviewBlock"[^>]*class="[^"]*silence-review-collapsed/);
  assert.match(html, /id="toggleSilenceReviewCollapsedButton"[^>]*aria-expanded="false"[^>]*aria-controls="silenceTargetInfo silenceRangeList"[^>]*>펼치기<\/button>/);
  assert.match(html, /id="silenceTargetInfo"[^>]*class="[^"]*silence-review-content/);
  assert.match(html, /id="silenceRangeList"[^>]*class="[^"]*silence-review-content/);
  assert.match(js, /silenceReviewCollapsed:\s*true/);
  assert.match(js, /"silenceReviewBlock"/);
  assert.match(js, /"toggleSilenceReviewCollapsedButton"/);
  assert.match(js, /on\(els\.toggleSilenceReviewCollapsedButton,\s*"click",\s*toggleSilenceReviewCollapsed\)/);
  assert.match(js, /classList\.toggle\("silence-review-collapsed",\s*!!state\.silenceReviewCollapsed\)/);
  assert.ok(clearTargets, "silence target reset function is missing");
  assert.match(clearTargets[1], /setSilenceReviewCollapsed\(true\);/);
  assert.match(js, /function setSilenceReviewCollapsed\(isCollapsed\) \{[\s\S]*?state\.silenceReviewCollapsed = !!isCollapsed;[\s\S]*?applySilenceReviewCollapsedState\(\);/);
  assert.match(js, /panel\.className = "silence-target-info silence-review-content empty";/);
  assert.match(js, /panel\.className = "silence-target-info silence-review-content";/);
  assert.match(js, /list\.className = "silence-list range-list silence-review-content empty";/);
  assert.match(js, /list\.className = "silence-list range-list silence-review-content grouped-range-list";/);
  assert.match(css, /\.silence-review-block\.silence-review-collapsed\s+\.silence-review-content/);
  assert.match(css, /\.silence-review-block\.silence-review-collapsed\s+\.silence-review-detail-action/);
});

test("silence threshold settings reset closed for each sequence or linked clip selection", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const clearTargets = js.match(/function clearSilenceTargetsForSequenceChange\(options\) \{([\s\S]*?)\n  function handleSilenceSequenceChangedError/);
  const confirmClip = js.match(/async function confirmSilenceClipSelection\(\) \{([\s\S]*?)\n  function setSilenceAdvancedOpen/);

  assert.match(html, /id="toggleSilenceAdvancedButton"[^>]*aria-expanded="false"/);
  assert.match(html, /id="silenceAdvancedPanel"[^>]*hidden/);
  assert.match(js, /silenceAdvancedOpen:\s*false/);
  assert.ok(clearTargets, "silence target reset function is missing");
  assert.match(clearTargets[1], /setSilenceAdvancedOpen\(false\);/);
  assert.ok(confirmClip, "linked clip confirmation function is missing");
  assert.doesNotMatch(confirmClip[1], /setSilenceAdvancedOpen\(true\);/);
  assert.match(js, /setSilenceAdvancedOpen\(!state\.silenceAdvancedOpen\)/);
});

test("completed silence scan expands review and clicked rows keep arrow-key navigation", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const scan = js.match(/async function scanSilenceRemoval\(\) \{([\s\S]*?)\n  function rangeSourceLabel/);
  const render = js.match(/function renderSilenceRanges\(ranges\) \{([\s\S]*?)\n  function appendRangeMetric/);
  const keyboard = js.match(/function handleSilenceRangeListKeydown\(event\) \{([\s\S]*?)\n  function subtitleContextEntryText/);

  assert.ok(scan, "silence scan function is missing");
  assert.match(scan[1], /setSilenceReviewCollapsed\(false\);/);
  assert.ok(render, "silence range renderer is missing");
  assert.match(render[1], /this\.focus\(\);[\s\S]*?seekSilenceRange\(this\.getAttribute\("data-silence-range-row-id"\),\s*\{ keepPanelFocus: true \}\);/);
  assert.ok(keyboard, "silence range keyboard handler is missing");
  assert.match(keyboard[1], /event\.key === "ArrowDown"[\s\S]*?moveSilenceRangeSelection\(1\)/);
  assert.match(keyboard[1], /event\.key === "ArrowUp"[\s\S]*?moveSilenceRangeSelection\(-1\)/);
});

test("silence review keeps context defaults hidden and uses compact three-column details", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const contextControls = html.match(/<div class="silence-context-toggles"[^>]*>([\s\S]*?)<\/div>/);
  const infoGridRule = css.match(/(?:^|\n)\.silence-info-grid\s*\{([\s\S]*?)\}/);
  const rangeRowRule = css.match(/(?:^|\n)\.silence-range-row\s*\{([\s\S]*?)\}/);
  const rangeMainRule = css.match(/(?:^|\n)\.silence-range-row \.silence-row-main\s*\{([\s\S]*?)\}/);
  const rangeContextRule = css.match(/(?:^|\n)\.silence-range-row \.silence-row-context\s*\{([\s\S]*?)\}/);

  assert.ok(contextControls, "silence context controls are missing");
  assert.match(contextControls[0], /\shidden(?:\s|>)/);
  assert.equal((contextControls[1].match(/type="checkbox" checked/g) || []).length, 2);
  assert.match(css, /\.silence-context-toggles\[hidden\]\s*\{[\s\S]*?display:\s*none;/);
  assert.match(js, /silenceSubtitleContextBefore:\s*true/);
  assert.match(js, /silenceSubtitleContextAfter:\s*true/);
  assert.ok(infoGridRule, "silence clip detail grid rule is missing");
  assert.match(infoGridRule[1], /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/);
  assert.ok(rangeRowRule, "compact silence range row rule is missing");
  assert.match(rangeRowRule[1], /grid-template-columns:\s*auto minmax\(0,\s*1fr\) auto;/);
  assert.match(rangeRowRule[1], /min-height:\s*36px;/);
  assert.ok(rangeMainRule, "compact silence range main rule is missing");
  assert.match(rangeMainRule[1], /grid-template-columns:\s*auto auto minmax\(0,\s*1fr\);/);
  assert.ok(rangeContextRule, "compact silence context rule is missing");
  assert.match(rangeContextRule[1], /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/);
  assert.doesNotMatch(js, /meta\.textContent\s*=\s*[^;]*행 클릭 시 이동/);
});

test("silence range rows use processed subtitle entries for previous and next context", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const helperMatch = js.match(/function silenceSubtitleContextForRange\(range\) \{([\s\S]*?)\n  function appendSilenceSubtitleContext/);
  const renderMatch = js.match(/function renderSilenceRanges\(ranges\) \{([\s\S]*?)\n  function appendRangeMetric/);

  assert.ok(helperMatch, "silenceSubtitleContextForRange is missing");
  assert.ok(renderMatch, "renderSilenceRanges is missing");
  assert.match(helperMatch[1], /state\.subtitleResult/);
  assert.match(helperMatch[1], /processedEntries/);
  assert.match(helperMatch[1], /target\.timelineStart/);
  assert.match(helperMatch[1], /entryEnd <= rangeStart/);
  assert.match(helperMatch[1], /entryStart >= rangeEnd/);
  assert.match(js, /function appendSilenceSubtitleContext\(parent, range\)/);
  assert.match(renderMatch[1], /appendSilenceSubtitleContext\(main,\s*range\)/);
  assert.match(js, /자막 생성 후 맥락 표시 가능/);
});

test("silence subtitle context rendering follows before and after display options", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const appendMatch = js.match(/function appendSilenceSubtitleContext\(parent, range\) \{([\s\S]*?)\n  function silenceSubtitleContextLine/);

  assert.ok(appendMatch, "appendSilenceSubtitleContext is missing");
  assert.match(appendMatch[1], /state\.silenceSubtitleContextBefore/);
  assert.match(appendMatch[1], /state\.silenceSubtitleContextAfter/);
  assert.match(appendMatch[1], /silenceSubtitleContextLine\(contextWrap,\s*"앞"/);
  assert.match(appendMatch[1], /silenceSubtitleContextLine\(contextWrap,\s*"뒤"/);
  assert.match(appendMatch[1], /silence-context-empty/);
});

test("silence range and target lists keep content-sized height", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const blockRule = css.match(/\.silence-target-block\s*\{([\s\S]*?)\}/);
  const listRule = css.match(/\.silence-target-block \.silence-list\s*\{([\s\S]*?)\}/);

  assert.ok(blockRule, "silence target block rule is missing");
  assert.ok(listRule, "silence target list rule is missing");
  assert.match(blockRule[1], /grid-template-rows:\s*auto auto auto;/);
  assert.match(blockRule[1], /align-self:\s*start;/);
  assert.match(listRule[1], /align-self:\s*start;/);
  assert.match(listRule[1], /align-content:\s*start;/);
  assert.doesNotMatch(blockRule[1], /minmax\(0,\s*1fr\)/);
});

test("silence removal shows every scanned clip group and applies all checked ranges", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");

  assert.doesNotMatch(html, /id="refreshSilenceTargetsButton"/);
  assert.match(html, /id="silenceTrackPolicyNotice"/);
  assert.doesNotMatch(html, /id="undoSilenceButton"/);
  assert.doesNotMatch(js, /"undoSilenceButton"/);
  assert.match(js, /targets:\s*targets/);
  assert.match(js, /function silenceTrackWarningMessage\(data\)/);
  assert.doesNotMatch(js, /on\(els\.undoSilenceButton,\s*"click",\s*undoSilenceRemoval\)/);
  assert.doesNotMatch(js, /async function undoSilenceRemoval\(\)/);
  assert.match(js, /function visibleSilenceRanges\(\)/);
  assert.match(js, /function visibleSilenceRanges\(\)\s*\{[\s\S]*?return ranges\.slice\(\);[\s\S]*?\}/);
  assert.doesNotMatch(js, /function visibleSilenceRanges\(\)\s*\{[\s\S]*?rangeMatchesSilenceTarget\(range,\s*active\)/);
  assert.match(js, /function selectedSilenceRanges\(\)[\s\S]*?state\.silencePreview\.ranges/);
  assert.doesNotMatch(js, /function selectedSilenceRanges\(\)[\s\S]*?visibleSilenceRanges\(\)/);
  assert.match(js, /function rangeTargetKey\(range\)/);
  assert.doesNotMatch(js, /SILENCE_RANGE_MERGE_GAP_SECONDS|function silenceRangeMergeGap/);
  assert.match(js, /current\.timelineStart <= previous\.timelineEnd \+ gap && rangeTargetKey\(current\) === rangeTargetKey\(previous\)/);
  assert.match(js, /function renderSilenceRanges\(ranges\)[\s\S]*?visibleSilenceRanges\(\)/);
  assert.match(js, /function setActiveSilenceTarget\(targetId\)[\s\S]*?renderSilenceRanges\(state\.silencePreview\.ranges/);
  assert.match(host, /function targetRequestsFromPayload\(payload,\s*ids\)/);
  assert.match(host, /function targetMatchesRequest\(target,\s*request\)/);
  assert.match(host, /timelineClose\(target\.timelineStart,\s*request\.timelineStart/);
  assert.match(host, /integerNumber\(request\.audioTrackIndex/);
  assert.match(host, /function primaryAudioTargets\(targets\)/);
  assert.match(host, /secondaryAudioTargetCount:\s*allTargets\.length - primaryTargets\.length/);
  assert.match(host, /function undoLastAction\(payload\)/);
  assert.match(host, /findMenuCommandId\("Undo"\)/);
  assert.match(host, /function premiereUndoCommandId\(\)/);
  assert.match(host, /"실행 취소"/);
  assert.match(host, /"실행취소"/);
  assert.match(host, /"되돌리기"/);
  assert.match(host, /premiereUndoCommandId\(\)/);
  assert.match(host, /undoLastAction:\s*function \(jsonString\)/);
  assert.match(host, /function rangeTargetIdSet\(range\)/);
  assert.match(host, /function razorTargetTracks\(sequence,\s*range,\s*seconds,\s*targetMap,\s*zeroPointOverride\)/);
  assert.match(host, /function collectTargetTrackItems\(sequence,\s*range,\s*start,\s*end,\s*mode,\s*targetMap\)/);
  assert.match(host, /function linkedVideoTrackIndicesForAudioTarget\(sequence,\s*target\)/);
  assert.match(host, /target\.linkedVideoTrackIndices\s*=\s*includeMediaPath === false \? \[\] : linkedVideoTrackIndicesForAudioTarget\(sequence,\s*target\)/);
  assert.match(host, /function targetLinkedVideoTrackIndices\(sequence,\s*target\)/);
  assert.match(host, /qeSequence\.getVideoTrackAt\(videoTrackIndex\)/);
  assert.match(host, /collectTrackItemsFromTrack\(track,\s*"video",\s*videoTrackIndex,\s*start,\s*end,\s*mode,\s*result,\s*seen\)/);
  assert.match(host, /razorTargetTracks\(sequence,\s*range,\s*end,\s*targetMap,\s*razorZeroPoint\)/);
  assert.match(host, /razorTargetTracks\(sequence,\s*range,\s*start,\s*targetMap,\s*razorZeroPoint\)/);
  assert.match(host, /collectTargetTrackItems\(sequence,\s*range,\s*start,\s*end,\s*"inside",\s*targetMap\)/);
  assert.doesNotMatch(host, /collectTargetTrackItems\(sequence,\s*range,\s*start,\s*end,\s*"after",\s*targetMap\)/);
  assert.match(host, /removedItems = removeItems\(items,\s*stats,\s*ripple\)/);
  assert.doesNotMatch(host, /items = collectTrackItems\(sequence,\s*start,\s*end,\s*"inside"\)/);
});

test("silence target row click toggles its checkbox before a scan", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const renderTargets = js.match(/function renderSilenceTargets\(targets, defaults\) \{([\s\S]*?)\n  function firstDefaultSilenceTarget/);

  assert.ok(renderTargets, "renderSilenceTargets is missing");
  assert.match(renderTargets[1], /main\.addEventListener\("click", function \(\) \{[\s\S]*?setActiveSilenceTarget/);
  assert.match(renderTargets[1], /if \(!state\.silencePreview\)/);
  assert.match(renderTargets[1], /targetCheck\.click\(\)/);
});

test("silence target list collapses split source fragments and scans each original source once", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const scanFn = js.match(/async function scanSilenceRemoval\(\) \{([\s\S]*?)\n  function rangeSourceLabel/);

  assert.doesNotMatch(html, /id="undoSilenceButton"/);
  assert.match(js, /groupSilenceTargetsForReview\(result\.data\.targets \|\| \[\]\)/);
  assert.match(js, /function groupSilenceTargetsForReview\(targets\)/);
  assert.match(js, /silenceUiModel\.groupSilenceTargetsBySource/);
  assert.match(host, /sourceProjectItemNodeId:/);
  assert.doesNotMatch(js, /scanDisabledReason\s*=\s*"splitGroup"/);
  assert.match(js, /check\.disabled = !!target\.scanSkipReason/);
  assert.match(js, /targetSplitCountLabel\(target\)/);
  assert.match(js, /"분할 " \+ target\.splitCount \+ "개"/);
  assert.match(js, /function selectedSilenceTargets\(\)[\s\S]*?!checks\[i\]\.disabled/);
  assert.match(js, /function flattenSilenceTargetsForScan\(targets\)/);
  assert.match(js, /async function analyzeSilenceForOriginalTarget\(originalTarget,\s*options,\s*cancelToken\)/);
  assert.match(js, /sourceSilencesToTimelineRanges\(sourceRanges,\s*parts\[i\],\s*options\)/);
  assert.ok(scanFn, "scanSilenceRemoval is missing");
  assert.doesNotMatch(scanFn[1], /targets = flattenSilenceTargetsForScan\(targets\)/);
  assert.match(scanFn[1], /analysis = await analyzeSilenceForOriginalTarget\(targets\[i\],\s*payload,\s*scanCancelToken\)/);
  assert.match(js, /return groupSilenceTargetsForReview\(resolved\)/);
  assert.match(js, /previewTargets = targets\.slice\(\)/);
  assert.match(js, /state\.silencePreview = \{[\s\S]*?targets: previewTargets/);
  assert.match(js, /function firstDefaultSilenceTarget\(targets, defaults\)[\s\S]*?!isSilenceTargetScanDisabled\(targets\[i\]\)/);
  assert.match(js, /function isSilenceTargetScanDisabled\(target\)/);
  assert.match(js, /function rangeMatchesSilenceTarget\(range,\s*target\)[\s\S]*?target\.parts/);
  assert.match(css, /\.silence-row\.scan-disabled/);
  assert.match(css, /\.silence-chip\.disabled-chip/);
});

test("silence target list preserves a captured current clip on tab activation", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const refreshFn = js.match(/async function refreshSilenceTargets\(options\) \{([\s\S]*?)\n  function renderSilenceTargets/);
  const openFn = js.match(/function openSilenceWorkflow\(\) \{([\s\S]*?)\n  function openLibraryWorkflow/);
  const syncFn = js.match(/function syncSilenceTargetsOnTabOpen\(\) \{([\s\S]*?)\n  function toggleToolButton/);
  const targetBlock = html.match(/<section class="silence-block silence-target-block"[\s\S]*?<\/section>/);

  assert.match(js, /silenceTargetRevision:\s*""/);
  assert.match(js, /silenceTargetSyncPromise:\s*null/);
  assert.doesNotMatch(js, /SILENCE_AUTO_REFRESH_INTERVAL_MS|silenceAutoRefreshTimer|setInterval\(requestSilenceTargetAutoRefresh/);
  assert.doesNotMatch(js, /handleSilenceHostFocus|startSilenceTargetAutoRefresh|stopSilenceTargetAutoRefresh/);
  assert.doesNotMatch(js, /window\.addEventListener\("focus",\s*handleSubtitleHostFocus\)/);
  assert.match(js, /document\.addEventListener\("visibilitychange",\s*handleSubtitleHostFocus\)/);
  assert.doesNotMatch(js, /currentTimelineSelectionWatcherIsActive|pollCurrentTimelineSelection|timelineSelectionWatch/);
  assert.ok(openFn, "openSilenceWorkflow is missing");
  assert.match(openFn[1], /syncSilenceTargetsOnTabOpen\(\)/);
  assert.ok(syncFn, "one-time silence tab sync function is missing");
  assert.match(syncFn[1], /state\.activeTool !== "silence"/);
  assert.match(syncFn[1], /!silenceTargetsValidatedForSelection\(\)/);
  assert.match(syncFn[1], /isSilenceClipMode\(\)/);
  assert.match(syncFn[1], /state\.silencePreview/);
  assert.match(syncFn[1], /selected && selected\.mode === "selected"/);
  assert.match(syncFn[1], /refreshSilenceTargets\(\{[\s\S]*?tabSync:\s*true,[\s\S]*?silent:\s*true,[\s\S]*?expectedSequenceKey:\s*state\.silenceSelectedSequenceKey/);
  assert.ok(refreshFn, "refreshSilenceTargets(options) is missing");
  assert.match(refreshFn[1], /settings\.tabSync/);
  assert.match(refreshFn[1], /settings\.expectedSequenceKey/);
  assert.match(refreshFn[1], /state\.silenceSelectedSequenceKey !== settings\.expectedSequenceKey/);
  assert.match(refreshFn[1], /silenceUiModel\.silenceTargetRevision/);
  assert.match(refreshFn[1], /if \(settings\.tabSync && revision === state\.silenceTargetRevision\)/);
  assert.match(refreshFn[1], /selectedSilenceSourceKeys\(\)/);
  assert.match(refreshFn[1], /defaultTargetIdsForSourceKeys/);
  assert.ok(targetBlock, "silence target block is missing");
  assert.doesNotMatch(targetBlock[0], /id="refreshSilenceTargetsButton"|타임라인 구간 새로고침/);
  assert.match(html, /id="refreshSilenceSequencesButton"[^>]*>시퀀스 목록 갱신<\/button>/);
  assert.match(html, /id="silenceSequenceSelect"/);
  assert.match(css, /\.subtitle-source-refresh-button\s*\{/);
});

test("silence removal keeps the legacy A1 workflow even when other audio tracks exist", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const resolveMatch = host.match(/function resolveSilenceTargets\(payload\) \{([\s\S]*?)\n  function findAudioTarget/);
  const targetItemsMatch = host.match(/function collectTargetTrackItems\(sequence, range, start, end, mode, targetMap\) \{([\s\S]*?)\n  function removeItems/);
  const razorMatch = host.match(/function razorTargetTracks\(sequence, range, seconds, targetMap, zeroPointOverride\) \{([\s\S]*?)\n  function addTrackItem/);

  assert.match(html, /무음 제거는 A1 오디오만 처리합니다/);
  assert.ok(resolveMatch, "resolveSilenceTargets is missing");
  assert.ok(targetItemsMatch, "collectTargetTrackItems is missing");
  assert.ok(razorMatch, "razorTargetTracks is missing");
  assert.match(resolveMatch[1], /defaultPrimaryTargetIds\(targets,\s*options\.scope\)/);
  assert.doesNotMatch(resolveMatch[1], /resolved\.push\(targets\[0\]\)/);
  assert.match(resolveMatch[1], /Selected A1 audio clips were not found in the active sequence/);
  assert.doesNotMatch(resolveMatch[1], /Silence removal now supports A1 only/);
  assert.doesNotMatch(resolveMatch[1], /A2 or lower tracks were ignored/);
  assert.match(razorMatch[1], /if \(Number\(target\.audioTrackIndex \|\| 0\) !== 0\)[\s\S]*?continue;/);
  assert.match(targetItemsMatch[1], /if \(Number\(target\.audioTrackIndex \|\| 0\) !== 0\)[\s\S]*?continue;/);
});

test("silence scan skips missing-path split clips and shows progress", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  assert.match(html, /id="silenceScanProgress"/);
  assert.match(html, /id="silenceScanProgressBar"/);
  assert.match(html, /id="silenceScanProgressText"/);
  assert.match(js, /"silenceScanProgress"/);
  assert.match(js, /function setSilenceScanProgress\(/);
  assert.match(js, /function hideSilenceScanProgress\(/);
  assert.match(js, /function silenceTargetSourceKey\(/);
  assert.match(js, /function markSplitSilenceTargets\(/);
  assert.match(js, /\.scanSkipReason\s*=\s*"missingMediaPath"/);
  assert.match(js, /function scannableSilenceTargets\(/);
  assert.match(js, /targets = scannableSilenceTargets\(targets\)/);
  assert.doesNotMatch(js, /throw new Error\(targetTitle\(resolved\[i\]\) \+ "의 로컬 미디어 경로/);
  assert.match(css, /\.silence-scan-progress\s*\{/);
  assert.match(css, /\.silence-row\.scan-skipped/);
  assert.match(css, /\.silence-chip\.split-chip/);
});

test("silence scan timeouts allow multi-hour source media", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const scanFn = js.match(/function runFfmpegSilencedetect\(mediaPath,[\s\S]*?\n  function mergeTimelineRanges/);

  assert.match(js, /SILENCE_TARGET_TIMEOUT_MS\s*=\s*5\s*\*\s*60\s*\*\s*1000/);
  assert.match(js, /SILENCE_RESOLVE_TIMEOUT_MS\s*=\s*10\s*\*\s*60\s*\*\s*1000/);
  assert.match(js, /SILENCE_SCAN_TIMEOUT_MS\s*=\s*24\s*\*\s*60\s*\*\s*60\s*\*\s*1000/);
  assert.ok(scanFn, "silence ffmpeg scanner is missing");
  assert.match(scanFn[0], /setTimeout\(function \(\) \{[\s\S]*?ffmpeg 무음 스캔 시간이 초과되었습니다[\s\S]*?\},\s*SILENCE_SCAN_TIMEOUT_MS\)/);
  assert.match(scanFn[0], /clearTimeout\(timer\)/);
  assert.doesNotMatch(scanFn[0], /HOST_ACTION_TIMEOUT_MS/);
});

test("silence scan exposes cancel button and stops ffmpeg process", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const scanFn = js.match(/function runFfmpegSilencedetect\(mediaPath,[\s\S]*?\n  function mergeTimelineRanges/);

  assert.match(html, /id="cancelSilenceScanButton"[^>]*hidden[^>]*>스캔 취소<\/button>/);
  assert.match(js, /"cancelSilenceScanButton"/);
  assert.match(js, /on\(els\.cancelSilenceScanButton,\s*"click",\s*cancelSilenceScan\)/);
  assert.match(js, /silenceScanInProgress:\s*false/);
  assert.match(js, /silenceScanCancelToken:\s*null/);
  assert.match(js, /function cancelSilenceScan\(\)/);
  assert.match(js, /token\.cancelled\s*=\s*true/);
  assert.match(js, /state\.silenceScanCancelToken\s*=\s*null/);
  assert.match(js, /token\.child\.kill\(\)/);
  assert.match(js, /function silenceCancelablePromise\(promise,\s*cancelToken\)/);
  assert.match(js, /silenceCancelablePromise\(hostJsonCall\("resolveSilenceTargets"/);
  assert.match(js, /resolveSilenceTargetsForScan\(targets,\s*payload,\s*scanCancelToken\)/);
  assert.ok(scanFn, "silence ffmpeg scanner is missing");
  assert.match(scanFn[0], /cancelToken/);
  assert.match(scanFn[0], /cancelToken\.child\s*=\s*child/);
  assert.match(scanFn[0], /cancelToken\.cancelled/);
  assert.match(scanFn[0], /무음 스캔을 취소했습니다/);
  assert.match(js, /analyzeSilenceForOriginalTarget\(targets\[i\],\s*payload,\s*scanCancelToken\)/);
});

test("silence cancellation invalidates late scan callbacks and returns the UI to idle", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const cancelFn = js.match(/function cancelSilenceScan\(\) \{([\s\S]*?)\n  async function refreshSilenceTargets/);
  const scanRemovalFn = js.match(/async function scanSilenceRemoval\(\) \{([\s\S]*?)\n  function rangeSourceLabel/);

  assert.ok(cancelFn, "cancelSilenceScan is missing");
  assert.ok(scanRemovalFn, "scanSilenceRemoval is missing");
  assert.match(js, /silenceScanRunId:\s*0/);
  assert.match(js, /function isActiveSilenceScanRun\(token\)/);
  assert.match(js, /function throwIfStaleSilenceScanRun\(token\)/);
  assert.match(cancelFn[1], /state\.silenceScanRunId \+= 1/);
  assert.match(cancelFn[1], /state\.silenceScanInProgress = false/);
  assert.match(cancelFn[1], /setSilenceBusy\(false\)/);
  assert.match(scanRemovalFn[1], /scanCancelToken = \{ cancelled: false, child: null, cancelListeners: \[\], runId: state\.silenceScanRunId \+ 1 \}/);
  assert.match(scanRemovalFn[1], /state\.silenceScanRunId = scanCancelToken\.runId/);
  assert.match(scanRemovalFn[1], /throwIfStaleSilenceScanRun\(scanCancelToken\)/);
  assert.match(scanRemovalFn[1], /if \(isActiveSilenceScanRun\(scanCancelToken\)\) \{[\s\S]*?state\.silenceScanInProgress = false/);
});

test("silence undo host fallback remains available but is no longer exposed in the panel", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const undoHostMatch = host.match(/function undoLastAction\(payload\) \{([\s\S]*?)\n  function requireActiveSequence/);

  assert.doesNotMatch(html, /id="undoSilenceButton"/);
  assert.doesNotMatch(js, /async function undoSilenceRemoval\(\)/);
  assert.doesNotMatch(js, /state\.silenceCanUndo/);
  assert.ok(undoHostMatch, "undoLastAction is missing");
  assert.match(host, /function qeUndoLastAction\(payload\)/);
  assert.match(host, /qe\.executeCommand\("Undo"\)/);
  assert.match(undoHostMatch[1], /qeUndoLastAction\(payload\)/);
  assert.match(undoHostMatch[1], /errors\.push/);
  assert.match(undoHostMatch[1], /throw new Error\("Premiere undo command is not available: " \+ errors\.join\(" \/ "\)\)/);
});

test("silence scan seeks bounded source ranges for split clips", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const scanFn = js.match(/function runFfmpegSilencedetect\(mediaPath,[\s\S]*?\n  function mergeTimelineRanges/);
  const filterFn = js.match(/function silenceDetectFilter\(thresholdDb, minDuration[\s\S]*?\n  function offsetSilenceRanges/);

  assert.ok(scanFn, "silence ffmpeg scanner is missing");
  assert.ok(filterFn, "silence detect filter is missing");
  assert.match(scanFn[0], /seekStart\s*=\s*Number\(sourceIn \|\| 0\)/);
  assert.match(scanFn[0], /seekDuration\s*=\s*seekEnd > seekStart \? seekEnd - seekStart : 0/);
  assert.match(scanFn[0], /args\.push\("-ss", String\(seekStart\)\)/);
  assert.match(scanFn[0], /args\.push\("-t", String\(seekDuration\)\)/);
  assert.match(scanFn[0], /"-af", silenceDetectFilter\(thresholdDb, minDuration\)/);
  assert.doesNotMatch(scanFn[0], /silenceDetectFilter\(thresholdDb,\s*minDuration,\s*sourceIn,\s*sourceOut\)/);
  assert.match(scanFn[0], /offsetSilenceRanges\(parseFfmpegSilences\(stderr\), sourceIn\)/);
  assert.match(filterFn[0], /asetpts=PTS-STARTPTS/);
});

test("silence scan does not merge across audible fragments", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const mergeMatch = js.match(/function mergeTimelineRanges\(ranges, mergeGapSeconds\) \{([\s\S]*?)\n  function rangeTargetKey/);
  const sourceMatch = js.match(/function sourceSilencesToTimelineRanges\(sourceRanges, target, options\) \{([\s\S]*?)\n  async function analyzeSilenceForOriginalTarget/);
  const analyzeMatch = js.match(/async function analyzeSilenceForOriginalTarget\(originalTarget, options, cancelToken\) \{([\s\S]*?)\n  function markSilencePreviewStale/);
  const scanMatch = js.match(/async function scanSilenceRemoval\(\) \{([\s\S]*?)\n  function rangeSourceLabel/);

  assert.doesNotMatch(js, /SILENCE_RANGE_MERGE_GAP_SECONDS|function silenceRangeMergeGap/);
  assert.ok(mergeMatch, "mergeTimelineRanges with configurable gap is missing");
  assert.match(mergeMatch[1], /var gap = Number\(mergeGapSeconds\)/);
  assert.match(mergeMatch[1], /previous\.timelineEnd \+ gap/);
  assert.ok(sourceMatch, "source silence mapping is missing");
  assert.match(sourceMatch[1], /mergeTimelineRanges\(ranges\)/);
  assert.ok(analyzeMatch, "silence target analysis is missing");
  assert.match(analyzeMatch[1], /mergeTimelineRanges\(timelineRanges\)/);
  assert.ok(scanMatch, "scanSilenceRemoval is missing");
  assert.match(scanMatch[1], /mergeTimelineRanges\(allRanges\)/);
});

test("silence scan keeps long-video ranges instead of truncating to the first 180 detections", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const sourceMatch = js.match(/function sourceSilencesToTimelineRanges\(sourceRanges, target, options\) \{([\s\S]*?)\n  async function analyzeSilenceForOriginalTarget/);
  const analyzeMatch = js.match(/async function analyzeSilenceForOriginalTarget\(originalTarget, options, cancelToken\) \{([\s\S]*?)\n  function markSilencePreviewStale/);
  const applyMatch = js.match(/async function applySilenceRemoval\(\) \{([\s\S]*?)\n  function silenceRemovalPayload/);
  const optionsMatch = js.match(/function silenceApplyOptions\(options\) \{([\s\S]*?)\n  function setAllSilenceRangeChecks/);

  assert.ok(sourceMatch, "source silence mapping is missing");
  assert.ok(analyzeMatch, "analyzeSilenceForOriginalTarget is missing");
  assert.ok(applyMatch, "applySilenceRemoval is missing");
  assert.ok(optionsMatch, "silenceApplyOptions is missing");
  assert.match(js, /SILENCE_MAX_APPLY_RANGES\s*=\s*5000/);
  assert.doesNotMatch(analyzeMatch[1], /var maxRanges = 180/);
  assert.doesNotMatch(analyzeMatch[1], /timelineRanges = timelineRanges\.slice\(0,\s*maxRanges\)/);
  assert.match(sourceMatch[1], /return mergeTimelineRanges\(ranges\)/);
  assert.match(optionsMatch[1], /result\.maxRanges = SILENCE_MAX_APPLY_RANGES/);
  assert.match(applyMatch[1], /options:\s*silenceApplyOptions\(payload\)/);
  assert.match(applyMatch[1], /ranges\.length > SILENCE_MAX_APPLY_RANGES/);
});

test("silence host sorts all ranges before applying limits and fails closed on overflow", () => {
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const normalizeMatch = host.match(/function normalizeSilenceRanges\(payload, maxRanges\) \{([\s\S]*?)\n  function applySilenceRanges/);
  const applyMatch = host.match(/function applySilenceRanges\(payload\) \{([\s\S]*?)\n  function premiereUndoCommandId/);

  assert.ok(normalizeMatch, "normalizeSilenceRanges is missing");
  assert.ok(applyMatch, "applySilenceRanges is missing");
  assert.match(host, /function silencePayloadRangeCount\(payload\)/);
  assert.match(applyMatch[1], /if \(silencePayloadRangeCount\(payload \|\| \{\}\) > maxRanges\)/);
  assert.match(host, /Too many silence ranges to remove safely/);
  assert.doesNotMatch(normalizeMatch[1], /for \(i = 0; i < source\.length && ranges\.length < maxRanges; i \+= 1\)/);
  assert.match(normalizeMatch[1], /ranges\.sort\(function \(a, b\) \{ return b\.start - a\.start; \}\)/);
  assert.match(normalizeMatch[1], /if \(ranges\.length > maxRanges\)/);
  assert.match(normalizeMatch[1], /ranges = ranges\.slice\(0,\s*maxRanges\)/);
  assert.match(applyMatch[1], /integerNumber\(options\.maxRanges,\s*5000,\s*1,\s*10000\)/);
});

test("leading silence removal skips the start razor only at the real timeline origin", () => {
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const normalizeMatch = host.match(/function normalizeSilenceRanges\(payload, maxRanges\) \{([\s\S]*?)\n  function applySilenceRanges/);
  const applyMatch = host.match(/function applySilenceRanges\(payload\) \{([\s\S]*?)\n  function premiereUndoCommandId/);

  assert.ok(normalizeMatch, "normalizeSilenceRanges is missing");
  assert.ok(applyMatch, "applySilenceRanges is missing");
  assert.match(normalizeMatch[1], /touchesTimelineStart:\s*!!item\.touchesTimelineStart/);
  assert.match(applyMatch[1], /startCutSkipped/);
  assert.match(applyMatch[1], /if \(start > 0\.001\)/);
  assert.match(applyMatch[1], /startCutSkipped = true/);
  assert.match(applyMatch[1], /collectTargetTrackItems\(sequence,\s*range,\s*start - 0\.25,\s*end,\s*"inside",\s*targetMap\)/);
});

test("silence removal closes gaps with Premiere ripple removal instead of manual clip shifting", () => {
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const normalizeMatch = host.match(/function normalizeSilenceRanges\(payload, maxRanges\) \{([\s\S]*?)\n  function applySilenceRanges/);
  const applyMatch = host.match(/function applySilenceRanges\(payload\) \{([\s\S]*?)\n  function premiereUndoCommandId/);
  const removeMatch = host.match(/function removeItems\(items, stats, ripple\) \{([\s\S]*?)\n  function normalizeSilenceRanges/);

  assert.ok(normalizeMatch, "normalizeSilenceRanges is missing");
  assert.ok(applyMatch, "applySilenceRanges is missing");
  assert.ok(removeMatch, "removeItems with ripple control is missing");
  assert.match(normalizeMatch[1], /ranges\.sort\(function \(a, b\) \{ return b\.start - a\.start; \}\)/);
  assert.match(applyMatch[1], /processingOrder:\s*"back-to-front"/);
  assert.doesNotMatch(applyMatch[1], /removedOffset/);
  assert.match(applyMatch[1], /start = snapSecondsToFrame\(sequence,\s*range\.start\)/);
  assert.match(applyMatch[1], /end = snapSecondsToFrame\(sequence,\s*range\.end\)/);
  assert.match(applyMatch[1], /removedItems = removeItems\(items,\s*stats,\s*ripple\)/);
  assert.doesNotMatch(applyMatch[1], /shiftItems|laterItems|collectTargetTrackItems\(sequence,\s*range,\s*start,\s*end,\s*"after"/);
  assert.match(removeMatch[1], /item\.clip\.remove\(ripple \? 1 : 0,\s*1\)/);
});

test("silence apply rejects stale sequence targets before deleting timeline items", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const targetMatch = host.match(/function clipTarget\(sequence, clip, trackIndex, clipIndex, includeMediaPath\) \{([\s\S]*?)\n  function listAudioTargets/);
  const listMatch = host.match(/function listSilenceTargets\(payload\) \{([\s\S]*?)\n  function audioTimelineBounds/);
  const resolveMatch = host.match(/function resolveSilenceTargets\(payload\) \{([\s\S]*?)\n  function findAudioTarget/);
  const applyMatch = host.match(/function applySilenceRanges\(payload\) \{([\s\S]*?)\n  function premiereUndoCommandId/);
  const applyClientMatch = js.match(/async function applySilenceRemoval\(\) \{([\s\S]*?)\n  function silenceRemovalPayload/);

  assert.ok(targetMatch, "clipTarget is missing");
  assert.ok(listMatch, "listSilenceTargets is missing");
  assert.ok(resolveMatch, "resolveSilenceTargets is missing");
  assert.ok(applyMatch, "applySilenceRanges is missing");
  assert.ok(applyClientMatch, "applySilenceRemoval is missing");
  assert.match(host, /function silenceSequenceKeyFromPayload\(payload\)/);
  assert.match(host, /function ensureSilencePayloadMatchesSequence\(sequence,\s*payload\)/);
  assert.match(targetMatch[1], /sequenceKey:\s*identity\.sequenceKey/);
  assert.match(targetMatch[1], /sequenceFrameDuration:\s*sequenceFrameDurationSeconds\(sequence\)/);
  assert.match(listMatch[1], /var identity = sequenceIdentity\(sequence\)/);
  assert.match(listMatch[1], /sequenceKey:\s*identity\.sequenceKey/);
  assert.match(resolveMatch[1], /ensureSilencePayloadMatchesSequence\(sequence,\s*payload\)/);
  assert.match(applyMatch[1], /ensureSilencePayloadMatchesSequence\(sequence,\s*payload\)/);
  assert.match(host, /Active sequence changed\. Refresh silence clips and scan again\./);
  assert.match(js, /function silenceSequenceKeyFromTargets\(targets\)/);
  assert.match(applyClientMatch[1], /sequenceKey:\s*silenceSequenceKeyFromTargets\(state\.silencePreview\.targets\)/);
});

test("silence seek and apply preserve checked target identity", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const seekHostMatch = host.match(/function seekTimeline\(payload\) \{([\s\S]*?)\n  function mediaPathFromClip/);
  const targetMapMatch = host.match(/function targetMapFromPayload\(payload\) \{([\s\S]*?)\n  function targetLinkedVideoTrackIndices/);
  const normalizeMatch = host.match(/function normalizeSilenceRanges\(payload, maxRanges\) \{([\s\S]*?)\n  function applySilenceRanges/);
  const seekClientMatch = js.match(/async function seekSilenceRange\(rangeId, options\) \{([\s\S]*?)\n  async function applySilenceRemoval/);

  assert.ok(seekHostMatch, "seekTimeline is missing");
  assert.match(seekHostMatch[1], /expectedKey = String\(firstValue\(payload \|\| \{\}, \["sequenceKey"\]/);
  assert.match(seekHostMatch[1], /expectedKey && identity\.sequenceKey && expectedKey !== identity\.sequenceKey/);
  assert.ok(seekClientMatch, "seekSilenceRange is missing");
  assert.match(seekClientMatch[1], /sequenceKey:\s*silenceSequenceKeyFromTargets\(state\.silencePreview \? state\.silencePreview\.targets : \[\]\)/);
  assert.ok(targetMapMatch, "targetMapFromPayload is missing");
  assert.match(targetMapMatch[1], /parts = target\.parts \|\| \[\]/);
  assert.match(targetMapMatch[1], /map\[String\(parts\[j\]\.id\)\] = parts\[j\]/);
  assert.ok(normalizeMatch, "normalizeSilenceRanges is missing");
  assert.match(normalizeMatch[1], /sourceClips:\s*isArray\(item\.sourceClips\) \? item\.sourceClips : \[\]/);
  assert.match(normalizeMatch[1], /targetIds:\s*isArray\(item\.targetIds\) \? item\.targetIds : \[\]/);
});

test("silence apply validates target intersection and frame duration before cutting", () => {
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const snapMatch = host.match(/function snapSecondsToFrame\(sequence, seconds\) \{([\s\S]*?)\n  function padTimePart/);
  const manualMatch = host.match(/function manualTimecode\(sequence, seconds\) \{([\s\S]*?)\n  function timecodeForSequence/);
  const applyMatch = host.match(/function applySilenceRanges\(payload\) \{([\s\S]*?)\n  function premiereUndoCommandId/);

  assert.ok(snapMatch, "snapSecondsToFrame is missing");
  assert.ok(manualMatch, "manualTimecode is missing");
  assert.ok(applyMatch, "applySilenceRanges is missing");
  assert.match(host, /function silenceRangeIntersectsTarget\(range,\s*target,\s*start,\s*end,\s*tolerance\)/);
  assert.match(host, /function ensureSilenceRangeCanDelete\(range,\s*targetMap,\s*start,\s*end,\s*frameDuration\)/);
  assert.match(applyMatch[1], /frameDuration = sequenceFrameDurationSeconds\(sequence\)/);
  assert.match(applyMatch[1], /ensureSilenceRangeCanDelete\(range,\s*targetMap,\s*start,\s*end,\s*frameDuration\)/);
  assert.match(host, /does not overlap the scanned target clip/);
  assert.match(snapMatch[1], /frameDuration = sequenceFrameDurationSeconds\(sequence\)/);
  assert.match(snapMatch[1], /Math\.round\(seconds \/ frameDuration\) \* frameDuration/);
  assert.match(manualMatch[1], /wholeSeconds = Math\.floor\(seconds\)/);
  assert.match(manualMatch[1], /frame = Math\.min\(nominalFps - 1,\s*Math\.round\(fraction \/ frameDuration\)\)/);
  assert.doesNotMatch(manualMatch[1], /Math\.floor\(totalFrames \/ nominalFps\)/);
});

test("silence razor fallback timecode avoids rounded-fps drift on long non-integer sequences", () => {
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const manualMatch = host.match(/function manualTimecode\(sequence, seconds\) \{([\s\S]*?)\n  function timecodeForSequence/);

  assert.ok(manualMatch, "manualTimecode is missing");
  assert.match(host, /function sequenceFrameDurationSeconds\(sequence\)/);
  assert.match(manualMatch[1], /frameDuration = sequenceFrameDurationSeconds\(sequence\)/);
  assert.match(manualMatch[1], /wholeSeconds = Math\.floor\(seconds\)/);
  assert.match(manualMatch[1], /frame = Math\.min\(nominalFps - 1,\s*Math\.round\(fraction \/ frameDuration\)\)/);
  assert.doesNotMatch(manualMatch[1], /Math\.round\(fps\)/);
  assert.doesNotMatch(manualMatch[1], /Math\.floor\(totalFrames \/ nominalFps\)/);
});

test("silence range navigation supports timeline focus and arrow-key range stepping", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const renderMatch = js.match(/function renderSilenceRanges\(ranges\) \{([\s\S]*?)\n  function appendRangeMetric/);
  const moveMatch = js.match(/function moveSilenceRangeSelection\(direction, sourceRow\) \{([\s\S]*?)\n  function moveSilenceRangeFocus/);
  const keyMatch = js.match(/function handleSilenceRangeListKeydown\(event\) \{([\s\S]*?)\n  function renderSilenceRanges/);
  const activeMatch = js.match(/function setActiveSilenceRange\(rangeId\) \{([\s\S]*?)\n  async function seekSilenceRange/);
  const seekMatch = js.match(/async function seekSilenceRange\(rangeId, options\) \{([\s\S]*?)\n  async function applySilenceRemoval/);
  const focusMatch = host.match(/function focusTimelinePanel\(\) \{([\s\S]*?)\n  function seekTimeline/);

  assert.ok(renderMatch, "renderSilenceRanges is missing");
  assert.ok(moveMatch, "moveSilenceRangeSelection is missing");
  assert.ok(keyMatch, "handleSilenceRangeListKeydown is missing");
  assert.ok(activeMatch, "setActiveSilenceRange is missing");
  assert.ok(seekMatch, "seekSilenceRange is missing");
  assert.ok(focusMatch, "focusTimelinePanel is missing");
  assert.match(js, /activeSilenceRangeId:\s*""/);
  assert.match(js, /on\(els\.silenceRangeList,\s*"keydown",\s*handleSilenceRangeListKeydown\)/);
  assert.match(renderMatch[1], /event\.key === "ArrowDown"/);
  assert.match(renderMatch[1], /event\.key === "ArrowUp"/);
  assert.match(renderMatch[1], /setAttribute\("role",\s*"option"\)/);
  assert.match(moveMatch[1], /selectedSilenceRangeRow\(\)/);
  assert.match(moveMatch[1], /setActiveSilenceRange\(nextId\)/);
  assert.match(moveMatch[1], /scrollIntoView\(\{ block: "nearest" \}\)/);
  assert.match(moveMatch[1], /seekSilenceRange\(nextId,\s*\{ keepPanelFocus: true \}\)/);
  assert.match(keyMatch[1], /event\.preventDefault\(\)/);
  assert.match(keyMatch[1], /moveSilenceRangeSelection\(1\)/);
  assert.match(keyMatch[1], /moveSilenceRangeSelection\(-1\)/);
  assert.match(activeMatch[1], /var activeId = String\(rangeId \|\| ""\)/);
  assert.match(activeMatch[1], /state\.activeSilenceRangeId = activeId/);
  assert.match(activeMatch[1], /setAttribute\("aria-selected"/);
  assert.match(seekMatch[1], /blurActiveElementForPremiereKeys\(\)/);
  assert.match(focusMatch[1], /findMenuCommandId\("Timeline"\)/);
  assert.match(host, /focusTimelinePanel\(\);\s*return \{\s*time:/);
});

test("silence settings changes immediately invalidate scanned ranges and show padding", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const formatResult = js.match(/function formatSilenceResult\(data\)[\s\S]*?\n  function setSilenceStatus/);
  const applyMatch = js.match(/async function applySilenceRemoval\(\) \{([\s\S]*?)\n  function silenceRemovalPayload/);

  assert.match(js, /on\(els\.silenceMinDurationInput,\s*"input",\s*handleSilenceSettingChange\)/);
  assert.match(js, /on\(els\.silencePaddingInput,\s*"input",\s*handleSilenceSettingChange\)/);
  assert.match(js, /on\(els\.silenceMinDurationInput,\s*"change",\s*handleSilenceSettingChange\)/);
  assert.match(js, /on\(els\.silencePaddingInput,\s*"change",\s*handleSilenceSettingChange\)/);
  assert.match(js, /function handleSilenceSettingChange\(\)[\s\S]*?updateSilenceDefaultSummary\(\)[\s\S]*?markSilencePreviewStale\(\)/);
  assert.match(js, /function silenceSettingsSignature\(options\)/);
  assert.ok(applyMatch, "apply silence removal function is missing");
  assert.match(applyMatch[1], /silenceSettingsSignature\(silenceRemovalPayload\(\)\)/);
  assert.match(applyMatch[1], /silenceSettingsSignature\(state\.silencePreview\.options\)/);
  assert.match(applyMatch[1], /설정이 바뀌었습니다[\s\S]*?다시 스캔/);
  assert.ok(formatResult, "formatSilenceResult is missing");
  assert.match(formatResult[0], /formatSeconds\(result\.padding \|\| 0\)/);
});

test("subtitle tool is presented before silence removal while zoom remains hidden", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const sidebarMatch = html.match(/<aside class="tool-sidebar"[\s\S]*?<\/aside>/);
  const subtitleIndex = sidebarMatch ? sidebarMatch[0].indexOf('id="subtitleToolButton"') : -1;
  const zoomIndex = sidebarMatch ? sidebarMatch[0].indexOf('id="zoomInToolButton"') : -1;
  const silenceIndex = sidebarMatch ? sidebarMatch[0].indexOf('id="silenceToolButton"') : -1;

  assert.ok(sidebarMatch, "tool sidebar is missing");
  assert.equal(zoomIndex, -1, "zoom tool should stay hidden from the sidebar");
  assert.ok(subtitleIndex >= 0 && subtitleIndex < silenceIndex, "subtitle should remain before silence removal");
  assert.match(sidebarMatch[0], /<strong>자막<\/strong>/);
  assert.match(sidebarMatch[0], /<small>WhisperX<\/small>/);
  assert.doesNotMatch(sidebarMatch[0], /<strong>자막\/NG<\/strong>/);
});

test("subtitle models are limited to large-v3-turbo and medium", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const selectMatch = html.match(/<select id="subtitleModelInput">([\s\S]*?)<\/select>/);
  const values = selectMatch ? [...selectMatch[1].matchAll(/<option value="([^"]+)"/g)].map((match) => match[1]) : [];

  assert.deepEqual(values, ["large-v3-turbo", "medium"]);
  assert.match(js, /SUBTITLE_ALLOWED_MODELS\s*=\s*\["large-v3-turbo",\s*"medium"\]/);
  assert.match(js, /function normalizeSubtitleModel\(model\)/);
  assert.match(js, /normalizeSubtitleModel\(els\.subtitleModelInput/);
  assert.doesNotMatch(selectMatch ? selectMatch[1] : "", /small|large-v3"/);
});

test("subtitle engine is wired to WhisperX", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

  assert.match(html, /WhisperX 자동 설치\/복구/);
  assert.match(html, /id="subtitleStatusWhisperx"/);
  assert.match(html, /id="subtitleStatusGpu"/);
  assert.doesNotMatch(html, /id="subtitleEngineStatus"|id="subtitleGpuNotice"|class="subtitle-engine-strip"/);
  assert.match(js, /findWhisperxRunner/);
  assert.match(js, /runWhisperx/);
  assert.match(js, /PREMIERE_AGENT_WHISPERX/);
  assert.match(js, /"whisperx"/);
  assert.doesNotMatch(js, /findFasterWhisperRunner/);
  assert.doesNotMatch(js, /runFasterWhisper/);
});

test("WhisperX installer exposes staged progress and a usable cancel action", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const progressMatch = html.match(/<div id="subtitleInstallProgress"[\s\S]*?<\/ol>\s*<\/div>/);
  const availabilityMatch = js.match(/function refreshSubtitleActionAvailability\(\) \{([\s\S]*?)\n  function setTtsStatus/);
  const installMatch = js.match(/async function installWhisperxFromPanel\(\) \{([\s\S]*?)\n  async function ensureSubtitleEngineReadyForGeneration/);

  assert.ok(progressMatch, "WhisperX install progress surface is missing");
  assert.match(progressMatch[0], /role="progressbar"/);
  assert.match(progressMatch[0], /id="subtitleInstallProgressBar"/);
  assert.match(progressMatch[0], /id="subtitleInstallProgressPercent"/);
  for (const stage of ["python", "venv", "pip", "torch", "whisperx", "ffmpeg", "verify"]) {
    assert.match(progressMatch[0], new RegExp(`data-subtitle-install-stage="${stage}"`));
  }
  assert.ok(availabilityMatch, "subtitle action availability function is missing");
  assert.match(availabilityMatch[1], /subtitleInstallProcess/);
  assert.match(availabilityMatch[1], /설치 중지/);
  assert.ok(installMatch, "WhisperX install click handler is missing");
  assert.match(installMatch[1], /cancelWhisperxInstaller\(\)/);
});

test("WhisperX installer output maps to deterministic user-facing stages", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const functionMatch = js.match(/function subtitleInstallProgressFromOutput\(chunk\) \{[\s\S]*?\n  \}/);

  assert.ok(functionMatch, "subtitleInstallProgressFromOutput is missing");
  const sandbox = {};
  vm.runInNewContext(`${functionMatch[0]}; result = subtitleInstallProgressFromOutput;`, sandbox);

  const cases = [
    ["[WhisperX Install] Python checking", "python", 10],
    ["[WhisperX Install] Creating or checking venv", "venv", 25],
    ["[WhisperX Install] Upgrading pip", "pip", 35],
    ["[WhisperX Install] Installing torch torchvision torchaudio", "torch", 50],
    ["[WhisperX Install] Installing WhisperX", "whisperx", 70],
    ["[WhisperX Install] Downloading FFmpeg from https://example.test/ffmpeg.zip", "ffmpeg", 85],
    ["[WhisperX Install] Prefetching and verifying the default Korean WhisperX models", "verify", 95],
    ["[WhisperX Install] Installation verification", "verify", 95],
    ["[WhisperX Install] WhisperX installation completed.", "complete", 100]
  ];

  for (const [line, stage, percent] of cases) {
    const actual = sandbox.result(line);
    assert.equal(actual.stage, stage, line);
    assert.equal(actual.percent, percent, line);
    assert.ok(actual.title, line);
    assert.ok(actual.detail, line);
  }
});

test("WhisperX detection falls back to a healthy legacy managed venv during runtime migration", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const functionMatch = js.match(/function managedWhisperxRunner\(\) \{[\s\S]*?\n  \}/);
  const preferred = "C:\\TFAgent\\envs\\whisperx\\.venv\\Scripts\\python.exe";
  const legacy = "C:\\TFAgent\\tools\\python\\.venv\\Scripts\\python.exe";
  const staleRunner = "C:\\TFAgent\\tools\\subtitle\\whisperx.cmd";
  let candidates = [preferred, legacy];
  let healthyPaths = new Set([legacy]);
  const sandbox = {
    managedWhisperxPythonPath: () => preferred,
    managedWhisperxPythonPaths: () => candidates,
    managedWhisperxCommandPath: () => staleRunner,
    quickCommandOk: (pythonPath) => healthyPaths.has(pythonPath)
  };

  assert.ok(functionMatch, "managedWhisperxRunner is missing");
  vm.runInNewContext(`${functionMatch[0]}; result = managedWhisperxRunner;`, sandbox);

  let result = sandbox.result();
  assert.ok(result, "healthy legacy WhisperX should remain usable during migration");
  assert.equal(result.pythonCommand, legacy);
  assert.equal(result.command, legacy, "legacy fallback must not execute a stale isolated-venv wrapper");
  assert.deepEqual(Array.from(result.args), ["-m", "whisperx"]);
  assert.equal(result.kind, "managed");

  healthyPaths = new Set([preferred, legacy]);
  result = sandbox.result();
  assert.equal(result.pythonCommand, preferred, "healthy isolated venv should take precedence");

  healthyPaths = new Set();
  assert.equal(sandbox.result(), null, "broken candidates must trigger repair instead of being trusted");

  candidates = [];
  assert.equal(sandbox.result(), null, "a fresh machine must report WhisperX as missing");
});

test("WhisperX installer unlocks after exit even when close never arrives", async () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const start = js.indexOf("  function runWhisperxInstaller(scriptPath)");
  const end = js.indexOf("\n  async function installWhisperxFromPanel()", start);
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.pid = 4242;
  child.kill = () => true;
  const sandbox = {
    process: { platform: "win32" },
    node: { childProcess: { spawn: () => child } },
    state: {
      subtitleInstallProcess: null,
      subtitleInstallCancelRequested: false
    },
    SUBTITLE_TRANSCRIBE_TIMEOUT_MS: 5_000,
    appendLimitedText: (previous, chunk) => String(previous || "") + String(chunk || ""),
    lastUsefulLine: (text) => String(text || "").trim(),
    subtitleInstallProgressFromOutput: () => ({ stage: "python", percent: 10, title: "Python 확인", detail: "Python checking" }),
    setSubtitleInstallProgress: () => {},
    setSubtitleStatus: () => {},
    refreshSubtitleActionAvailability: () => {},
    killWhisperxInstallerProcess: () => true,
    tailText: (text) => String(text || ""),
    setTimeout,
    clearTimeout
  };

  assert.ok(start >= 0 && end > start, "runWhisperxInstaller source block is missing");
  vm.runInNewContext(`${js.slice(start, end)}; result = runWhisperxInstaller;`, sandbox);
  const resultPromise = sandbox.result("install-whisperx.ps1");
  child.stdout.emit("data", "[WhisperX Install] Python checking\n");
  child.emit("exit", 0);

  const output = await resultPromise;
  assert.match(output, /Python checking/);
});

test("WhisperX transcription is GPU-only", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const detectMatch = js.match(/function detectWhisperxAcceleration\(runner\) \{([\s\S]*?)\n  function managedWhisperxCommandPath/);

  assert.ok(detectMatch, "detectWhisperxAcceleration block is missing");
  assert.match(detectMatch[1], /device:\s*"cuda"/);
  assert.match(detectMatch[1], /computeType:\s*"float16"/);
  assert.match(detectMatch[1], /throw new Error\("WhisperX GPU/);
  assert.doesNotMatch(detectMatch[1], /device:\s*"cpu"/);
  assert.doesNotMatch(detectMatch[1], /computeType:\s*"int8"/);
  assert.doesNotMatch(detectMatch[1], /CPU \/ int8/);
  assert.match(js, /args\.push\("--device",\s*"cuda"\)/);
  assert.match(js, /args\.push\("--compute_type",\s*"float16"\)/);
});

test("subtitle engine status uses async GPU probing to avoid blocking tab switches", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const statusMatch = js.match(/async function refreshSubtitleEngineStatus\(\) \{([\s\S]*?)\n  function subtitleInstallScriptPath/);
  const runMatch = js.match(/async function runWhisperx\(wavPath, options, runDir\) \{([\s\S]*?)\n  function readSubtitlePreview/);

  assert.match(js, /async function detectWhisperxAccelerationAsync\(runner\)/);
  assert.match(js, /async function commandOutputAsync\(command,\s*args,\s*timeoutMs\)/);
  assert.ok(statusMatch, "refreshSubtitleEngineStatus is missing");
  assert.match(statusMatch[1], /await detectWhisperxAccelerationAsync\(runner\)/);
  assert.doesNotMatch(statusMatch[1], /detectWhisperxAcceleration\(runner\)/);
  assert.ok(runMatch, "runWhisperx is missing");
  assert.match(runMatch[1], /await detectWhisperxAccelerationAsync\(runner\)/);
});

test("subtitle generation exposes WhisperX language selection and defaults to Korean", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const selectMatch = html.match(/<select id="subtitleLanguageInput">([\s\S]*?)<\/select>/);
  const payloadMatch = js.match(/function subtitlePayload\(\) \{([\s\S]*?)\n  function subtitleInstallHint/);
  const runMatch = js.match(/async function runWhisperx\(wavPath, options, runDir\) \{([\s\S]*?)\n  function readSubtitlePreview/);

  assert.ok(selectMatch, "subtitle language select is missing");
  assert.ok(payloadMatch, "subtitlePayload is missing");
  assert.ok(runMatch, "runWhisperx is missing");
  assert.match(selectMatch[1], /<option value="auto">[\s\S]*?<\/option>/);
  assert.match(selectMatch[1], /<option value="ko" selected>[\s\S]*?<\/option>/);
  assert.match(selectMatch[1], /<option value="en">[\s\S]*?<\/option>/);
  assert.match(selectMatch[1], /<option value="ja">[\s\S]*?<\/option>/);
  assert.match(selectMatch[1], /<option value="zh">[\s\S]*?<\/option>/);
  assert.match(payloadMatch[1], /subtitleLanguageInput[\s\S]*?\|\| "ko"/);
  assert.match(payloadMatch[1], /:\s*"ko"/);
  assert.match(runMatch[1], /options\.language && options\.language !== "auto"/);
});

test("subtitle workflow removes the NG candidate finder", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

  assert.doesNotMatch(html, /id="scanNgCandidatesButton"/);
  assert.doesNotMatch(html, />NG 후보 찾기</);
  assert.doesNotMatch(html, /id="ngCandidateList"/);
  assert.doesNotMatch(html, /aria-label="NG 후보"/);
  assert.doesNotMatch(js, /"scanNgCandidatesButton"/);
  assert.doesNotMatch(js, /function scanNgCandidatesFromSubtitle\(\)/);
  assert.doesNotMatch(js, /on\(els\.scanNgCandidatesButton/);
});

test("subtitle workflow keeps NG analysis internal without exposing an NG tab", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const generateMatch = js.match(/async function generateSubtitleFromSelection\(\) \{([\s\S]*?)\n  function formatSubtitleImportResult/);
  const restoreHistoryMatch = js.match(/function restoreSubtitleHistoryRecord\(record\) \{([\s\S]*?)\n  async function refreshSubtitleProjectHistory/);
  const restoreBackupMatch = js.match(/function restoreSubtitleBackup\(backup\) \{([\s\S]*?)\n  async function defaultSubtitleExportDirectory/);
  const renderMatch = js.match(/function renderSubtitleNgCandidates\(\) \{([\s\S]*?)\n  function subtitleHistoryRecordById/);
  const seekMatch = js.match(/async function seekSubtitleNgCandidate\(candidateId\) \{([\s\S]*?)\n  async function createSubtitleNgMarkers/);
  const markerMatch = js.match(/async function createSubtitleNgMarkers\(\) \{([\s\S]*?)\n  function subtitleHistoryRecordById/);

  assert.doesNotMatch(html, /data-subtitle-subtab="ngCandidates"/);
  assert.doesNotMatch(html, /data-subtitle-panel="ngCandidates"/);
  assert.doesNotMatch(html, /id="subtitleNgCandidateList"/);
  assert.doesNotMatch(html, /id="createSubtitleNgMarkersButton"/);
  assert.match(js, /"subtitleNgCandidateList"/);
  assert.match(js, /"createSubtitleNgMarkersButton"/);
  assert.match(js, /subtitleNgCandidates:\s*\[\]/);
  assert.match(js, /function refreshSubtitleNgCandidates\(\)/);
  assert.match(js, /subtitleNgModel\.detectNgCandidates/);
  assert.ok(generateMatch, "generateSubtitleFromSelection is missing");
  assert.ok(restoreHistoryMatch, "restoreSubtitleHistoryRecord is missing");
  assert.ok(restoreBackupMatch, "restoreSubtitleBackup is missing");
  assert.match(generateMatch[1], /refreshSubtitleNgCandidates\(\)/);
  assert.match(restoreHistoryMatch[1], /applySubtitleVariantToCurrentResult\(state\.subtitlePreviewVariant\)/);
  assert.match(restoreBackupMatch[1], /applySubtitleVariantToCurrentResult\(state\.subtitlePreviewVariant\)/);
  assert.match(js, /function renderSubtitlePreviewForSelectedVariant\(\) \{[\s\S]*refreshSubtitleNgCandidates\(\)/);
  assert.ok(renderMatch, "renderSubtitleNgCandidates is missing");
  assert.match(renderMatch[1], /subtitlePreviewTimecode\(candidate\)/);
  assert.match(renderMatch[1], /candidate\.reason/);
  assert.match(renderMatch[1], /candidate\.keyword/);
  assert.match(renderMatch[1], /candidate\.text/);
  assert.match(renderMatch[1], /감지된 NG 후보가 없습니다/);
  assert.match(renderMatch[1], /data-subtitle-ng-candidate-id/);
  assert.ok(seekMatch, "seekSubtitleNgCandidate is missing");
  assert.match(seekMatch[1], /hostJsonCall\("seekTimeline"/);
  assert.match(seekMatch[1], /time:\s*subtitleNgCandidateTimelineTime\(candidate\)/);
  assert.match(js, /function subtitleNgCandidateTimelineTime\(candidate\)/);
  assert.match(js, /target\.timelineStart/);
  assert.ok(markerMatch, "createSubtitleNgMarkers is missing");
  assert.match(markerMatch[1], /hostJsonCall\("createSubtitleNgMarkers"/);
  assert.match(js, /on\(els\.createSubtitleNgMarkersButton,\s*"click",\s*createSubtitleNgMarkers\)/);
  assert.match(host, /function createSubtitleNgMarkers\(jsonString\)/);
  assert.match(host, /createSubtitleNgMarkers:\s*function \(jsonString\)/);
  assert.match(css, /\.subtitle-ng-list/);
  assert.match(css, /\.subtitle-ng-item/);
  assert.doesNotMatch(js, /setSubtitleCaptionColor|captionColor/i);
});

test("subtitle controls keep source refresh usable while engine status is checked", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const openMatch = extractFunction(js, "openSubtitleWorkflow");
  const availabilityMatch = extractFunction(js, "refreshSubtitleActionAvailability");

  assert.match(js, /subtitleEngineBusy:\s*false/);
  assert.match(js, /subtitleSourceBusy:\s*false/);
  assert.match(js, /subtitleProjectSequences:\s*\[\]/);
  assert.match(js, /subtitleValidatedSequenceKey:\s*""/);
  assert.match(js, /function setSubtitleEngineBusy\(isBusy\)/);
  assert.match(js, /function setSubtitleSourceBusy\(isBusy\)/);
  assert.ok(openMatch, "openSubtitleWorkflow is missing");
  assert.match(openMatch[1], /refreshSubtitleSequences\(\{\s*silent:\s*true,\s*preferActive:\s*true\s*\}\)/);
  assert.doesNotMatch(openMatch[1], /syncSubtitleToActiveSequence/);
  assert.match(openMatch[1], /refreshSubtitleEngineStatus\(\)/);
  assert.doesNotMatch(openMatch[1], /!state\.subtitleTargets\.length && !state\.subtitleBusy/);
  assert.ok(availabilityMatch, "subtitle action availability function is missing");
  assert.match(availabilityMatch[1], /renderSubtitleRefreshGate\(\)/);
  assert.match(availabilityMatch[1], /generateSubtitleButton\.disabled[\s\S]*?subtitleBusy/);
  assert.doesNotMatch(availabilityMatch[1], /generateSubtitleButton\.disabled[\s\S]*?!selectedSubtitleTarget\(\)/);
  assert.match(availabilityMatch[1], /currentClipRadio[\s\S]*?subtitleCurrentClipRangeDisabled\(\)/);
  assert.match(availabilityMatch[1], /refreshSubtitleStatusButton\.disabled\s*=\s*false/);
});

test("subtitle sequence binding follows the active Premiere timeline and keeps explicit alternate apply", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const openMatch = extractFunction(js, "openSubtitleWorkflow");
  const renderGateMatch = extractFunction(js, "renderSubtitleRefreshGate");
  const selectionMatch = extractFunction(js, "handleSubtitleSequenceSelectionChange");
  const sequenceRefreshMatch = extractFunction(js, "refreshSubtitleSequences");
  const activeSyncMatch = extractFunction(js, "syncSubtitleToActiveSequence");
  const applyMatch = extractFunction(js, "applySelectedSubtitleSequence");
  const sourceRefreshMatch = extractFunction(js, "refreshSubtitleSources");

  assert.match(html, /id="refreshSubtitleSequencesButton"[^>]*>\uC2DC\uD000\uC2A4 \uBAA9\uB85D \uAC31\uC2E0<\/button>/);
  assert.doesNotMatch(html, /id="syncSubtitleToActiveButton"/);
  assert.match(html, /id="refreshSubtitleGateButton"[^>]*>\uC774 \uC2DC\uD000\uC2A4\uB85C \uC791\uC5C5<\/button>/);
  assert.match(html, /id="subtitleDetail"[^>]*class="[^"]*sequence-workflow-pending[^"]*"/);
  assert.match(html, /id="subtitleSelectedSequenceSummary"/);
  assert.match(css, /\.subtitle-sequence-link-current strong\s*\{[^}]*overflow-wrap:\s*anywhere;[^}]*white-space:\s*normal/);
  assert.doesNotMatch(css, /\.subtitle-sequence-link-current strong\s*\{[^}]*text-overflow:\s*ellipsis/);
  assert.doesNotMatch(html, /\uC120\uD0DD \uC2DC\uD000\uC2A4 \uC0C8\uB85C\uACE0\uCE68/);
  assert.doesNotMatch(html, /\uC120\uD0DD \uC2DC\uD000\uC2A4\uB85C \uC0C8\uB85C\uACE0\uCE68/);
  assert.doesNotMatch(js, /subtitleAutoApplyTimer|scheduleSubtitleSequenceAutoApply/);
  assert.match(js, /on\(els\.refreshSubtitleSequencesButton,\s*"click",\s*refreshSubtitleSequencesFromButton\)/);
  assert.match(js, /function refreshSubtitleSequencesFromButton\(\) \{\s*return refreshSubtitleSequences\(\{ preferActive: true \}\);\s*\}/);
  assert.doesNotMatch(js, /"syncSubtitleToActiveButton"/);
  assert.match(js, /on\(els\.refreshSubtitleGateButton,\s*"click",\s*applySelectedSubtitleSequenceFromButton\)/);
  assert.match(js, /function applySelectedSubtitleSequenceFromButton\(\) \{\s*return refreshActiveSequenceThenRun\(refreshSubtitleSequences, applySelectedSubtitleSequenceForced\);\s*\}/);
  assert.match(js, /function applySelectedSubtitleSequenceForced\(\) \{\s*return applySelectedSubtitleSequence\(\{ force: true \}\);\s*\}/);
  assert.ok(openMatch, "openSubtitleWorkflow is missing");
  assert.ok(renderGateMatch, "renderSubtitleRefreshGate is missing");
  assert.ok(selectionMatch, "subtitle sequence selection handler is missing");
  assert.ok(sequenceRefreshMatch, "refreshSubtitleSequences is missing");
  assert.ok(activeSyncMatch, "syncSubtitleToActiveSequence is missing");
  assert.ok(applyMatch, "applySelectedSubtitleSequence is missing");
  assert.ok(sourceRefreshMatch, "refreshSubtitleSources is missing");
  assert.match(openMatch[1], /refreshSubtitleSequences\(\{\s*silent:\s*true,\s*preferActive:\s*true\s*\}\)/);
  assert.doesNotMatch(openMatch[1], /syncSubtitleToActiveSequence/);
  assert.doesNotMatch(openMatch[1], /applySelectedSubtitleSequence|autoApply/);
  assert.match(renderGateMatch[1], /els\.subtitleRefreshGate\.hidden\s*=\s*false/);
  assert.match(renderGateMatch[1], /classList\.toggle\("is-verified",\s*!needsGate\)/);
  assert.match(renderGateMatch[1], /classList\.toggle\("is-conflict",\s*hasConflict\)/);
  assert.match(renderGateMatch[1], /subtitleDetail\.classList\.toggle\("sequence-workflow-pending",\s*needsGate\)/);
  assert.doesNotMatch(renderGateMatch[1], /syncSubtitleToActiveButton/);
  assert.doesNotMatch(renderGateMatch[1], /subtitleRefreshGate\.hidden\s*=\s*!needsGate/);
  assert.match(renderGateMatch[1], /subtitleSetupGrid\.hidden\s*=\s*needsGate/);
  assert.match(renderGateMatch[1], /subtitleGenerateActions\.hidden\s*=\s*needsGate/);
  assert.doesNotMatch(selectionMatch[1], /applySelectedSubtitleSequence|autoApply/);
  assert.doesNotMatch(sequenceRefreshMatch[1], /shouldAutoApply|scheduleSubtitleSequenceAutoApply/);
  assert.match(sequenceRefreshMatch[1], /settings\.preferActive\s*!==\s*false/);
  assert.match(activeSyncMatch[1], /refreshSubtitleSequences\(\{\s*silent:\s*true,\s*preferActive:\s*true\s*\}\)/);
  assert.match(activeSyncMatch[1], /refreshSubtitleSources\(\{\s*force:\s*true,\s*requireActiveSequence:\s*true\s*\}\)/);
  assert.match(applyMatch[1], /refreshSubtitleSources\(settings\)/);
  assert.match(sourceRefreshMatch[1], /refreshSubtitleSequences\(\{\s*silent:\s*true\s*\}\)/);
  assert.match(sourceRefreshMatch[1], /appliedSequence = await openSelectedSubtitleSequenceForRefresh\(\)/);
  assert.match(sourceRefreshMatch[1], /openedFromInactive/);
  assert.match(css, /\.subtitle-refresh-gate\.is-verified\s*\{/);
  assert.match(css, /\.subtitle-sequence-link\.is-conflict\s*\{/);
  assert.match(css, /#subtitleDetail\.sequence-workflow-pending \.subtitle-workflow-stepper,[\s\S]*?#subtitleDetail\.sequence-workflow-pending \.subtitle-command-dock\s*\{\s*display:\s*none/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.subtitle-sequence-link/);
});

test("subtitle generation stays gated while sequence sources are refreshing", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const availabilityMatch = js.match(/function refreshSubtitleActionAvailability\(\) \{([\s\S]*?)\n  function setTtsStatus/);
  const disabledReasonMatch = js.match(/function subtitleGenerationDisabledReason\(\) \{([\s\S]*?)\n  function refreshSubtitleActionAvailability/);
  const refreshMatch = js.match(/async function refreshSubtitleSources\((?:options)?\) \{([\s\S]*?)\n  function renderSubtitleSources/);
  const generateMatch = js.match(/async function generateSubtitleFromSelection\(\) \{([\s\S]*?)\n  function formatSubtitleImportResult/);

  assert.ok(availabilityMatch, "subtitle action availability function is missing");
  assert.ok(disabledReasonMatch, "subtitle disabled reason function is missing");
  assert.ok(refreshMatch, "refreshSubtitleSources is missing");
  assert.ok(generateMatch, "generateSubtitleFromSelection is missing");
  assert.match(availabilityMatch[1], /subtitleGenerationDisabledReason\(\)/);
  assert.match(disabledReasonMatch[1], /state\.subtitleSequenceListBusy \|\| state\.subtitleSourceBusy/);
  assert.match(disabledReasonMatch[1], /subtitleTargetsValidatedForSelection\(\)/);
  assert.match(availabilityMatch[1], /generateSubtitleButton\.disabled\s*=\s*subtitleBusy \|\| !!generateDisabledReason/);
  assert.match(availabilityMatch[1], /generateSubtitleButton\.title\s*=/);
  assert.match(refreshMatch[1], /state\.subtitleSourceRefreshPromise/);
  assert.match(refreshMatch[1], /return state\.subtitleSourceRefreshPromise/);
  assert.doesNotMatch(generateMatch[1], /state\.subtitleBusy\s*\|\|\s*state\.subtitleSourceBusy/);
  assert.match(generateMatch[1], /if \(state\.subtitleSourceBusy\) \{[\s\S]*?throw new Error\("시퀀스 새로고침이 끝난 뒤 다시 실행하세요\."\)/);
  assert.doesNotMatch(generateMatch[1], /await refreshSubtitleSources\(\{\s*allowDuringSubtitleBusy:\s*true\s*\}\)/);
});

test("subtitle generation accepts the selected refreshed range instead of requiring In Out", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const targetMatch = js.match(/function hasSubtitleGenerationTarget\(\) \{([\s\S]*?)\n  function updateSubtitleSourceSummary/);
  const generateMatch = js.match(/async function generateSubtitleFromSelection\(\) \{([\s\S]*?)\n  function formatSubtitleImportResult/);

  assert.ok(targetMatch, "subtitle generation target guard is missing");
  assert.ok(generateMatch, "generateSubtitleFromSelection is missing");
  assert.match(targetMatch[1], /selectedSubtitleTarget\(\)/);
  assert.doesNotMatch(js, /function hasSubtitleInOutRange\(\)/);
  assert.match(generateMatch[1], /if \(!hasSubtitleGenerationTarget\(\)\) \{[\s\S]*?setSubtitleStatus\("자막 생성 구간을 선택한 뒤 자막 생성을 실행하세요\.", true\);[\s\S]*?return;/);
  assert.ok(
    generateMatch[1].indexOf("!hasSubtitleGenerationTarget()") < generateMatch[1].indexOf("setSubtitleBusy(true)"),
    "the target guard must run before generation becomes busy"
  );
});

test("subtitle current clip control explains its fixed snapshot behavior inline", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  assert.doesNotMatch(html, /id="selectSubtitleCurrentClipButton"/);
  assert.doesNotMatch(html, /id="refreshSubtitleSourcesButton"|타임라인 구간 새로고침/);
  assert.doesNotMatch(html, /id="subtitleSourceRefreshHint"/);
  assert.match(html, /class="current-selection-snapshot-guide" role="note"/);
  assert.match(html, /data-i18n="selectionSnapshot\.help"/);
  assert.match(html, /이 행을 다시 눌러야 갱신됩니다/);
  assert.match(css, /\.current-selection-snapshot-guide\s*\{/);
  assert.match(html, /class="subtitle-status-card subtitle-status-range-card"/);
  assert.match(html, /타임라인에서 선택 클립, 중첩 시퀀스, 다른 시퀀스로 바꾼 뒤 최신(?: |&nbsp;)구간을 다시 읽습니다\./);
  assert.match(html, /선택 클립 범위는 선택된 모든 클립을 포함하는 인\/아웃을 사용합니다\./);
  assert.match(css, /\.subtitle-status-range-card,[\s\S]*?\.subtitle-status-result-card\s*\{[\s\S]*?grid-column:\s*1 \/ -1/);
});

test("subtitle command dock stays status-only and hides after caption delivery", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const dockMatch = js.match(/function refreshSubtitleCommandDock\(\) \{([\s\S]*?)\n  function clearLoadedSubtitleForSequenceChange/);

  assert.ok(dockMatch, "subtitle command dock refresh is missing");
  assert.match(dockMatch[1], /hideDock = !!\(state\.subtitleCaptionApplied && state\.subtitleResult\)/);
  assert.match(dockMatch[1], /subtitleCommandDock\.classList\.add\("is-status-only"\)/);
  assert.doesNotMatch(html, /id="subtitleDockActionButton"/);
});

test("subtitle source keeps range choices in rows with a fixed current clip snapshot", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const addRangeMatch = host.match(/function addSubtitleRange\(ranges, sequence, mode, label, start, end, selected, metadata\) \{([\s\S]*?)\n  function listSubtitleRanges/);
  const listMatch = host.match(/function listSubtitleRanges\(payload\) \{([\s\S]*?)\n  function subtitlePayloadRange/);
  const renderMatch = js.match(/function renderSubtitleSources\(targets, defaults\) \{([\s\S]*?)\n  function subtitleTargetById/);

  assert.ok(addRangeMatch, "subtitle range addition function is missing");
  assert.ok(listMatch, "subtitle range list function is missing");
  assert.ok(renderMatch, "subtitle range renderer is missing");
  assert.doesNotMatch(html, /id="selectSubtitleCurrentClipButton"/);
  assert.doesNotMatch(html, /id="selectSubtitleFullRangeButton"/);
  assert.match(html, /id="subtitleSelectedClipPanel"[^>]*hidden/);
  assert.match(html, /id="subtitleSelectedClipSummary"/);
  assert.match(html, /id="subtitleSelectedClipList"/);
  assert.match(renderMatch[1], /displayTargets\s*=\s*\[selectedTarget\s*\|\|\s*\{[\s\S]*?title:\s*"현재 선택 클립"/);
  assert.match(renderMatch[1], /radio\.addEventListener\("click", function \(\) \{[\s\S]*?selectSubtitleCurrentClipRange\(\)/);
  assert.match(renderMatch[1], /row\.classList\.toggle\("is-snapshot"/);
  assert.match(renderMatch[1], /chip\.classList\.toggle\("is-snapshot"/);
  assert.match(js, /return target\.id \? "고정됨" : "가져오기"/);
  assert.match(js, /async function selectSubtitleCurrentClipRange\(\)/);
  assert.doesNotMatch(js, /selectSubtitleCurrentClipRange\(\{\s*automatic:\s*true|timelineSelectionWatch/);
  assert.doesNotMatch(js, /selectSubtitleCurrentClipButton/);
  assert.doesNotMatch(js, /selectSubtitleFullRangeButton|selectSubtitleFullRange/);
  assert.doesNotMatch(html, /id="refreshSubtitleSourcesButton"|타임라인 구간 새로고침/);
  assert.match(addRangeMatch[1], /ranges\[i\]\.mode === mode/);
  assert.match(listMatch[1], /addSubtitleRange\(ranges, sequence, "selected"/);
  assert.ok(
    listMatch[1].indexOf('"selected"') < listMatch[1].indexOf('"inout"') &&
      listMatch[1].indexOf('"inout"') < listMatch[1].indexOf('"sequence"'),
    "subtitle ranges must render selected clips before In/Out and full sequence"
  );
  assert.match(renderMatch[1], /for \(i = 0; i < displayTargets\.length; i \+= 1\)/);
  assert.match(renderMatch[1], /radio\.type = "radio"/);
  assert.match(renderMatch[1], /radio\.checked = !!target\.id && String\(target\.id\) === preferredId/);
  assert.match(renderMatch[1], /target\.mode === "selected"/);
  assert.match(js, /function renderSubtitleSelectedClips\(target\)/);
  assert.match(js, /target && target\.mode === "selected" && target\.selectedClips/);
  assert.match(host, /\(target\.mode !== "selected" && target\.mode !== "sequence"\) \|\| !exportSucceeded/);
});

test("subtitle target refresh fails closed before generation or caption recognition", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const ensureFreshMatch = js.match(/async function ensureFreshSubtitleTargetsForAction\(actionLabel\) \{([\s\S]*?)\n  async function refreshSubtitleSources/);
  const refreshMatch = js.match(/async function refreshSubtitleSources\((?:options)?\) \{([\s\S]*?)\n  function renderSubtitleSources/);

  assert.ok(ensureFreshMatch, "ensureFreshSubtitleTargetsForAction is missing");
  assert.ok(refreshMatch, "refreshSubtitleSources is missing");
  assert.match(ensureFreshMatch[1], /subtitleTargetsValidatedForSelection\(\)/);
  assert.match(ensureFreshMatch[1], /throw new Error\(label \+/);
  assert.match(ensureFreshMatch[1], /targetTitle\(target\)/);
  assert.match(refreshMatch[1], /refreshSubtitleSequences\(\{\s*silent:\s*true\s*\}\)/);
  assert.match(refreshMatch[1], /appliedSequence = await openSelectedSubtitleSequenceForRefresh\(\)/);
  assert.match(refreshMatch[1], /subtitleSequenceChangedError/);
  assert.match(refreshMatch[1], /clearSubtitleTargetsForSequenceChange\(\{ keepSelectedSequence: true \}\)/);
  assert.match(refreshMatch[1], /state\.subtitleTargets\.length/);
});

test("subtitle split settings are available before generation and can reflow existing results", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

  assert.match(html, /subtitle-ng-model\.js/);
  assert.match(html, /id="subtitleSplitModeInput"/);
  assert.match(html, /<option value="semantic">의미 단위<\/option>/);
  assert.doesNotMatch(html, /<option value="source">WhisperX 원본<\/option>/);
  assert.match(html, /id="subtitleMaxCharsInput"/);
  assert.match(html, /data-subtitle-punctuation="\."/);
  assert.match(html, /data-subtitle-punctuation="\?"/);
  assert.match(html, /data-subtitle-punctuation=","/);
  assert.match(js, /subtitleSplitSettings:\s*subtitleNgModel\.normalizeSubtitleSplitSettings/);
  assert.match(js, /semantic:\s*"의미 단위"/);
  assert.doesNotMatch(js, /source:\s*"WhisperX 원본"/);
  assert.match(js, /function subtitleSplitPayload\(\)/);
  assert.match(js, /function reflowCurrentSubtitleResult/);
  assert.match(js, /applySubtitleReflowToResult\(state\.subtitleResult,\s*subtitleSplitPayload\(\)\)/);
  assert.match(js, /subtitleNgModel\.reflowSrtText\(rawText,\s*splitSettings\)/);
  assert.match(js, /createCaptionTrackFromSubtitleResult/);
  assert.doesNotMatch(js, /createCaptionTrackFromSrt\(state\.subtitleResult\.srtPath/);
});

test("subtitle split UI conditionally reveals settings and supports gap filling", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  assert.match(html, /data-subtitle-setting="maxChars"[\s\S]*?id="subtitleMaxCharsInput"/);
  assert.match(html, /data-subtitle-setting="punctuation"[\s\S]*?data-subtitle-punctuation="\."/);
  assert.match(html, /id="subtitleFillGapsCheck"/);
  assert.match(html, />자막 사이 빈 공간 채우기</);
  assert.match(js, /"subtitleFillGapsCheck"/);
  assert.match(js, /function updateSubtitleSplitSettingVisibility/);
  assert.match(js, /data-subtitle-setting/);
  assert.match(js, /mode === "sentence" \|\| mode === "punctuation"/);
  assert.match(js, /mode === "semantic" \|\| mode === "maxChars" \|\| mode === "sentence" \|\| mode === "punctuation"/);
  assert.match(js, /fillGaps:\s*els\.subtitleFillGapsCheck \? !!els\.subtitleFillGapsCheck\.checked/);
  assert.match(js, /subtitleNgModel\.applySubtitleDisplayTiming/);
  assert.match(css, /\.subtitle-option-field\[hidden\]/);
});

test("subtitle max character input does not overwrite direct typing before change", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

  assert.match(js, /on\(els\.subtitleMaxCharsInput,\s*"input",\s*handleSubtitleMaxCharsInput\)/);
  assert.match(js, /on\(els\.subtitleMaxCharsInput,\s*"change",\s*handleSubtitleMaxCharsChange\)/);
  assert.doesNotMatch(js, /on\(els\.subtitleMaxCharsInput,\s*"input",\s*handleSubtitleSplitSettingChange\)/);
  assert.match(js, /function handleSubtitleMaxCharsInput\(\)/);
  assert.match(js, /function handleSubtitleMaxCharsChange\(\)/);
});

test("subtitle workflow no longer exposes NG detection helpers in the panel", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

  assert.doesNotMatch(js, /function subtitleEntriesForNgDetection\(result\)/);
  assert.doesNotMatch(js, /function scanNgCandidatesFromSubtitle\(\)/);
  assert.doesNotMatch(js, /function renderNgCandidates\(candidates\)/);
  assert.doesNotMatch(js, /data-ng-candidate-id/);
});

test("subtitle NG candidates recalculate after preview edits without automatic timeline changes", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const commitMatch = js.match(/function commitSubtitlePreviewEntries\(entries, options\) \{([\s\S]*?)\n  function handleSubtitlePreviewClick/);
  const refreshMatch = js.match(/function refreshSubtitleNgCandidates\(\) \{([\s\S]*?)\n  function subtitleNgCandidateById/);

  assert.ok(commitMatch, "commitSubtitlePreviewEntries is missing");
  assert.ok(refreshMatch, "refreshSubtitleNgCandidates is missing");
  assert.match(commitMatch[1], /refreshSubtitleNgCandidates\(\)/);
  assert.match(refreshMatch[1], /state\.subtitleNgCandidates\s*=\s*\[\]/);
  assert.match(refreshMatch[1], /renderSubtitleNgCandidates\(\)/);
  assert.doesNotMatch(refreshMatch[1], /hostJsonCall/);
  assert.doesNotMatch(refreshMatch[1], /createSubtitleNgMarkers/);
});

test("caption payload uses processed subtitle entries without NG filtering", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const captionMatch = js.match(/function captionEntriesForImport\(result\) \{([\s\S]*?)\n  async function createCaptionTrackFromSubtitleResult/);
  const createMatch = js.match(/async function createCaptionTrackFromSubtitleResult\(result\) \{([\s\S]*?)\n  async function importGeneratedSubtitle/);

  assert.doesNotMatch(html, /id="ngCandidateList"/);
  assert.ok(captionMatch, "captionEntriesForImport is missing");
  assert.ok(createMatch, "createCaptionTrackFromSubtitleResult is missing");
  assert.match(captionMatch[1], /subtitleEntriesForVariant\(result,\s*subtitlePreferredKoreanVariant\(result\)\)/);
  assert.match(captionMatch[1], /\.map\(function \(entry\)/);
  assert.doesNotMatch(captionMatch[1], /\.filter\(/);
  assert.doesNotMatch(captionMatch[1], /ngCandidatesForPayload/);
  assert.doesNotMatch(createMatch[1], /ngCandidates/);
});

test("subtitle backups can be exported as JSON and imported back into the caption workflow", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const exportMatch = js.match(/function subtitleBackupPayload\(result\) \{([\s\S]*?)\n  function writeSubtitleBackupFile/);
  const importMatch = js.match(/function restoreSubtitleBackup\(backup\) \{([\s\S]*?)\n  function importSubtitleBackupFromFile/);
  const captionMatch = js.match(/function captionEntriesForImport\(result\) \{([\s\S]*?)\n  async function createCaptionTrackFromSubtitleResult/);

  assert.match(html, /id="exportSubtitleBackupButton"/);
  assert.match(html, /id="importSubtitleBackupButton"/);
  assert.match(js, /"exportSubtitleBackupButton"/);
  assert.match(js, /"importSubtitleBackupButton"/);
  assert.match(js, /on\(els\.exportSubtitleBackupButton,\s*"click",\s*exportSubtitleBackup\)/);
  assert.match(js, /on\(els\.importSubtitleBackupButton,\s*"click",\s*importSubtitleBackupFromFile\)/);
  assert.ok(exportMatch, "subtitleBackupPayload is missing");
  assert.ok(importMatch, "restoreSubtitleBackup is missing");
  assert.ok(captionMatch, "captionEntriesForImport is missing");
  assert.match(exportMatch[1], /version:\s*1/);
  assert.match(exportMatch[1], /rawSrtText:\s*result\.rawSrtText/);
  assert.match(exportMatch[1], /processedSrt:\s*result\.processedSrt/);
  assert.match(exportMatch[1], /processedEntries:\s*result\.processedEntries/);
  assert.match(exportMatch[1], /splitSettings:\s*result\.splitSettings/);
  assert.doesNotMatch(exportMatch[1], /ngCandidates/);
  assert.match(importMatch[1], /state\.subtitleResult = restored/);
  assert.doesNotMatch(importMatch[1], /state\.ngCandidates/);
  assert.match(importMatch[1], /state\.subtitlePreviewVariant/);
  assert.match(importMatch[1], /applySubtitleVariantToCurrentResult\(state\.subtitlePreviewVariant\)/);
  assert.doesNotMatch(importMatch[1], /renderNgCandidates/);
  assert.match(captionMatch[1], /subtitleEntriesForVariant\(result,\s*subtitlePreferredKoreanVariant\(result\)\)/);
});

test("subtitle review hides project history controls while preserving internal history", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  assert.doesNotMatch(html, /subtitleHistoryTab|subtitleHistoryPanel|subtitleHistorySummary|subtitleHistoryList/);
  assert.doesNotMatch(js, /"subtitleHistorySummary"|"subtitleHistoryList"/);
  assert.match(js, /function renderSubtitleHistoryRecords\(\)/);
  assert.match(css, /\.subtitle-history-list/);
  assert.match(css, /\.subtitle-history-item/);
});

test("subtitle history rows show sequence identity, duration, and a read-only preview action", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const renderMatch = js.match(/function renderSubtitleHistoryRecords\(\) \{([\s\S]*?)\n  function markSubtitleHistoryActive/);

  assert.match(js, /function subtitleHistorySequenceName\(record\)/);
  assert.match(js, /target\.sequenceName/);
  assert.match(js, /activeSequence\.name/);
  assert.match(js, /record\.sequenceName/);
  assert.match(js, /function subtitleHistoryDuration\(record\)/);
  assert.match(js, /target\.duration/);
  assert.match(js, /timelineEnd/);
  assert.match(js, /processedEntries/);
  assert.ok(renderMatch, "renderSubtitleHistoryRecords is missing");
  assert.match(renderMatch[1], /subtitleHistorySequenceName\(record\)/);
  assert.match(renderMatch[1], /subtitleHistoryDuration\(record\)/);
  assert.match(renderMatch[1], /setAttribute\("data-subtitle-history-action",\s*"view"\)/);
  assert.match(renderMatch[1], /subtitle-history-subtitle/);
  assert.match(css, /\.subtitle-history-subtitle/);
  assert.match(css, /\.subtitle-history-duration/);
});

test("subtitle history preview modal opens without import or filesystem side effects", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const modalMatch = js.match(/function showSubtitleHistoryPreviewModal\(record\) \{([\s\S]*?)\n  function renderSubtitleHistoryRecords/);
  const clickMatch = js.match(/function handleSubtitleHistoryListClick\(event\) \{([\s\S]*?)\n  function subtitleBackupDir/);

  assert.match(js, /function subtitleHistoryPreviewDefaultVariant\(record\)/);
  assert.match(js, /function subtitleHistoryPreviewEntriesForVariant\(record,\s*variantId\)/);
  assert.match(js, /function subtitleHistoryPreviewSrtForVariant\(record,\s*variantId\)/);
  assert.match(js, /subtitleCaptionVariant/);
  assert.match(js, /subtitleVariants/);
  assert.ok(modalMatch, "showSubtitleHistoryPreviewModal is missing");
  assert.match(modalMatch[1], /data-subtitle-history-preview-overlay/);
  assert.match(modalMatch[1], /subtitleHistoryPreviewSrtForVariant\(record,\s*nextVariant\)/);
  assert.match(modalMatch[1], /event\.key === "Escape"/);
  assert.match(modalMatch[1], /event\.target === overlay/);
  assert.doesNotMatch(modalMatch[1], /hostJsonCall/);
  assert.doesNotMatch(modalMatch[1], /writeFileSync/);
  assert.doesNotMatch(modalMatch[1], /openSubtitleHistoryLocation/);
  assert.ok(clickMatch, "handleSubtitleHistoryListClick is missing");
  assert.match(clickMatch[1], /action === "view"[\s\S]*showSubtitleHistoryPreviewModal\(record\)/);
  assert.match(css, /\.subtitle-history-preview-overlay/);
  assert.match(css, /\.subtitle-history-preview-body/);
  assert.match(css, /\.subtitle-history-preview-row/);
});

test("subtitle NG candidate rows wrap content instead of clipping fixed-height rows", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const renderMatch = js.match(/function renderSubtitleNgCandidates\(\) \{([\s\S]*?)\n  function handleSubtitleNgCandidateListClick/);
  const itemRule = css.match(/\.subtitle-ng-item\s*\{([\s\S]*?)\}/);
  const contextRule = css.match(/\.subtitle-ng-context-list\s*\{([\s\S]*?)\}/);

  assert.ok(renderMatch, "renderSubtitleNgCandidates is missing");
  assert.match(renderMatch[1], /subtitle-ng-context-list/);
  assert.match(renderMatch[1], /subtitle-ng-context-line/);
  assert.match(renderMatch[1], /contextBefore/);
  assert.match(renderMatch[1], /contextAfter/);
  assert.match(renderMatch[1], /data-subtitle-ng-candidate-id/);
  assert.ok(itemRule, "subtitle NG item CSS rule is missing");
  assert.doesNotMatch(itemRule[1], /(?:^|\n)\s*height:\s*\d/);
  assert.doesNotMatch(itemRule[1], /overflow:\s*hidden/);
  assert.match(itemRule[1], /align-items:\s*start/);
  assert.ok(contextRule, "subtitle NG context list CSS rule is missing");
  assert.match(contextRule[1], /overflow-wrap:\s*anywhere/);
  assert.match(css, /\.subtitle-ng-context-line/);
  assert.match(css, /white-space:\s*normal/);
});

test("subtitle history is keyed by saved Premiere project path and isolated per project", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const keyMatch = js.match(/function subtitleProjectKeyFromContext\(context\) \{([\s\S]*?)\n  function subtitleProjectHistoryDir/);
  const dirMatch = js.match(/function subtitleProjectHistoryDir\(context\) \{([\s\S]*?)\n  function uniqueSubtitleHistoryRunDir/);
  const loadMatch = js.match(/function loadSubtitleHistoryRecords\(context\) \{([\s\S]*?)\n  function restoreSubtitleHistoryRecord/);

  assert.ok(keyMatch, "subtitleProjectKeyFromContext helper is missing");
  assert.match(keyMatch[1], /projectPath/);
  assert.match(keyMatch[1], /normalizePath/);
  assert.match(keyMatch[1], /createHash\("sha1"\)/);
  assert.ok(dirMatch, "subtitleProjectHistoryDir helper is missing");
  assert.match(dirMatch[1], /agentLocalRoot\(\)/);
  assert.match(dirMatch[1], /"projects"/);
  assert.match(dirMatch[1], /"subtitles"/);
  assert.ok(loadMatch, "loadSubtitleHistoryRecords helper is missing");
  assert.match(loadMatch[1], /subtitleProjectKeyFromContext\(context\)/);
  assert.match(loadMatch[1], /record\.projectKey === projectKey/);
});

test("subtitle generation prepares a unique run while sequence storage keeps one successful slot", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const uniqueMatch = js.match(/function uniqueSubtitleHistoryRunDir\(context\) \{([\s\S]*?)\n  function subtitleHistoryIndexPath/);
  const generateMatch = js.match(/async function generateSubtitleFromSelection\(\) \{([\s\S]*?)\n  function formatSubtitleImportResult/);

  assert.ok(uniqueMatch, "uniqueSubtitleHistoryRunDir helper is missing");
  assert.match(uniqueMatch[1], /run-/);
  assert.match(uniqueMatch[1], /while \(node\.fs\.existsSync\(runDir\)\)/);
  assert.ok(generateMatch, "generateSubtitleFromSelection is missing");
  assert.match(generateMatch[1], /previousSubtitleResult/);
  assert.doesNotMatch(generateMatch[1], /state\.subtitleResult = null;\s*renderSubtitlePreview\(""\)/);
  assert.match(generateMatch[1], /createSubtitleHistoryRecord\(/);
  assert.match(generateMatch[1], /saveSubtitleHistoryRecord\(historyRecord\)/);
});

test("subtitle history requires explicit loading and keeps corrupt records from crashing the panel", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const openMatch = extractFunction(js, "openSubtitleWorkflow");
  const refreshOnTabMatch = extractFunction(js, "refreshSubtitleProjectHistoryOnTabOpen");
  const restoreMatch = extractFunction(js, "restoreSubtitleHistoryRecord");
  const loadMatch = extractFunction(js, "loadSubtitleHistoryRecords");

  assert.ok(openMatch, "openSubtitleWorkflow is missing");
  assert.match(openMatch[1], /refreshSubtitleProjectHistoryOnTabOpen\(\)/);
  assert.ok(refreshOnTabMatch, "refreshSubtitleProjectHistoryOnTabOpen helper is missing");
  assert.match(refreshOnTabMatch[1], /SUBTITLE_HISTORY_TAB_REFRESH_TTL_MS/);
  assert.match(refreshOnTabMatch[1], /subtitleHistoryRefreshPromise/);
  assert.match(refreshOnTabMatch[1], /refreshSubtitleProjectHistory\(\{ restoreActive: false \}\)/);
  assert.ok(restoreMatch, "restoreSubtitleHistoryRecord helper is missing");
  assert.match(restoreMatch[1], /state\.subtitleResult = restored/);
  assert.match(restoreMatch[1], /state\.subtitlePreviewVariant/);
  assert.match(restoreMatch[1], /applySubtitleVariantToCurrentResult\(state\.subtitlePreviewVariant\)/);
  assert.match(restoreMatch[1], /state\.activeSubtitleHistoryId = record\.id/);
  assert.ok(loadMatch, "loadSubtitleHistoryRecords helper is missing");
  assert.match(loadMatch[1], /try/);
  assert.match(loadMatch[1], /catch/);
  assert.match(loadMatch[1], /subtitleHistorySkipped/);
  assert.doesNotMatch(refreshOnTabMatch[1], /restoreActive: true/);
  assert.doesNotMatch(js.match(/async function refreshSubtitleProjectHistory\(options\) \{([\s\S]*?)\n  \}/)[1], /restoreSubtitleHistoryRecord\(/);
});

test("explicit subtitle loading clears stale sequence state and rechecks the Premiere sequence", () => {
  // Given
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const selectionMatch = js.match(/function handleSubtitleSequenceSelectionChange\(\) \{([\s\S]*?)\n  function subtitleSequenceChangedError/);
  const clearMatch = js.match(/function clearLoadedSubtitleForSequenceChange\(\) \{([\s\S]*?)\n  function handleSubtitleSequenceSelectionChange/);
  const loadMatch = js.match(/async function loadSubtitleHistoryRecordForSequence\(record\) \{([\s\S]*?)\n  function openSubtitleHistoryLocation/);
  const clickMatch = js.match(/function handleSubtitleHistoryListClick\(event\) \{([\s\S]*?)\n  function subtitleBackupDir/);

  // Then
  assert.ok(clearMatch, "clearLoadedSubtitleForSequenceChange is missing");
  assert.match(clearMatch[1], /state\.subtitleResult = null/);
  assert.match(clearMatch[1], /state\.activeSubtitleHistoryId = ""/);
  assert.match(clearMatch[1], /state\.activeSubtitlePreviewIndex = -1/);
  assert.match(clearMatch[1], /state\.subtitleInsight = null/);
  assert.match(clearMatch[1], /state\.subtitleNgCandidates = \[\]/);
  assert.ok(selectionMatch, "subtitle sequence selection handler is missing");
  assert.match(selectionMatch[1], /clearLoadedSubtitleForSequenceChange\(\)/);
  assert.ok(loadMatch, "explicit subtitle history loader is missing");
  assert.match(loadMatch[1], /fetchSubtitleProjectContext\(\)/);
  assert.match(loadMatch[1], /recordMatchesSequence/);
  assert.match(loadMatch[1], /restoreSubtitleHistoryRecord\(record\)/);
  assert.ok(clickMatch, "subtitle history click handler is missing");
  assert.match(clickMatch[1], /loadSubtitleHistoryRecordForSequence\(record\)/);
});

test("restored subtitle history is immediately usable for preview, caption import, and SRT export", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const restoreMatch = js.match(/function restoreSubtitleHistoryRecord\(record\) \{([\s\S]*?)\n  async function refreshSubtitleProjectHistory/);
  const captionMatch = js.match(/function captionEntriesForImport\(result\) \{([\s\S]*?)\n  async function createCaptionTrackFromSubtitleResult/);
  const exportMatch = js.match(/async function exportSubtitleSrt\(\) \{([\s\S]*?)\n  function importSubtitleBackupText/);

  assert.ok(restoreMatch, "restoreSubtitleHistoryRecord helper is missing");
  assert.match(restoreMatch[1], /processedSrt/);
  assert.match(restoreMatch[1], /processedEntries/);
  assert.ok(captionMatch, "captionEntriesForImport is missing");
  assert.match(captionMatch[1], /subtitleEntriesForVariant\(result,\s*subtitlePreferredKoreanVariant\(result\)\)/);
  assert.ok(exportMatch, "exportSubtitleSrt is missing");
  assert.match(exportMatch[1], /state\.subtitleResult/);
  assert.match(exportMatch[1], /processedSrt/);
});

test("unsaved Premiere projects show that project subtitle history is limited until the project is saved", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

  assert.match(js, /function subtitleProjectUnsavedMessage\(\)/);
  assert.match(js, /프로젝트 저장/);
  assert.match(js, /subtitleProjectKeyFromContext\(context\)/);
});

test("subtitle export writes an SRT file through a save dialog rooted at the Premiere project folder", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const exportMatch = js.match(/async function exportSubtitleSrt\(\) \{([\s\S]*?)\n  function importSubtitleBackupText/);
  const defaultDirMatch = js.match(/async function defaultSubtitleExportDirectory\(\) \{([\s\S]*?)\n  function defaultSubtitleExportFileName/);
  const fileNameMatch = js.match(/function defaultSubtitleExportFileName\(result\) \{([\s\S]*?)\n  function ensureSrtExtension/);
  const dialogMatch = js.match(/function showSubtitleSrtSaveDialog\(defaultPath\) \{([\s\S]*?)\n  async function exportSubtitleSrt/);

  assert.match(html, /id="exportSubtitleSrtButton"/);
  assert.match(html, />SRT 저장</);
  assert.doesNotMatch(html, /id="exportSubtitleBackupButton"[^>]*>자막 백업 내보내기/);
  assert.match(js, /"exportSubtitleSrtButton"/);
  assert.match(js, /on\(els\.exportSubtitleSrtButton,\s*"click",\s*exportSubtitleSrt\)/);
  assert.ok(defaultDirMatch, "default subtitle export directory helper is missing");
  assert.match(defaultDirMatch[1], /hostJsonCall\("getContext"/);
  assert.match(defaultDirMatch[1], /projectPath/);
  assert.ok(dialogMatch, "subtitle save dialog helper is missing");
  assert.match(dialogMatch[1], /showSaveDialogEx/);
  assert.match(dialogMatch[1], /defaultPath/);
  assert.ok(fileNameMatch, "subtitle SRT default filename helper is missing");
  assert.match(fileNameMatch[1], /\.srt"/);
  assert.ok(exportMatch, "subtitle SRT export function is missing");
  assert.match(exportMatch[1], /processedSrt/);
  assert.match(exportMatch[1], /node\.fs\.writeFileSync\(targetPath,\s*srtText,\s*"utf8"\)/);
  assert.doesNotMatch(exportMatch[1], /JSON\.stringify/);
});

test("subtitle backup import validates JSON shape and reports Korean errors", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const normalizeMatch = js.match(/function normalizeSubtitleBackup\(backup\) \{([\s\S]*?)\n  function restoreSubtitleBackup/);
  const importTextMatch = js.match(/function importSubtitleBackupText\(text\) \{([\s\S]*?)\n  function handleSubtitleBackupFileSelected/);
  const fileInputMatch = js.match(/function handleSubtitleBackupFileSelected\(event\) \{([\s\S]*?)\n  function importSubtitleBackupFromFile/);

  assert.ok(normalizeMatch, "normalizeSubtitleBackup is missing");
  assert.ok(importTextMatch, "importSubtitleBackupText is missing");
  assert.ok(fileInputMatch, "handleSubtitleBackupFileSelected is missing");
  assert.match(normalizeMatch[1], /throw new Error\("자막 백업 파일 형식이 올바르지 않습니다\."/);
  assert.match(normalizeMatch[1], /processedEntries/);
  assert.match(normalizeMatch[1], /subtitleNgModel\.parseSrtEntries/);
  assert.match(importTextMatch[1], /JSON\.parse/);
  assert.match(fileInputMatch[1], /setSubtitleStatus\("자막 백업 가져오기에 실패했습니다: " \+ errorMessage\(error\), true\)/);
});

test("subtitle tab exposes a compact word list subtab", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  assert.match(html, /class="subtitle-subtabs"/);
  assert.match(html, /data-subtitle-subtab="preview"[\s\S]*?>자막 미리보기</);
  assert.match(html, /data-subtitle-subtab="words"[\s\S]*?>단어 목록</);
  assert.match(html, /data-subtitle-panel="preview"/);
  assert.match(html, /data-subtitle-panel="words"/);
  assert.match(html, /id="subtitleWordSearchInput"/);
  assert.match(html, /id="subtitleWordList"/);
  assert.match(html, /id="subtitleWordSummary"/);
  assert.match(js, /"subtitleWordSearchInput"/);
  assert.match(js, /"subtitleWordList"/);
  assert.match(js, /"subtitleWordSummary"/);
  assert.match(js, /function wireSubtitleSubtabs\(\)/);
  assert.match(js, /function setSubtitleSubtab\(target\)/);
  assert.match(js, /function renderSubtitleWordList\(\)/);
  assert.match(js, /subtitleNgModel\.buildSubtitleWordList/);
  assert.match(js, /renderSubtitlePreviewForSelectedVariant\(\);[\s\S]*?renderSubtitleWordList\(\)/);
  assert.match(js, /function renderSubtitlePreviewForSelectedVariant\(\) \{[\s\S]*renderSubtitleWordList\(\)/);
  assert.match(js, /applySubtitleVariantToCurrentResult\(state\.subtitlePreviewVariant\)/);
  assert.match(css, /\.subtitle-subtabs\s*\{/);
  assert.match(css, /\.subtitle-word-toolbar\s*\{/);
  assert.match(css, /\.subtitle-word-list\s*\{/);
  assert.match(css, /\.subtitle-word-chip\s*\{/);
});

test("subtitle preview renders scrollable timecode and caption rows instead of plain text", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const previewMatch = js.match(/function renderSubtitlePreview\(text\) \{([\s\S]*?)\n  function subtitleWordSource/);

  assert.match(html, /<div id="subtitlePreview" class="subtitle-preview empty" role="list"/);
  assert.doesNotMatch(html, /<pre id="subtitlePreview"/);
  assert.ok(previewMatch, "renderSubtitlePreview is missing");
  assert.match(js, /function subtitlePreviewEntriesFromInput\(input\)/);
  assert.match(js, /function renderSubtitlePreviewEntries\(entries\)/);
  assert.match(previewMatch[1], /subtitlePreviewEntriesFromInput\(text\)/);
  assert.match(js, /data-subtitle-preview-row/);
  assert.match(js, /className = "subtitle-preview-timecode"/);
  assert.match(js, /className = "subtitle-preview-text"/);
  assert.match(css, /\.subtitle-preview\s*\{[\s\S]*overflow-y:\s*auto/);
  assert.match(css, /\.subtitle-preview-row\s*\{[\s\S]*grid-template-columns:\s*minmax\(104px,\s*128px\) minmax\(0,\s*1fr\)/);
  assert.match(css, /\.subtitle-preview-text\s*\{[\s\S]*overflow-wrap:\s*anywhere/);
  assert.match(html, /id="applySubtitleCaptionButton"/);
  assert.match(html, /id="exportSubtitleSrtButton"/);
});

test("subtitle preview rows are editable and route Enter split and Shift Enter merge into processed captions", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const renderMatch = js.match(/function renderSubtitlePreviewEntries\(entries\) \{([\s\S]*?)\n  function subtitlePreviewTimecode/);
  const keyMatch = js.match(/function handleSubtitlePreviewKeydown\(event\) \{([\s\S]*?)\n  function subtitlePreviewTextElementFromEvent/);
  const commitMatch = js.match(/function commitSubtitlePreviewEntries\(entries, options\) \{([\s\S]*?)\n  function handleSubtitlePreviewClick/);

  assert.match(html, /id="subtitlePreviewHint"/);
  assert.match(js, /"subtitlePreviewHint"/);
  assert.match(js, /on\(els\.subtitlePreview,\s*"keydown",\s*handleSubtitlePreviewKeydown\)/);
  assert.match(js, /on\(els\.subtitlePreview,\s*"input",\s*handleSubtitlePreviewInput\)/);
  assert.match(js, /on\(els\.subtitlePreview,\s*"focusout",\s*handleSubtitlePreviewFocusOut\)/);
  assert.ok(renderMatch, "renderSubtitlePreviewEntries is missing");
  assert.match(renderMatch[1], /contenteditable/);
  assert.match(renderMatch[1], /data-subtitle-preview-text/);
  assert.match(renderMatch[1], /role",\s*"textbox"/);
  assert.ok(keyMatch, "handleSubtitlePreviewKeydown is missing");
  assert.match(keyMatch[1], /event\.isComposing/);
  assert.match(keyMatch[1], /event\.preventDefault\(\)/);
  assert.match(keyMatch[1], /event\.shiftKey/);
  assert.match(keyMatch[1], /splitSubtitlePreviewAtCaret/);
  assert.match(keyMatch[1], /mergeSubtitlePreviewWithNext/);
  assert.match(js, /function subtitlePreviewCaretOffset\(element\)/);
  assert.match(js, /function splitSubtitlePreviewAtCaret\(index, offset\)/);
  assert.match(js, /subtitleNgModel\.splitSubtitleEntryAtOffset/);
  assert.match(js, /function mergeSubtitlePreviewWithNext\(index\)/);
  assert.match(js, /subtitleNgModel\.mergeSubtitleEntryWithNext/);
  assert.ok(commitMatch, "commitSubtitlePreviewEntries is missing");
  assert.match(commitMatch[1], /srt\s*=\s*subtitleNgModel\.formatSrtEntries\(entries\)/);
  assert.match(commitMatch[1], /writeProcessedSubtitleSrt\(state\.subtitleResult,\s*srt\)/);
  assert.match(commitMatch[1], /writeSubtitleCodexVariantSrt\(state\.subtitleResult,\s*previewVariant,\s*srt/);
  assert.match(commitMatch[1], /syncSubtitlePreviewVariantFromEntries\(state\.subtitleResult,\s*entries,\s*srt,\s*outputPath\)/);
  assert.match(js, /function syncSubtitlePreviewVariantFromEntries\(result,\s*entries,\s*srtText,\s*outputPath\) \{[\s\S]*result\.processedEntries\s*=\s*cloneSubtitleEntries\(entries\)/);
  assert.match(js, /function syncSubtitlePreviewVariantFromEntries\(result,\s*entries,\s*srtText,\s*outputPath\) \{[\s\S]*variants\[selected\]\s*=/);
  assert.match(commitMatch[1], /renderSubtitleWordList\(\)/);
  assert.match(js, /captionEntriesForImport\(result\)[\s\S]*subtitlePreferredKoreanVariant\(result\)/);
  assert.match(js, /exportSubtitleSrt\(\)[\s\S]*result\.processedSrt/);
  assert.match(css, /\.subtitle-preview-row\.active\s*\{/);
  assert.match(css, /\.subtitle-preview-text\[contenteditable="true"\]\s*\{/);
});

test("subtitle preview applies normal, text-edit, and split-merge as one global mode", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const renderMatch = js.match(/function renderSubtitlePreviewEntries\(entries\) \{([\s\S]*?)\n  function subtitlePreviewTimecode/);
  const keyboardMatch = js.match(/function moveSubtitlePreviewFocusByKeyboard\(element, direction\) \{([\s\S]*?)\n  function subtitlePreviewEntryTimelineTime/);

  assert.ok(renderMatch, "subtitle preview entry renderer is missing");
  assert.ok(keyboardMatch, "subtitle preview keyboard handler is missing");
  assert.match(html, /id="subtitlePreviewModeSwitch"/);
  assert.match(html, /data-subtitle-preview-mode="normal"/);
  assert.match(html, /data-subtitle-preview-mode="text"/);
  assert.match(html, /data-subtitle-preview-mode="split-merge"/);
  assert.match(js, /subtitlePreviewMode:\s*"normal"/);
  assert.match(js, /function setSubtitlePreviewMode\(mode\)/);
  assert.match(renderMatch[1], /editMode\s*=\s*!bilingual\s*\?\s*state\.subtitlePreviewMode/);
  assert.match(renderMatch[1], /if \(editMode === "text"\)/);
  assert.match(renderMatch[1], /if \(editMode === "split-merge"\)/);
  assert.match(renderMatch[1], /if \(editMode !== "split-merge"\) \{\s*body\.appendChild\(textRow\);/);
  assert.match(renderMatch[1], /data-subtitle-preview-action", "split-word"/);
  assert.match(renderMatch[1], /data-subtitle-preview-action", "merge-next"/);
  assert.doesNotMatch(renderMatch[1], /data-subtitle-preview-action", "edit"/);
  assert.doesNotMatch(renderMatch[1], /data-subtitle-preview-action", "close-mode"/);
  assert.doesNotMatch(keyboardMatch[1], /subtitlePreviewEditIndex/);
  assert.match(js, /function splitSubtitlePreviewAtWordBoundary\(index, wordBoundary\)/);
  assert.match(js, /subtitleNgModel\.splitSubtitleEntryAtWordBoundary/);
  assert.match(css, /\.subtitle-preview-mode-switch\s*\{/);
  assert.match(css, /\.subtitle-preview-word-boundary\s*\{/);
});

test("subtitle preview persistence fails closed and requires caption reapply after an edit", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const commitMatch = js.match(/function commitSubtitlePreviewEntries\(entries, options\) \{([\s\S]*?)\n  function handleSubtitlePreviewClick/);

  assert.ok(commitMatch, "subtitle preview commit helper is missing");
  assert.match(commitMatch[1], /catch \(error\) \{[\s\S]*setSubtitleStatus\([\s\S]*return false;/);
  assert.match(commitMatch[1], /state\.subtitleCaptionApplied\s*=\s*false/);
  assert.match(commitMatch[1], /refreshSubtitleCommandDock\(\)/);
});

test("subtitle preview edits are the caption import source of truth", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const syncMatch = js.match(/function syncSubtitlePreviewForCaptionImport\(result\) \{([\s\S]*?)\n  function subtitleEntriesForSelectedImportVariant/);
  const selectedMatch = js.match(/function subtitleEntriesForSelectedImportVariant\(result\) \{([\s\S]*?)\n  function captionEntriesForImport/);
  const importMatch = js.match(/async function importGeneratedSubtitle\(\) \{([\s\S]*?)\n  function loadFeatureDefaults/);

  assert.ok(syncMatch, "syncSubtitlePreviewForCaptionImport is missing");
  assert.ok(selectedMatch, "subtitleEntriesForSelectedImportVariant is missing");
  assert.ok(importMatch, "importGeneratedSubtitle is missing");
  assert.match(syncMatch[1], /syncFocusedSubtitlePreviewEdit\(\)/);
  assert.match(syncMatch[1], /state\.subtitleCaptionVariant\s*=\s*previewVariant/);
  assert.doesNotMatch(syncMatch[1], /state\.subtitleCaptionMode\s*=\s*"translated"/);
  assert.match(syncMatch[1], /state\.subtitlePreviewDisplayMode !== "bilingual"/);
  assert.match(selectedMatch[1], /state\.subtitlePreviewVariant/);
  assert.match(selectedMatch[1], /subtitleEntriesForVariant\(result,\s*previewVariant\)/);
  assert.doesNotMatch(selectedMatch[1], /subtitlePreferredKoreanVariant\(result\)/);
  assert.match(importMatch[1], /syncSubtitlePreviewForCaptionImport\(state\.subtitleResult\)/);
});

test("subtitle preview row click seeks the timeline using range offset", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const renderMatch = js.match(/function renderSubtitlePreviewEntries\(entries\) \{([\s\S]*?)\n  function subtitlePreviewTimecode/);
  const clickMatch = js.match(/function handleSubtitlePreviewClick\(event\) \{([\s\S]*?)\n  function handleSubtitlePreviewFocusOut/);
  const timeMatch = js.match(/function subtitlePreviewEntryTimelineTime\(entry\) \{([\s\S]*?)\n  async function seekSubtitlePreviewEntry/);
  const seekMatch = js.match(/async function seekSubtitlePreviewEntry\(index\) \{([\s\S]*?)\n  function subtitlePreviewTextElementFromEvent/);

  assert.ok(renderMatch, "renderSubtitlePreviewEntries is missing");
  assert.ok(clickMatch, "handleSubtitlePreviewClick is missing");
  assert.ok(timeMatch, "subtitlePreviewEntryTimelineTime is missing");
  assert.ok(seekMatch, "seekSubtitlePreviewEntry is missing");
  assert.match(renderMatch[1], /title\s*=\s*"Premiere 타임라인/);
  assert.match(clickMatch[1], /row = subtitlePreviewRowElementFromEvent\(event\)/);
  assert.match(clickMatch[1], /seekSubtitlePreviewEntry\(subtitlePreviewIndexFromRow\(row\)\)/);
  assert.match(timeMatch[1], /target\.mode\s*===\s*"sequenceCaptions"/);
  assert.match(timeMatch[1], /Number\(target\.timelineStart \|\| 0\) \+ Number\(entry && entry\.start \|\| 0\)/);
  assert.match(seekMatch[1], /hostJsonCall\("seekTimeline"/);
  assert.match(seekMatch[1], /time:\s*subtitlePreviewEntryTimelineTime\(entry\)/);
});

test("subtitle noun chips seek the first occurrence on the active timeline", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const renderMatch = js.match(/function renderSubtitleWordList\(\) \{([\s\S]*?)\n  function refreshSubtitleNgCandidates/);
  const seekMatch = js.match(/async function seekSubtitleWord\(word\) \{([\s\S]*?)\n  function refreshSubtitleNgCandidates/);

  assert.ok(renderMatch, "renderSubtitleWordList is missing");
  assert.ok(seekMatch, "seekSubtitleWord is missing");
  assert.match(renderMatch[1], /chip\.type\s*=\s*"button"/);
  assert.match(renderMatch[1], /data-subtitle-word/);
  assert.match(renderMatch[1], /seekSubtitleWord\(word\)/);
  assert.match(seekMatch[1], /hostJsonCall\("seekTimeline"/);
  assert.match(seekMatch[1], /time:\s*subtitleWordTimelineTime\(word\)/);
});

test("subtitle range resolution refreshes live selected clip bounds after a trim", () => {
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const resolveMatch = host.match(/function resolveSubtitleRange\(payload\) \{([\s\S]*?)\n  function restoreSequenceInOut/);

  assert.ok(resolveMatch, "resolveSubtitleRange is missing");
  assert.match(resolveMatch[1], /refreshSubtitleRangeFromTimeline\(sequence,\s*selected\)/);
  assert.match(host, /function refreshSubtitleRangeFromTimeline\(sequence,\s*range\)/);
  assert.match(host, /mode === "selected"[\s\S]*selectedTimelineRange\(sequence\)/);
  assert.match(host, /mode === "inout"[\s\S]*sequenceInOutTimelineRange\(sequence\)/);
  assert.match(host, /mode === "sequence"[\s\S]*end\s*=\s*bounds\.end/);
});

test("delivery caption apply exposes the supported delivery modes", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const deliveryPanel = html.match(/<section class="subtitle-stage-panel subtitle-delivery-stage"[\s\S]*?<div id="subtitleCommandDock"/);

  assert.ok(deliveryPanel, "subtitle delivery stage is missing");
  assert.match(deliveryPanel[0], /id="subtitleCaptionModeInput"/);
  assert.match(deliveryPanel[0], /value="korean"[\s\S]*value="translated"[\s\S]*value="bilingual"/);
  assert.doesNotMatch(deliveryPanel[0], /value="separate"|언어별 트랙 분리/);
  assert.match(js, /"subtitleCaptionModeInput"/);
  assert.match(js, /on\(els\.subtitleCaptionModeInput,\s*"change",\s*handleSubtitleCaptionModeChange\)/);
  assert.match(js, /syncSubtitleCaptionModeInputs\(state\.subtitleCaptionMode\)/);
});

test("caption action builder executes Korean, translated, and bilingual outputs", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const blockStart = js.indexOf("  function captionEntriesForImport(result) {");
  const blockEnd = js.indexOf("\n  async function ensureLoadedSubtitleMatchesCurrentSequence", blockStart);
  const sandbox = {
    result: null,
    state: {
      subtitleCaptionMode: "korean",
      subtitleCaptionVariant: "processed",
      subtitleTranslationLanguage: "en"
    },
    normalizeSubtitleCaptionMode(value) {
      return /^(korean|translated|bilingual)$/.test(String(value || "")) ? value : "korean";
    },
    ensureSubtitleVariants(result) {
      return result.subtitleVariants;
    },
    subtitleVariantHasEntries(variant) {
      return !!(variant && variant.entries && variant.entries.length);
    },
    subtitlePreferredKoreanVariant() {
      return "processed";
    },
    subtitleEntriesForVariant(result, kind) {
      return result.subtitleVariants[kind].entries;
    },
    subtitleCodexModel: {
      subtitleVariantLabel(kind) {
        return kind;
      }
    }
  };
  const fixture = {
    target: { timelineStart: 12.5 },
    subtitleVariants: {
      processed: { language: "ko", entries: [{ start: 0, end: 1, text: "메인" }] },
      translated: { language: "en", entries: [{ start: 0, end: 1, text: "Main" }] }
    }
  };

  assert.ok(blockStart >= 0 && blockEnd > blockStart, "caption action builder block is missing");
  vm.runInNewContext(`${js.slice(blockStart, blockEnd)}; result = captionActionsForImport;`, sandbox);
  const build = sandbox.result;

  sandbox.state.subtitleCaptionMode = "korean";
  assert.deepEqual(Array.from(build(fixture), (action) => action.captions[0].text), ["메인"]);
  sandbox.state.subtitleCaptionMode = "translated";
  assert.deepEqual(Array.from(build(fixture), (action) => action.captions[0].text), ["Main"]);
  sandbox.state.subtitleCaptionMode = "bilingual";
  assert.deepEqual(Array.from(build(fixture), (action) => action.captions[0].text), ["메인\nMain"]);
  assert.ok(Array.from(build(fixture)).every((action) => action.startAtTime === 12.5));
});

test("subtitle preview split keeps focus on the split row and merge avoids unconditional spacing", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const model = fs.readFileSync(path.join(repoRoot, "client", "subtitle-ng-model.js"), "utf8");
  const splitMatch = js.match(/function splitSubtitlePreviewAtCaret\(index, offset\) \{([\s\S]*?)\n  function mergeSubtitlePreviewWithNext/);
  const mergeMatch = model.match(/function mergeSubtitleEntryWithNext\(entries, index\) \{([\s\S]*?)\n  function reflowSrtText/);

  assert.ok(splitMatch, "splitSubtitlePreviewAtCaret is missing");
  assert.match(splitMatch[1], /var targetIndex;/);
  assert.match(splitMatch[1], /targetIndex = Math\.min\(index \+ 1,\s*result\.entries\.length - 1\)/);
  assert.match(splitMatch[1], /state\.activeSubtitlePreviewIndex = targetIndex/);
  assert.match(splitMatch[1], /focusSubtitlePreviewRow\(targetIndex,\s*0\)/);
  assert.ok(mergeMatch, "mergeSubtitleEntryWithNext is missing");
  assert.match(model, /function mergeSubtitlePreviewText\(left, right\)/);
  assert.match(model, /function shouldInsertSubtitleMergeSpace\(leftText, rightText\)/);
  assert.match(mergeMatch[1], /mergeSubtitlePreviewText\(current\.text,\s*next\.text\)/);
  assert.doesNotMatch(mergeMatch[1], /\+\s*" "\s*\+/);
  assert.doesNotMatch(mergeMatch[1], /replace\(\/\\s\+\/g,\s*" "\)/);
});

test("subtitle preview arrow keys move editing focus between caption rows", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const keyMatch = js.match(/function handleSubtitlePreviewKeydown\(event\) \{([\s\S]*?)\n  function subtitlePreviewTextElementFromEvent/);
  const moveMatch = js.match(/function moveSubtitlePreviewFocusByKeyboard\(element, direction\) \{([\s\S]*?)\n  function subtitlePreviewTextElementFromEvent/);
  const focusMatch = js.match(/function focusSubtitlePreviewRow\(index, caretOffset\) \{([\s\S]*?)\n  function subtitlePreviewSetCaretOffset/);

  assert.ok(keyMatch, "handleSubtitlePreviewKeydown is missing");
  assert.ok(moveMatch, "moveSubtitlePreviewFocusByKeyboard is missing");
  assert.ok(focusMatch, "focusSubtitlePreviewRow is missing");
  assert.match(keyMatch[1], /event\.key === "ArrowDown"/);
  assert.match(keyMatch[1], /event\.key === "ArrowUp"/);
  assert.match(keyMatch[1], /moveSubtitlePreviewFocusByKeyboard\(element,\s*1\)/);
  assert.match(keyMatch[1], /moveSubtitlePreviewFocusByKeyboard\(element,\s*-1\)/);
  assert.match(moveMatch[1], /syncSubtitlePreviewEditFromElement\(element,\s*\{\s*status:\s*false\s*\}\)/);
  assert.match(moveMatch[1], /subtitlePreviewCaretOffset\(element\)/);
  assert.match(moveMatch[1], /setActiveSubtitlePreviewIndex\(targetIndex\)/);
  assert.match(moveMatch[1], /focusSubtitlePreviewRow\(targetIndex,\s*caretOffset\)/);
  assert.match(focusMatch[1], /scrollIntoView\(\{\s*block:\s*"nearest"/);
  assert.match(focusMatch[1], /element\.focus\(\)/);
  assert.match(focusMatch[1], /subtitlePreviewSetCaretOffset\(element,\s*caretOffset\)/);
});

test("subtitle preview follows the viewport without restoring the oversized empty review area", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const previewMatch = css.match(/\.subtitle-preview\s*\{([\s\S]*?)\n\}/);
  const ngListMatch = css.match(/\.subtitle-ng-list\s*\{([\s\S]*?)\n\}/);
  const ngItemMatch = css.match(/\.subtitle-ng-item\s*\{([\s\S]*?)\n\}/);
  const ngTextMatch = css.match(/\.subtitle-ng-text\s*\{([\s\S]*?)\n\}/);

  assert.ok(previewMatch, "subtitle preview CSS is missing");
  assert.ok(ngListMatch, "subtitle NG list CSS is missing");
  assert.ok(ngItemMatch, "subtitle NG item CSS is missing");
  assert.ok(ngTextMatch, "subtitle NG text CSS is missing");
  assert.match(css, /--subtitle-preview-height:\s*clamp\(144px,\s*18vh,\s*200px\)/);
  assert.match(previewMatch[1], /height:\s*var\(--subtitle-preview-height\)/);
  assert.match(previewMatch[1], /min-height:\s*0/);
  assert.match(previewMatch[1], /max-height:\s*none/);
  assert.match(ngListMatch[1], /grid-auto-rows:\s*max-content/);
  assert.match(ngListMatch[1], /max-height:\s*min\(520px,\s*calc\(100vh - 260px\)\)/);
  assert.doesNotMatch(ngItemMatch[1], /min-height:\s*86px/);
  assert.match(ngItemMatch[1], /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(ngTextMatch[1], /word-break:\s*break-word/);
  assert.match(ngTextMatch[1], /white-space:\s*normal/);
});

test("subtitle word list can be filtered by repeated word count", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const renderMatch = js.match(/function renderSubtitleWordList\(\) \{([\s\S]*?)\n  function subtitleHistoryRecordById/);

  assert.match(html, /id="subtitleWordCountFilterInput"/);
  assert.match(html, /<option value="2">2회 이상<\/option>/);
  assert.match(html, /<option value="5">5회 이상<\/option>/);
  assert.match(js, /"subtitleWordCountFilterInput"/);
  assert.match(js, /on\(els\.subtitleWordCountFilterInput,\s*"change",\s*renderSubtitleWordList\)/);
  assert.match(js, /function subtitleWordMinCount\(\)/);
  assert.ok(renderMatch, "renderSubtitleWordList is missing");
  assert.match(renderMatch[1], /subtitleWordMinCount\(\)/);
  assert.match(renderMatch[1], /filter\(function \(item\) \{/);
  assert.match(renderMatch[1], /Number\(item\.count \|\| 0\) >= minCount/);
  assert.match(css, /\.subtitle-word-controls\s*\{/);
  assert.match(css, /\.subtitle-word-count-filter\s*\{/);
});

test("subtitle generation uses timeline ranges instead of individual audio clips", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");

  assert.match(html, /aria-label="자막 구간"/);
  assert.match(html, /현재 타임라인 선택 구간을 불러오세요/);
  assert.match(js, /hostJsonCall\("listSubtitleRanges"/);
  assert.match(js, /hostJsonCall\("resolveSubtitleRange"/);
  assert.match(js, /function extractSubtitleRangeAudio\(target, runDir\)/);
  assert.match(js, /amix=inputs=/);
  assert.doesNotMatch(js, /function resolveSubtitleTarget\(target\)[\s\S]*?resolveSilenceTargetsForScan/);
  assert.doesNotMatch(js, /hostJsonCall\("listSilenceTargets", \{ scope: "selectedOrFirst" \}, SILENCE_TARGET_TIMEOUT_MS\)/);
  assert.match(host, /function listSubtitleRanges\(payload\)/);
  assert.match(host, /function resolveSubtitleRange\(payload\)/);
  assert.match(host, /collectSubtitleAudioSegments/);
});

test("subtitle range resolve uses the selected payload range without relisting the sequence", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const resolveClientMatch = js.match(/async function resolveSubtitleTarget\(target\) \{([\s\S]*?)\n  function subtitleRunRoot/);
  const resolveHostMatch = host.match(/function resolveSubtitleRange\(payload\) \{([\s\S]*?)\n  function stringInArray/);

  assert.ok(resolveClientMatch, "client resolveSubtitleTarget is missing");
  assert.ok(resolveHostMatch, "host resolveSubtitleRange is missing");
  assert.match(js, /SUBTITLE_RESOLVE_TIMEOUT_MS\s*=\s*30 \* 1000/);
  assert.match(resolveClientMatch[1], /SUBTITLE_RESOLVE_TIMEOUT_MS/);
  assert.match(host, /function subtitlePayloadRange\(target\)/);
  assert.match(resolveHostMatch[1], /subtitlePayloadRange\(target\)/);
  assert.doesNotMatch(resolveHostMatch[1], /listSubtitleRanges\(/);
});

test("subtitle targets carry sequence identity and stale sequence ranges require explicit sequence refresh", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const rangeObjectMatch = host.match(/function subtitleRangeObject\(sequence, mode, label, start, end, selected, includeSegments(?:, metadata)?\) \{([\s\S]*?)\n  function addSubtitleRange/);
  const listMatch = host.match(/function listSubtitleRanges\(payload\) \{([\s\S]*?)\n  function subtitlePayloadRange/);
  const refreshMatch = js.match(/async function refreshSubtitleSources\((?:options)?\) \{([\s\S]*?)\n  function renderSubtitleSources/);
  const ensureMatch = js.match(/async function ensureCurrentSubtitleTargets\((?:options)?\) \{([\s\S]*?)\n\s*async function ensureFreshSubtitleTargetsForAction/);
  const generateMatch = js.match(/async function generateSubtitleFromSelection\(\) \{([\s\S]*?)\n  function formatSubtitleImportResult/);

  assert.ok(rangeObjectMatch, "subtitleRangeObject is missing");
  assert.ok(listMatch, "listSubtitleRanges is missing");
  assert.ok(refreshMatch, "refreshSubtitleSources is missing");
  assert.ok(ensureMatch, "ensureCurrentSubtitleTargets is missing");
  assert.ok(generateMatch, "generateSubtitleFromSelection is missing");
  assert.match(host, /function sequenceIdentity\(sequence\)/);
  assert.match(host, /function listProjectSequences\(payload\)/);
  assert.match(host, /function openProjectSequence\(payload\)/);
  assert.match(host, /listProjectSequences:\s*function \(jsonString\)/);
  assert.match(host, /openProjectSequence:\s*function \(jsonString\)/);
  assert.match(rangeObjectMatch[1], /sequenceKey:\s*identity\.sequenceKey/);
  assert.match(rangeObjectMatch[1], /sequenceID:\s*identity\.sequenceID/);
  assert.match(listMatch[1], /sequenceKey:\s*identity\.sequenceKey/);
  assert.match(js, /subtitleTargetSequenceKey:\s*""/);
  assert.match(js, /subtitleValidatedSequenceKey:\s*""/);
  assert.match(js, /subtitleSelectedSequenceKey:\s*""/);
  assert.match(js, /function subtitleSequenceKeyFromContext\(context\)/);
  assert.match(js, /function subtitleSequenceKeyFromTarget\(target\)/);
  assert.match(js, /function subtitleTargetMatchesCurrentSequence\(target, context\)/);
  assert.match(refreshMatch[1], /await openSelectedSubtitleSequenceForRefresh\(\)/);
  assert.match(refreshMatch[1], /sequenceKey = subtitleSequenceKeyFromRangeResult\(result\.data\)/);
  assert.match(refreshMatch[1], /state\.subtitleTargetSequenceKey\s*=\s*sequenceKey/);
  assert.match(refreshMatch[1], /setSubtitleValidatedSequenceFromData\(result\.data\)/);
  assert.match(refreshMatch[1], /clearSubtitleTargetsForSequenceChange\(\{ keepSelectedSequence: true \}\)/);
  assert.match(ensureMatch[1], /fetchSubtitleProjectContext\(\)/);
  assert.match(ensureMatch[1], /state\.subtitleTargetSequenceKey !== currentKey/);
  assert.doesNotMatch(ensureMatch[1], /await refreshSubtitleSources/);
  assert.match(generateMatch[1], /freshTarget = await ensureFreshSubtitleTargetsForAction\(/);
  assert.match(generateMatch[1], /ensureSubtitleTargetMatchesActiveSequence\(target,/);
});

test("subtitle creation and timeline-caption loading require a validated selected sequence", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const ensureFreshMatch = js.match(/async function ensureFreshSubtitleTargetsForAction\(actionLabel\) \{([\s\S]*?)\n  async function refreshSubtitleSources/);
  const generateMatch = js.match(/async function generateSubtitleFromSelection\(\) \{([\s\S]*?)\n  function formatSubtitleImportResult/);
  const snapshotMatch = js.match(/async function resolveSubtitleTimelineManagedSnapshot\(\) \{([\s\S]*?)\n  function renderSubtitleTimelineSrtModal/);
  const loadMatch = js.match(/async function loadTimelineCaptionSource\(options\) \{([\s\S]*?)\n  function handleTimelineCaptionTrackChange/);
  const generateBody = generateMatch && generateMatch[1];
  const loadBody = loadMatch && loadMatch[1];

  assert.ok(ensureFreshMatch, "ensureFreshSubtitleTargetsForAction is missing");
  assert.ok(generateBody, "generateSubtitleFromSelection is missing");
  assert.ok(snapshotMatch, "resolveSubtitleTimelineManagedSnapshot is missing");
  assert.ok(loadBody, "loadTimelineCaptionSource is missing");
  assert.match(ensureFreshMatch[1], /subtitleTargetsValidatedForSelection\(\)/);
  assert.match(ensureFreshMatch[1], /fetchSubtitleProjectContext\(\)/);
  assert.match(ensureFreshMatch[1], /selectedSubtitleTarget\(\)/);
  assert.match(ensureFreshMatch[1], /throw subtitleSequenceChangedError/);
  assert.doesNotMatch(ensureFreshMatch[1], /refreshSubtitleSources\(\{[\s\S]*force:\s*true/);
  assert.match(generateBody, /freshTarget = await ensureFreshSubtitleTargetsForAction\(/);
  assert.ok(
    generateBody.indexOf("ensureFreshSubtitleTargetsForAction(") < generateBody.indexOf("target = freshTarget.target"),
    "generation must validate the selected refreshed sequence before reading the checked subtitle target"
  );
  assert.match(generateBody, /target = freshTarget\.target/);
  assert.match(generateBody, /projectContext = freshTarget\.context/);
  assert.match(snapshotMatch[1], /context = await fetchSubtitleProjectContext\(\)/);
  assert.match(snapshotMatch[1], /subtitleTargetsValidatedForSelection\(\)/);
  assert.match(snapshotMatch[1], /selectedKey && selectedKey !== sequenceKey/);
  assert.match(snapshotMatch[1], /subtitleManagedSrt\.managedSrtPath/);
  assert.match(loadBody, /resolveSubtitleTimelineManagedSnapshot\(\)/);
  assert.doesNotMatch(loadBody, /hostJsonCall\("readSequenceCaptions"/);
  assert.doesNotMatch(loadBody, /target:\s*target/);
});

test("subtitle resolve and caption import reject sequence-mismatched timing targets", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const payloadMatch = host.match(/function subtitlePayloadRange\(target\) \{([\s\S]*?)\n  function resolveSubtitleRange/);
  const resolveHostMatch = host.match(/function resolveSubtitleRange\(payload\) \{([\s\S]*?)\n  function stringInArray/);
  const resolveClientMatch = js.match(/async function resolveSubtitleTarget\(target\) \{([\s\S]*?)\n  function subtitleRunRoot/);
  const captionMatch = js.match(/async function createCaptionTrackFromSubtitleResult\(result\) \{([\s\S]*?)\n  async function importGeneratedSubtitle/);

  assert.ok(payloadMatch, "subtitlePayloadRange is missing");
  assert.ok(resolveHostMatch, "resolveSubtitleRange is missing");
  assert.ok(resolveClientMatch, "client resolveSubtitleTarget is missing");
  assert.ok(captionMatch, "createCaptionTrackFromSubtitleResult is missing");
  assert.match(payloadMatch[1], /sequenceKey:\s*String\(firstValue\(source, \["sequenceKey"\]/);
  assert.match(resolveHostMatch[1], /currentIdentity = sequenceIdentity\(sequence\)/);
  assert.match(resolveHostMatch[1], /targetSequenceKey/);
  assert.match(resolveHostMatch[1], /Active sequence changed\. Refresh subtitle ranges and try again\./);
  assert.match(resolveClientMatch[1], /sequenceKey:\s*subtitleSequenceKeyFromTarget\(target\)/);
  assert.match(js, /async function ensureSubtitleResultMatchesCurrentSequence\(result\)/);
  assert.match(captionMatch[1], /await ensureSubtitleResultMatchesCurrentSequence\(result\)/);
  assert.match(js, /대상 자막과 현재 Premiere 시퀀스가 다릅니다/);
});

test("subtitle sequence ranges normalize Premiere tick-string times before building targets", () => {
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const helperMatch = host.match(/(function premiereTimeNumberSeconds\(value, fallback\) \{[\s\S]*?\n  \})\n\n  function timeSeconds/);
  const timeMatch = host.match(/(function timeSeconds\(value, fallback\) \{[\s\S]*?\n  \})\n\n  function makeTime/);
  const listMatch = host.match(/function listSubtitleRanges\(payload\) \{([\s\S]*?)\n  function subtitlePayloadRange/);
  const timeSeconds = new Function(
    "safeValue",
    "TICKS_PER_SECOND",
    helperMatch && timeMatch ? helperMatch[1] + "\n" + timeMatch[1] + "\nreturn timeSeconds;" : "return null;"
  )(function (callback, fallback) {
    try {
      return callback();
    } catch (_) {
      return fallback;
    }
  }, 254016000000);

  assert.ok(helperMatch, "Premiere numeric time helper is missing");
  assert.ok(timeMatch, "timeSeconds is missing");
  assert.ok(listMatch, "listSubtitleRanges is missing");
  assert.equal(timeSeconds("8280921600000", NaN), 32.6);
  assert.equal(timeSeconds({ ticks: "8280921600000" }, NaN), 32.6);
  assert.equal(timeSeconds("32.6", NaN), 32.6);
  assert.match(listMatch[1], /var end = bounds\.end/);
});

test("subtitle caption import keeps SRT times relative and offsets the track by timeline start", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const captionEntriesMatch = js.match(/function captionEntriesForImport\(result\) \{([\s\S]*?)\n  function translatedCaptionEntriesForImport/);
  const actionsMatch = js.match(/function captionActionsForImport\(result\) \{([\s\S]*?)\n  function subtitleCaptionTrackName/);
  const createClientMatch = js.match(/async function createCaptionTrackFromSubtitleResult\(result\) \{([\s\S]*?)\n  async function importGeneratedSubtitle/);
  const writeSrtMatch = host.match(/function writeSrtFromSegments\(segments, name\) \{([\s\S]*?)\n  function collectionToArray/);
  const createHostMatch = host.match(/function createCaptionTrack\(action\) \{([\s\S]*?)\n  function setSequenceInOut/);

  assert.ok(captionEntriesMatch, "captionEntriesForImport is missing");
  assert.ok(actionsMatch, "captionActionsForImport is missing");
  assert.ok(createClientMatch, "createCaptionTrackFromSubtitleResult is missing");
  assert.ok(writeSrtMatch, "writeSrtFromSegments is missing");
  assert.ok(createHostMatch, "createCaptionTrack host action is missing");
  assert.match(captionEntriesMatch[1], /start:\s*Number\(entry\.start \|\| 0\)/);
  assert.match(captionEntriesMatch[1], /end:\s*Number\(entry\.end \|\| 0\)/);
  assert.doesNotMatch(captionEntriesMatch[1], /timelineStart|startAtTime/);
  assert.match(actionsMatch[1], /startAtTime\s*=\s*Number\(target && target\.timelineStart \? target\.timelineStart : 0\)/);
  assert.match(createClientMatch[1], /actions:\s*captionActionsForImport\(result\)/);
  assert.match(writeSrtMatch[1], /srtTime\(start\) \+ " --> " \+ srtTime\(end\)/);
  assert.doesNotMatch(writeSrtMatch[1], /timelineStart|startAtTime/);
  assert.match(createHostMatch[1], /sequence\.createCaptionTrack\(item,\s*numeric\(firstValue\(action, \["startAtTime", "time", "start"\], 0\), 0\)\)/);
});

test("subtitle tab can load a managed SRT exported beside the Premiere project", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const clientMatch = js.match(/async function loadTimelineCaptionSource\(options\) \{([\s\S]*?)\n  function handleTimelineCaptionTrackChange/);

  assert.equal((html.match(/id="subtitleReviewSourceSwitch"/g) || []).length, 1);
  assert.match(html, /data-subtitle-review-source="generated"[\s\S]*?분석 생성 자막/);
  assert.match(html, /data-subtitle-review-source="timeline"[\s\S]*?타임라인 캡션/);
  assert.match(html, /id="subtitleTimelineTrackSelect"/);
  assert.match(html, /id="subtitleTimelineSrtModal"/);
  assert.match(html, /id="waitSubtitleTimelineSrtButton"/);
  assert.doesNotMatch(html, /id="recognizeSequenceCaptionsButton"/);
  assert.match(js, /on\(els\.subtitleReviewSourceSwitch,\s*"click",\s*handleSubtitleReviewSourceClick\)/);
  assert.ok(clientMatch, "loadTimelineCaptionSource client flow is missing");
  assert.match(clientMatch[1], /node\.fs\.readFileSync/);
  assert.match(clientMatch[1], /subtitleManagedSrt\.normalizeSrtText/);
  assert.match(clientMatch[1], /subtitleNgModel\.parseSrtEntries/);
  assert.match(clientMatch[1], /subtitleSourceModel\.rememberTimeline/);
  assert.doesNotMatch(clientMatch[1], /readSequenceCaptions|applySubtitleReflowToResult|saveSubtitleHistoryRecord/);
  assert.match(js, /function startSubtitleTimelineSrtWait\(snapshot\)/);
  assert.match(js, /subtitleManagedSrt\.waitForSrtChange/);
});

test("WhisperX worker keeps ASR and CPU alignment models warm between short clips", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const workerPath = path.join(repoRoot, "client", "whisperx-worker.py");
  const worker = fs.existsSync(workerPath) ? fs.readFileSync(workerPath, "utf8") : "";
  const runMatch = js.match(/async function runWhisperx\(wavPath, options, runDir\) \{([\s\S]*?)\n  function readSubtitlePreview/);
  const workerRunMatch = js.match(/async function runWhisperxWithWorker\(runner, acceleration, wavPath, options, runDir\) \{([\s\S]*?)\n  function subtitleProgressTextFromChunk/);

  assert.ok(fs.existsSync(workerPath), "persistent WhisperX worker is missing");
  assert.match(worker, /class WhisperxWorker/);
  assert.match(worker, /self\.asr_key/);
  assert.match(worker, /self\.align_models/);
  assert.match(worker, /load_align_model\(\s*language_code=language,\s*device="cpu"/);
  assert.match(worker, /while True:/);
  assert.match(js, /function prewarmWhisperxWorker\(\)/);
  assert.ok(runMatch, "runWhisperx is missing");
  assert.match(runMatch[1], /runWhisperxWithWorker/);
  assert.ok(workerRunMatch, "runWhisperxWithWorker is missing");
  assert.match(workerRunMatch[1], /sendWhisperxWorkerRequest/);
  assert.match(workerRunMatch[1], /state\.subtitleProcess = workerProcess/);
  assert.match(js, /active !== "subtitle" && !state\.subtitleBusy && whisperxWorkerProcess/);
});

test("subtitle audio extraction preserves timeline gaps before WhisperX creates timecodes", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const collectMatch = host.match(/function collectSubtitleAudioSegments\(sequence, start, end, includeMediaPath\) \{([\s\S]*?)\n  function subtitleRangeObject/);
  const extractMatch = js.match(/async function extractSubtitleRangeAudio\(target, runDir\) \{([\s\S]*?)\n  function collectFilesByExtension/);

  assert.ok(collectMatch, "collectSubtitleAudioSegments is missing");
  assert.ok(extractMatch, "extractSubtitleRangeAudio is missing");
  assert.match(collectMatch[1], /timelineStart:\s*overlapStart/);
  assert.match(collectMatch[1], /timelineEnd:\s*overlapEnd/);
  assert.match(collectMatch[1], /relativeStart:\s*overlapStart - start/);
  assert.match(extractMatch[1], /delayMs = Math\.max\(0, Math\.round\(Number\(segment\.relativeStart \|\| 0\) \* 1000\)\)/);
  assert.match(extractMatch[1], /adelay=" \+ delayMs \+ "\|" \+ delayMs/);
  assert.match(extractMatch[1], /amix=inputs=" \+ mixInputs\.length \+ ":duration=longest/);
});

test("subtitle audio extraction exports the active Premiere timeline mix before falling back to source media slices", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const resolveHostMatch = host.match(/function resolveSubtitleRange\(payload\) \{([\s\S]*?)\n  function stringInArray/);
  const exportHostMatch = host.match(/function exportSubtitleTimelineAudio\(payload\) \{([\s\S]*?)\n  function stringInArray/);
  const extractMatch = js.match(/async function extractSubtitleRangeAudio\(target, runDir\) \{([\s\S]*?)\n  function collectFilesByExtension/);

  assert.ok(resolveHostMatch, "resolveSubtitleRange is missing");
  assert.ok(exportHostMatch, "exportSubtitleTimelineAudio is missing");
  assert.ok(extractMatch, "extractSubtitleRangeAudio is missing");
  assert.doesNotMatch(resolveHostMatch[1], /One or more audio clips in the selected range do not expose local media paths/);
  assert.match(exportHostMatch[1], /sequence\.exportAsMediaDirect\(outputPath,\s*presetPath,\s*1\)/);
  assert.match(exportHostMatch[1], /\(target\.mode !== "selected" && target\.mode !== "sequence"\) \|\| !exportSucceeded/);
  assert.match(host, /exportSubtitleTimelineAudio:\s*function \(jsonString\)/);
  assert.match(js, /function findPremiereWavExportPreset\(\)/);
  assert.match(extractMatch[1], /exportSubtitleTimelineAudio\(target,\s*wavPath\)/);
  assert.match(extractMatch[1], /findFfmpegBinary\(\)/);
});

test("subtitle generation uses the managed WhisperX runner instead of global Python PATH installs", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const runnerMatch = js.match(/function findWhisperxRunner\(\) \{([\s\S]*?)\n  async function refreshSubtitleEngineStatus/);
  const runMatch = js.match(/async function runWhisperx\(wavPath, options, runDir\) \{([\s\S]*?)\n  function readSubtitlePreview/);

  assert.ok(runnerMatch, "findWhisperxRunner is missing");
  assert.ok(runMatch, "runWhisperx is missing");
  assert.match(runnerMatch[1], /managedWhisperxRunner\(\)/);
  assert.doesNotMatch(runnerMatch[1], /firstCommandPath\("whisperx"\)/);
  assert.doesNotMatch(runnerMatch[1], /findPythonWhisperxRunner\(\)/);
  assert.match(runMatch[1], /ensureManagedWhisperxRunner\(runner\)/);
});

test("subtitle WhisperX child process forces UTF-8 output for Japanese transcription", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const runMatch = js.match(/async function runWhisperx\(wavPath, options, runDir\) \{([\s\S]*?)\n  function readSubtitlePreview/);

  assert.ok(runMatch, "runWhisperx is missing");
  assert.match(runMatch[1], /env:\s*\{[\s\S]*PYTHONIOENCODING:\s*"utf-8"[\s\S]*PYTHONUTF8:\s*"1"[\s\S]*\}/);
});

test("subtitle generation reads WhisperX JSON word timings for preview and captions", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const runMatch = js.match(/async function runWhisperx\(wavPath, options, runDir\) \{([\s\S]*?)\n  function readSubtitlePreview/);
  const applyMatch = js.match(/function applySubtitleReflowToResult\(result, settings\) \{([\s\S]*?)\n  function reflowCurrentSubtitleResult/);
  const generateMatch = js.match(/async function generateSubtitleFromSelection\(\) \{([\s\S]*?)\n  function formatSubtitleImportResult/);

  assert.ok(runMatch, "runWhisperx is missing");
  assert.ok(applyMatch, "applySubtitleReflowToResult is missing");
  assert.ok(generateMatch, "generateSubtitleFromSelection is missing");
  assert.match(js, /function newestGeneratedJson\(runDir\)/);
  assert.match(runMatch[1], /args\.push\("--output_format", "all"\)/);
  assert.match(runMatch[1], /jsonPath:\s*newestGeneratedJson\(runDir\)/);
  assert.match(generateMatch[1], /sourceJsonPath:\s*whisperxResult\.jsonPath/);
  assert.match(generateMatch[1], /rawJsonText:\s*rawJsonText/);
  assert.match(applyMatch[1], /reflowWhisperxJsonText\(rawJsonText,\s*splitSettings\)/);
  assert.match(applyMatch[1], /subtitleNgModel\.reflowSrtText\(rawText,\s*splitSettings\)/);
});

test("subtitle generation exposes progress feedback while WhisperX is running", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const progressMatch = js.match(/function setSubtitleProgress\(percent, text(?:, meta)?\) \{([\s\S]*?)\n  function setSubtitleEngineStatus/);
  const availabilityMatch = js.match(/function refreshSubtitleActionAvailability\(\) \{([\s\S]*?)\n  function setTtsStatus/);

  assert.match(html, /id="subtitleProgress"/);
  assert.match(html, /id="subtitleProgressBar"/);
  assert.match(html, /id="subtitleProgressStage"/);
  assert.match(html, /id="subtitleProgressText"/);
  assert.match(html, /id="subtitleProgressPercent"/);
  assert.match(html, /id="subtitleProgressSteps"/);
  assert.match(js, /function setSubtitleProgress\(percent, text(?:, meta)?\)/);
  assert.ok(progressMatch, "setSubtitleProgress is missing");
  assert.match(progressMatch[1], /subtitle-progress-complete/);
  assert.match(progressMatch[1], /aria-valuetext/);
  assert.match(css, /\.subtitle-progress\.subtitle-progress-complete/);
  assert.ok(availabilityMatch, "refreshSubtitleActionAvailability is missing");
  assert.match(availabilityMatch[1], /generateSubtitleButton\.textContent = hasSubtitleResult \? "자막 재생성" : "자막 생성"/);
  assert.match(availabilityMatch[1], /generateSubtitleButton\.classList\.toggle\("primary-action", !hasSubtitleResult\)/);
  assert.match(availabilityMatch[1], /applySubtitleCaptionButton\.classList\.toggle\("primary-action", hasSubtitleResult\)/);
  assert.match(js, /function createSubtitleProgressPump\(/);
  assert.match(js, /onStdout:\s*handleWhisperxProgressChunk/);
  assert.match(js, /onStderr:\s*handleWhisperxProgressChunk/);
});

test("subtitle generation tracks WhisperX pipeline stages separately from Codex postprocessing", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const stateMatch = js.match(/var state = \{([\s\S]*?)\n  \};/);
  const generateMatch = js.match(/async function generateSubtitleFromSelection\(\) \{([\s\S]*?)\n  function formatSubtitleImportResult/);
  const correctionMatch = js.match(/async function correctCurrentSubtitleWithCodex\(\) \{([\s\S]*?)\n  async function translateCurrentSubtitleWithCodex/);
  const translationMatch = js.match(/async function translateCurrentSubtitleWithCodex\(\) \{([\s\S]*?)\n  function subtitleEntriesForSelectedImportVariant/);

  assert.ok(stateMatch, "state object is missing");
  assert.ok(generateMatch, "generateSubtitleFromSelection is missing");
  assert.ok(correctionMatch, "correctCurrentSubtitleWithCodex is missing");
  assert.ok(translationMatch, "translateCurrentSubtitleWithCodex is missing");
  assert.match(stateMatch[1], /subtitleStage:\s*"idle"/);
  assert.match(stateMatch[1], /subtitleCodexStage:\s*"idle"/);
  assert.match(js, /function setSubtitleStage\(/);
  assert.match(js, /function setSubtitleCodexStage\(/);
  assert.match(generateMatch[1], /setSubtitleStage\("target"/);
  assert.match(generateMatch[1], /setSubtitleStage\("audio"/);
  assert.match(generateMatch[1], /setSubtitleStage\("whisperx"/);
  assert.match(generateMatch[1], /setSubtitleStage\("parse"/);
  assert.match(generateMatch[1], /setSubtitleStage\("history"/);
  assert.match(generateMatch[1], /setSubtitleStage\("complete"/);
  assert.match(generateMatch[1], /setSubtitleStage\("failed"/);
  assert.doesNotMatch(generateMatch[1], /runSubtitleCodexTask|correctCurrentSubtitleWithCodex|translateCurrentSubtitleWithCodex|findCodexRunner/);
  assert.match(correctionMatch[1], /setSubtitleCodexStage\("correcting"/);
  assert.match(correctionMatch[1], /setSubtitleCodexStage\("corrected"/);
  assert.doesNotMatch(correctionMatch[1], /setSubtitleStage\(/);
  assert.match(translationMatch[1], /setSubtitleCodexStage\("translating"/);
  assert.match(translationMatch[1], /setSubtitleCodexStage\("translated"/);
  assert.doesNotMatch(translationMatch[1], /setSubtitleStage\(/);
});

test("subtitle Codex busy state does not block default generation controls", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const availabilityMatch = js.match(/function refreshSubtitleActionAvailability\(\) \{([\s\S]*?)\n  function setTtsStatus/);
  const generateButtonMatch = availabilityMatch && availabilityMatch[1].match(/if \(els\.generateSubtitleButton\) \{([\s\S]*?)\n    \}/);

  assert.ok(availabilityMatch, "subtitle action availability function is missing");
  assert.ok(generateButtonMatch, "generate subtitle button block is missing");
  assert.doesNotMatch(availabilityMatch[1], /primaryBusy\s*=\s*!!state\.subtitleBusy\s*\|\|\s*!!state\.subtitleCodexBusy/);
  assert.match(availabilityMatch[1], /var subtitleBusy = !!state\.subtitleBusy/);
  assert.match(availabilityMatch[1], /var codexBusy = !!state\.subtitleCodexBusy/);
  assert.match(generateButtonMatch[1], /generateSubtitleButton\.disabled = subtitleBusy \|\| !!generateDisabledReason/);
  assert.doesNotMatch(generateButtonMatch[1], /subtitleCodexBusy|codexBusy|primaryBusy/);
  assert.match(availabilityMatch[1], /correctSubtitleButton\.disabled = subtitleBusy \|\| codexBusy \|\| !hasSubtitleResult/);
  assert.match(availabilityMatch[1], /translateSubtitleButton\.disabled = subtitleBusy \|\| codexBusy \|\| !hasSubtitleResult/);
});

test("subtitle generation enters busy state before async preparation and always clears it", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const generateMatch = js.match(/async function generateSubtitleFromSelection\(\) \{([\s\S]*?)\n  function formatSubtitleImportResult/);
  const body = generateMatch && generateMatch[1];
  const busyIndex = body ? body.indexOf("setSubtitleBusy(true)") : -1;
  const refreshIndex = body ? body.search(/await refreshSubtitleSources\(/) : -1;
  const ensureTargetsIndex = body ? body.search(/await ensureFreshSubtitleTargetsForAction\(/) : -1;
  const engineReadyIndex = body ? body.indexOf("await ensureSubtitleEngineReadyForGeneration()") : -1;

  assert.ok(body, "generateSubtitleFromSelection is missing");
  assert.ok(busyIndex >= 0, "generation should set subtitle busy");
  if (refreshIndex >= 0) {
    assert.ok(busyIndex < refreshIndex, "generation should block duplicate clicks before source refresh awaits");
  } else {
    assert.doesNotMatch(body, /await refreshSubtitleSources\(/);
  }
  assert.ok(busyIndex < ensureTargetsIndex, "generation should block duplicate clicks before target discovery awaits");
  assert.ok(busyIndex < engineReadyIndex, "generation should block duplicate clicks before engine awaits");
  assert.match(body, /try \{[\s\S]*finally \{[\s\S]*setSubtitleBusy\(false\)/);
});

test("subtitle generation fails closed for missing or unparsable WhisperX output", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const generateMatch = js.match(/async function generateSubtitleFromSelection\(\) \{([\s\S]*?)\n  function formatSubtitleImportResult/);
  const body = generateMatch && generateMatch[1];
  const validateIndex = body ? body.indexOf("assertGeneratedSubtitleResult(generatedSubtitleResult)") : -1;
  const assignIndex = body ? body.indexOf("state.subtitleResult = generatedSubtitleResult") : -1;

  assert.ok(body, "generateSubtitleFromSelection is missing");
  assert.match(js, /function assertGeneratedSubtitleResult\(result\)/);
  assert.ok(validateIndex >= 0, "generated subtitles should be validated");
  assert.ok(validateIndex < assignIndex, "invalid parsed subtitles must not become the active result");
  assert.match(js, /function subtitleGenerationErrorMessage\(error\)/);
  assert.match(body, /subtitleGenerationErrorMessage\(error\)/);
  assert.doesNotMatch(body, /setSubtitleStatus\([^;]*errorMessage\(error\)/);
});

test("subtitle process progress uses a simple sequential bar and cleans up stale child processes", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const progressMatch = js.match(/function setSubtitleProgress\(percent, text, meta\) \{([\s\S]*?)\n  function setSubtitleEngineStatus/);
  const stageMatch = js.match(/function setSubtitleStage\(stage, percent, text, meta\) \{([\s\S]*?)\n  function setSubtitleCodexStage/);
  const runProcessMatch = js.match(/function runProcess\(command, args, options\) \{([\s\S]*?)\n  function quoteWindowsBatchFileArg/);
  const runWhisperxMatch = js.match(/async function runWhisperx\(wavPath, options, runDir\) \{([\s\S]*?)\n  function readSubtitlePreview/);
  const progressRule = css.match(/\.subtitle-progress\s*\{([\s\S]*?)\}/);
  const copyRule = css.match(/\.subtitle-progress-copy span\s*\{([\s\S]*?)\}/);
  const stepsRule = css.match(/\.subtitle-progress-steps\s*\{([\s\S]*?)\}/);

  assert.match(js, /subtitleProcess:\s*null/);
  assert.match(js, /function cleanupSubtitleRuntimeState\(/);
  assert.match(js, /window\.addEventListener\("beforeunload", cleanupSubtitleRuntimeState\)/);
  assert.ok(progressMatch, "setSubtitleProgress should accept progress metadata");
  assert.doesNotMatch(progressMatch[1], /subtitle-progress-indeterminate/);
  assert.match(progressMatch[1], /subtitleProgressTitleForStage/);
  assert.match(progressMatch[1], /updateSubtitleProgressSteps/);
  assert.ok(stageMatch, "setSubtitleStage is missing");
  assert.doesNotMatch(stageMatch[1], /setInterval/);
  assert.doesNotMatch(css, /subtitle-progress-indeterminate/);
  assert.ok(progressRule, "subtitle progress CSS rule is missing");
  assert.match(progressRule[1], /grid-template-columns:\s*1fr/);
  assert.ok(copyRule, "subtitle progress copy CSS rule is missing");
  assert.match(copyRule[1], /white-space:\s*normal/);
  assert.ok(stepsRule, "subtitle progress steps CSS rule is missing");
  assert.match(stepsRule[1], /repeat\(6,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.subtitle-progress-steps li\.is-active/);
  assert.ok(runProcessMatch, "runProcess is missing");
  assert.match(runProcessMatch[1], /options\.onChild/);
  assert.match(runProcessMatch[1], /options\.onDone/);
  assert.match(runProcessMatch[1], /softTimeoutMs/);
  assert.match(runProcessMatch[1], /softTimer/);
  assert.match(runProcessMatch[1], /onSoftTimeout/);
  assert.match(runProcessMatch[1], /softTimedOut:\s*softTimedOut/);
  assert.ok(runWhisperxMatch, "runWhisperx is missing");
  assert.match(runWhisperxMatch[1], /subtitleProgressTextFromChunk\(chunk\)/);
  assert.match(runWhisperxMatch[1], /progress\.update\(percent,\s*text \|\| "WhisperX 전사 진행 중"\)/);
  assert.match(runWhisperxMatch[1], /onChild:\s*function \(child\) \{[\s\S]*state\.subtitleProcess = child/);
  assert.match(runWhisperxMatch[1], /onDone:\s*function \(\) \{[\s\S]*state\.subtitleProcess = null/);
  assert.match(runWhisperxMatch[1], /softTimeoutMs:\s*SUBTITLE_TRANSCRIBE_TIMEOUT_MS/);
  assert.match(runWhisperxMatch[1], /timeoutMs:\s*SUBTITLE_TRANSCRIBE_HARD_TIMEOUT_MS/);
  assert.match(runWhisperxMatch[1], /srtPath\s*=\s*newestGeneratedSrt\(runDir\)/);
  assert.match(runWhisperxMatch[1], /outputRecoveredAfterTimeout:\s*true/);
});

test("subtitle generation exposes a cancel action that stops active process trees and restores the UI", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const availabilityMatch = js.match(/function refreshSubtitleActionAvailability\(\) \{([\s\S]*?)\n  function setTtsStatus/);
  const generateMatch = js.match(/async function generateSubtitleFromSelection\(\) \{([\s\S]*?)\n  function formatSubtitleImportResult/);
  const extractMatch = js.match(/async function extractSubtitleRangeAudio\(target, runDir\) \{([\s\S]*?)\n  function collectFilesByExtension/);

  assert.match(html, /id="cancelSubtitleGenerationButton"[^>]*aria-controls="subtitleProgress"[^>]*hidden[^>]*>자막 생성 중지<\/button>/);
  assert.match(js, /on\(els\.cancelSubtitleGenerationButton,\s*"click",\s*cancelSubtitleGeneration\)/);
  assert.match(js, /subtitleGenerationCancelToken:\s*null/);
  assert.match(js, /function cancelSubtitleGeneration\(\)/);
  assert.match(js, /function killSubtitleGenerationProcessTree\(child\)/);
  assert.match(js, /spawnSync\("taskkill\.exe",\s*\["\/pid",\s*String\(child\.pid\),\s*"\/t",\s*"\/f"\]/);
  assert.ok(availabilityMatch, "subtitle action availability function is missing");
  assert.match(availabilityMatch[1], /generateSubtitleButton\.hidden = generationRunning/);
  assert.match(availabilityMatch[1], /cancelSubtitleGenerationButton\.hidden = !generationRunning/);
  assert.match(availabilityMatch[1], /"중지 중\.\.\."/);
  assert.ok(extractMatch, "subtitle audio extraction function is missing");
  assert.match(extractMatch[1], /onChild:\s*function \(child\) \{[\s\S]*state\.subtitleProcess = child/);
  assert.match(extractMatch[1], /onDone:\s*function \(child\) \{[\s\S]*state\.subtitleProcess = null/);
  assert.ok(generateMatch, "subtitle generation function is missing");
  assert.match(generateMatch[1], /cancelToken = \{ cancelled: false \}/);
  assert.match(generateMatch[1], /throwIfSubtitleGenerationCancelled\(cancelToken\)/);
  assert.match(generateMatch[1], /isSubtitleGenerationCancelError\(error\) \|\| cancelToken\.cancelled/);
  assert.match(generateMatch[1], /이전 자막 결과는 그대로 유지됩니다/);
  assert.match(css, /\.subtitle-progress\.subtitle-progress-cancelled\s*\{/);
});












test("design template tab and save/apply workflow are removed from the panel", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");

  assert.doesNotMatch(html, /id="templateToolButton"/);
  assert.doesNotMatch(html, /id="templateDetail"/);
  assert.doesNotMatch(html, />디자인 템플릿</);
  assert.doesNotMatch(html, /data-template-subtab=/);
  assert.doesNotMatch(html, /id="saveDesignTemplateButton"/);
  assert.doesNotMatch(html, /id="applyDesignTemplateButton"/);
  assert.doesNotMatch(js, /openTemplateWorkflow/);
  assert.doesNotMatch(js, /wireTemplateSubtabs/);
  assert.doesNotMatch(js, /saveDesignTemplateFromSelection/);
  assert.doesNotMatch(js, /applySelectedDesignTemplate/);
  assert.doesNotMatch(js, /captureDesignTemplateFromSelection/);
  assert.doesNotMatch(js, /applyDesignTemplateToSelection/);
  assert.doesNotMatch(host, /captureDesignTemplateFromSelection:\s*function/);
  assert.doesNotMatch(host, /applyDesignTemplateToSelection:\s*function/);
  assert.doesNotMatch(host, /inspectSelectedDesignTemplate:\s*function/);
});

test("panel search fields preserve Korean IME composition", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const searchInputIds = [
    "librarySearchInput",
    "subtitleWordSearchInput",
    "projectMediaSearchInput",
    "ttsVoiceSearchInput",
    "mediaSearchInput"
  ];

  for (const id of searchInputIds) {
    assert.match(html, new RegExp(`id="${id}" type="text" inputmode="search"`));
    assert.match(js, new RegExp(`wireImeSafeSearchInput\\(els\\.${id}`));
  }
  assert.doesNotMatch(html, /type="search"/);
  assert.match(js, /function wireImeSafeSearchInput\(element, handleValue, handleEnter\)/);
  assert.match(js, /"compositionstart"/);
  assert.match(js, /"compositionend"/);
  assert.match(js, /event\.isComposing/);
  assert.match(js, /event\.keyCode === 229/);
  assert.match(js, /now - lastCompositionEndAt < 160/);
});

test("Premiere CEP panel uses the IMM32 input path for Korean IME composition", () => {
  const manifest = fs.readFileSync(path.join(repoRoot, "CSXS", "manifest.xml"), "utf8");
  const panelDispatch = manifest.match(/<Extension Id="com\.dnal\.premiereagent\.panel">[\s\S]*?<\/DispatchInfo>/);

  assert.ok(panelDispatch, "main CEP panel dispatch configuration is missing");
  assert.match(
    panelDispatch[0],
    /<Parameter>--disable-features=TSFImeSupport<\/Parameter>/,
    "CEP 12 must avoid the TSF path that strands the final Korean composition outside the input"
  );
});

test("photo media tool is present with search types and provider controls", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const sidebarMatch = html.match(/<aside class="tool-sidebar"[\s\S]*?<\/aside>/);
  const detailMatch = html.match(/<div id="mediaDetail"[\s\S]*?<div id="silenceDetail"/);
  const typeMatches = [...html.matchAll(/data-media-type="([^"]+)"/g)].map((match) => match[1]);

  assert.ok(sidebarMatch, "tool sidebar is missing");
  assert.match(sidebarMatch[0], /id="mediaToolButton"/);
  assert.match(sidebarMatch[0], /<strong>사진\/미디어<\/strong>/);
  assert.ok(detailMatch, "media detail panel is missing");
  assert.deepEqual(typeMatches, ["photo", "video", "gif", "sticker"]);
  assert.match(detailMatch[0], /id="mediaSearchInput"/);
  assert.match(detailMatch[0], /id="mediaProviderFilter"/);
  assert.match(detailMatch[0], /id="mediaOrientationFilter"/);
  assert.match(detailMatch[0], /id="sentenceClipOrientationFilter"/);
  assert.match(detailMatch[0], /id="mediaResultGrid"/);
  assert.match(detailMatch[0], /id="mediaLoadMoreButton"/);
  assert.match(detailMatch[0], /id="mediaCardSizeRange"[^>]+min="176"[^>]+max="320"[^>]+step="8"/);
  assert.match(detailMatch[0], /id="mediaCardViewButton"[^>]+aria-pressed="true"/);
  assert.match(detailMatch[0], /id="mediaListViewButton"[^>]+aria-pressed="false"/);
  assert.doesNotMatch(detailMatch[0], /사이트 접속/);
  assert.doesNotMatch(detailMatch[0], /data-media-provider-card=/);
  assert.match(js, /function openMediaWorkflow\(\)/);
  assert.match(js, /function searchMedia\(reset\)/);
  assert.match(js, /function saveCurrentMediaSearchSnapshot\(\)/);
  assert.match(js, /query:\s*state\.mediaQuery/);
  assert.match(js, /projectKey:\s*state\.mediaProjectKey/);
  assert.match(js, /restoreMediaSearchSnapshot\(\)/);
  assert.match(css, /\.media-result-grid\s*\{/);
});

test("photo media type buttons stay compact so results have vertical space", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const typeRule = css.match(/\.media-type-button\s*\{([\s\S]*?)\}/);
  const workspaceRule = css.match(/\.media-workspace\s*\{([\s\S]*?)\}/);
  const subpanelRule = css.match(/\.media-subpanel\s*\{([\s\S]*?)\}/);
  const actionsRule = css.match(/\.media-card-actions\s*\{([\s\S]*?)\}/);
  const actionButtonRule = css.match(/\.media-card-actions button\s*\{([\s\S]*?)\}/);
  const compactSearchRule = css.match(/\.media-search-row\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);[\s\S]*?\}/);
  const mediaDetailRule = css.match(/\.media-detail\s*\{([\s\S]*?)\}/);

  assert.ok(typeRule, "media type button rule is missing");
  assert.match(typeRule[1], /height:\s*28px;/);
  assert.match(typeRule[1], /min-height:\s*28px;/);
  assert.match(typeRule[1], /font-size:\s*11px;/);
  assert.ok(mediaDetailRule, "media detail rule is missing");
  assert.match(mediaDetailRule[1], /padding:\s*8px;/);
  assert.ok(workspaceRule, "media workspace rule is missing");
  assert.match(workspaceRule[1], /grid-template-rows:\s*minmax\(0,\s*1fr\);/);
  assert.ok(subpanelRule, "media subpanel rule is missing");
  assert.match(subpanelRule[1], /grid-template-rows:\s*auto minmax\(0,\s*1fr\) auto;/);
  assert.ok(compactSearchRule, "compact media search row should keep source and orientation aligned");
  assert.match(css, /\.media-search-field\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*-1;[\s\S]*?\}/);
  assert.match(css, /\.media-search-button\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*-1;[\s\S]*?\}/);
  assert.match(css, /@media \(max-width:\s*620px\)[\s\S]*?\.media-detail\s*\{[\s\S]*?padding:\s*4px;/);
  assert.match(css, /@media \(max-width:\s*620px\)[\s\S]*?\.media-result-grid\s*\{[\s\S]*?padding:\s*4px;/);
  assert.ok(actionsRule, "media card actions rule is missing");
  assert.match(actionsRule[1], /display:\s*flex;/);
  assert.match(actionsRule[1], /flex-wrap:\s*wrap;/);
  assert.ok(actionButtonRule, "media card action button rule is missing");
  assert.match(actionButtonRule[1], /min-width:\s*76px;/);
  assert.match(actionButtonRule[1], /white-space:\s*nowrap;/);
  assert.match(actionButtonRule[1], /text-overflow:\s*ellipsis;/);
  assert.match(css, /\.media-result-grid\.view-card \.media-card-actions\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/);
});

test("photo media results persist card and list layouts with a shared size slider", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const detailMatch = html.match(/<div id="mediaDetail"[\s\S]*?<div id="silenceDetail"/);

  assert.ok(detailMatch, "media detail panel is missing");
  assert.match(detailMatch[0], /class="media-display-footer"/);
  assert.match(detailMatch[0], /id="mediaCardSizeRange"/);
  assert.match(detailMatch[0], /id="mediaCardViewButton"/);
  assert.match(detailMatch[0], /id="mediaListViewButton"/);
  assert.match(js, /MEDIA_DISPLAY_STORAGE_KEY\s*=\s*"premiereAgent\.mediaDisplay"/);
  assert.match(js, /function normalizeMediaCardSize\(value\)/);
  assert.match(js, /function loadMediaDisplaySettings\(\)/);
  assert.match(js, /function saveMediaDisplaySettings\(\)/);
  assert.match(js, /function setMediaLayoutMode\(mode\)/);
  assert.match(js, /function updateMediaCardSize\(event\)/);
  assert.match(js, /applyMediaOrientationLayout\(grid,[\s\S]*?state\.mediaOrientation/);
  assert.match(js, /grid\.style\.setProperty\("--media-list-thumb-height"/);
  assert.match(css, /\.media-display-footer\s*\{/);
  assert.match(css, /\.media-layout-switch button\[aria-pressed="true"\]/);
  assert.match(css, /\.media-result-grid\.view-list \.media-card\s*\{/);
  assert.match(css, /aspect-ratio:\s*var\(--media-aspect-ratio/);
  assert.match(css, /\.media-card-thumb img\s*\{[\s\S]*?object-fit:\s*contain;/);
  assert.match(css, /@media \(max-width:\s*620px\)[\s\S]*?\.media-result-grid\.view-list \.media-card\s*\{/);
});

test("photo media keeps display controls visible while only results scroll", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const workspacePanelRule = css.match(/\.media-workspace-panel\s*\{([\s\S]*?)\}/);
  const subpanelRule = css.match(/\.media-subpanel\s*\{([\s\S]*?)\}/);

  assert.ok(workspacePanelRule, "media workspace panel rule is missing");
  assert.match(workspacePanelRule[1], /height:\s*100%;/);
  assert.match(workspacePanelRule[1], /overflow:\s*hidden;/);
  assert.ok(subpanelRule, "media subpanel rule is missing");
  assert.match(subpanelRule[1], /height:\s*100%;/);
  assert.match(subpanelRule[1], /overflow:\s*hidden;/);
  assert.match(subpanelRule[1], /grid-template-rows:\s*auto minmax\(0,\s*1fr\) auto;/);
  assert.match(css, /\.media-result-grid\s*\{[\s\S]*?overflow:\s*auto;/);
  assert.match(css, /@media all and \(max-height:\s*700px\)[\s\S]*?\.media-search-toolbar\s*\{[\s\S]*?max-height:\s*46vh/);
});

test("photo media video and GIF cards play seekable previews on hover and keyboard focus", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const cardFn = js.match(/function mediaResultCard\(result,\s*index\)[\s\S]*?\n  function mediaResultVideoPreviewSource/);

  assert.ok(cardFn, "media result card renderer is missing");
  assert.match(cardFn[0], /result\.mediaType/);
  assert.match(js, /result\.mediaType !== "video" && result\.mediaType !== "gif"/);
  assert.match(cardFn[0], /card\.addEventListener\("mouseenter"/);
  assert.match(cardFn[0], /card\.addEventListener\("mouseleave"/);
  assert.match(cardFn[0], /card\.addEventListener\("focusin"/);
  assert.match(cardFn[0], /card\.addEventListener\("focusout"/);
  assert.match(js, /function startMediaResultVideoPreview\(card,\s*thumb,\s*sourceUrl\)/);
  assert.match(js, /media\.muted = true/);
  assert.match(js, /media\.playsInline = true/);
  assert.match(js, /seek\.type = "range"/);
  assert.match(js, /seek\.setAttribute\("aria-label", "미리보기 재생 위치"\)/);
  assert.match(js, /function seekMediaResultVideo\(media,\s*seek\)/);
  assert.match(js, /media\.currentTime = duration \* ratio/);
  assert.match(js, /media\.addEventListener\("timeupdate"/);
  assert.match(js, /function stopAllMediaResultVideoPreviews\(exceptCard\)/);
  assert.match(css, /\.media-card-hover-video\s*\{/);
  assert.match(css, /\.media-video-previewing \.media-card-hover-video\s*\{[\s\S]*?opacity:\s*1;/);
  assert.match(css, /\.media-card-video-seek\s*\{/);
  assert.match(css, /\.media-card-video-seek::-webkit-slider-runnable-track/);
  assert.match(css, /\.media-card-video-seek:focus-visible/);
});

test("media search keeps per-project tab snapshots and exposes a global archive", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const model = fs.readFileSync(path.join(repoRoot, "client", "media-search-model.js"), "utf8");
  const tabHandlerMatch = js.match(/function wireMediaTypeTabs\(\) \{([\s\S]*?)\n  function wireMediaViewTabs/);

  assert.ok(tabHandlerMatch, "media type tab handler is missing");
  assert.match(html, /data-media-view="search"/);
  assert.match(html, /data-media-view="archive"/);
  assert.match(html, /id="mediaArchiveSummary"/);
  assert.match(js, /MEDIA_ARCHIVE_DIR_NAME\s*=\s*"media-archive"/);
  assert.match(js, /mediaSearchProjectKeyFromContext/);
  assert.match(js, /saveCurrentMediaSearchSnapshot/);
  assert.match(js, /restoreMediaSearchSnapshot/);
  assert.match(js, /data-media-archive-add-index/);
  assert.match(js, /data-media-archive-remove-index/);
  assert.match(js, /function addMediaResultToArchive/);
  assert.match(js, /function removeMediaResultFromArchive/);
  assert.match(model, /function upsertMediaSearchSnapshot/);
  assert.match(model, /function addMediaArchiveItem/);
  assert.match(model, /function removeMediaArchiveItem/);
  assert.match(css, /\.media-view-tabs\s*\{/);
  assert.match(css, /\.media-archive-summary\s*\{/);
  assert.match(css, /\.media-card-actions button\.media-archive-remove-button\s*\{/);
  assert.doesNotMatch(tabHandlerMatch[1], /state\.mediaResults\s*=\s*\[\]/);
  assert.doesNotMatch(tabHandlerMatch[1], /state\.mediaPage\s*=\s*1;/);
});

test("settings panel omits silence defaults and exposes masked provider API key controls", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const settingsMatch = html.match(/<aside id="settingsPanel"[\s\S]*?<\/aside>/);

  assert.ok(settingsMatch, "settings panel is missing");
  assert.doesNotMatch(settingsMatch[0], /defaultSilence|saveFeatureDefaultsButton|resetFeatureDefaultsButton/);
  assert.match(html, /id="pexelsApiKeyInput"[^>]+type="password"/);
  assert.doesNotMatch(html, /id="unsplashApiKeyInput"/);
  assert.match(html, /id="pixabayApiKeyInput"[^>]+type="password"/);
  assert.match(html, /id="saveMediaApiKeysButton"/);
  assert.match(html, /id="clearMediaApiKeysButton"/);
  assert.match(html, /id="testMediaApiKeysButton"/);
  assert.match(js, /MEDIA_API_KEYS_STORAGE_KEY/);
  assert.match(js, /function saveMediaApiKeys\(\)/);
  assert.match(js, /function clearMediaApiKeys\(\)/);
  assert.match(js, /function updateMediaApiKeyInputs/);
  assert.doesNotMatch(js, /function saveFeatureDefaults\(\)|function resetFeatureDefaults\(\)/);
});

test("media search code does not hard-code provider API keys and reuses Premiere library flow", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const model = fs.readFileSync(path.join(repoRoot, "client", "media-search-model.js"), "utf8");

  assert.doesNotMatch(js + model, /px-key|un-key|pb-key|YOUR_API_KEY|YOUR_ACCESS_KEY|API_KEY\s*=/);
  assert.match(js, /hostJsonCall\("importLibraryAsset"/);
  assert.match(js, /hostJsonCall\("addLibraryAssetToTimeline"/);
  assert.match(js, /function downloadMediaResult\(result\)/);
  assert.match(js, /function uniqueMediaCacheFilePath\(cacheDir,\s*fileName\)/);
  assert.match(js, /uniqueMediaFileName\(fileName/);
  assert.match(js, /downloadUrlToFile\(url,\s*targetPath,\s*MEDIA_DOWNLOAD_TIMEOUT_MS\)/);
  assert.doesNotMatch(js, /existsSync\(targetPath\)[\s\S]{0,120}return targetPath/);
  assert.match(js, /createWriteStream\(targetPath,\s*\{\s*flags:\s*"wx"\s*\}\)/);
  assert.match(js, /function isExistingFileError\(error\)/);
  assert.match(js, /media-cache/);
});

test("photo media imports use a dedicated bin and empty-track playhead insertion", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const model = fs.readFileSync(path.join(repoRoot, "client", "media-search-model.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");

  assert.match(js, /item\.provider \+ ":" \+ item\.mediaType \+ ":" \+ item\.id/);
  assert.match(model, /MEDIA_PROJECT_BIN_NAME\s*=\s*"TF agent Media"/);
  assert.match(model, /targetBinName:\s*MEDIA_PROJECT_BIN_NAME/);
  assert.match(model, /assetId:\s*mediaAssetIdentity\(item\)/);
  assert.match(model, /payload\.preferEmptyVideoTrack\s*=\s*opts\.preferEmptyVideoTrack !== false/);
  assert.match(model, /payload\.preferEmptyAudioTrack\s*=\s*item\.mediaType === "video" && opts\.preferEmptyAudioTrack !== false/);
  assert.match(model, /payload\.requireEmptyTimelineTrack\s*=\s*opts\.requireEmptyTimelineTrack !== false/);
  assert.match(host, /MEDIA_BIN_NAME\s*=\s*"TF agent Media"/);
  assert.match(host, /function importLibraryItem\(payload\)/);
  assert.match(host, /ensureChildBin\(bin,\s*segments\[i\]\)/);
  assert.match(host, /projectItemByMediaPath\(payload\.path\)/);
  assert.match(host, /function findEmptyVideoTrackIndex\(videoTracks,\s*start,\s*durationSeconds,\s*preferredIndex,\s*requireEmpty\)/);
  assert.match(host, /payload\.preferEmptyVideoTrack/);
  assert.match(host, /payload\.preferEmptyAudioTrack/);
  assert.match(host, /payload\.requireEmptyTimelineTrack/);
});

test("TTS tool exposes GPU voice controls and generated result list", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const sidebarMatch = html.match(/<aside class="tool-sidebar"[\s\S]*?<\/aside>/);
  const detailMatch = html.match(/<div id="ttsDetail"[\s\S]*?<div id="mediaDetail"/);

  assert.ok(sidebarMatch, "tool sidebar is missing");
  assert.match(sidebarMatch[0], /id="ttsToolButton"/);
  assert.match(sidebarMatch[0], /<strong>TTS<\/strong>/);
  assert.match(sidebarMatch[0], /<small>GPU 음성<\/small>/);
  assert.doesNotMatch(sidebarMatch[0], /슈퍼토닉3/);
  assert.ok(detailMatch, "TTS detail panel is missing");
  assert.match(detailMatch[0], /id="ttsEngineStatus"/);
  assert.match(detailMatch[0], /id="installTtsEngineButton"/);
  assert.match(detailMatch[0], /id="ttsScriptInput"/);
  assert.match(detailMatch[0], /id="ttsVoiceInput"/);
  assert.match(detailMatch[0], /id="ttsVoiceList"/);
  assert.match(detailMatch[0], /id="generateTtsButton"/);
  assert.match(detailMatch[0], /id="ttsResultList"/);
  assert.match(detailMatch[0], /id="ttsPreviewAudio"/);
  assert.doesNotMatch(detailMatch[0], /슈퍼토닉3/);
  assert.match(js, /function openTtsWorkflow\(\)/);
  assert.ok(extractFunction(js, "renderTtsResults"), "renderTtsResults is missing");
  assert.match(css, /\.tts-workspace\s*\{/);
});

test("TTS workflow exposes progress, auto breath normalization without a duplicate preview, scrollable script input, and subtabs", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const textareaRule = css.match(/\.tts-script-panel textarea\s*\{([\s\S]*?)\}/);
  const composeGridRule = css.match(/\.tts-compose-grid\s*\{([\s\S]*?)\}/);
  const previewAudioIndex = html.indexOf('id="ttsPreviewAudio"');
  const generatePanelIndex = html.indexOf('data-tts-panel="generate"');

  assert.match(html, /class="tts-subtabs"/);
  assert.match(html, /data-tts-subtab="voice"/);
  assert.match(html, /data-tts-subtab="generate"/);
  assert.match(html, /data-tts-subtab="results"/);
  assert.match(html, /data-tts-panel="voice"/);
  assert.match(html, /data-tts-panel="generate"/);
  assert.match(html, /data-tts-panel="results"/);
  assert.match(html, /id="ttsProgress"/);
  assert.match(html, /id="ttsProgressBar"/);
  assert.match(html, /id="ttsProgressText"/);
  assert.match(html, /id="ttsAutoNormalizeCheck"[^>]*checked/);
  assert.doesNotMatch(html, /id="ttsNormalizedPreview"/);
  assert.ok(previewAudioIndex >= 0, "TTS preview audio is missing");
  assert.ok(generatePanelIndex >= 0, "TTS generate panel is missing");
  assert.ok(previewAudioIndex < generatePanelIndex, "TTS preview audio should remain visible across subtabs");
  assert.ok(textareaRule, "TTS script textarea CSS rule is missing");
  assert.match(textareaRule[1], /min-height:\s*168px;/);
  assert.match(textareaRule[1], /overflow-y:\s*auto;/);
  assert.ok(composeGridRule, "TTS compose grid CSS rule is missing");
  assert.match(composeGridRule[1], /grid-template-columns:\s*minmax\(0,\s*1fr\);/);
  assert.match(css, /\.tts-subtabs\s*\{/);
  assert.match(css, /\.tts-progress\s*\{/);
  assert.match(js, /"ttsProgress"/);
  assert.match(js, /"ttsAutoNormalizeCheck"/);
  assert.match(js, /function setTtsProgress\(/);
  assert.match(js, /function createTtsProgressPump\(/);
  assert.match(js, /function wireTtsSubtabs\(\)/);
  assert.match(js, /function setTtsSubtab\(subtab\)/);
  assert.match(js, /\^\(voice\|generate\|results\)\$/);
  assert.match(js, /var ttsTextModel = window\.TFAgentTtsTextModel \|\| requireOptionalTtsTextModel\(\)/);
  assert.match(js, /normalizedScript:\s*normalizedText/);
  assert.match(js, /text:\s*normalizedText/);
  assert.match(js, /setTtsProgress\(100,\s*"TTS 생성 완료"/);
  assert.match(js, /progress = createTtsProgressPump\(/);
});

test("TTS restores existing generated results into the visible results tab on first open", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const bootMatch = js.match(/document\.addEventListener\("DOMContentLoaded", function \(\) \{([\s\S]*?)\n  function showBootError/);
  const openMatch = js.match(/function openTtsWorkflow\(\) \{([\s\S]*?)\n  function openAudioWorkflow/);
  const revealMatch = js.match(/function revealStoredTtsResultsOnce\(\) \{([\s\S]*?)\n  function/);

  assert.ok(bootMatch, "boot initialization is missing");
  assert.ok(openMatch, "TTS workflow opener is missing");
  assert.ok(revealMatch, "stored TTS result reveal helper is missing");
  assert.match(js, /ttsResultsAutoRevealed:\s*false/);
  assert.match(bootMatch[1], /loadTtsResults\(\)[\s\S]*renderTtsResults\(\)[\s\S]*setTtsSubtab\("voice"\)[\s\S]*revealStoredTtsResultsOnce\(\)/);
  assert.match(openMatch[1], /loadTtsResults\(\)[\s\S]*renderTtsResults\(\)[\s\S]*revealStoredTtsResultsOnce\(\)/);
  assert.match(revealMatch[1], /state\.ttsResultsAutoRevealed/);
  assert.match(revealMatch[1], /state\.activeTtsSubtab !== "voice"/);
  assert.match(revealMatch[1], /\(state\.ttsResults \|\| \[\]\)\.length/);
  assert.match(revealMatch[1], /setTtsSubtab\("results"\)/);
});

test("panel boot error handler does not reference scan-local cancel tokens", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const bootMatch = js.match(/document\.addEventListener\("DOMContentLoaded", function \(\) \{([\s\S]*?)\n  function showBootError/);

  assert.ok(bootMatch, "boot initialization is missing");
  assert.doesNotMatch(bootMatch[1], /\bscanCancelToken\b/);
  assert.match(bootMatch[1], /showBootError\("TF agent/);
});

test("TTS voice tab uses card selection with compact independent preview controls", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const voicePanel = html.match(/data-tts-panel="voice"[\s\S]*?data-tts-panel="generate"/);
  const payloadMatch = js.match(/function buildTtsPayload\(\) \{([\s\S]*?)\n  function/);
  const sampleMatch = js.match(/async function previewTtsVoiceSample\(voiceId\) \{([\s\S]*?)\n  function previewFixedTtsVoiceSample/);
  const hybridStart = css.indexOf(".tts-detail .tts-selected-voice-strip {", css.lastIndexOf("/* Catalog cascade boundary"));
  const hybridBlock = hybridStart >= 0 ? css.slice(hybridStart, css.indexOf(".library-catalog-view", hybridStart)) : "";
  const renderer = js.match(/function renderTtsVoices\(\) \{([\s\S]*?)\n  function isTtsAutoNormalizeEnabled/)?.[1] || "";

  assert.ok(voicePanel, "TTS voice panel is missing");
  assert.match(voicePanel[0], /id="ttsVoiceList"/);
  assert.match(voicePanel[0], /id="ttsVoiceSearchInput"/);
  assert.match(voicePanel[0], /id="ttsLocalVoiceFilters"/);
  assert.match(html, /id="ttsSelectedVoiceSummary"/);
  assert.match(html, /class="silence-block tts-current-voice-panel tts-selected-voice-strip"/);
  assert.match(html, /id="ttsSelectedVoiceInline"/);
  assert.match(js, /function renderTtsVoices\(\)/);
  assert.match(js, /data-tts-voice-id/);
  assert.match(js, /data-tts-voice-action/);
  assert.match(js, /"sample"/);
  assert.match(js, /"select"/);
  assert.match(js, /function selectTtsVoice\(voiceId\)/);
  assert.match(js, /function selectedTtsVoice\(\)/);
  assert.match(renderer, /card\.setAttribute\("role",\s*"option"\)/);
  assert.match(renderer, /card\.setAttribute\("aria-selected"/);
  assert.match(renderer, /card\.addEventListener\("click"/);
  assert.match(renderer, /ttsVoiceButton\("미리듣기",\s*"sample"/);
  assert.doesNotMatch(renderer, /ttsVoiceButton\([^\n]+"select"/);
  assert.ok(payloadMatch, "TTS payload builder is missing");
  assert.match(payloadMatch[1], /selectedTtsVoice\(\)/);
  assert.doesNotMatch(payloadMatch[1], /els\.ttsVoiceInput\s*\?\s*els\.ttsVoiceInput\.value/);
  assert.ok(sampleMatch, "TTS sample preview by voice is missing");
  assert.match(sampleMatch[1], /ttsVoiceById\(voiceId\)/);
  assert.match(sampleMatch[1], /setTtsSubtab\("voice"\)/);
  assert.doesNotMatch(sampleMatch[1], /setTtsSubtab\("generate"\)/);
  assert.ok(hybridStart >= 0, "compact selected-voice CSS is missing");
  assert.match(hybridBlock, /\.tts-detail \.tts-voice-list\.tts-catalog-grid\s*\{[\s\S]*?grid-auto-rows:\s*minmax\(62px,\s*auto\)[\s\S]*?overflow-y:\s*auto/);
  assert.match(hybridBlock, /\.tts-detail \.tts-voice-list \.tts-voice-card\s*\{[\s\S]*?grid-template-columns:\s*auto\s+minmax\(0,\s*1fr\)\s+auto/);
  assert.match(hybridBlock, /\.tts-detail \.tts-voice-list \.tts-voice-actions\s*\{[\s\S]*?display:\s*flex/);
  assert.match(hybridBlock, /\.tts-detail \.tts-voice-list \.tts-voice-actions button\s*\{[\s\S]*?min-height:\s*30px/);
});

test("TTS voices use Korean labels separated from engine voice ids", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const selectMatch = html.match(/<select id="ttsVoiceInput">([\s\S]*?)<\/select>/);
  const optionText = selectMatch ? selectMatch[1] : "";
  const values = [...optionText.matchAll(/<option value="([^"]+)"/g)].map((match) => match[1]);

  assert.ok(selectMatch, "TTS voice select is missing");
  assert.deepEqual(values, ["F1", "F2", "F3", "F4", "F5", "M1", "M2", "M3", "M4", "M5"]);
  assert.match(optionText, />서윤</);
  assert.match(optionText, />민서</);
  assert.match(optionText, />지아</);
  assert.match(optionText, />하린</);
  assert.match(optionText, />나은</);
  assert.match(optionText, />지훈</);
  assert.match(optionText, />도현</);
  assert.match(optionText, />민준</);
  assert.match(optionText, />서준</);
  assert.match(optionText, />현우</);
  assert.match(js, /TTS_VOICES\s*=\s*\[/);
  assert.match(js, /voiceId:\s*"F1",\s*label:\s*"서윤"/);
  assert.match(js, /voiceId:\s*"F5",\s*label:\s*"나은"/);
  assert.match(js, /voiceId:\s*"M1",\s*label:\s*"지훈"/);
  assert.match(js, /voiceId:\s*"M5",\s*label:\s*"현우"/);
});

test("TTS voice preview samples use one fixed Korean sample sentence", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const voicesMatch = js.match(/var TTS_VOICES = \[([\s\S]*?)\n  \];/);

  assert.match(js, /TTS_DEFAULT_SAMPLE_TEXT\s*=\s*"안녕하세요\. 샘플 음성입니다\."/);
  assert.ok(voicesMatch, "TTS voice list is missing");
  assert.match(voicesMatch[1], /sampleText:\s*TTS_DEFAULT_SAMPLE_TEXT/);
  assert.doesNotMatch(voicesMatch[1], /sampleText:\s*"(?!안녕하세요\. 샘플 음성입니다\.)/);
});

test("TTS generation is GPU-only and does not provide a CPU fallback path", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const generateMatch = js.match(/function buildTtsPayload\(\) \{([\s\S]*?)\n  function/);
  const engineMatch = js.match(/function detectTtsEngine\(\) \{([\s\S]*?)\n  function/);
  const adapterMatch = js.match(/function ttsAdapterCode\(\) \{([\s\S]*?)\n  async function runGpuTts/);

  assert.match(js, /TTS_GPU_ONLY\s*=\s*true/);
  assert.ok(generateMatch, "TTS payload builder is missing");
  assert.match(generateMatch[1], /gpuOnly:\s*TTS_GPU_ONLY/);
  assert.match(generateMatch[1], /normalizeTtsLanguage/);
  assert.match(generateMatch[1], /language:\s*language/);
  assert.ok(engineMatch, "TTS engine detection is missing");
  assert.match(engineMatch[1], /nvidia-smi/);
  assert.match(engineMatch[1], /onnxruntime-gpu/);
  assert.ok(adapterMatch, "TTS adapter is missing");
  assert.match(adapterMatch[1], /from supertonic import TTS/);
  assert.match(adapterMatch[1], /TTS\(model='supertonic-3'\)/);
  assert.match(adapterMatch[1], /CUDAExecutionProvider/);
  assert.match(adapterMatch[1], /torch\.cuda\.is_available/);
  assert.doesNotMatch(adapterMatch[1], /'-m', 'supertonic'/);
  assert.doesNotMatch(engineMatch[1], /cpu/i);
});

test("TTS generation separates soft timeout from hard cap and recovers completed wav output", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const usableMatch = js.match(/function isUsableTtsOutputFile\(filePath\) \{([\s\S]*?)\n  async function runGpuTts/);
  const runMatch = js.match(/async function runGpuTts\(payload\) \{([\s\S]*?)\n  function ttsResultFromPayload/);

  assert.match(js, /TTS_GENERATE_HARD_TIMEOUT_MS\s*=\s*Math\.max\(TTS_GENERATE_TIMEOUT_MS,\s*60 \* 60 \* 1000\)/);
  assert.ok(usableMatch, "TTS output verifier is missing");
  assert.match(usableMatch[1], /statSync\(filePath\)\.size <= 44/);
  assert.match(usableMatch[1], /header\.slice\(0,\s*4\) === "RIFF"/);
  assert.match(usableMatch[1], /header\.slice\(8,\s*12\) === "WAVE"/);
  assert.ok(runMatch, "TTS generation runner is missing");
  assert.match(runMatch[1], /softTimeoutMs:\s*TTS_GENERATE_TIMEOUT_MS/);
  assert.match(runMatch[1], /timeoutMs:\s*TTS_GENERATE_HARD_TIMEOUT_MS/);
  assert.match(runMatch[1], /onSoftTimeout/);
  assert.match(runMatch[1], /isUsableTtsOutputFile\(payload\.outputPath\)/);
  assert.match(runMatch[1], /outputRecoveredAfterTimeout:\s*true/);
  assert.match(runMatch[1], /finally \{[\s\S]*unlinkSync\(payloadPath\)/);
});

test("TTS managed GPU cold-start probe allows slow computers without delaying fallback runtimes", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const detectMatch = js.match(/async function detectTtsEngineAsync\(\) \{([\s\S]*?)\n  function parseTtsEngineProbe/);

  assert.ok(detectMatch, "async TTS engine detector is missing");
  assert.match(js, /TTS_MANAGED_RUNTIME_PROBE_TIMEOUT_MS\s*=\s*90 \* 1000/);
  assert.match(js, /TTS_FALLBACK_RUNTIME_PROBE_TIMEOUT_MS\s*=\s*12 \* 1000/);
  assert.match(detectMatch[1], /var probeTimeoutMs;/);
  assert.match(
    detectMatch[1],
    /probeTimeoutMs\s*=\s*i === 0\s*\?\s*TTS_MANAGED_RUNTIME_PROBE_TIMEOUT_MS\s*:\s*TTS_FALLBACK_RUNTIME_PROBE_TIMEOUT_MS/
  );
  assert.match(
    detectMatch[1],
    /commandOutputAsync\(runtime\.command,\s*runtime\.args\.concat\(\["-c",\s*code\]\),\s*probeTimeoutMs\)/
  );
  assert.doesNotMatch(detectMatch[1], /commandOutputAsync\([^;]+,\s*12000\)/);
});

test("TTS engine status uses async probing instead of blocking tab entry", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const statusMatch = js.match(/async function refreshTtsEngineStatus\(\) \{([\s\S]*?)\n  function runTtsInstaller/);
  const ensureMatch = js.match(/async function ensureTtsEngineReadyForGeneration\(\) \{([\s\S]*?)\n  function buildTtsPayload/);

  assert.match(js, /async function detectTtsEngineAsync\(\)/);
  assert.match(js, /async function commandOutputAsync\(command,\s*args,\s*timeoutMs\)/);
  assert.ok(statusMatch, "refreshTtsEngineStatus is missing");
  assert.match(statusMatch[1], /await detectTtsEngineAsync\(\)/);
  assert.doesNotMatch(statusMatch[1], /detectTtsEngine\(\)/);
  assert.ok(ensureMatch, "ensureTtsEngineReadyForGeneration is missing");
  assert.match(ensureMatch[1], /await detectTtsEngineAsync\(\)/);
});

test("TTS speed and quality are adjustable with inline values in UI, payload, and adapter", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const payloadMatch = js.match(/function buildTtsPayload\(\) \{([\s\S]*?)\n  function/);
  const samplePayloadMatch = js.match(/function buildTtsSamplePayload\(voiceId\) \{([\s\S]*?)\n  function/);
  const adapterMatch = js.match(/function ttsAdapterCode\(\) \{([\s\S]*?)\n  async function runGpuTts/);

  assert.match(html, /id="ttsSupertonicSpeedInput"[^>]*min="0\.7"[^>]*max="1\.2"[^>]*step="0\.05"/);
  assert.match(html, /id="ttsSupertonicQualityInput"[^>]*min="5"[^>]*max="12"[^>]*step="1"[^>]*value="8"/);
  assert.match(html, /id="ttsSupertonicSpeedValue"[^>]*>1\.00x</);
  assert.match(html, /id="ttsSupertonicQualityValue"[^>]*>8</);
  assert.doesNotMatch(html, /class="tts-fixed-settings"/);
  assert.doesNotMatch(html, /id="ttsNormalizedPreview"/);
  assert.match(js, /TTS_FIXED_SPEED\s*=\s*1\.0/);
  assert.match(js, /TTS_DEFAULT_QUALITY_STEPS\s*=\s*8/);
  assert.match(js, /ttsSupertonicQualityInput\.value\s*=\s*String\(qualitySteps\)/);
  assert.match(js, /steps:\s*qualitySteps/);
  assert.match(js, /setTtsBusy\(false\);\s*renderTtsResults\(\);/);
  assert.ok(payloadMatch, "TTS payload builder is missing");
  assert.match(payloadMatch[1], /normalizeTtsSpeed/);
  assert.match(payloadMatch[1], /normalizeTtsQualitySteps/);
  assert.match(payloadMatch[1], /speed:\s*speed/);
  assert.match(payloadMatch[1], /steps:\s*qualitySteps/);
  assert.ok(samplePayloadMatch, "TTS sample payload builder is missing");
  assert.match(samplePayloadMatch[1], /speed:\s*TTS_FIXED_SPEED/);
  assert.match(samplePayloadMatch[1], /steps:\s*TTS_DEFAULT_QUALITY_STEPS/);
  assert.ok(adapterMatch, "TTS adapter is missing");
  assert.match(adapterMatch[1], /speed = float\(settings\.get\('speed'\) or 1\.0\)/);
  assert.match(adapterMatch[1], /0\.7 <= speed <= 1\.2/);
  assert.match(adapterMatch[1], /steps = int\(settings\.get\('steps'\) or 8\)/);
  assert.match(adapterMatch[1], /5 <= steps <= 12/);
});

test("TTS result list action buttons keep readable widths in narrow panels", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const actionBlock = css.match(/\.tts-result-actions\s*\{([\s\S]*?)\n\}/);
  const buttonBlock = css.match(/\.tts-result-actions button\s*\{([\s\S]*?)\n\}/);

  assert.ok(actionBlock, "TTS result action layout styles are missing");
  assert.ok(buttonBlock, "TTS result action button styles are missing");
  assert.match(actionBlock[1], /flex-wrap:\s*wrap/);
  assert.match(buttonBlock[1], /min-width:\s*(9[0-9]|1[0-1][0-9])px/);
  assert.doesNotMatch(buttonBlock[1], /min-width:\s*0/);
  assert.match(buttonBlock[1], /text-align:\s*center/);
});

test("TTS generated results can be deleted without removing unmanaged files", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const renderMatch = extractFunction(js, "renderTtsResults");
  const deleteMatch = extractFunction(js, "deleteTtsResult");
  const safeMatch = extractFunction(js, "safeDeleteManagedTtsResultFile");
  const managedMatch = extractFunction(js, "isManagedTtsResultPath");

  assert.ok(renderMatch, "renderTtsResults is missing");
  assert.ok(deleteMatch, "deleteTtsResult is missing");
  assert.ok(safeMatch, "safeDeleteManagedTtsResultFile is missing");
  assert.ok(managedMatch, "isManagedTtsResultPath is missing");
  assert.match(renderMatch[1], /ttsResultButton\("삭제",\s*deleteTtsResult\.bind\(null,\s*item\)/);
  assert.match(deleteMatch[1], /state\.ttsResults\s*=\s*\(state\.ttsResults \|\| \[\]\)\.filter/);
  assert.match(deleteMatch[1], /state\.selectedTtsResultId\s*=\s*""/);
  assert.match(deleteMatch[1], /els\.ttsPreviewAudio\.removeAttribute\("src"\)/);
  assert.match(deleteMatch[1], /saveTtsResults\(\)/);
  assert.match(deleteMatch[1], /renderTtsResults\(\)/);
  assert.match(safeMatch[1], /isManagedTtsResultPath\(result\.path\)/);
  assert.match(safeMatch[1], /node\.fs\.unlinkSync\(result\.path\)/);
  assert.match(managedMatch[1], /ttsOutputRoot\(\)/);
  assert.match(managedMatch[1], /node\.path\.relative\(root,\s*target\)/);
  assert.match(managedMatch[1], /relative\.indexOf\("\.\."\)/);
});

test("TTS voice samples use fixed generated files at natural phrase length and do not enter the result list", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const sampleMatch = js.match(/async function previewTtsVoiceSample\(voiceId\) \{([\s\S]*?)\n  function previewFixedTtsVoiceSample/);
  const generateMatch = js.match(/async function generateTtsWithPayload\(payload, isSample\) \{([\s\S]*?)\n  async function generateTtsFromInput/);
  const adapterMatch = js.match(/function ttsAdapterCode\(\) \{([\s\S]*?)\n  async function runGpuTts/);

  assert.doesNotMatch(js, /TTS_SAMPLE_DURATION_SECONDS/);
  assert.match(js, /function ttsSamplePath\(voiceId\)/);
  assert.match(js, /function previewFixedTtsVoiceSample/);
  assert.match(js, /"sample-"\s*\+\s*safeTtsFilePart\(voiceId\)\s*\+\s*"\.wav"/);
  assert.ok(sampleMatch, "sample preview function is missing");
  assert.match(sampleMatch[1], /ttsVoiceById\(voiceId\)/);
  assert.match(sampleMatch[1], /ttsSamplePath\(voice\.voiceId\)/);
  assert.match(sampleMatch[1], /previewFixedTtsVoiceSample\(voice, samplePath\)/);
  assert.ok(generateMatch, "TTS generation helper is missing");
  assert.match(generateMatch[1], /if \(!isSample\) \{/);
  assert.doesNotMatch(generateMatch[1], /state\.ttsResults = \[result\][\s\S]*?isSample/);
  assert.ok(adapterMatch, "TTS adapter is missing");
  assert.doesNotMatch(adapterMatch[1], /sampleDurationSeconds/);
  assert.doesNotMatch(adapterMatch[1], /np\.pad/);
  assert.doesNotMatch(html, /고정 6초 샘플/);
  assert.match(js, /sample\.textContent\s*=\s*"샘플 문구"/);
});

test("TTS timeline payload inserts each result at the playhead into an empty audio track", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const payloadMatch = js.match(/function ttsPremierePayload\(result, includeCaptions\) \{([\s\S]*?)\n  async function importTtsResultToProject/);
  const addMatch = host.match(/function addTtsAssetToTimeline\(jsonString\) \{([\s\S]*?)\n  function sequenceDimensionValue/);

  assert.ok(payloadMatch, "TTS Premiere payload builder is missing");
  assert.match(payloadMatch[1], /mode:\s*"insert"/);
  assert.match(payloadMatch[1], /preferEmptyAudioTrack:\s*true/);
  assert.match(payloadMatch[1], /requireEmptyAudioTrack:\s*true/);
  assert.match(payloadMatch[1], /avoidOverwrite:\s*true/);
  assert.match(payloadMatch[1], /durationSeconds:/);
  assert.doesNotMatch(payloadMatch[1], /libraryTimelineModeInput/);
  assert.doesNotMatch(payloadMatch[1], /libraryAudioTrackInput/);
  assert.ok(addMatch, "TTS host timeline add function is missing");
  assert.match(host, /function findEmptyAudioTrackIndex/);
  assert.match(addMatch[1], /activePlayerSeconds\(sequence\)/);
  assert.match(addMatch[1], /findEmptyAudioTrackIndex\(audioTracks,\s*seconds,\s*durationSeconds,\s*payload\.audioTrackIndex,\s*true\)/);
  assert.match(addMatch[1], /if \(trackHasOverlap\(track,\s*seconds,\s*seconds \+ durationSeconds\)\)/);
  assert.match(addMatch[1], /throw new Error\("빈 오디오 트랙을 찾지 못했습니다/);
  assert.match(addMatch[1], /track\.insertClip\(item,\s*seconds\)/);
  assert.doesNotMatch(addMatch[1], /sequence\.insertClip\(item,\s*time,\s*0,\s*audioTrackIndex\)/);
  assert.doesNotMatch(addMatch[1], /overwriteClip/);
});

test("TTS result list presents clearer file identity and primary actions", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  assert.match(js, /tts-result-badge/);
  assert.match(js, /tts-result-path/);
  assert.match(js, /tts-result-duration/);
  assert.match(js, /ttsResultButton\(captionsInput\.checked \? "음성\+캡션 추가" : "시퀀스 추가"/);
  assert.match(js, /ttsResultButton\("Bin 가져오기"/);
  assert.match(css, /\.tts-result-meta-grid\s*\{/);
  assert.match(css, /\.tts-result-badge\s*\{/);
  assert.match(css, /\.tts-result-path\s*\{/);
});

test("subtitle, local TTS, and cloud TTS use one shared managed Python runtime", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const whisperMatch = js.match(/function managedWhisperxPythonPath\(\) \{([\s\S]*?)\n  \}/);
  const ttsMatch = js.match(/function managedTtsPythonPath\(\) \{([\s\S]*?)\n  \}/);

  const cloudMatch = js.match(/function managedCloudTtsPythonPath\(\) \{([\s\S]*?)\n  \}/);

  assert.match(js, /function managedComponentPythonPath\(componentName\)/);
  assert.match(js, /node\.path\.join\(root, "runtime", "shared-python", "python\.exe"/);
  assert.ok(whisperMatch, "managed WhisperX Python path function is missing");
  assert.ok(ttsMatch, "managed TTS Python path function is missing");
  assert.ok(cloudMatch, "managed cloud TTS Python path function is missing");
  assert.match(whisperMatch[1], /managedComponentPythonPath\("whisperx"\)/);
  assert.match(ttsMatch[1], /managedComponentPythonPath\("supertonic"\)/);
  assert.match(cloudMatch[1], /managedComponentPythonPath\("cloud-tts"\)/);
});

test("subtitle and TTS generation auto-provision missing engines on first use", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const subtitleMatch = js.match(/async function ensureSubtitleEngineReadyForGeneration\(\) \{([\s\S]*?)\n  function ttsVoiceById/);
  const ttsMatch = js.match(/async function ensureTtsEngineReadyForGeneration\(\) \{([\s\S]*?)\n  function buildTtsPayload/);
  const generateSubtitleMatch = js.match(/async function generateSubtitleFromSelection\(\) \{([\s\S]*?)\n  function formatSubtitleImportResult/);
  const runTtsMatch = js.match(/async function runGpuTts\(payload\) \{([\s\S]*?)\n  async function generateTtsWithPayload/);

  assert.ok(subtitleMatch, "subtitle first-use provisioning helper is missing");
  assert.match(subtitleMatch[1], /subtitleInstallScriptPath\(\)/);
  assert.match(subtitleMatch[1], /runWhisperxInstaller\(scriptPath\)/);
  assert.match(subtitleMatch[1], /findWhisperxRunner\(\)/);
  assert.ok(ttsMatch, "TTS first-use provisioning helper is missing");
  assert.match(ttsMatch[1], /ttsInstallScriptPath\(\)/);
  assert.match(ttsMatch[1], /runTtsInstaller\(scriptPath\)/);
  assert.match(ttsMatch[1], /detectTtsEngineAsync\(\)/);
  assert.ok(generateSubtitleMatch, "subtitle generation function is missing");
  assert.match(generateSubtitleMatch[1], /ensureSubtitleEngineReadyForGeneration\(\)/);
  assert.ok(runTtsMatch, "TTS generation function is missing");
  assert.match(runTtsMatch[1], /ensureTtsEngineReadyForGeneration\(\)/);
});

test("TTS host functions import into a dedicated Premiere Bin", () => {
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");

  assert.match(host, /TTS_BIN_NAME\s*=\s*"TF agent TTS"/);
  assert.match(host, /function importTtsAsset\(jsonString\)/);
  assert.match(host, /function addTtsAssetToTimeline\(jsonString\)/);
  assert.match(host, /ensureChildBin\(root,\s*TTS_BIN_NAME\)/);
  assert.match(host, /moveBin\(ttsBin\.bin\)/);
  assert.match(host, /importTtsAsset:\s*function \(jsonString\)/);
  assert.match(host, /addTtsAssetToTimeline:\s*function \(jsonString\)/);
});

test("text highlight feature is removed from panel and host surfaces", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");

  assert.doesNotMatch(html, /textHighlightToolButton/);
  assert.doesNotMatch(html, /textHighlightDetail/);
  assert.doesNotMatch(html, /text-highlight-model\.js/);
  assert.equal(html.includes("\ud14d\uc2a4\ud2b8 \uac15\uc870"), false);
  assert.equal(html.includes("\ub2e8\uc5b4 \uc0c9\uc0c1"), false);
  assert.doesNotMatch(js, /textHighlight/);
  assert.doesNotMatch(js, /inspectSelectedTextClip/);
  assert.doesNotMatch(js, /applyTextHighlight/);
  assert.doesNotMatch(css, /\.text-highlight-/);
  assert.doesNotMatch(host, /inspectSelectedTextClip/);
  assert.doesNotMatch(host, /applyTextHighlight/);
  assert.doesNotMatch(host, /textHighlight/);
});

test("sequence-scoped subtitle history loads its model and writes a version 2 atomic index", () => {
  // Given
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const writeMatch = js.match(/function writeSubtitleHistoryIndex\(context, records\) \{([\s\S]*?)\n  \}/);
  const loadMatch = js.match(/function loadSubtitleHistoryRecords\(context\) \{([\s\S]*?)\n  function restoreSubtitleHistoryRecord/);

  // When
  const modelIndex = html.indexOf('<script defer src="./subtitle-history-model.js"></script>');
  const controllerIndex = html.indexOf('<script defer src="./index.js"></script>');

  // Then
  assert.ok(modelIndex >= 0, "subtitle history model script is missing");
  assert.ok(controllerIndex > modelIndex, "subtitle history model must load before index.js");
  assert.match(js, /TFAgentSubtitleHistoryModel/);
  assert.ok(writeMatch, "writeSubtitleHistoryIndex(context, records) is missing");
  assert.match(writeMatch[1], /subtitleHistoryModel\.buildIndex\(/);
  assert.match(writeMatch[1], /\.tmp-/);
  assert.match(writeMatch[1], /node\.fs\.renameSync\(tempPath, indexPath\)/);
  assert.ok(loadMatch, "loadSubtitleHistoryRecords is missing");
  assert.match(loadMatch[1], /recordsBySequence/);
  assert.match(loadMatch[1], /collapseRecordsBySequence/);
  assert.doesNotMatch(loadMatch[1], /activeId:/);
});

test("generated subtitle replacement persists history while timeline captions stay outside generated history", () => {
  // Given
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const generateMatch = js.match(/async function generateSubtitleFromSelection\(\) \{([\s\S]*?)\n  function formatSubtitleImportResult/);
  const loadMatch = js.match(/async function loadTimelineCaptionSource\(options\) \{([\s\S]*?)\n  function handleTimelineCaptionTrackChange/);
  const persistMatch = js.match(/function persistCurrentSubtitleHistoryRecord\(\) \{([\s\S]*?)\n  function/);

  // When
  const generateBody = generateMatch && generateMatch[1];
  const loadBody = loadMatch && loadMatch[1];

  // Then
  assert.ok(generateBody, "subtitle generation function is missing");
  assert.ok(generateBody.indexOf("saveSubtitleHistoryRecord(historyRecord)") >= 0);
  assert.ok(generateBody.indexOf("state.subtitleResult = generatedSubtitleResult") > generateBody.indexOf("saveSubtitleHistoryRecord(historyRecord)"));
  assert.match(generateBody, /throw new Error\("자막 기록을 저장하지 못했습니다/);
  assert.ok(loadBody, "timeline caption loader is missing");
  assert.doesNotMatch(loadBody, /saveSubtitleHistoryRecord|refreshSubtitleProjectHistory/);
  assert.ok(persistMatch, "subtitle history persistence guard is missing");
  assert.match(persistMatch[1], /state\.subtitleReviewSource === "timeline"/);
});

test("loaded subtitle downstream actions require exact selected and active sequence ownership", () => {
  // Given
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const guardMatch = js.match(/async function ensureLoadedSubtitleMatchesCurrentSequence\(actionLabel, result\) \{([\s\S]*?)\n  async function ensureSubtitleResultMatchesCurrentSequence/);
  const exportMatch = js.match(/async function exportSubtitleSrt\(\) \{([\s\S]*?)\n  function importSubtitleBackupText/);
  const captionMatch = js.match(/async function createCaptionTrackFromSubtitleResult\(result\) \{([\s\S]*?)\n  function captionResultFromSequence/);

  // Then
  assert.ok(guardMatch, "loaded subtitle sequence guard is missing");
  assert.match(guardMatch[1], /recordSequenceOwnerKey/);
  assert.match(guardMatch[1], /sequenceOwnerKey/);
  assert.match(guardMatch[1], /fetchSubtitleProjectContext\(\)/);
  assert.match(guardMatch[1], /recordMatchesSequence/);
  assert.ok(exportMatch, "subtitle export function is missing");
  assert.match(exportMatch[1], /ensureLoadedSubtitleMatchesCurrentSequence\("SRT 내보내기", result\)/);
  assert.ok(captionMatch, "caption creation function is missing");
  assert.match(captionMatch[1], /ensureSubtitleResultMatchesCurrentSequence\(result\)/);
});

test("shared primary actions use a dark high-contrast surface across tabs", () => {
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const primaryActionMatch = css.match(/(?:^|\n)\.primary-action\s*\{([\s\S]*?)\n\}/);
  const scanActionMatch = css.match(/\.silence-command-actions #scanSilenceButton\s*\{([\s\S]*?)\n\}/);

  assert.ok(primaryActionMatch, "shared primary action CSS is missing");
  assert.match(primaryActionMatch[1], /border:\s*1px solid rgba\(255,\s*176,\s*58,\s*0\.72\) !important/);
  assert.match(primaryActionMatch[1], /var\(--surface-3\) !important/);
  assert.match(primaryActionMatch[1], /color:\s*var\(--text\) !important/);
  assert.doesNotMatch(primaryActionMatch[1], /background:\s*var\(--accent\)|color:\s*#[0-9a-f]{3,8}/i);
  assert.match(css, /\.primary-action:hover:not\(:disabled\),[\s\S]*?border-color:\s*var\(--accent\) !important/);

  assert.ok(scanActionMatch, "silence scan action CSS is missing");
  assert.match(scanActionMatch[1], /var\(--surface-3\) !important/);
  assert.match(scanActionMatch[1], /color:\s*var\(--text\) !important/);
  assert.doesNotMatch(scanActionMatch[1], /linear-gradient\([^)]*var\(--accent\)[^)]*\)|color:\s*var\(--bg\)/);
});

test("project media metadata cells stay inert and use a bounded responsive row", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const rowsMatch = js.match(/function renderProjectMediaRows\(view\) \{([\s\S]*?)\n  function handleProjectMediaListClick/);
  const detailsRule = css.match(/\.project-media-row-action\s*\{([\s\S]*?)\n\}/);
  const narrowRules = css.slice(css.indexOf("@media (max-width: 760px)", css.indexOf(".project-media-detail")));

  assert.ok(rowsMatch, "Project Media row renderer is missing");
  assert.match(rowsMatch[1], /action = document\.createElement\("div"\)/, "metadata must render in a non-interactive container");
  assert.doesNotMatch(rowsMatch[1], /data-project-media-select|aria-current/, "metadata must not expose a Premiere selection click target");
  assert.ok(detailsRule, "Project Media metadata layout rule is missing");
  assert.match(detailsRule[1], /grid-column:\s*2\s*\/\s*-1/, "metadata must span every column after the media name");
  assert.match(narrowRules, /\.project-media-row-main\s*\{[\s\S]*?max-height:\s*88px;[\s\S]*?overflow:\s*hidden;/, "narrow media rows must have bounded vertical growth");
  assert.match(narrowRules, /\.project-media-row-action\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*-1;[\s\S]*?grid-template-areas:\s*"format file duration"\s*"format status status";/, "narrow metadata must reflow into two non-overlapping rows");
});

test("project media explorer exposes an ordered accessible host-backed inventory", () => {
  // Given: the shipped panel sources and the stable Project Media integration contract.
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const ids = [
    "projectMediaRefreshButton", "projectMediaTotalCount", "projectMediaExtensionCount",
    "projectMediaOfflineCount", "projectMediaSearchInput", "projectMediaExtensionToggleButton",
    "projectMediaExtensionToggleLabel", "projectMediaExtensionFilters",
    "projectMediaBinFilter", "projectMediaStatusFilter", "projectMediaResetButton", "projectMediaVisibleCount",
    "projectMediaStatus", "projectMediaListHead", "projectMediaList", "projectMediaPreviewModal",
    "projectMediaPreviewTitle", "projectMediaPreviewDescription", "projectMediaPreviewStage",
    "projectMediaPreviewPath", "projectMediaPreviewRevealButton", "closeProjectMediaPreviewButton"
  ];
  const missing = [];
  const requireContract = (condition, label) => { if (!condition) missing.push(label); };

  // When: static structure, controller seams, and responsive styles are inspected together.
  const multicamScriptIndex = html.indexOf('<script defer src="./multicam-audio-model.js"></script>');
  const modelScriptIndex = html.indexOf('<script defer src="./project-media-model.js"></script>');
  const controllerScriptIndex = html.indexOf('<script defer src="./index.js"></script>');
  const multicamDetailIndex = html.indexOf('id="multicamDetail"');
  const projectMediaDetailIndex = html.indexOf('id="projectMediaDetail"');
  const ttsDetailIndex = html.indexOf('id="ttsDetail"');
  const detailHtml = projectMediaDetailIndex >= 0 && ttsDetailIndex > projectMediaDetailIndex
    ? html.slice(projectMediaDetailIndex, ttsDetailIndex) : "";
  const listHeadMatch = detailHtml.match(/<div[^>]*class="project-media-list-head"[^>]*>([\s\S]*?)<\/div>/);
  const listHeadHtml = listHeadMatch ? listHeadMatch[1] : "";
  const rowsMatch = js.match(/function renderProjectMediaRows\(view\) \{([\s\S]*?)\n  function projectMediaTextCell/);
  const projectCssIndex = css.indexOf(".project-media-detail {");
  const projectCss = projectCssIndex >= 0 ? css.slice(projectCssIndex) : "";
  const compactHeadingRule = projectCss.match(/\.project-media-heading\s*\{([\s\S]*?)\n\}/);
  const compactPrimaryRule = projectCss.match(/\.project-media-primary-row\s*\{([\s\S]*?)\n\}/);
  const compactFilterRule = projectCss.match(/\.project-media-filter-row\s*\{([\s\S]*?)\n\}/);
  const extensionPanelRule = projectCss.match(/\.project-media-extension-filters\s*\{([\s\S]*?)\n\}/);
  const extensionChipRule = projectCss.match(/\.project-media-extension-filters button\s*\{([\s\S]*?)\n\}/);
  const baseFilterRuleIndex = projectCss.indexOf(".project-media-filter-row {");
  const baseRowRuleIndex = projectCss.indexOf(".project-media-list-head,\n.project-media-row-main {");
  const midWidthQueryIndex = projectCss.indexOf("@media (min-width: 761px) and (max-width: 980px)");
  const narrowQueryIndex = projectCss.indexOf("@media (max-width: 760px)");
  const midWidthCss = midWidthQueryIndex >= 0 && narrowQueryIndex > midWidthQueryIndex
    ? projectCss.slice(midWidthQueryIndex, narrowQueryIndex) : "";
  const narrowCss = narrowQueryIndex >= 0 ? projectCss.slice(narrowQueryIndex) : "";

  // Then: every missing behavior is reported in the same intentional RED failure.
  requireContract(multicamScriptIndex >= 0 && modelScriptIndex > multicamScriptIndex && controllerScriptIndex > modelScriptIndex, "model script ordered between Multicam and index.js");
  requireContract(/id="libraryToolButton"[\s\S]*?<\/button>\s*<button id="projectMediaToolButton"/.test(html), "Library -> Project Media navigation order");
  requireContract(multicamDetailIndex >= 0 && projectMediaDetailIndex > multicamDetailIndex && ttsDetailIndex > projectMediaDetailIndex, "Multicam -> Project Media -> TTS detail order");
  requireContract(/id="projectMediaToolButton"[\s\S]*?<span class="tool-nav-icon project-media-nav-icon"[^>]*>[\s\S]*?<svg[\s\S]*?<path[\s\S]*?<strong>프로젝트 미디어<\/strong>[\s\S]*?<small>탐색·필터<\/small>/.test(html), "Project Media folder-video navigation icon and copy");
  requireContract(/id="projectMediaToolButton"[^>]*data-tool-description="[^"]{12,}"/.test(html), "functional Project Media tooltip");
  requireContract(/id="projectMediaDetail"[^>]*class="[^"]*project-media-detail/.test(html), "Project Media detail shell");
  ids.forEach((id) => {
    requireContract((html.match(new RegExp(`id="${id}"`, "g")) || []).length === 1, `single #${id}`);
    requireContract(js.includes(`"${id}"`), `cached #${id}`);
  });
  requireContract(/id="projectMediaExtensionToggleButton"[^>]*aria-expanded="false"[^>]*aria-controls="projectMediaExtensionFilters"/.test(detailHtml), "compact extension disclosure button");
  requireContract(/id="projectMediaExtensionFilters"[^>]*role="group"[^>]*aria-label="[^"]+"[^>]*hidden/.test(detailHtml), "hidden labeled multi-extension panel");
  requireContract(/id="projectMediaStatus"[^>]*role="status"[^>]*aria-live="polite"/.test(detailHtml), "live Project Media status");
  requireContract(/class="project-media-workspace"[^>]*aria-busy="false"/.test(detailHtml) && /id="projectMediaList"[^>]*aria-busy="false"/.test(detailHtml), "workspace and list busy semantics");
  requireContract(/<label[^>]*>[\s\S]*?id="projectMediaSearchInput"/.test(detailHtml) && /<label[^>]*>[\s\S]*?id="projectMediaBinFilter"/.test(detailHtml), "labeled search and bin controls");
  requireContract(/id="projectMediaBinFilter"[\s\S]*?<option value="all">전체보기<\/option>/.test(detailHtml) && /item\.id === "all" \? "전체보기"/.test(js), "Project Media all-locations filter uses the 전체보기 label");
  requireContract(/id="projectMediaStatusFilter"[\s\S]*?value="all"[\s\S]*?value="online"[\s\S]*?value="offline"[\s\S]*?value="unknown"/.test(detailHtml), "all online offline unknown status options");
  requireContract((detailHtml.match(/data-project-media-sort="(?:name|extension|path|duration)"/g) || []).length === 4 && !/projectMediaSortKeyInput|projectMediaSortDirectionButton/.test(detailHtml), "four native header sort buttons replace the standalone sort controls");
  requireContract(/class="section-heading project-media-heading"[\s\S]*?id="projectMediaTotalCount"[\s\S]*?id="projectMediaExtensionCount"[\s\S]*?id="projectMediaOfflineCount"[\s\S]*?id="projectMediaRefreshButton"/.test(detailHtml), "desktop overview keeps title metrics and refresh in one compact heading");
  requireContract(/class="project-media-primary-row"[\s\S]*?id="projectMediaSearchInput"[\s\S]*?id="projectMediaExtensionFilters"[\s\S]*?class="project-media-filter-row"/.test(detailHtml), "search and discovered extensions share the compact primary row");
  requireContract(/class="project-media-filter-row"[\s\S]*?id="projectMediaBinFilter"[\s\S]*?id="projectMediaStatusFilter"[\s\S]*?id="projectMediaVisibleCount"[\s\S]*?id="projectMediaResetButton"[\s\S]*?<\/section>/.test(detailHtml), "filters count and reset share the compact secondary row");
  requireContract(/>이름<\/span>[\s\S]*?>형식<\/span>[\s\S]*?>파일 경로<\/span>[\s\S]*?>소스 범위<\/span>[\s\S]*?<span>상태<\/span>[\s\S]*?<span>위치<\/span>[\s\S]*?<span>사용위치<\/span>/.test(listHeadHtml) && !/>프로젝트 위치<\/span>/.test(listHeadHtml), "seven-column inventory adds sortable source headers and timeline usage actions without restoring the Project location column");
  requireContract(!!compactHeadingRule && /display:\s*grid/.test(compactHeadingRule[1]) && /grid-template-columns:/.test(compactHeadingRule[1]), "desktop overview grid styling");
  requireContract(!!compactPrimaryRule && /display:\s*grid/.test(compactPrimaryRule[1]) && /grid-template-columns:/.test(compactPrimaryRule[1]), "desktop search and extension grid styling");
  requireContract(!!compactFilterRule && /grid-template-columns:/.test(compactFilterRule[1]), "desktop compact filter grid styling");
  requireContract(!!extensionPanelRule && /flex-wrap:\s*wrap/.test(extensionPanelRule[1]) && /overflow-y:\s*auto/.test(extensionPanelRule[1]) && /overflow-x:\s*hidden/.test(extensionPanelRule[1]) && /max-height:/.test(extensionPanelRule[1]), "many extension chips stay in one capped wrapping panel");
  requireContract(!!extensionChipRule && /flex:\s*0\s+0\s+auto/.test(extensionChipRule[1]), "extension chips keep readable labels inside the panel");
  requireContract(midWidthQueryIndex > baseFilterRuleIndex && midWidthQueryIndex > baseRowRuleIndex, "761-980 Project Media override follows the base grid rules");
  requireContract(/\.project-media-filter-row\s*\{[\s\S]*?grid-template-columns:[^;]*minmax\(0,[^;]*;/.test(midWidthCss), "800px and 761px filter tracks can shrink inside the panel");
  requireContract(/\.project-media-list-head,[\s\S]*?\.project-media-row-main\s*\{[\s\S]*?grid-template-columns:[^;]*minmax\(0,[^;]*;/.test(midWidthCss), "800px and 761px inventory cells can shrink inside the panel");
  requireContract(/\.project-media-filter-row\s*\{[\s\S]*?repeat\(2,\s*minmax\(0,\s*1fr\)\)/.test(narrowCss) && /\.project-media-row-action\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto/.test(narrowCss), "760px filter and inventory fallback stays contained");
  requireContract(/\.project-media-list\s*\{[\s\S]*?overflow-x:\s*hidden/.test(projectCss) && !/\.project-media-extension-filters\s*\{[\s\S]*?overflow-x:\s*auto/.test(projectCss), "extension filter never creates horizontal panel scrolling");
  requireContract(!/data-project-media-row/.test(detailHtml), "no fixture media rows in production markup");
  requireContract(/window\.TFAgentProjectMediaModel/.test(js) && /projectMediaModel\.resetFilters\(\)/.test(js), "UMD model global and reset-derived filters");
  ["projectMediaItems", "projectMediaFilters", "projectMediaBusy", "projectMediaLoaded", "projectMediaError", "projectMediaMetadata"].forEach((selector) => {
    requireContract(new RegExp(`${selector}:`).test(js), `state selector ${selector}`);
  });
  requireContract(/on\(els\.projectMediaToolButton,\s*"click",\s*openProjectMediaWorkflow\)/.test(js), "Project Media nav wiring");
  requireContract(/on\(els\.projectMediaRefreshButton,\s*"click",\s*refreshProjectMedia\)/.test(js), "explicit refresh wiring");
  requireContract(/on\(els\.projectMediaList,\s*"click",\s*handleProjectMediaListClick\)/.test(js), "Project Media row selection wiring");
  requireContract(/wireImeSafeSearchInput\(els\.projectMediaSearchInput,\s*updateProjectMediaFilters\)/.test(js), "IME-safe live search wiring");
  requireContract(/function openProjectMediaWorkflow\(\)[\s\S]*?setToolDetail\("projectMedia"\)[\s\S]*?refreshProjectMedia\(\)/.test(js), "lazy first-open refresh");
  requireContract(/toggleToolButton\(els\.projectMediaToolButton,\s*active === "projectMedia"\)/.test(js) && /toggleToolDetail\(els\.projectMediaDetail,\s*active === "projectMedia"\)/.test(js), "Project Media button/detail activation");
  requireContract(/hostJsonCall\("listProjectMedia",\s*\{\s*limit:\s*5000\s*\}\)/.test(js), "listProjectMedia limit 5000 host call");
  requireContract(/hostJsonCall\("selectProjectMediaItem",\s*\{\s*projectItemId:\s*projectItemId\s*\}\)/.test(js), "nodeId-backed Premiere Project panel selection call");
  ["updateProjectMediaFilters", "toggleProjectMediaExtension", "handleProjectMediaSortClick", "resetProjectMediaFilters", "refreshProjectMedia"].forEach((name) => {
    requireContract(new RegExp(`function ${name}\\(`).test(js), `${name} controller function`);
  });
  requireContract(/projectMediaModel\.deriveView\(state\.projectMediaItems,\s*state\.projectMediaFilters\)/.test(js), "combined model filter and sort view");
  requireContract(/projectMediaModel\.reconcileFilters\(items,\s*state\.projectMediaFilters\)/.test(js), "refresh filter reconciliation");
  requireContract(!!rowsMatch && /document\.createElement\(/.test(rowsMatch[1]) && /\.textContent\s*=/.test(rowsMatch[1]) && !/innerHTML/.test(rowsMatch[1]), "DOM-created textContent media rows");
  requireContract(!!rowsMatch && !/projectMediaModel\.formatProjectLocation\(item\.binPath\)/.test(rowsMatch[1]) && !/project-media-bin/.test(rowsMatch[1]) && /projectMediaModel\.sourceDirectory\(item\.mediaPath\)/.test(rowsMatch[1]) && !/fileName\s*=/.test(rowsMatch[1]), "inventory removes Project location while retaining the filename-free source directory");
  requireContract(!!rowsMatch && /projectMediaTextCell\("project-media-name", item\.name \|\| "이름 없음", ""\)/.test(rowsMatch[1]), "name uses a two-line primary value without ProjectItem ID secondary copy");
  requireContract(!!rowsMatch && /projectMediaFormatCell\(item\)/.test(rowsMatch[1]) && /projectMediaTextCell\("project-media-duration", formatProjectMediaSourceRange\(item\.durationSeconds\), ""\)/.test(rowsMatch[1]), "colored extension cell and caption-free m:ss source range");
  requireContract(!!rowsMatch && /projectMediaPreviewEnabled\(item\)/.test(rowsMatch[1]) && /project-media-name-button/.test(rowsMatch[1]) && /project-media-name-static/.test(rowsMatch[1]) && /data-project-media-preview/.test(rowsMatch[1]) && /action = document\.createElement\("div"\)/.test(rowsMatch[1]) && /project-media-row-action/.test(rowsMatch[1]) && !/data-project-media-select/.test(rowsMatch[1]), "non-video name previews stay independent while metadata cells remain inert");
  requireContract(!!rowsMatch && /project-media-location-button/.test(rowsMatch[1]) && /data-project-media-location-toggle/.test(rowsMatch[1]) && /aria-expanded/.test(rowsMatch[1]) && /textContent = "위치"/.test(rowsMatch[1]), "every Project Media row exposes an accessible location disclosure button");
  requireContract(!!rowsMatch && /project-media-location-control/.test(rowsMatch[1]) && /project-media-location-menu/.test(rowsMatch[1]) && /data-project-media-location-explorer/.test(rowsMatch[1]) && /textContent = "탐색기에서 보기"/.test(rowsMatch[1]) && /data-project-media-location-source/.test(rowsMatch[1]) && /textContent = "소스패널 보기"/.test(rowsMatch[1]), "Project Media location disclosure anchors compact Explorer and Premiere Source actions below the trigger");
  requireContract(!/\.project-media-location-menu button\[data-project-media-location-source\]/.test(css), "Project Media location actions share the same default button styling");
  requireContract(/\.project-media-location-control\s*\{[\s\S]*?position:\s*relative[\s\S]*?\}/.test(css) && /\.project-media-location-menu\s*\{[\s\S]*?position:\s*absolute[\s\S]*?z-index:\s*var\(--z-popover\)[\s\S]*?flex-direction:\s*column[\s\S]*?\}/.test(css), "Project Media location actions render as a compact overlay without reserving row space");
  requireContract(/function handleProjectMediaListClick\(event\)[\s\S]*?data-project-media-location-explorer[\s\S]*?revealPathInExplorer\(item\.mediaPath[\s\S]*?data-project-media-location-toggle/.test(js), "Project Media Explorer location reuses the Library reveal helper independently");
  const sourceOpenMatch = js.match(/function openProjectMediaInSource\(projectItemId\)([\s\S]*?)\n  function /);
  requireContract(/data-project-media-location-source[\s\S]*?openProjectMediaInSource\(sourceLocationId\)/.test(js) && !!sourceOpenMatch && /hostJsonCall\("selectProjectMediaItem"/.test(sourceOpenMatch[1]) && /state\.projectMediaSelectionStatus = "소스 패널에서 열었습니다\."/.test(sourceOpenMatch[1]), "Project Media Source location opens the item through the Premiere host");
  requireContract(!!sourceOpenMatch && !/revealProjectMediaThroughPremiereMenu|confirmProjectMediaItemSelection/.test(sourceOpenMatch[1]), "Project Media Source location never drives the Source Monitor context menu or Project selection confirmation");
  requireContract(/function revealProjectMediaThroughPremiereMenu\(\)[\s\S]*?extensionRoot = state\.extensionRoot \|\| normalizePath\(extensionRootPath\(\)\)/.test(js), "Project Media Premiere reveal resolves its helper from the normalized CEP extension root");
  requireContract(/id="projectMediaPreviewModal"[^>]*role="dialog"[^>]*aria-modal="true"/.test(html) && /function openProjectMediaPreview\(/.test(js) && /function closeProjectMediaPreview\(/.test(js) && /function handleProjectMediaPreviewKeydown\(/.test(js), "accessible preview modal open close and keyboard controller");
  requireContract(/function projectMediaPreviewKind\([\s\S]*?"design"[\s\S]*?"mogrt"[\s\S]*?"svg"[\s\S]*?"text"[\s\S]*?"image"[\s\S]*?"audio"[\s\S]*?"video"/.test(js), "extension-aware design MOGRT SVG text image audio and video preview routing");
  requireContract(/imageExtensions\.indexOf\(extension\)[\s\S]*?audioExtensions\.indexOf\(extension\)[\s\S]*?videoExtensions\.indexOf\(extension\)[\s\S]*?item && item\.mediaClass === "image"/.test(js), "Project Media preview trusts recognized extensions before conflicting host media classes");
  requireContract(/ensureLibraryDesignPreview\(asset\)/.test(js) && /resolveLibraryMogrtPreview\(asset\)/.test(js), "Project Media preview reuses managed non-video Library proxy pipelines");
  requireContract(/function projectMediaPreviewEnabled\(item\)[\s\S]*?projectMediaPreviewKind\(item\) !== "video"/.test(js) && /if \(!item \|\| !projectMediaPreviewEnabled\(item\)/.test(js) && !/projectMediaPreviewRequiresVideoProxy/.test(js), "general video items cannot open the preview modal or start a Project Media proxy render");
  requireContract(/projectMediaFfmpegPreviewProxy\(asset, "image"\)/.test(js) && /projectMediaFfmpegPreviewProxy\(asset, "audio"\)/.test(js), "non-native raster and audio formats use cached FFmpeg preview proxies");
  requireContract(/cleanupProjectMediaPreviewMedia\([\s\S]*?pause\(\)[\s\S]*?removeAttribute\("src"\)/.test(js) && /projectMediaPreviewReturnFocus/.test(js), "preview close releases playback resources and restores invoking focus");
  requireContract(/\.project-media-preview-overlay\s*\{[\s\S]*?var\(--z-modal\)[\s\S]*?var\(--overlay-scrim\)/.test(projectCss) && /\.project-media-preview-stage\s*\{/.test(projectCss), "token-backed preview overlay and stage styles");
  requireContract(!js.includes("Premiere 프로젝트 패널에서 미디어를 선택하는 중입니다."), "Project Media selection does not replace the compact summary with transient progress copy");
  requireContract(/\.project-media-name-button:focus-visible[\s\S]*?var\(--cyan\)/.test(projectCss) && /\.project-media-name strong[\s\S]*?-webkit-line-clamp:\s*2/.test(projectCss) && /\.project-media-file strong[\s\S]*?-webkit-line-clamp:\s*2/.test(projectCss), "preview keyboard focus plus two-line name and source path treatment");
  requireContract(/setAttribute\("data-file-extension", lowerText\(item && item\.extension \? item\.extension : ""\)\)/.test(js), "extension identifier on each format badge");
  requireContract(/\.project-media-format\[data-file-extension="mp4"\][\s\S]*?var\(--file-video\)/.test(projectCss) && /\.project-media-format\[data-file-extension="mov"\][\s\S]*?var\(--file-pr\)/.test(projectCss) && /\.project-media-format\[data-file-extension="mxf"\][\s\S]*?var\(--file-ae\)/.test(projectCss) && /\.project-media-format\[data-file-theme="psd"\][\s\S]*?var\(--file-psd\)/.test(projectCss) && /\.project-media-format\[data-file-theme="vector"\][\s\S]*?var\(--file-vector\)/.test(projectCss) && /\.project-media-format\[data-file-theme="pdf"\][\s\S]*?var\(--file-pdf\)/.test(projectCss) && /\.project-media-format\[data-file-theme="font"\][\s\S]*?var\(--file-font\)/.test(projectCss), "extension-specific Library-token badge themes");
  requireContract(/function formatProjectMediaSourceRange\(value\)[\s\S]*?Math\.round[\s\S]*?Math\.floor[\s\S]*?return minutes \+ ":"/.test(js) && /return "—"/.test(js) && /소스 범위/.test(detailHtml) && !/파일 자체 길이/.test(detailHtml), "m:ss source-range duration with unavailable em dash");
  ["프로젝트 미디어를 불러오는 중입니다", "열린 Premiere 프로젝트가 없습니다", "프로젝트에 표시 가능한 미디어가 없습니다", "현재 필터와 일치하는 미디어가 없습니다", "프로젝트 미디어를 불러오지 못했습니다"].forEach((copy) => {
    requireContract(js.includes(copy) || detailHtml.includes(copy), `state copy: ${copy}`);
  });
  requireContract(projectCssIndex >= 0 && /var\(--surface/.test(projectCss) && /var\(--line/.test(projectCss) && /var\(--text/.test(projectCss), "scoped token-backed Project Media styles");
  requireContract(/\.project-media-status\.is-online[\s\S]*?var\(--green\)/.test(projectCss) && /\.project-media-status\.is-offline[\s\S]*?var\(--danger\)/.test(projectCss) && /\.project-media-status\.is-unknown[\s\S]*?var\(--muted\)/.test(projectCss), "semantic status colors");
  requireContract(midWidthQueryIndex >= 0, "761-980px Project Media breakpoint");
  [760, 620, 380].forEach((width) => requireContract(new RegExp(`@media \\(max-width: ${width}px\\)`).test(projectCss), `${width}px Project Media breakpoint`));
  requireContract(/@media \(max-width: 760px\)[\s\S]*?\.project-media-primary-row[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/.test(projectCss), "compact primary row wraps at 760px");
  requireContract(/\.project-media-workspace[\s\S]*?overflow-x:\s*hidden/.test(projectCss) && /min-width:\s*0/.test(projectCss) && /max-width:\s*100%/.test(projectCss), "375px no-overflow protections");
  requireContract(!/linear-gradient|url\(/.test(projectCss), "no generated bitmap or gradient mock");

  assert.deepEqual(missing, [], `missing Project Media contract:\n- ${missing.join("\n- ")}`);
});

test("Project Media Premiere reveal helper is safe for Windows PowerShell 5.1 script decoding", () => {
  const helper = fs.readFileSync(path.join(repoRoot, "client", "reveal-project-media.ps1"), "utf8");

  assert.doesNotMatch(helper, /[^\x00-\x7f]/, "helper must stay ASCII-safe because Windows PowerShell 5.1 treats BOM-less scripts as ANSI");
  assert.match(helper, /GetWindowRect/);
  assert.match(helper, /SetCursorPos/);
  assert.match(helper, /mouse_event\(8[\s\S]*?mouse_event\(16/);
  assert.match(helper, /mouse_event\(16[\s\S]*?SetCursorPos\(\$windowRect\.Right - 20, \$windowRect\.Top \+ 20\)[\s\S]*?Send-ExtendedKey/);
  assert.match(helper, /keybd_event\(\$Key, 0, 1[\s\S]*?keybd_event\(\$Key, 0, 3[\s\S]*?Start-Sleep -Milliseconds 100/);
  assert.match(helper, /Send-ExtendedKey -Key 0x24[\s\S]*?Send-ExtendedKey -Key 0x28[\s\S]*?Send-ExtendedKey -Key 0x28[\s\S]*?Send-KeyChord -Keys @\(0x0D\)/);
});

test("project media rows show one representative usage per sequence and navigate to it", () => {
  // Given: the Project Media host, normalized client model, controller, and responsive styles.
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const model = fs.readFileSync(path.join(repoRoot, "client", "project-media-model.js"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  // When: the timeline-usage feature contract is inspected.
  // Then: host collection, sequence grouping, one representative row, and open/seek navigation all exist.
  assert.match(host, /function projectMediaUsageIndex\(project\)/);
  assert.match(host, /projectItem\.nodeId/);
  assert.match(host, /trackType:\s*context\.trackType/);
  assert.match(host, /timelineStart:\s*start/);
  assert.match(host, /candidate\.usageCount\s*=\s*usages\.length/);
  assert.match(model, /usageCount:\s*usageSequences\.length/);
  assert.match(model, /occurrenceCount:\s*usages\.length/);
  assert.match(js, /data-project-media-usages/);
  assert.match(js, /className = "project-media-usage-list"/);
  assert.match(js, /usage = usageSequence\.usages\[0\]/);
  assert.doesNotMatch(js, /for \(var positionIndex/);
  assert.doesNotMatch(js, /data-project-media-usage-sequence/);
  assert.match(js, /data-project-media-usage-open/);
  assert.match(js, /hostJsonCall\("openProjectSequence"/);
  assert.match(js, /hostJsonCall\("seekTimeline"/);
  assert.match(css, /\.project-media-usage-list\s*\{/);
  assert.match(css, /\.project-media-usage-open:focus-visible/);
});
