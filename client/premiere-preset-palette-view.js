(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  if (root) { root.TFAgentPremierePresetPaletteView = api; }
}(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function create(options) {
    var document = options.document;
    var state = options.state;
    var els = options.els;
    var model = options.model;
    var store = options.store;

    function render() {
      var visible;
      var index;
      state.filtered = state.activeTab === "search" && state.queryDirty
        ? []
        : model.visibleItems(state.items, {
            tab: state.activeTab,
            query: state.committedQuery,
            favorites: store.favorites(),
            exclusions: store.exclusions()
          });
      visible = state.filtered.slice(0, options.displayLimit);
      if (state.selectedIndex >= visible.length) {
        state.selectedIndex = Math.max(0, visible.length - 1);
      }
      els.search.removeAttribute("aria-activedescendant");
      els.list.textContent = "";
      els.list.setAttribute("aria-busy", state.busy ? "true" : "false");
      for (index = 0; index < els.tabs.length; index += 1) {
        els.tabs[index].setAttribute(
          "aria-selected",
          els.tabs[index].getAttribute("data-palette-tab") === state.activeTab ? "true" : "false"
        );
      }
      for (index = 0; index < visible.length; index += 1) {
        appendRow(visible[index], index);
      }
      els.empty.textContent = emptyMessage();
      els.empty.hidden = state.busy || visible.length > 0;
      if (!state.busy) { options.setStatus(catalogStatus(visible.length), ""); }
    }

    function appendRow(item, index) {
      var row = element("div", "preset-row", "");
      var copy = element("span", "preset-row__copy", "");
      var badges = element("span", "preset-row__badges", "");
      var actions = element("span", "preset-row__actions", "");
      var favorite;
      var excluded = store.exclusions()[item.identityKey];
      var isFavorite = store.favorites()[item.identityKey];
      row.tabIndex = -1;
      row.id = "presetPaletteOption" + index;
      row.className += index === state.selectedIndex ? " is-selected" : "";
      row.className += item.applySupported === false ? " is-unsupported" : "";
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", index === state.selectedIndex ? "true" : "false");
      row.setAttribute("aria-disabled", item.applySupported === false ? "true" : "false");
      row.setAttribute("data-preset-index", String(index));
      if (item.applySupported === false) {
        row.title = "중복 효과라 안전하게 식별할 수 없어 적용은 지원하지 않습니다.";
      }
      copy.appendChild(element("strong", "preset-row__name", item.name));
      copy.appendChild(element("span", "preset-row__path", model.categoryLabel(item)));
      badges.appendChild(element("span", "preset-row__badge", item.mediaType === "audio" ? "AUDIO" : "VIDEO"));
      badges.appendChild(element("span", "preset-row__badge is-effect", "EFFECT"));
      if (state.activeTab === "excluded" || excluded) {
        actions.appendChild(actionButton("복원", "제외 목록에서 복원", "is-restore", "data-restore-index", index));
      } else {
        favorite = actionButton(
          isFavorite ? "즐겨찾기 해제" : "즐겨찾기",
          isFavorite ? "즐겨찾기 해제" : "즐겨찾기 추가",
          isFavorite ? "is-favorite" : "",
          "data-favorite-index",
          index
        );
        actions.appendChild(favorite);
        actions.appendChild(actionButton("제외", "검색 결과에서 제외", "is-exclude", "data-exclude-index", index));
      }
      row.appendChild(copy);
      row.appendChild(badges);
      row.appendChild(actions);
      els.list.appendChild(row);
      if (index === state.selectedIndex) {
        els.search.setAttribute("aria-activedescendant", row.id);
      }
    }

    function element(tag, className, text) {
      var value = document.createElement(tag);
      value.className = className;
      value.textContent = text;
      return value;
    }

    function actionButton(text, label, className, attribute, index) {
      var button = element("button", "preset-row__action " + className, text);
      button.type = "button";
      button.setAttribute(attribute, String(index));
      button.setAttribute("aria-label", label);
      button.title = label;
      return button;
    }

    function emptyMessage() {
      if (state.activeTab === "favorites") { return "즐겨찾기가 없습니다."; }
      if (state.activeTab === "excluded") { return "제외한 항목이 없습니다."; }
      if (state.queryDirty) {
        return "검색 버튼 또는 Enter를 눌러 결과를 표시합니다.";
      }
      return state.committedQuery
        ? "검색어와 일치하는 Premiere 기본 효과가 없습니다."
        : "검색어를 입력한 뒤 검색 버튼 또는 Enter를 누르세요.";
    }

    function catalogStatus(visibleCount) {
      var builtInCount = state.items.length;
      var message;
      if (state.activeTab === "search" && (state.queryDirty || !state.committedQuery)) {
        message = state.queryDirty
          ? "검색 실행 대기 중 · 검색 버튼 또는 Enter"
          : "Premiere 기본 효과 " + builtInCount + "개 검색 준비됨";
      } else {
        message = state.filtered.length + "개 일치";
        if (state.filtered.length > visibleCount) {
          message += " · " + visibleCount + "개 표시";
        }
      }
      if (state.sourceErrors.length) {
        message += " · " + state.sourceErrors.join(" / ");
      }
      return message;
    }

    return { render: render };
  }

  return { create: create };
}));
