(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TFAgentZoomTemplateView = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  function createCard(doc, template, selectedId) {
    var card = doc.createElement("article");
    var copy = doc.createElement("div");
    var name = doc.createElement("strong");
    var meta = doc.createElement("span");
    var actions = doc.createElement("div");
    var labels = ["불러오기", "적용", "수정"];
    var values = ["load", "apply", "edit"];
    var action;
    var i;
    card.className = "zoom-template-card" + (template.id === selectedId ? " selected" : "");
    card.setAttribute("data-zoom-template-id", template.id);
    copy.className = "zoom-template-card-copy";
    name.textContent = template.name;
    meta.textContent = (template.mode === "out" ? "줌 아웃" : "줌 인") + " · " + Math.round(template.maxScale) + "% · X " +
      Math.round((template.selection.x + template.selection.width / 2) * 100) + " · Y " +
      Math.round((template.selection.y + template.selection.height / 2) * 100);
    copy.appendChild(name);
    copy.appendChild(meta);
    actions.className = "zoom-template-card-actions";
    for (i = 0; i < values.length; i += 1) {
      action = doc.createElement("button");
      action.type = "button";
      action.setAttribute("data-zoom-template-action", values[i]);
      action.textContent = labels[i];
      actions.appendChild(action);
    }
    card.appendChild(copy);
    card.appendChild(actions);
    return card;
  }

  function createEmpty(doc) {
    var empty = doc.createElement("div");
    var title = doc.createElement("strong");
    var copy = doc.createElement("span");
    empty.className = "zoom-template-empty";
    title.textContent = "저장된 템플릿이 없습니다";
    copy.textContent = "현재 프레임의 영역과 위치를 아래에서 저장하세요.";
    empty.appendChild(title);
    empty.appendChild(copy);
    return empty;
  }

  return { createCard: createCard, createEmpty: createEmpty };
});
