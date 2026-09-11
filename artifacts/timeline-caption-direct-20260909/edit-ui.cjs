const fs = require('fs');
let source=fs.readFileSync('client/index.js','utf8');
const eol=source.includes('\r\n')?'\r\n':'\n'; source=source.replace(/\r\n/g,'\n');
function replace(a,b){if(!source.includes(a))throw Error('Missing boundary '+a.slice(0,100));source=source.replace(a,b);}
replace('  var subtitleManagedSrt = window.TFAgentSubtitleManagedSrt || {};','  var subtitleTimelineImport = window.TFAgentSubtitleTimelineImport || {};\n  var subtitleProjectCaptions = window.TFAgentSubtitleProjectCaptions || {};');
replace('    subtitleTimelineManagedSnapshot: null,\n    subtitleTimelineManagedWait: null,\n    subtitleTimelineManagedWaitStartedAt: 0,\n    subtitleTimelineManagedElapsedTimer: null,\n    subtitleTimelineManagedModalOpen: false,','    subtitleTimelineLoadVersion: 0,');
source=source.replace(/^      "(?:subtitleTimelineSrt\w*|closeSubtitleTimelineSrtModalButton|cancelSubtitleTimelineSrtWaitButton|openSubtitleTimelineSrtFolderButton|loadExistingSubtitleTimelineSrtButton|waitSubtitleTimelineSrtButton)",\n/gm,'');
const eventStart=source.indexOf('    on(els.closeSubtitleTimelineSrtModalButton,');
const eventEnd=source.indexOf('    on(els.applySubtitleCaptionButton,',eventStart);
source=source.slice(0,eventStart)+source.slice(eventEnd);
replace('      cancelSubtitleTimelineSrtWait("자막 탭을 닫아 관리 SRT 대기를 취소했습니다.");\n      closeSubtitleTimelineSrtModal();','      state.subtitleTimelineLoadVersion += 1;');
replace('    cancelSubtitleTimelineSrtWait("활성 시퀀스가 변경되어 관리 SRT 대기를 취소했습니다.");\n    closeSubtitleTimelineSrtModal();','    state.subtitleTimelineLoadVersion += 1;');
replace('  function clearLoadedSubtitleForSequenceChange() {','  function clearLoadedSubtitleForSequenceChange() {\n    state.subtitleTimelineLoadVersion += 1;');
const modalStart=source.indexOf('  function formatSubtitleTimelineSrtTime(');
const modalEnd=source.indexOf('  function activateSubtitleReviewSource(',modalStart);
source=source.slice(0,modalStart)+`  async function readTimelineCaptionSnapshot() {
    if (state.hostPremiere === false || !node.available || !node.fs || !node.path || !node.zlib) {
      throw new Error("Premiere Pro에서 패널을 열어 타임라인 캡션을 가져오세요.");
    }
    if (!subtitleTargetsValidatedForSelection()) {
      throw new Error("먼저 작업 시퀀스를 연결하세요.");
    }
    return subtitleTimelineImport.load({
      fs: node.fs,
      path: node.path,
      zlib: node.zlib,
      createRunDir: createSubtitleRunDir,
      getContext: fetchSubtitleProjectContext,
      extractCaptions: subtitleProjectCaptions.extractSequenceCaptions,
      exportSnapshot: async function (request) {
        var raw = await hostJsonCall("exportTimelineCaptionSnapshot", request, HOST_ACTION_TIMEOUT_MS);
        var parsed = parseHostResult(raw);
        if (!parsed || !parsed.ok) {
          throw new Error(parsed && parsed.error ? parsed.error : "Premiere에서 캡션을 가져오지 못했습니다.");
        }
        return parsed.data;
      }
    }, { sequenceKey: subtitleSelectedSequenceKey(), sequenceID: state.subtitleSelectedSequenceID });
  }

  async function refreshTimelineCaptionsImmediately() {
    if (state.subtitleTimelineBusy) return null;
    rememberActiveSubtitleReviewPresentation();
    return loadTimelineCaptionSource({ force: true });
  }

`+source.slice(modalEnd);
replace('    var settings = options || {};\n    var normalized = subtitleSourceModel.normalizeSource(source);','    var normalized = subtitleSourceModel.normalizeSource(source);');
replace('    state.subtitleReviewSource = normalized;','    state.subtitleReviewSource = normalized;\n    if (normalized !== "timeline") state.subtitleTimelineLoadVersion += 1;');
replace('      state.subtitleTimelineStatusText = "타임라인 캡션 새로고침을 눌러 프로젝트 옆 관리 SRT를 확인하세요.";','      state.subtitleTimelineStatusText = "현재 시퀀스의 캡션을 가져옵니다.";');
replace('    displayActiveSubtitleReviewResult(result);\n    return Promise.resolve(result);','    displayActiveSubtitleReviewResult(result);\n    if (normalized === "timeline" && !result) return loadTimelineCaptionSource();\n    return Promise.resolve(result);');
replace('      els.subtitleTimelineTrackSelect.disabled = !!state.subtitleTimelineBusy || !tracks.length;','      els.subtitleTimelineTrackSelect.disabled = !!state.subtitleTimelineBusy || !tracks.length;\n      els.subtitleTimelineTrackSelect.closest(".field").hidden = tracks.length < 2;');
replace('      els.refreshTimelineCaptionsButton.textContent = state.subtitleTimelineManagedWait\n        ? "Premiere SRT 저장 대기 중..."\n        : (state.subtitleTimelineBusy ? "관리 SRT 확인 중..." : "타임라인 캡션 새로고침");','      els.refreshTimelineCaptionsButton.textContent = state.subtitleTimelineBusy\n        ? "캡션 가져오는 중..." : "타임라인 캡션 가져오기";');
const loadStart=source.indexOf('  async function loadTimelineCaptionSource(options) {');
const loadEnd=source.indexOf('  function handleTimelineCaptionTrackChange()',loadStart);
source=source.slice(0,loadStart)+`  async function loadTimelineCaptionSource(options) {
    if (state.subtitleTimelineLoadPromise) return state.subtitleTimelineLoadPromise;
    var version = ++state.subtitleTimelineLoadVersion;
    state.subtitleReviewSource = "timeline";
    state.subtitleTimelineBusy = true;
    state.subtitleTimelineStatusError = false;
    state.subtitleTimelineStatusText = "현재 타임라인의 캡션을 가져오는 중입니다.";
    refreshSubtitleActionAvailability();
    state.subtitleTimelineLoadPromise = (async function () {
      try {
        var snapshot = await readTimelineCaptionSnapshot();
        if (version !== state.subtitleTimelineLoadVersion) return null;
        var data = snapshot.data;
        var tracks = data.tracks.filter(function (item) { return item.captions.length > 0; });
        var track = tracks.filter(function (item) { return item.index === state.subtitleTimelineTrackIndex; })[0] || tracks[0];
        var result = null;
        if (track) {
          var payload = Object.assign({}, data, { captions: track.captions, target: null });
          result = captionResultFromSequence(payload, snapshot.context, snapshot.runDir);
          result = prepareTimelineCaptionResult(result, data, track);
        }
        state.subtitleProjectContext = snapshot.context;
        state.subtitleProjectKey = subtitleProjectKeyFromContext(snapshot.context);
        state.subtitleTimelineCaptionData = data;
        state.subtitleTimelineTracks = tracks;
        state.subtitleTimelineTrackIndex = track ? Number(track.index) : -1;
        state.subtitleReviewStore = Object.assign({}, state.subtitleReviewStore, { timelines: {} });
        if (result) {
          state.subtitleReviewStore = subtitleSourceModel.rememberTimeline(state.subtitleReviewStore, data.sequenceKey, track.index, result);
        }
        state.subtitleReviewStore = subtitleSourceModel.activate(state.subtitleReviewStore, "timeline", data.sequenceKey, state.subtitleTimelineTrackIndex);
        state.subtitleTimelineStatusText = track
          ? track.name + " · 캡션 " + String(track.captions.length) + "개를 가져왔습니다."
          : "현재 시퀀스에 캡션이 없습니다.";
        state.subtitleTimelineStatusError = false;
        displayActiveSubtitleReviewResult(result);
        setSubtitleStagePanel("review");
        setSubtitleStatus(state.subtitleTimelineStatusText);
        return result;
      } catch (error) {
        if (version !== state.subtitleTimelineLoadVersion) return null;
        state.subtitleTimelineStatusError = true;
        state.subtitleTimelineStatusText = "타임라인 캡션 가져오기 실패: " + errorMessage(error);
        setSubtitleStatus(state.subtitleTimelineStatusText, true);
        return null;
      } finally {
        state.subtitleTimelineBusy = false;
        state.subtitleTimelineLoadPromise = null;
        refreshSubtitleActionAvailability();
      }
    }());
    return state.subtitleTimelineLoadPromise;
  }

`+source.slice(loadEnd);
replace('      openSubtitleTimelineSrtModal();','      refreshTimelineCaptionsImmediately();');
replace('    result.timelineCaptionSource = {\n      sequenceKey:', '    result.timelineCaptionSource = {\n      kind: data.kind,\n      loadedAt: data.loadedAt,\n      sequenceKey:');
const verifyStart=source.indexOf('  async function verifyTimelineCaptionSourceUnchanged(result) {');
const verifyEnd=source.indexOf('  async function createCaptionTrackFromSubtitleResult(result)',verifyStart);
source=source.slice(0,verifyStart)+`  async function verifyTimelineCaptionSourceUnchanged(result) {
    var source = result && result.timelineCaptionSource;
    if (!source || source.kind !== "project-snapshot") return null;
    var snapshot = await readTimelineCaptionSnapshot();
    var track = snapshot.data.tracks.filter(function (item) { return Number(item.index) === source.trackIndex; })[0];
    if (snapshot.data.sequenceKey !== source.sequenceKey || !track || track.fingerprint !== source.fingerprint) {
      throw new Error("타임라인 캡션이 변경되었습니다. 다시 가져온 뒤 수정 내용을 확인하세요.");
    }
    return track;
  }

`+source.slice(verifyEnd);
fs.writeFileSync('client/index.js',source.replace(/\n/g,eol));
let html=fs.readFileSync('client/index.html','utf8');
html=html.replace('    <script defer src="./subtitle-managed-srt.js"></script>','    <script defer src="./subtitle-project-captions.js"></script>\n    <script defer src="./subtitle-timeline-import.js"></script>');
const modalHtmlStart=html.indexOf('    <div id="subtitleTimelineSrtModal"');
const modalHtmlEnd=html.indexOf('    <div id="subtitleStatusModal"',modalHtmlStart);
if(modalHtmlStart<0||modalHtmlEnd<0)throw Error('missing modal');
html=html.slice(0,modalHtmlStart)+html.slice(modalHtmlEnd);
html=html.replace('>타임라인 캡션 새로고침</button>','>타임라인 캡션 가져오기</button>');
fs.writeFileSync('client/index.html',html);
let css=fs.readFileSync('client/styles.css','utf8');
const cssStart=css.indexOf('.subtitle-timeline-srt-modal-overlay {');
const cssEnd=css.indexOf('  .subtitle-review-source-switch {',cssStart);
if(cssStart<0||cssEnd<0)throw Error('missing styles');
css=css.slice(0,cssStart)+'@media (max-width: 620px) {\n'+css.slice(cssEnd);
fs.writeFileSync('client/styles.css',css);
let design=fs.readFileSync('DESIGN.md','utf8');
design=design.replace('- Subtitle review uses one', '- Selecting the timeline caption source imports the active sequence immediately. The inline import button refreshes captions without a dialog or manual SRT export; the track selector is visible only for multiple nonempty tracks. Loading, empty, and failure messages use the existing source status region, and changing sequence/source discards pending results.\n- Subtitle review uses one');
fs.writeFileSync('DESIGN.md',design);
