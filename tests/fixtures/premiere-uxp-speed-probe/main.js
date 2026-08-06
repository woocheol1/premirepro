const uxp = require("uxp");
const { entrypoints } = uxp;
const ppro = require("premierepro");

function describeTickTime(time) {
  if (!time) return null;
  return {
    seconds: typeof time.seconds === "number" ? time.seconds : null,
    ticks: typeof time.ticks === "string" ? time.ticks : null
  };
}

function describeValue(value) {
  if (value === null || value === undefined) return value;
  if (["number", "string", "boolean"].includes(typeof value)) return value;
  const result = {};
  ["value", "x", "y", "red", "green", "blue", "alpha"].forEach((key) => {
    try {
      if (value[key] !== undefined) result[key] = value[key];
    } catch (error) {
      result[key] = `[unreadable: ${error}]`;
    }
  });
  return Object.keys(result).length ? result : String(value);
}

function describeKeyframe(keyframe) {
  if (!keyframe) return null;
  return {
    position: describeTickTime(keyframe.position),
    value: describeValue(keyframe.value)
  };
}

async function describeChain(project, chain, kind) {
  if (!chain) return { kind, available: false };
  const components = [];
  project.lockedAccess(() => {
    const componentCount = chain.getComponentCount();
    for (let componentIndex = 0; componentIndex < componentCount; componentIndex += 1) {
      const component = chain.getComponentAtIndex(componentIndex);
      const params = [];
      const paramCount = component.getParamCount();
      for (let paramIndex = 0; paramIndex < paramCount; paramIndex += 1) {
        params.push({ index: paramIndex, ref: component.getParam(paramIndex) });
      }
      components.push({ index: componentIndex, ref: component, params });
    }
  });

  for (const componentInfo of components) {
    componentInfo.matchName = await componentInfo.ref.getMatchName();
    componentInfo.displayName = await componentInfo.ref.getDisplayName();
    delete componentInfo.ref;
    for (const paramInfo of componentInfo.params) {
      const param = paramInfo.ref;
      paramInfo.displayName = param.displayName;
      try { paramInfo.keyframesSupported = await param.areKeyframesSupported(); }
      catch (error) { paramInfo.keyframesSupportedError = String(error); }
      try { paramInfo.timeVarying = param.isTimeVarying(); }
      catch (error) { paramInfo.timeVaryingError = String(error); }
      try { paramInfo.startValue = describeKeyframe(await param.getStartValue()); }
      catch (error) { paramInfo.startValueError = String(error); }
      try {
        paramInfo.keyframes = param.getKeyframeListAsTickTimes().map(describeTickTime);
      } catch (error) {
        paramInfo.keyframesError = String(error);
      }
      delete paramInfo.ref;
    }
  }
  return { kind, available: true, components };
}

async function findFirstVideoClip(sequence) {
  const trackCount = await sequence.getVideoTrackCount();
  for (let trackIndex = 0; trackIndex < trackCount; trackIndex += 1) {
    const track = await sequence.getVideoTrack(trackIndex);
    const clips = await track.getTrackItems(ppro.Constants.TrackItemType.CLIP, false);
    if (clips.length) return { clip: clips[0], trackIndex };
  }
  return null;
}

function listObjectKeys(value) {
  const keys = [];
  let current = value;
  for (let depth = 0; current && depth < 4; depth += 1) {
    try {
      Reflect.ownKeys(current).forEach((key) => keys.push(String(key)));
      current = Object.getPrototypeOf(current);
    } catch (error) {
      keys.push(`[reflection error: ${error}]`);
      break;
    }
  }
  return [...new Set(keys)].sort();
}

function describeModule(value) {
  if (value === null || value === undefined) return { present: false };
  const result = {
    present: true,
    type: typeof value,
    keys: listObjectKeys(value).slice(0, 240),
    children: {}
  };
  let directKeys = [];
  try { directKeys = Reflect.ownKeys(value).slice(0, 120); }
  catch (error) { result.reflectionError = String(error); }
  directKeys.forEach((key) => {
    try {
      const child = value[key];
      result.children[String(key)] = {
        type: typeof child,
        keys: child && (typeof child === "object" || typeof child === "function")
          ? listObjectKeys(child).slice(0, 120)
          : []
      };
    } catch (error) {
      result.children[String(key)] = { error: String(error) };
    }
  });
  return result;
}

async function getSelectedVideoClip(sequence) {
  const selection = await sequence.getSelection();
  const items = await selection.getTrackItems();
  for (const item of items) {
    if (typeof item.getComponentChain === "function") return item;
  }
  return null;
}

async function runProbe() {
  const result = {
    probeVersion: 1,
    timestamp: new Date().toISOString(),
    readOnly: true,
    uxpKeys: listObjectKeys(uxp),
    premiereproKeys: listObjectKeys(ppro),
    premiereproStatics: {
      VideoClipTrackItem: describeModule(ppro.VideoClipTrackItem),
      Component: describeModule(ppro.Component),
      ComponentParam: describeModule(ppro.ComponentParam),
      ComponentFactory: describeModule(ppro.ComponentFactory),
      VideoComponentChain: describeModule(ppro.VideoComponentChain),
      VideoFilterFactory: describeModule(ppro.VideoFilterFactory)
    },
    internalModules: {
      dvascripting: describeModule(uxp.dvascripting),
      mediaCoreBackend: describeModule(uxp.mediaCoreBackend),
      mzScripting: describeModule(uxp.mzScripting)
    }
  };
  try {
    const project = await ppro.Project.getActiveProject();
    if (!project) throw new Error("No active project");
    const sequence = await project.getActiveSequence();
    if (!sequence) throw new Error("No active sequence");
    const found = await findFirstVideoClip(sequence);
    if (!found) throw new Error("No video clip found in the active sequence");

    const clip = found.clip;
    result.clip = {
      name: await clip.getName(),
      trackIndex: found.trackIndex,
      speed: await clip.getSpeed(),
      reversed: Boolean(await clip.isSpeedReversed()),
      duration: describeTickTime(await clip.getDuration()),
      hasSelectionComponentChain: typeof clip.getSelectionComponentChain === "function",
      objectKeys: listObjectKeys(clip)
    };
    result.componentChain = await describeChain(project, await clip.getComponentChain(), "component");
    if (result.clip.hasSelectionComponentChain) {
      result.selectionComponentChain = await describeChain(
        project,
        await clip.getSelectionComponentChain(),
        "selection"
      );
    }
    const selectedClip = await getSelectedVideoClip(sequence);
    result.selectedClip = selectedClip ? {
      name: await selectedClip.getName(),
      hasSelectionComponentChain: typeof selectedClip.getSelectionComponentChain === "function",
      objectKeys: listObjectKeys(selectedClip)
    } : null;
    if (selectedClip && typeof selectedClip.getSelectionComponentChain === "function") {
      result.selectedClip.selectionComponentChain = await describeChain(
        project,
        await selectedClip.getSelectionComponentChain(),
        "selected-item-selection"
      );
    }
  } catch (error) {
    result.error = String(error && error.stack ? error.stack : error);
  }

  const json = JSON.stringify(result, null, 2);
  console.log(`SPEED_PROBE_RESULT=${json}`);
  const output = document.getElementById("output");
  if (output) output.textContent = json;
  return result;
}

entrypoints.setup({
  panels: {
    speedprobe: {
      show() {
        runProbe();
      }
    }
  }
});

document.getElementById("runProbe").addEventListener("click", runProbe);
runProbe();
