(function (root) {
  "use strict";
  function create(options) {
    var model = root.TFAgentUtilityZoomModel;
    var state = { target: null, sequenceID: "", busy: false, seeking: false, offset: 0,
      draft: { scale: 100, positionX: .5, positionY: .5, preventMargins: true }, active: false };
    var view = root.TFAgentUtilityZoomView.create({ document: options.document, change: change });
    var els = view.els;
    var sequences = [];
    var pendingSeek = null;
    var seekPromise = null;
    var seekTimer = null;
    function status(message, error) {
      els.uzStatus.textContent = message;
      els.uzStatus.classList.toggle("error", !!error);
    }
    function render() { view.render(state); }
    function clearTarget() {
      state.target = null;
      pendingSeek = null;
      root.clearTimeout(seekTimer);
      view.cancelDrag();
      els.uzImage.hidden = true;
      els.uzImage.removeAttribute("src");
      render();
    }
    function change(value) {
      if (!state.target || state.busy || state.seeking) return;
      try {
        state.draft = model.normalize(value, state.target);
        var adjusted = Math.abs(state.draft.scale - value.scale) > .001 ||
          Math.abs(state.draft.positionX - value.positionX) > .00001 || Math.abs(state.draft.positionY - value.positionY) > .00001;
        status(state.draft.error || (adjusted ? "여백 방지: 화면을 채우는 배율과 위치로 조정했습니다." : "배치 준비됨. 선택 클립에 적용을 누르세요."), !!state.draft.error);
      } catch (error) { status(error.message, true); }
      render();
    }
    async function run(action) {
      if (state.busy || state.seeking) return;
      state.busy = true;
      render();
      try { await action(); }
      catch (error) { status(error.message, true); }
      finally { state.busy = false; render(); }
    }
    async function inspect() {
      clearTarget();
      var target = await options.call("inspectUtilityZoomTarget", { sequenceID: state.sequenceID });
      state.target = target;
      state.offset = model.clamp((target.playheadTime || target.clipStart) - target.clipStart, 0, model.maximumOffset(target));
      state.draft = model.normalize({ scale: target.scale, positionX: target.positionX, positionY: target.positionY,
        preventMargins: els.uzProtect.checked }, target);
      status(state.draft.error || "선택 클립을 연결했습니다. 위치와 배율을 조절하세요.", !!state.draft.error);
      els.uzFrameStatus.textContent = target.coverageNote || "이미지는 현재 Premiere 화면 참고용입니다. 변경한 배치는 적용 후 확인하세요.";
    }
    async function capture() {
      if (!state.target) return;
      els.uzImage.hidden = true;
      els.uzFrameStatus.textContent = "현재 프레임을 가져오는 중…";
      try {
        await options.call("seekUtilityZoomTarget", { target: state.target, offsetSeconds: state.offset });
        var url = await options.capture(state.target);
        if (!url) throw new Error("프레임 경로가 없습니다.");
        els.uzImage.onload = function () { els.uzImage.hidden = false; };
        els.uzImage.onerror = function () { els.uzImage.hidden = true; els.uzFrameStatus.textContent = "프레임을 열지 못했습니다. 현재 프레임 가져오기를 다시 누르세요."; };
        els.uzImage.src = url + (/^data:/.test(url) ? "" : (url.indexOf("?") < 0 ? "?" : "&") + "v=" + Date.now());
        els.uzFrameStatus.textContent = "현재 Premiere 화면 참고용 · 배치 변경은 적용 후 확인" +
          (state.target.coverageNote ? " · " + state.target.coverageNote : "");
      } catch (error) { els.uzFrameStatus.textContent = "프레임 확인 실패: " + error.message; }
    }
    els.uzRefreshSequences.addEventListener("click", function () { run(async function () {
      state.sequenceID = "";
      clearTarget();
      sequences = [];
      els.uzSequence.textContent = "";
      status("시퀀스 목록을 불러오는 중…");
      var data = await options.call("listProjectSequences", { preferTimelineFocus: true });
      sequences = data.sequences || [];
      sequences.forEach(function (sequence) {
        var option = options.document.createElement("option");
        option.value = String(sequence.sequenceID);
        option.textContent = sequence.sequenceName || sequence.name || sequence.sequenceID;
        els.uzSequence.appendChild(option);
      });
      if (data.activeSequence) els.uzSequence.value = String(data.activeSequence.sequenceID);
      if (!els.uzSequence.value && sequences.length) els.uzSequence.selectedIndex = 0;
      status(sequences.length ? "작업할 시퀀스를 선택하고 시퀀스 사용을 누르세요." : "열린 프로젝트에 시퀀스가 없습니다.", !sequences.length);
    }); });
    els.uzSequence.addEventListener("change", function () { state.sequenceID = ""; clearTarget(); status("시퀀스 사용으로 연결하세요."); });
    els.uzUseSequence.addEventListener("click", function () { run(async function () {
      state.sequenceID = "";
      clearTarget();
      var selected = sequences.filter(function (item) { return String(item.sequenceID) === els.uzSequence.value; })[0];
      if (!selected) throw new Error("작업 시퀀스를 선택하세요.");
      status("시퀀스를 연결하고 선택 클립을 확인하는 중…");
      await options.call("openProjectSequence", { sequenceID: selected.sequenceID, sequenceKey: selected.sequenceKey });
      state.sequenceID = String(selected.sequenceID);
      await inspect();
      await capture();
    }); });
    els.uzRefreshClip.addEventListener("click", function () { run(async function () { await inspect(); await capture(); }); });
    els.uzCapture.addEventListener("click", function () { run(capture); });
    els.uzScale.addEventListener("input", function () { change(Object.assign({}, state.draft, { scale: Number(els.uzScale.value) })); });
    view.panel.querySelector(".uz-presets").addEventListener("click", function (event) {
      var scale = event.target.getAttribute("data-uz-scale");
      if (scale) change(Object.assign({}, state.draft, { scale: Number(scale) }));
    });
    ["uzX", "uzY"].forEach(function (id) { els[id].addEventListener("change", function () {
      change(model.move(Object.assign({}, state.draft, { positionX: Number(els.uzX.value) / state.target.frameWidth,
        positionY: Number(els.uzY.value) / state.target.frameHeight }), state.target));
    }); });
    els.uzProtect.addEventListener("change", function () { change(Object.assign({}, state.draft, { preventMargins: els.uzProtect.checked })); });
    els.uzCenter.addEventListener("click", function () { change(Object.assign({}, state.draft, { positionX: .5, positionY: .5 })); });
    async function flushSeek() {
      if (seekPromise) return seekPromise;
      seekPromise = (async function () {
        state.seeking = true;
        render();
        try {
          while (pendingSeek !== null && state.target && state.active) {
            var offset = pendingSeek;
            pendingSeek = null;
            var data = await options.call("seekUtilityZoomTarget", { target: state.target, offsetSeconds: offset });
            if (pendingSeek === null) state.offset = data.offsetSeconds;
          }
        } catch (error) { clearTarget(); status(error.message + " 선택 클립을 새로고침하세요.", true); }
        finally { state.seeking = false; render(); }
      })();
      await seekPromise;
      seekPromise = null;
    }
    els.uzSeek.addEventListener("input", function () {
      if (!state.target || state.busy) return;
      state.offset = model.clamp(els.uzSeek.value, 0, model.maximumOffset(state.target));
      pendingSeek = state.offset;
      state.seeking = true;
      els.uzImage.hidden = true;
      els.uzFrameStatus.textContent = "Premiere 재생 헤드 이동 중 · 슬라이더를 놓으면 프레임을 가져옵니다.";
      root.clearTimeout(seekTimer);
      seekTimer = root.setTimeout(flushSeek, 70);
      render();
    });
    els.uzSeek.addEventListener("change", async function () {
      root.clearTimeout(seekTimer);
      await flushSeek();
      if (state.target && state.active) await run(capture);
    });
    els.uzApply.addEventListener("click", function () { run(async function () {
      if (!state.target || state.draft.error) return;
      status("선택 클립에 배치를 적용하는 중…");
      try {
        state.target = await options.call("applyUtilityZoomTransform", Object.assign({ target: state.target }, state.draft));
        state.draft = model.normalize(Object.assign({}, state.draft, { scale: state.target.scale,
          positionX: state.target.positionX, positionY: state.target.positionY }), state.target);
        status(state.target.clipName + " · " + Number(state.draft.scale.toFixed(2)) + "% 배치를 적용했습니다.");
        await capture();
      } catch (error) { clearTarget(); throw error; }
    }); });
    render();
    return { setActive: function (active) {
      state.active = active;
      if (!active) { pendingSeek = null; root.clearTimeout(seekTimer); if (!seekPromise) state.seeking = false; view.cancelDrag(); }
      render();
    } };
  }
  root.TFAgentUtilityZoomController = { create: create };
})(window);
