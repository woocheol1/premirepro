(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TFAgentZoomTemplateUi = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  function create(options) {
    var doc = options.document;
    var view = options.window;
    var model = options.model;
    var templateView = options.view;
    var storage = options.storage;
    var key = options.storageKey;
    var workspace = doc.querySelector(".zoom-in-workspace");
    var button = doc.getElementById("zoomTemplateModeButton");
    var browser = doc.getElementById("zoomTemplateBrowser");
    var categoryCount = doc.getElementById("zoomTemplateCategoryCount");
    var categoryName = doc.getElementById("zoomTemplateCategoryNameInput");
    var addCategoryButton = doc.getElementById("addZoomTemplateCategoryButton");
    var categoryList = doc.getElementById("zoomTemplateCategoryList");
    var renameCategoryButton = doc.getElementById("renameZoomTemplateCategoryButton");
    var deleteCategoryButton = doc.getElementById("deleteZoomTemplateCategoryButton");
    var catalogTitle = doc.getElementById("zoomTemplateCatalogTitle");
    var catalogHint = doc.getElementById("zoomTemplateCatalogHint");
    var templateCount = doc.getElementById("zoomTemplateCount");
    var templateList = doc.getElementById("zoomTemplateList");
    var saveTitle = doc.getElementById("zoomTemplateSaveTitle");
    var cancelEditButton = doc.getElementById("cancelZoomTemplateEditButton");
    var categorySelect = doc.getElementById("zoomTemplateCategorySelect");
    var templateName = doc.getElementById("zoomTemplateNameInput");
    var saveButton = doc.getElementById("saveZoomTemplateButton");
    var deleteSelectedButton = doc.getElementById("deleteSelectedZoomTemplateButton");
    var library = model.parseLibrary(storage.getItem(key) || "");
    var categoryId = library.categories.length ? library.categories[0].id : "";
    var selectedId = "";
    var editingId = "";
    var active = false;

    function persist() {
      storage.setItem(key, JSON.stringify(library));
    }

    function clear(node) {
      while (node.firstChild) {
        node.removeChild(node.firstChild);
      }
    }

    function categoryById(id) {
      var i;
      for (i = 0; i < library.categories.length; i += 1) {
        if (library.categories[i].id === id) {
          return library.categories[i];
        }
      }
      return null;
    }

    function templateById(id) {
      var i;
      for (i = 0; i < library.templates.length; i += 1) {
        if (library.templates[i].id === id) {
          return library.templates[i];
        }
      }
      return null;
    }

    function renderCategories() {
      var empty;
      var category;
      var item;
      var option;
      var i;
      clear(categoryList);
      clear(categorySelect);
      categoryCount.textContent = String(library.categories.length);
      if (!categoryById(categoryId)) {
        categoryId = library.categories.length ? library.categories[0].id : "";
      }
      if (!library.categories.length) {
        empty = doc.createElement("span");
        empty.textContent = "카테고리가 없습니다";
        categoryList.appendChild(empty);
        option = doc.createElement("option");
        option.value = "";
        option.textContent = "카테고리를 먼저 추가하세요";
        categorySelect.appendChild(option);
      }
      for (i = 0; i < library.categories.length; i += 1) {
        category = library.categories[i];
        item = doc.createElement("button");
        item.type = "button";
        item.className = "zoom-template-category-button" + (category.id === categoryId ? " active" : "");
        item.setAttribute("data-zoom-template-category", category.id);
        item.textContent = category.name;
        categoryList.appendChild(item);
        option = doc.createElement("option");
        option.value = category.id;
        option.textContent = category.name;
        categorySelect.appendChild(option);
      }
      categorySelect.value = categoryId;
      renameCategoryButton.disabled = !categoryId;
      deleteCategoryButton.disabled = !categoryId;
      saveButton.disabled = !categoryId;
    }

    function renderTemplates() {
      var category = categoryById(categoryId);
      var templates = model.templatesForCategory(library, categoryId);
      var selectedTemplate = templateById(selectedId);
      var i;
      clear(templateList);
      if (selectedTemplate && selectedTemplate.categoryId !== categoryId) {
        selectedId = "";
      }
      catalogTitle.textContent = category ? category.name : "템플릿";
      catalogHint.textContent = category ? "템플릿을 불러오거나 바로 적용할 수 있습니다." : "왼쪽에서 카테고리를 추가하세요.";
      templateCount.textContent = templates.length + "개";
      if (!templates.length) {
        templateList.appendChild(templateView.createEmpty(doc));
      }
      for (i = 0; i < templates.length; i += 1) {
        templateList.appendChild(templateView.createCard(doc, templates[i], selectedId));
      }
      saveTitle.textContent = editingId ? "템플릿 변경" : "현재 화면 값 저장";
      saveButton.textContent = editingId ? "변경 저장" : "현재 화면 값 저장";
      cancelEditButton.hidden = !editingId;
      deleteSelectedButton.disabled = !templateById(selectedId);
    }

    function render() {
      workspace.classList.toggle("template-drawer-open", active);
      browser.hidden = !active;
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.setAttribute("aria-expanded", active ? "true" : "false");
      renderCategories();
      renderTemplates();
    }

    function setActive(next) {
      active = !!next;
      render();
    }

    function addCategory() {
      var name = String(categoryName.value || "").replace(/^\s+|\s+$/g, "");
      var id;
      if (!name) {
        options.onStatus("카테고리 이름을 입력하세요.", true);
        return;
      }
      id = "category-" + Date.now() + "-" + library.categories.length;
      library = model.addCategory(library, { id: id, name: name });
      categoryId = id;
      categoryName.value = "";
      persist();
      render();
    }

    function saveTemplate() {
      var name = String(templateName.value || "").replace(/^\s+|\s+$/g, "");
      var snapshot;
      if (!categorySelect.value || !name) {
        options.onStatus("카테고리와 템플릿 이름을 입력하세요.", true);
        return;
      }
      snapshot = options.getSnapshot();
      snapshot.id = editingId || ("template-" + Date.now() + "-" + library.templates.length);
      snapshot.categoryId = categorySelect.value;
      snapshot.name = name;
      library = model.saveTemplate(library, snapshot);
      categoryId = snapshot.categoryId;
      selectedId = snapshot.id;
      editingId = "";
      templateName.value = "";
      persist();
      render();
      options.onStatus("현재 화면의 크기와 위치를 템플릿으로 저장했습니다.", false);
    }

    button.addEventListener("click", function () { setActive(!active); });
    addCategoryButton.addEventListener("click", addCategory);
    categoryName.addEventListener("keydown", function (event) { if (event.key === "Enter") { addCategory(); } });
    categoryList.addEventListener("click", function (event) {
      var target = event.target.closest("[data-zoom-template-category]");
      if (target) { categoryId = target.getAttribute("data-zoom-template-category"); editingId = ""; templateName.value = ""; render(); }
    });
    renameCategoryButton.addEventListener("click", function () {
      var category = categoryById(categoryId);
      var name = category ? view.prompt("카테고리 이름", category.name) : "";
      if (name) { library = model.renameCategory(library, categoryId, name); persist(); render(); }
    });
    deleteCategoryButton.addEventListener("click", function () {
      if (categoryId && view.confirm("이 카테고리와 포함된 템플릿을 삭제할까요?")) {
        library = model.removeCategory(library, categoryId); categoryId = ""; editingId = ""; persist(); render();
      }
    });
    templateList.addEventListener("click", function (event) {
      var card = event.target.closest("[data-zoom-template-id]");
      var action = event.target.closest("[data-zoom-template-action]");
      var template = card ? templateById(card.getAttribute("data-zoom-template-id")) : null;
      if (!template) { return; }
      selectedId = template.id;
      if (!action) { render(); return; }
      if (action.getAttribute("data-zoom-template-action") === "edit") {
        editingId = template.id; categorySelect.value = template.categoryId; templateName.value = template.name; renderTemplates();
      } else {
        setActive(false); options.onLoad(template, action.getAttribute("data-zoom-template-action") === "apply");
      }
    });
    categorySelect.addEventListener("change", function () { categoryId = categorySelect.value; render(); });
    saveButton.addEventListener("click", saveTemplate);
    deleteSelectedButton.addEventListener("click", function () {
      if (selectedId && view.confirm("선택한 템플릿을 삭제할까요?")) {
        library = model.removeTemplate(library, selectedId);
        selectedId = "";
        editingId = "";
        templateName.value = "";
        persist();
        render();
      }
    });
    cancelEditButton.addEventListener("click", function () { editingId = ""; templateName.value = ""; render(); });
    render();
    return { render: render, setActive: setActive };
  }

  return { create: create };
});
