(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  if (root) { root.TFAgentSilenceReviewWorkspace = api; }
}(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  function create(options) {
    var review = options.reviewBlock;
    var dock = options.commandDock;
    var button = options.openButton;
    var doc = options.document || review.ownerDocument;
    var dialog = doc.createElement("section");
    var heading = doc.createElement("header");
    var title = doc.createElement("strong");
    var closeButton = doc.createElement("button");
    var positions = [];
    var background = [];
    var previousFocus;
    dialog.id = "silenceReviewFullscreen";
    dialog.className = "silence-review-fullscreen";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "silenceReviewFullscreenTitle");
    dialog.hidden = true;
    heading.className = "silence-review-fullscreen-heading";
    title.id = "silenceReviewFullscreenTitle";
    title.textContent = "무음 구간 전체화면 검토";
    closeButton.id = "closeSilenceReviewFullscreenButton";
    closeButton.type = "button";
    closeButton.className = "tf-button tf-button-secondary";
    closeButton.textContent = "전체화면 닫기";
    heading.appendChild(title);
    heading.appendChild(closeButton);
    dialog.appendChild(heading);
    doc.body.appendChild(dialog);
    button.setAttribute("aria-controls", dialog.id);
    button.setAttribute("aria-expanded", "false");

    function isOpen() { return positions.length > 0; }

    function open() {
      if (isOpen() || button.disabled) { return; }
      previousFocus = doc.activeElement;
      var list = review.querySelector(".range-list");
      var scrollTop = list ? list.scrollTop : 0;
      positions = [review, dock].map(function (element) {
        var marker = doc.createComment("silence review original position");
        element.parentNode.insertBefore(marker, element);
        dialog.appendChild(element);
        return { element: element, marker: marker };
      });
      background = Array.prototype.filter.call(doc.body.children, function (element) {
        return element !== dialog && !/^(SCRIPT|STYLE|LINK)$/.test(element.tagName);
      }).map(function (element) {
        var saved = { element: element, ariaHidden: element.getAttribute("aria-hidden"), inert: element.getAttribute("inert") };
        element.setAttribute("aria-hidden", "true");
        element.setAttribute("inert", "");
        return saved;
      });
      dialog.hidden = false;
      doc.body.classList.add("silence-review-fullscreen-open");
      button.setAttribute("aria-expanded", "true");
      closeButton.focus({ preventScroll: true });
      if (list) { list.scrollTop = scrollTop; }
    }

    function close(restoreFocus) {
      if (!isOpen()) { return; }
      var list = review.querySelector(".range-list");
      var scrollTop = list ? list.scrollTop : 0;
      positions.forEach(function (saved) { saved.marker.parentNode.replaceChild(saved.element, saved.marker); });
      positions = [];
      background.forEach(function (saved) {
        ["aria-hidden", "inert"].forEach(function (name) {
          var value = name === "inert" ? saved.inert : saved.ariaHidden;
          if (value === null) { saved.element.removeAttribute(name); }
          else { saved.element.setAttribute(name, value); }
        });
      });
      background = [];
      dialog.hidden = true;
      doc.body.classList.remove("silence-review-fullscreen-open");
      button.setAttribute("aria-expanded", "false");
      if (restoreFocus !== false) {
        var target = previousFocus && doc.documentElement.contains(previousFocus) ? previousFocus : button;
        target.focus({ preventScroll: true });
      }
      if (list) { list.scrollTop = scrollTop; }
    }

    function handleKeydown(event) {
      if (!isOpen() || event.isComposing || event.defaultPrevented) { return; }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if (event.key === "Tab") {
        var controls = Array.prototype.filter.call(dialog.querySelectorAll('button, input, select, textarea, a[href], [tabindex], [contenteditable="true"]'), function (element) {
          return !element.disabled && element.tabIndex >= 0 && element.getClientRects().length > 0;
        });
        var first = controls[0];
        var last = controls[controls.length - 1];
        if (!dialog.contains(doc.activeElement) || (event.shiftKey && doc.activeElement === first) || (!event.shiftKey && doc.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    }

    function handleFocus(event) {
      if (isOpen() && !dialog.contains(event.target)) { closeButton.focus({ preventScroll: true }); }
    }
    function handleLicenseRequired() { close(false); }
    function handleCloseClick() { close(); }
    closeButton.addEventListener("click", handleCloseClick);
    doc.addEventListener("keydown", handleKeydown);
    doc.addEventListener("focusin", handleFocus);
    doc.defaultView.addEventListener("tf-agent:license-required", handleLicenseRequired);
    return {
      open: open,
      close: close,
      isOpen: isOpen,
      destroy: function () {
        close(false);
        closeButton.removeEventListener("click", handleCloseClick);
        doc.removeEventListener("keydown", handleKeydown);
        doc.removeEventListener("focusin", handleFocus);
        doc.defaultView.removeEventListener("tf-agent:license-required", handleLicenseRequired);
        dialog.parentNode.removeChild(dialog);
      }
    };
  }

  return { create: create };
}));
