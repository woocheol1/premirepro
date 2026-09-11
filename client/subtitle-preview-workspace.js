(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  if (root) { root.TFAgentSubtitlePreviewWorkspace = api; }
}(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  function create(options) {
    var panel = options.panel;
    var preview = options.preview;
    var dialog = options.dialog;
    var button = options.button;
    var documentRef = panel.ownerDocument;
    var placeholder = null;
    var background = [];

    function updateButton(expanded) {
      button.setAttribute("aria-expanded", expanded ? "true" : "false");
      button.querySelector("[data-fullview-open]").hidden = expanded;
      button.querySelector("[data-fullview-close]").hidden = !expanded;
    }

    function open() {
      var scrollTop;
      if (placeholder || button.disabled) { return; }
      options.beforeMove();
      scrollTop = preview.scrollTop;
      placeholder = documentRef.createComment("subtitle preview position");
      panel.parentNode.insertBefore(placeholder, panel);
      dialog.appendChild(panel);
      panel.removeAttribute("role");
      panel.removeAttribute("aria-labelledby");
      dialog.hidden = false;
      documentRef.body.classList.add("subtitle-preview-expanded");
      background = Array.prototype.filter.call(documentRef.body.children, function (element) {
        return element !== dialog && !/^(SCRIPT|STYLE|LINK)$/.test(element.tagName);
      }).map(function (element) {
        var saved = { element: element, ariaHidden: element.getAttribute("aria-hidden"), inert: element.hasAttribute("inert") };
        element.setAttribute("aria-hidden", "true");
        element.setAttribute("inert", "");
        return saved;
      });
      updateButton(true);
      button.focus({ preventScroll: true });
      preview.scrollTop = scrollTop;
    }

    function close(restoreFocus) {
      var scrollTop;
      if (!placeholder) { return; }
      options.beforeMove();
      scrollTop = preview.scrollTop;
      placeholder.parentNode.replaceChild(panel, placeholder);
      placeholder = null;
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", "subtitlePreviewTab");
      dialog.hidden = true;
      documentRef.body.classList.remove("subtitle-preview-expanded");
      background.forEach(function (saved) {
        if (saved.ariaHidden === null) { saved.element.removeAttribute("aria-hidden"); }
        else { saved.element.setAttribute("aria-hidden", saved.ariaHidden); }
        if (!saved.inert) { saved.element.removeAttribute("inert"); }
      });
      background = [];
      updateButton(false);
      if (restoreFocus !== false) { button.focus({ preventScroll: true }); }
      preview.scrollTop = scrollTop;
    }

    function handleKeydown(event) {
      var controls;
      var first;
      var last;
      if (event.isComposing || event.defaultPrevented) { return; }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if (event.key === "Tab") {
        controls = Array.prototype.filter.call(dialog.querySelectorAll('button, input, select, textarea, a[href], [tabindex], [contenteditable="true"]'), function (element) {
          return !element.disabled && element.tabIndex >= 0 && element.getClientRects().length > 0;
        });
        first = controls[0];
        last = controls[controls.length - 1];
        if (!dialog.contains(documentRef.activeElement)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        } else if (event.shiftKey && documentRef.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && documentRef.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    button.addEventListener("click", function () { if (placeholder) { close(); } else { open(); } });
    dialog.addEventListener("keydown", handleKeydown);
    documentRef.addEventListener("keydown", function (event) {
      if (placeholder && !dialog.contains(event.target)) { handleKeydown(event); }
    });
    documentRef.defaultView.addEventListener("tf-agent:license-required", function () { close(false); });
    return { open: open, close: close };
  }

  return { create: create };
}));
