/*
  TF Typo Motion MOGRT Generator
  Run in After Effects: File > Scripts > Run Script File...

  The script creates Essential Graphics-ready typography comps that can be
  exported as .mogrt files for Premiere Pro and TF agent library reuse.
*/
(function tfTypoMotionGenerator() {
  var PACK_FOLDER_NAME = "TF Typo Motion Pack";
  var COMP_PREFIX = "TF_Typo_";
  var WIDTH = 1920;
  var HEIGHT = 1080;
  var FPS = 30;
  var DURATION = 5;

  var SAMPLE_MAIN_TEXT = [
    "핵심 포인트",
    "지금 바로 확인하세요",
    "중요한 장면",
    "안녕하세요",
    "샘플 텍스트입니다"
  ];

  var SAMPLE_SUB_TEXT = [
    "TF agent typo motion",
    "Premiere editable MOGRT",
    "Essential Graphics ready",
    "빠르게 바꾸는 디자인",
    "텍스트와 색상을 수정하세요"
  ];

  var PALETTES = [
    { main: [1.00, 0.94, 0.82], accent: [1.00, 0.52, 0.12], bg: [0.08, 0.09, 0.10] },
    { main: [0.92, 0.97, 1.00], accent: [0.18, 0.72, 0.86], bg: [0.03, 0.10, 0.13] },
    { main: [1.00, 1.00, 1.00], accent: [0.42, 0.82, 0.55], bg: [0.08, 0.11, 0.08] },
    { main: [1.00, 0.90, 0.92], accent: [0.95, 0.20, 0.32], bg: [0.14, 0.05, 0.07] },
    { main: [0.95, 0.95, 0.90], accent: [0.65, 0.48, 1.00], bg: [0.09, 0.07, 0.14] }
  ];

  var PRESETS = [
    { id: "KeywordPop", label: "Keyword Pop", category: "keyword", main: "핵심 포인트", sub: "짧고 강하게", x: 960, y: 520, box: true, style: "pop" },
    { id: "ShortsPunch", label: "Shorts Punch", category: "shorts", main: "지금 바로 확인하세요", sub: "short-form emphasis", x: 960, y: 760, box: true, style: "punch" },
    { id: "LowerThird", label: "Lower Third", category: "name", main: "홍길동", sub: "Creator / Director", x: 520, y: 820, box: true, style: "lower" },
    { id: "BigWordHit", label: "Big Word Hit", category: "impact", main: "중요한 장면", sub: "impact word", x: 960, y: 520, box: false, style: "hit" },
    { id: "Typewriter", label: "Typewriter", category: "caption", main: "안녕하세요", sub: "typing motion", x: 960, y: 600, box: true, style: "type" },
    { id: "MaskReveal", label: "Mask Reveal", category: "title", main: "샘플 텍스트입니다", sub: "mask reveal", x: 960, y: 500, box: false, style: "reveal" },
    { id: "LineSwipe", label: "Line Swipe", category: "title", main: "라인 스와이프", sub: "clean title motion", x: 960, y: 470, box: false, style: "line" },
    { id: "NumberPrice", label: "Number Price", category: "number", main: "₩ 129,000", sub: "오늘만 특가", x: 960, y: 520, box: true, style: "number" },
    { id: "WarningBanner", label: "Warning Banner", category: "warning", main: "주의", sub: "꼭 확인하세요", x: 960, y: 790, box: true, style: "warning" },
    { id: "LetterBounce", label: "Letter Bounce", category: "fun", main: "BOUNCE", sub: "letter energy", x: 960, y: 520, box: false, style: "bounce" },
    { id: "GlitchShake", label: "Glitch Shake", category: "impact", main: "긴급", sub: "glitch accent", x: 960, y: 500, box: true, style: "glitch" },
    { id: "SpeechBubble", label: "Speech Bubble", category: "speech", main: "이게 핵심입니다", sub: "comment highlight", x: 960, y: 680, box: true, style: "bubble" }
  ];

  function randomInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function choice(items) {
    return items[randomInt(0, items.length - 1)];
  }

  function padNumber(number, width) {
    var text = String(number);
    while (text.length < width) {
      text = "0" + text;
    }
    return text;
  }

  function cleanName(name) {
    return String(name || "")
      .replace(/[\\\/:\*\?"<>\|]/g, "_")
      .replace(/\s+/g, "_")
      .replace(/_+/g, "_");
  }

  function projectItemExists(itemName) {
    var item;
    var i;
    if (!app.project) {
      return false;
    }
    for (i = 1; i <= app.project.numItems; i += 1) {
      try {
        item = app.project.item(i);
        if (item && item.name === itemName) {
          return true;
        }
      } catch (_) {
      }
    }
    return false;
  }

  function uniqueName(baseName) {
    var name = cleanName(baseName);
    var candidate = name;
    var index = 2;
    while (projectItemExists(candidate)) {
      candidate = name + "_" + padNumber(index, 2);
      index += 1;
    }
    return candidate;
  }

  function ensureProject() {
    if (!app.project) {
      app.newProject();
    }
  }

  function isProjectFolderItem(item) {
    try {
      if (!item) {
        return false;
      }
      if (item.typeName === "Folder" || item.typeName === "FolderItem") {
        return true;
      }
      return !!(item.items && typeof item.numItems !== "undefined" && !item.layers);
    } catch (_) {
      return false;
    }
  }

  function findOrCreateFolder(folderName) {
    var item;
    var i;
    for (i = 1; i <= app.project.numItems; i += 1) {
      try {
        item = app.project.item(i);
        if (isProjectFolderItem(item) && item.name === folderName) {
          return item;
        }
      } catch (_) {
      }
    }
    return app.project.items.addFolder(folderName);
  }

  function addSlider(layer, name, value) {
    var fx = layer.property("ADBE Effect Parade").addProperty("ADBE Slider Control");
    fx.name = name;
    fx.property("ADBE Slider Control-0001").setValue(value);
    return fx.property("ADBE Slider Control-0001");
  }

  function addColor(layer, name, value) {
    var fx = layer.property("ADBE Effect Parade").addProperty("ADBE Color Control");
    fx.name = name;
    fx.property("ADBE Color Control-0001").setValue(value);
    return fx.property("ADBE Color Control-0001");
  }

  function addCheckbox(layer, name, value) {
    var fx = layer.property("ADBE Effect Parade").addProperty("ADBE Checkbox Control");
    fx.name = name;
    fx.property("ADBE Checkbox Control-0001").setValue(value ? 1 : 0);
    return fx.property("ADBE Checkbox Control-0001");
  }

  function addPoint(layer, name, value) {
    var fx = layer.property("ADBE Effect Parade").addProperty("ADBE Point Control");
    fx.name = name;
    fx.property("ADBE Point Control-0001").setValue(value);
    return fx.property("ADBE Point Control-0001");
  }

  function setTextDocument(layer, text, fontSize, color, alignCode) {
    var doc = layer.property("Source Text").value;
    doc.text = text;
    doc.fontSize = fontSize;
    doc.fillColor = color;
    doc.justification = alignCode === 0 ? ParagraphJustification.LEFT_JUSTIFY : (alignCode === 2 ? ParagraphJustification.RIGHT_JUSTIFY : ParagraphJustification.CENTER_JUSTIFY);
    layer.property("Source Text").setValue(doc);
  }

  function addFillExpression(layer, controlName) {
    var fill = layer.property("ADBE Effect Parade").addProperty("ADBE Fill");
    fill.name = controlName + " Fill";
    fill.property("ADBE Fill-0002").expression = 'thisComp.layer("CONTROLS").effect("' + controlName + '")("Color")';
    return fill;
  }

  function safeAddToMogrt(property, comp, label) {
    try {
      if (property && property.canAddToMotionGraphicsTemplate && property.canAddToMotionGraphicsTemplate(comp)) {
        property.addToMotionGraphicsTemplateAs(comp, label);
        return true;
      }
      if (property && property.addToMotionGraphicsTemplateAs) {
        property.addToMotionGraphicsTemplateAs(comp, label);
        return true;
      }
    } catch (error) {
      $.writeln("Could not add Essential Graphics control '" + label + "': " + error.toString());
    }
    return false;
  }

  function exposeEssentialGraphics(comp, controls, mainText, subText) {
    safeAddToMogrt(mainText.property("Source Text"), comp, "Main Text");
    safeAddToMogrt(subText.property("Source Text"), comp, "Sub Text");
    safeAddToMogrt(controls.effect("Main Color")("Color"), comp, "Main Color");
    safeAddToMogrt(controls.effect("Accent Color")("Color"), comp, "Accent Color");
    safeAddToMogrt(controls.effect("Background Color")("Color"), comp, "Background Color");
    safeAddToMogrt(controls.effect("Background Opacity")("Slider"), comp, "Background Opacity");
    safeAddToMogrt(controls.effect("Font Size")("Slider"), comp, "Font Size");
    safeAddToMogrt(controls.effect("Position Offset")("Point"), comp, "Position Offset");
    safeAddToMogrt(controls.effect("Animation Strength")("Slider"), comp, "Animation Strength");
    safeAddToMogrt(controls.effect("Box On/Off")("Checkbox"), comp, "Box On/Off");
    safeAddToMogrt(controls.effect("Alignment")("Slider"), comp, "Alignment");
    safeAddToMogrt(controls.effect("In/Out Speed")("Slider"), comp, "In/Out Speed");
  }

  function addBackgroundShape(comp, controls, preset) {
    var shape = comp.layers.addShape();
    var contents = shape.property("ADBE Root Vectors Group");
    var rectGroup = contents.addProperty("ADBE Vector Group");
    var rectContents = rectGroup.property("ADBE Vectors Group");
    var rect = rectContents.addProperty("ADBE Vector Shape - Rect");
    var fill = rectContents.addProperty("ADBE Vector Graphic - Fill");
    shape.name = "AUTO_BACKGROUND";
    rect.property("ADBE Vector Rect Size").expression =
      'var t=thisComp.layer("MAIN_TEXT");\n' +
      'var r=t.sourceRectAtTime(time,false);\n' +
      'var padX=90;\n' +
      '[Math.max(260,r.width+padX), Math.max(90,r.height+60)];';
    rect.property("ADBE Vector Rect Roundness").setValue(preset.style === "bubble" ? 44 : 18);
    fill.property("ADBE Vector Fill Color").expression = 'thisComp.layer("CONTROLS").effect("Background Color")("Color")';
    shape.property("Transform").property("Position").expression =
      'var c=thisComp.layer("CONTROLS");\n' +
      'var p=thisComp.layer("MAIN_TEXT").transform.position;\n' +
      'p + c.effect("Position Offset")("Point");';
    shape.property("Transform").property("Opacity").expression =
      'var c=thisComp.layer("CONTROLS");\n' +
      'c.effect("Box On/Off")("Checkbox") == 1 ? c.effect("Background Opacity")("Slider") : 0;';
    shape.moveToEnd();
    return shape;
  }

  function applyMotion(mainText, subText, accentLine, preset) {
    var strength = 'thisComp.layer("CONTROLS").effect("Animation Strength")("Slider")';
    var speed = 'Math.max(0.2,thisComp.layer("CONTROLS").effect("In/Out Speed")("Slider")/100)';
    var baseIn = 'ease(time,0,0.55*' + speed + ',0,1)';
    var baseOut = 'ease(time,thisComp.duration-0.55*' + speed + ',thisComp.duration,1,0)';
    var gate = 'Math.min(' + baseIn + ',' + baseOut + ')';
    if (preset.style === "type") {
      mainText.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator");
      mainText.property("Source Text").expression =
        'var s=value.text;\n' +
        'var n=Math.floor(linear(time,0,1.4,0,s.length));\n' +
        's.substr(0,Math.max(0,n));';
      mainText.property("Transform").property("Opacity").expression = '100';
    } else if (preset.style === "glitch") {
      mainText.property("Transform").property("Position").expression =
        'var p=value + thisComp.layer("CONTROLS").effect("Position Offset")("Point");\n' +
        'var g=' + gate + ';\n' +
        'var amp=' + strength + '*0.16;\n' +
        'p + [wiggle(18,amp)[0]-p[0], wiggle(22,amp)[1]-p[1]]*g;';
      mainText.property("Transform").property("Opacity").expression = '100*' + gate + ';';
    } else if (preset.style === "lower") {
      mainText.property("Transform").property("Position").expression =
        'var c=thisComp.layer("CONTROLS");\n' +
        'value + c.effect("Position Offset")("Point") + [ease(time,0,0.55*' + speed + ',-260,0),0];';
      subText.property("Transform").property("Position").expression =
        'var c=thisComp.layer("CONTROLS");\n' +
        'value + c.effect("Position Offset")("Point") + [ease(time,0.12,0.62*' + speed + ',-220,0),0];';
      mainText.property("Transform").property("Opacity").expression = '100*' + gate + ';';
    } else if (preset.style === "line") {
      mainText.property("Transform").property("Position").expression =
        'var c=thisComp.layer("CONTROLS"); value + c.effect("Position Offset")("Point") + [0,ease(time,0,0.5*' + speed + ',34,0)];';
      accentLine.property("Transform").property("Scale").expression =
        '[ease(time,0,0.75*' + speed + ',0,100),100];';
      mainText.property("Transform").property("Opacity").expression = '100*' + gate + ';';
    } else {
      mainText.property("Transform").property("Scale").expression =
        'var s=thisComp.layer("CONTROLS").effect("Font Size")("Slider");\n' +
        'var pop=ease(time,0,0.45*' + speed + ',70,100+(' + strength + '*0.09));\n' +
        'var settle=ease(time,0.45*' + speed + ',0.8*' + speed + ',pop,100);\n' +
        '[settle,settle]*(s/96);';
      mainText.property("Transform").property("Position").expression =
        'var c=thisComp.layer("CONTROLS"); value + c.effect("Position Offset")("Point");';
      mainText.property("Transform").property("Opacity").expression = '100*' + gate + ';';
    }
    subText.property("Transform").property("Opacity").expression = '100*ease(time,0.18,0.75*' + speed + ',0,1)*' + baseOut + ';';
  }

  function createAccentLine(comp, controls, preset) {
    var shape = comp.layers.addShape();
    var contents = shape.property("ADBE Root Vectors Group");
    var group = contents.addProperty("ADBE Vector Group");
    var vectors = group.property("ADBE Vectors Group");
    var rect = vectors.addProperty("ADBE Vector Shape - Rect");
    var fill = vectors.addProperty("ADBE Vector Graphic - Fill");
    shape.name = "ACCENT_LINE";
    rect.property("ADBE Vector Rect Size").setValue([520, preset.style === "warning" ? 12 : 8]);
    rect.property("ADBE Vector Rect Roundness").setValue(8);
    fill.property("ADBE Vector Fill Color").expression = 'thisComp.layer("CONTROLS").effect("Accent Color")("Color")';
    shape.property("Transform").property("Position").setValue([preset.x, preset.y + 86]);
    shape.property("Transform").property("Opacity").expression =
      '100*Math.min(ease(time,0,0.6,0,1),ease(time,thisComp.duration-0.45,thisComp.duration,1,0));';
    return shape;
  }

  function createPresetComp(preset, options) {
    var palette = options.palette || choice(PALETTES);
    var name = uniqueName(COMP_PREFIX + preset.id + "_" + padNumber(options.index, 3));
    var comp = app.project.items.addComp(name, WIDTH, HEIGHT, 1, DURATION, FPS);
    var controls = comp.layers.addNull();
    var mainText = comp.layers.addText(options.mainText || preset.main || choice(SAMPLE_MAIN_TEXT));
    var subText = comp.layers.addText(options.subText || preset.sub || choice(SAMPLE_SUB_TEXT));
    var accentLine;
    var folder = options.folder;
    comp.parentFolder = folder;
    comp.motionGraphicsTemplateName = name;

    controls.name = "CONTROLS";
    controls.enabled = false;
    controls.shy = true;
    addColor(controls, "Main Color", palette.main);
    addColor(controls, "Accent Color", palette.accent);
    addColor(controls, "Background Color", palette.bg);
    addSlider(controls, "Background Opacity", preset.box ? randomInt(72, 92) : 0);
    addSlider(controls, "Font Size", options.fontSize || randomInt(78, 126));
    addPoint(controls, "Position Offset", [0, 0]);
    addSlider(controls, "Animation Strength", options.strength || randomInt(70, 135));
    addCheckbox(controls, "Box On/Off", preset.box);
    addSlider(controls, "Alignment", preset.style === "lower" ? 0 : 1);
    addSlider(controls, "In/Out Speed", options.speed || randomInt(82, 125));

    mainText.name = "MAIN_TEXT";
    subText.name = "SUB_TEXT";
    setTextDocument(mainText, mainText.property("Source Text").value.text, 96, palette.main, preset.style === "lower" ? 0 : 1);
    setTextDocument(subText, subText.property("Source Text").value.text, 34, palette.accent, preset.style === "lower" ? 0 : 1);
    mainText.property("Transform").property("Position").setValue([preset.x, preset.y]);
    subText.property("Transform").property("Position").setValue([preset.x, preset.y + 74]);
    addFillExpression(mainText, "Main Color");
    addFillExpression(subText, "Accent Color");
    accentLine = createAccentLine(comp, controls, preset);
    addBackgroundShape(comp, controls, preset);
    applyMotion(mainText, subText, accentLine, preset);

    try {
      comp.openInViewer();
      comp.time = 1;
    } catch (_) {}

    exposeEssentialGraphics(comp, controls, mainText, subText);
    return comp;
  }

  function maybeExportMogrt(comp, outputFolder) {
    var exported = false;
    if (!outputFolder) {
      return { attempted: false, exported: false, message: "No output folder selected." };
    }
    try {
      if (app.project && app.project.file === null) {
        var projectFile = File(outputFolder.fsName + "/TF_Typo_Motion_Working_Project.aep");
        app.project.save(projectFile);
      }
      if (comp.exportAsMotionGraphicsTemplate) {
        exported = comp.exportAsMotionGraphicsTemplate(false, outputFolder.fsName);
        return {
          attempted: true,
          exported: !!exported,
          message: exported ? "Exported " + comp.motionGraphicsTemplateName + ".mogrt" : "After Effects returned false while exporting " + comp.motionGraphicsTemplateName + "."
        };
      }
    } catch (error) {
      return { attempted: true, exported: false, message: error.toString() };
    }
    return { attempted: true, exported: false, message: "This After Effects version did not expose exportAsMotionGraphicsTemplate()." };
  }

  function formatError(error) {
    var details = error && error.toString ? error.toString() : String(error);
    if (error && error.line) {
      details += "\nLine: " + error.line;
    }
    if (error && error.fileName) {
      details += "\nFile: " + error.fileName;
    }
    return details;
  }

  function buildOptionsFromDialog() {
    var win = new Window("dialog", "TF Typo Motion MOGRT Generator");
    var modeGroup = win.add("panel", undefined, "Generation");
    var countGroup = win.add("group");
    var presetGroup = win.add("group");
    var randomCheck;
    var exportCheck;
    var countInput;
    var presetDropdown;
    var outputFolder = null;
    var folderText;
    var i;
    modeGroup.orientation = "column";
    modeGroup.alignChildren = "left";
    randomCheck = modeGroup.add("checkbox", undefined, "Random presets and options");
    randomCheck.value = true;
    exportCheck = modeGroup.add("checkbox", undefined, "Try automatic export to .mogrt after creating comps");
    exportCheck.value = false;

    countGroup.add("statictext", undefined, "Count");
    countInput = countGroup.add("edittext", undefined, "6");
    countInput.characters = 5;

    presetGroup.add("statictext", undefined, "Preset");
    presetDropdown = presetGroup.add("dropdownlist", undefined, []);
    for (i = 0; i < PRESETS.length; i += 1) {
      presetDropdown.add("item", PRESETS[i].label);
    }
    presetDropdown.selection = 0;

    folderText = win.add("statictext", undefined, "MOGRT output: not selected");
    folderText.characters = 46;
    win.add("button", undefined, "Choose MOGRT Output Folder").onClick = function () {
      outputFolder = Folder.selectDialog("Choose a folder for generated .mogrt files");
      folderText.text = outputFolder ? "MOGRT output: " + outputFolder.fsName : "MOGRT output: not selected";
    };

    var buttons = win.add("group");
    buttons.alignment = "right";
    buttons.add("button", undefined, "Create", { name: "ok" });
    buttons.add("button", undefined, "Cancel", { name: "cancel" });

    if (win.show() !== 1) {
      return null;
    }
    return {
      random: !!randomCheck.value,
      exportMogrt: !!exportCheck.value,
      count: Math.max(1, Math.min(50, parseInt(countInput.text, 10) || 1)),
      presetIndex: presetDropdown.selection ? presetDropdown.selection.index : 0,
      outputFolder: outputFolder
    };
  }

  function run() {
    var options;
    var folder;
    var created = [];
    var exportMessages = [];
    var preset;
    var comp;
    var exportResult;
    var i;
    ensureProject();
    options = buildOptionsFromDialog();
    if (!options) {
      return;
    }
    folder = findOrCreateFolder(PACK_FOLDER_NAME);
    app.beginUndoGroup("TF Typo Motion MOGRT Generator");
    try {
      for (i = 0; i < options.count; i += 1) {
        preset = options.random ? choice(PRESETS) : PRESETS[options.presetIndex];
        comp = createPresetComp(preset, {
          folder: folder,
          index: i + 1,
          palette: options.random ? choice(PALETTES) : PALETTES[i % PALETTES.length],
          mainText: options.random ? choice(SAMPLE_MAIN_TEXT) : preset.main,
          subText: options.random ? choice(SAMPLE_SUB_TEXT) : preset.sub,
          fontSize: options.random ? randomInt(72, 132) : 96,
          strength: options.random ? randomInt(64, 145) : 100,
          speed: options.random ? randomInt(80, 130) : 100
        });
        created.push(comp.name);
        if (options.exportMogrt) {
          exportResult = maybeExportMogrt(comp, options.outputFolder);
          exportMessages.push(exportResult.message);
        }
      }
    } catch (error) {
      alert("TF Typo Motion 생성 중 오류가 발생했습니다.\n\n" + formatError(error));
    } finally {
      app.endUndoGroup();
    }
    alert(
      "TF Typo Motion 생성 완료\n\n" +
      "생성된 컴프: " + created.length + "개\n" +
      created.join("\n") +
      (options.exportMogrt ? "\n\nExport result:\n" + exportMessages.join("\n") : "\n\nMOGRT 저장: Essential Graphics 패널에서 각 컴프를 선택한 뒤 Export Motion Graphics Template을 실행하세요.")
    );
  }

  run();
})();
