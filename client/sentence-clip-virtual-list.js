(function (root, factory) {
  "use strict";

  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentSentenceClipVirtualList = api;
  }
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  var DEFAULT_BATCH_SIZE = 24;
  var DEFAULT_ROOT_MARGIN = "600px 0px";

  function positiveInteger(value, fallback) {
    var parsed = Math.floor(Number(value));
    return isFinite(parsed) && parsed > 0 ? parsed : fallback;
  }

  function createBatchRanges(total, batchSize) {
    var count = Math.max(0, Math.floor(Number(total) || 0));
    var size = positiveInteger(batchSize, DEFAULT_BATCH_SIZE);
    var ranges = [];
    var start;
    for (start = 0; start < count; start += size) {
      ranges.push({ start: start, end: Math.min(count, start + size) });
    }
    return ranges;
  }

  function create(container, renderer) {
    var batchSize = DEFAULT_BATCH_SIZE;
    var items = [];
    var batches = [];
    var observer = null;
    var resizeObserver = null;

    function mountedItemCount() {
      return container.querySelectorAll("[data-media-result-index]").length;
    }

    function updateStats() {
      var mountedBatches = container.querySelectorAll("[data-virtual-mounted=\"true\"]").length;
      container.dataset.virtualized = "true";
      container.dataset.virtualTotal = String(items.length);
      container.dataset.virtualBatchSize = String(batchSize);
      container.dataset.virtualMountedBatches = String(mountedBatches);
      container.dataset.virtualMountedItems = String(mountedItemCount());
    }

    function estimatedHeight(batch) {
      var start = Number(batch.dataset.virtualStart || 0);
      var end = Number(batch.dataset.virtualEnd || start);
      return Math.max(1, Math.ceil(Number(renderer.estimateBatchHeight(start, end, container)) || 1));
    }

    function releaseBatch(batch) {
      if (typeof renderer.releaseBatch === "function") {
        renderer.releaseBatch(batch);
      }
    }

    function mountBatch(batch) {
      var start;
      var end;
      var index;
      if (batch.dataset.virtualMounted === "true") {
        return;
      }
      start = Number(batch.dataset.virtualStart || 0);
      end = Number(batch.dataset.virtualEnd || start);
      batch.style.height = "";
      for (index = start; index < end; index += 1) {
        batch.appendChild(renderer.renderItem(items[index], index));
      }
      batch.dataset.virtualMounted = "true";
      if (typeof renderer.bindBatch === "function") {
        renderer.bindBatch(batch);
      }
      updateStats();
    }

    function unmountBatch(batch) {
      var activeElement = container.ownerDocument.activeElement;
      var height;
      if (batch.dataset.virtualMounted !== "true") {
        return;
      }
      if (activeElement && batch.contains(activeElement)) {
        return;
      }
      height = Math.max(1, Math.ceil(batch.getBoundingClientRect().height));
      releaseBatch(batch);
      batch.textContent = "";
      batch.style.height = String(height) + "px";
      batch.dataset.virtualMounted = "false";
      updateStats();
    }

    function handleIntersections(entries) {
      var index;
      var entry;
      for (index = 0; index < entries.length; index += 1) {
        entry = entries[index];
        if (entry.isIntersecting) {
          mountBatch(entry.target);
        } else {
          unmountBatch(entry.target);
        }
      }
    }

    function refreshEstimates() {
      var index;
      for (index = 0; index < batches.length; index += 1) {
        if (batches[index].dataset.virtualMounted !== "true") {
          batches[index].style.height = String(estimatedHeight(batches[index])) + "px";
        }
      }
    }

    function disconnectObservers() {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
    }

    function clearMountedBatches() {
      var index;
      for (index = 0; index < batches.length; index += 1) {
        if (batches[index].dataset.virtualMounted === "true") {
          releaseBatch(batches[index]);
        }
      }
    }

    function render(nextItems, preserveScroll) {
      var previousScrollTop = preserveScroll ? container.scrollTop : 0;
      var ranges;
      var index;
      var batch;
      disconnectObservers();
      clearMountedBatches();
      container.textContent = "";
      items = Array.isArray(nextItems) ? nextItems.slice() : [];
      ranges = createBatchRanges(items.length, batchSize);
      batches = [];
      for (index = 0; index < ranges.length; index += 1) {
        batch = container.ownerDocument.createElement("div");
        batch.className = "sentence-clip-virtual-batch";
        batch.dataset.virtualStart = String(ranges[index].start);
        batch.dataset.virtualEnd = String(ranges[index].end);
        batch.dataset.virtualMounted = "false";
        batch.style.height = String(estimatedHeight(batch)) + "px";
        container.appendChild(batch);
        batches.push(batch);
      }
      if (batches.length) {
        mountBatch(batches[0]);
        observer = new IntersectionObserver(handleIntersections, {
          root: container,
          rootMargin: DEFAULT_ROOT_MARGIN,
          threshold: 0
        });
        for (index = 0; index < batches.length; index += 1) {
          observer.observe(batches[index]);
        }
        if (typeof ResizeObserver === "function") {
          resizeObserver = new ResizeObserver(refreshEstimates);
          resizeObserver.observe(container);
        }
      }
      container.scrollTop = Math.max(0, Math.min(previousScrollTop, container.scrollHeight - container.clientHeight));
      updateStats();
    }

    function destroy() {
      disconnectObservers();
      clearMountedBatches();
      items = [];
      batches = [];
      container.textContent = "";
      updateStats();
    }

    return {
      destroy: destroy,
      refreshEstimates: refreshEstimates,
      render: render
    };
  }

  return {
    DEFAULT_BATCH_SIZE: DEFAULT_BATCH_SIZE,
    create: create,
    createBatchRanges: createBatchRanges
  };
});
