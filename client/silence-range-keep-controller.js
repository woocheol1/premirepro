(function (root) {
  'use strict';
  root.createSilenceRangeKeepController = function (deps) {
    var api = root.PremiereSilenceRangeKeep;
    var panel = document.getElementById('silenceRangeKeep');
    var readButton = document.getElementById('readSilenceKeepRangeButton');
    var keepButton = document.getElementById('keepSilenceInOutButton');
    var pointButton = document.getElementById('keepSilencePlayheadButton');
    var selection = document.getElementById('silenceKeepSelection');
    var message = document.getElementById('silenceKeepStatus');
    var history = document.getElementById('silenceKeepHistory');
    var summary = document.getElementById('silenceKeepHistorySummary');
    var groups = document.getElementById('silenceKeepGroups');
    var totals = document.getElementById('silenceKeepTotals');
    var previous = null;
    var pending = false;
    var historySignature = '';

    function model(preview) {
      if (!preview.keepModel) preview.keepModel = api.create(preview.ranges);
      return preview.keepModel;
    }

    function report(text, error) {
      message.textContent = text;
      message.hidden = !text;
      message.classList.toggle('is-error', !!error);
    }

    function timeRange(bounds) {
      return deps.formatTime(bounds.start) + ' – ' + deps.formatTime(bounds.end);
    }

    function render() {
      var preview = deps.state.silencePreview;
      var available = !!(preview && preview.ranges && preview.ranges.length);
      var disabled = pending || deps.state.silenceBusy || !available ||
        !deps.validated() || deps.state.hostPremiere === false;
      var bounds = available ? preview.keepSelection : null;
      var count = bounds ? api.matchingIds(preview.ranges, bounds).length : 0;
      var kept = available ? preview.ranges.filter(function (range) { return range.checked === true; }).length : 0;
      var keepGroups = available ? model(preview).groups : [];
      var signature;
      panel.hidden = !available;
      totals.hidden = !available;
      if (preview !== previous) {
        previous = preview;
        history.open = false;
        report('');
      }
      readButton.disabled = disabled;
      keepButton.disabled = disabled || !bounds || !count;
      pointButton.disabled = disabled;
      panel.setAttribute('aria-busy', pending ? 'true' : 'false');
      selection.textContent = bounds ? timeRange(bounds) + ' · 무음 ' + count + '개' : '아직 읽은 인/아웃 범위가 없습니다.';
      totals.textContent = available ? '제거 예정 ' + (preview.ranges.length - kept) + '개 · 유지 ' + kept + '개' : '';
      history.hidden = !keepGroups.length;
      summary.textContent = '유지한 범위 ' + keepGroups.length + '개';
      signature = JSON.stringify(keepGroups);
      if (signature !== historySignature) {
        historySignature = signature;
        groups.innerHTML = '';
        keepGroups.forEach(function (group) {
          var row = document.createElement('div');
          var label = document.createElement('span');
          var button = document.createElement('button');
          row.className = 'silence-keep-group';
          label.textContent = timeRange(group) + ' · ' + group.rangeIds.length + '개 유지';
          button.type = 'button';
          button.className = 'tf-button tf-button-secondary tf-button-compact';
          button.textContent = '해제';
          button.setAttribute('aria-label', timeRange(group) + ' 범위 유지 해제');
          button.addEventListener('click', function () {
            if (deps.state.silenceBusy || pending || deps.state.silencePreview !== preview) return;
            model(preview).remove(group.id);
            deps.renderRanges(preview.ranges);
            report('범위 유지를 해제했습니다. 개별 유지와 다른 유지 범위는 보존됩니다.');
            if (!history.hidden) summary.focus();
            else readButton.focus();
          });
          row.appendChild(label);
          row.appendChild(button);
          groups.appendChild(row);
        });
      }
      Array.prototype.forEach.call(groups.querySelectorAll('button'), function (button) { button.disabled = disabled; });
    }

    async function read(action) {
      var preview = deps.state.silencePreview;
      var key;
      var result;
      var data;
      var bounds;
      var oldBounds;
      var matched;
      var group;
      if (pending || deps.state.silenceBusy || !preview || !preview.ranges.length ||
          !deps.validated() || deps.state.hostPremiere === false) return;
      key = deps.sequenceKey(preview.targets || []);
      if (!key) { report('작업 시퀀스를 다시 확인하고 스캔하세요.', true); return; }
      oldBounds = preview.keepSelection;
      pending = true;
      deps.setBusy(true);
      report('Premiere 타임라인을 읽는 중입니다.');
      try {
        result = deps.parse(await deps.hostCall('getSilenceReviewSelection', { sequenceKey: key }, deps.timeout));
        if (deps.state.silencePreview !== preview || !deps.validated()) return;
        if (!result || !result.ok) throw new Error(result && result.error ? result.error : '타임라인 범위를 읽지 못했습니다.');
        data = result.data;
        if (!data || data.sequenceKey !== key) throw new Error('활성 시퀀스가 다릅니다. 스캔한 시퀀스로 돌아가 다시 읽으세요.');
        if (action === 'point') {
          if (typeof data.playhead !== 'number' || !isFinite(data.playhead) || data.playhead < 0) {
            throw new Error('현재 재생헤드 위치를 읽지 못했습니다.');
          }
          matched = preview.ranges.filter(function (range) {
            return range.timelineStart <= data.playhead && range.timelineEnd > data.playhead;
          });
          matched.forEach(function (range) { model(preview).setManual(range.id, true); });
          if (matched.length) deps.renderRanges(preview.ranges);
          report(matched.length ? '현재 위치의 무음 ' + matched.length + '개를 유지합니다.' : '현재 재생헤드에 감지된 무음이 없습니다.');
          return;
        }
        bounds = data.inOut;
        if (!bounds || typeof bounds.start !== 'number' || typeof bounds.end !== 'number' ||
            !isFinite(bounds.start) || !isFinite(bounds.end) || bounds.start < 0 || bounds.end <= bounds.start) {
          preview.keepSelection = null;
          report('Premiere 타임라인에서 I와 O로 시작·끝을 지정한 뒤 다시 읽으세요.', true);
          return;
        }
        preview.keepSelection = { start: bounds.start, end: bounds.end };
        matched = api.matchingIds(preview.ranges, bounds);
        if (!matched.length) { report('이 범위에 감지된 무음이 없습니다. 다른 범위를 지정해 주세요.'); return; }
        if (action === 'keep') {
          if (!oldBounds || oldBounds.start !== bounds.start || oldBounds.end !== bounds.end) {
            report('인/아웃이 바뀌었습니다. 새 범위를 확인하고 ‘이 범위 유지’를 다시 누르세요.');
            return;
          }
          group = model(preview).add(bounds);
          deps.renderRanges(preview.ranges);
          report(group.rangeIds.length + '개 무음을 유지합니다.');
        } else {
          report('범위를 읽었습니다. ‘이 범위 유지’를 누르면 겹치는 무음을 모두 유지합니다.');
        }
      } catch (error) {
        if (deps.state.silencePreview === preview) {
          preview.keepSelection = null;
          report('타임라인 확인 실패: ' + deps.errorMessage(error), true);
        }
      } finally {
        pending = false;
        deps.setBusy(false);
        render();
      }
    }

    readButton.addEventListener('click', function () { read('read'); });
    keepButton.addEventListener('click', function () { read('keep'); });
    pointButton.addEventListener('click', function () { read('point'); });
    return {
      render: render,
      setMany: function (ids, checked) {
        var preview = deps.state.silencePreview;
        if (preview && preview.keepModel) model(preview).setMany(ids, checked);
      },
      setManual: function (id, checked) {
        var preview = deps.state.silencePreview;
        if (preview && preview.keepModel) model(preview).setManual(id, checked);
      }
    };
  };
})(this);
