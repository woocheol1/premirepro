const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.resolve(__dirname, "..", "host", "index.jsx"), "utf8");
const ticksPerSecond = 254016000000;

function sequence(name, id, duration) {
  const frameRate = { seconds: 1 / 24 };
  return {
    name,
    sequenceID: id,
    timebase: String(ticksPerSecond / 24),
    zeroPoint: { seconds: 0, ticks: "0" },
    end: { seconds: duration, ticks: String(duration * ticksPerSecond) },
    videoTracks: { numTracks: 0 },
    audioTracks: { numTracks: 0 },
    getPlayerPosition() { return { seconds: 12.5, ticks: String(12.5 * ticksPerSecond) }; },
    getSettings() {
      return { videoFrameRate: frameRate, videoDisplayFormat: 100, videoFrameWidth: 1920, videoFrameHeight: 1080 };
    }
  };
}

function collection(items) {
  const result = {};
  Object.defineProperty(result, "numSequences", { get() { return items.length; } });
  items.forEach((item, index) => { result[index] = item; });
  result.push = item => { result[items.length] = item; items.push(item); };
  return result;
}

function projectBin(name) {
  const children = [];
  return {
    name,
    type: 2,
    children,
    createBin(childName) {
      const child = projectBin(childName);
      children.push(child);
      return child;
    }
  };
}

function fixture() {
  const files = new Map();
  const directories = new Set(["C:\\QA", "C:\\QA\\vault"]);
  const originalPath = "C:\\QA\\source.prproj";
  const exportedPath = "C:\\QA\\vault\\sequence.prproj";
  const isolatedPath = "C:\\QA\\vault\\selected-import.prproj";
  const posterPath = "C:\\QA\\vault\\poster.png";
  files.set(originalPath.toLowerCase(), 1000);

  function folderName(value) {
    const normalized = String(value || "").replace(/\//g, "\\");
    const index = normalized.lastIndexOf("\\");
    return index >= 0 ? normalized.slice(index + 1) : normalized;
  }

  function parentPath(value) {
    const normalized = String(value || "").replace(/\//g, "\\");
    return normalized.slice(0, normalized.lastIndexOf("\\"));
  }

  function Folder(value) {
    this.fsName = String(value || "");
    this.name = folderName(this.fsName);
  }
  Object.defineProperty(Folder.prototype, "exists", { get() { return directories.has(this.fsName); } });
  Folder.prototype.create = function () { directories.add(this.fsName); return true; };
  Folder.prototype.getFiles = function () {
    const prefix = this.fsName.toLowerCase() + "\\";
    return Array.from(files.keys()).filter(item => item.indexOf(prefix) === 0 && item.slice(prefix.length).indexOf("\\") < 0).map(item => new File(item));
  };
  Folder.temp = new Folder("C:\\QA\\temp");
  Folder.fs = "Windows";

  function File(value) {
    this.fsName = String(value || "");
    this.name = folderName(this.fsName);
  }
  Object.defineProperty(File.prototype, "exists", { get() { return files.has(this.fsName.toLowerCase()); } });
  Object.defineProperty(File.prototype, "length", { get() { return files.get(this.fsName.toLowerCase()) || 0; } });
  Object.defineProperty(File.prototype, "parent", { get() { return new Folder(parentPath(this.fsName)); } });
  File.prototype.remove = function () { return files.delete(this.fsName.toLowerCase()); };

  function Time() {
    this.seconds = 0;
  }
  Object.defineProperty(Time.prototype, "ticks", {
    get() { return String(Math.round(this.seconds * ticksPerSecond)); },
    set(value) { this.seconds = Number(value) / ticksPerSecond; }
  });
  Time.prototype.getFormatted = function () {
    const totalFrames = Math.round(this.seconds * 24);
    const frames = totalFrames % 24;
    const totalSeconds = Math.floor(totalFrames / 24);
    const seconds = totalSeconds % 60;
    const minutes = Math.floor(totalSeconds / 60) % 60;
    const hours = Math.floor(totalSeconds / 3600);
    return [hours, minutes, seconds, frames].map(value => String(value).padStart(2, "0")).join(":");
  };

  const sourceSequence = sequence("메인 시퀀스", "source-guid", 90);
  sourceSequence.exportAsProject = function (outputPath) { files.set(String(outputPath).toLowerCase(), 9000); return true; };
  const exportedSequence = sequence("메인 시퀀스", "exported-guid", 90);
  const unrelatedSequence = sequence("가져오면 안 되는 시퀀스", "unrelated-guid", 30);
  const isolatedSequence = sequence("메인 시퀀스", "isolated-guid", 90);
  const isolatedNestedSequence = sequence("필수 중첩 시퀀스", "isolated-nested-guid", 15);
  const importRootBin = projectBin("Root");
  const movedProjectItems = [];
  const openProjects = new Set();
  exportedSequence.exportAsProject = function (outputPath) {
    assert.equal(outputPath, isolatedPath);
    files.set(String(outputPath).toLowerCase(), 7000);
    return true;
  };
  const originalItems = [sourceSequence];
  const originalProject = {
    name: "source.prproj",
    path: originalPath,
    documentID: "source-document",
    activeSequence: sourceSequence,
    rootItem: importRootBin,
    sequences: collection(originalItems),
    importSequences(projectPath, ids) {
      assert.equal(projectPath, isolatedPath);
      assert.deepEqual(Array.from(ids), ["isolated-guid"]);
      const primary = sequence("메인 시퀀스 01", "imported-guid", 90);
      const nested = sequence("필수 중첩 시퀀스", "imported-nested-guid", 15);
      [primary, nested].forEach(importedSequence => {
        importedSequence.projectItem = {
          name: importedSequence.name,
          moveBin(target) {
            movedProjectItems.push({ name: this.name, target });
            target.children.push(this);
            return 0;
          }
        };
      });
      this.sequences.push(primary);
      this.sequences.push(nested);
      return true;
    }
  };
  const exportedProject = {
    name: "sequence.prproj",
    path: exportedPath,
    documentID: "exported-document",
    activeSequence: exportedSequence,
    sequences: collection([exportedSequence, unrelatedSequence]),
    closed: false,
    closeDocument(saveFirst, promptIfDirty) {
      if (saveFirst !== 0 || promptIfDirty !== 0) return undefined;
      this.closed = true;
      openProjects.delete(this);
      return 0;
    }
  };
  const isolatedProject = {
    name: "selected-import.prproj",
    path: isolatedPath,
    documentID: "isolated-document",
    activeSequence: isolatedSequence,
    sequences: collection([isolatedSequence, isolatedNestedSequence]),
    closed: false,
    closeDocument(saveFirst, promptIfDirty) {
      if (saveFirst !== 0 || promptIfDirty !== 0) return undefined;
      this.closed = true;
      openProjects.delete(this);
      return 0;
    }
  };
  const app = {
    name: "Adobe Premiere Pro",
    version: "25.6.3",
    build: "12",
    project: originalProject,
    enableQE() {},
    openDocument(projectPath) {
      const key = String(projectPath).toLowerCase();
      this.project = key === exportedPath.toLowerCase() ? exportedProject : key === isolatedPath.toLowerCase() ? isolatedProject : originalProject;
      openProjects.add(this.project);
      return true;
    }
  };
  openProjects.add(originalProject);
  const qe = {
    project: {
      getActiveSequence() {
        return {
          exportFramePNG(timecode, outputPath) {
            assert.equal(timecode, "00:00:12:12");
            files.set(String(outputPath).toLowerCase(), 5000);
            return true;
          }
        };
      }
    }
  };
  const sandbox = { app, File, Folder, Time, qe };
  vm.runInNewContext(source, sandbox, { filename: "host/index.jsx" });
  return { sandbox, app, files, exportedProject, isolatedProject, originalPath, exportedPath, isolatedPath, posterPath, importRootBin, movedProjectItems, openProjects };
}

test("sequence vault import closes every temporary project and leaves only the original open", function () {
  const setup = fixture();
  const api = setup.sandbox.PremiereAgent;
  const context = JSON.parse(api.getSequenceVaultContext("{}"));
  assert.equal(context.ok, true, context.error);
  assert.equal(context.data.sequence.sequenceID, "source-guid");
  assert.equal(context.data.playheadTimecode, "00:00:12:12");

  const poster = JSON.parse(api.captureSequenceVaultPoster(JSON.stringify({ outputPath: setup.posterPath, timeSeconds: 12.5 })));
  assert.equal(poster.ok, true, poster.error);
  assert.equal(poster.data.timecode, "00:00:12:12");
  assert.equal(setup.files.get(setup.posterPath.toLowerCase()), 5000);

  const exported = JSON.parse(api.exportSequenceVaultProject(JSON.stringify({ mode: "project", outputPath: setup.exportedPath })));
  assert.equal(exported.ok, true, exported.error);
  assert.equal(exported.data.projectPath, setup.exportedPath);

  const inspected = JSON.parse(api.inspectSequenceVaultProject(JSON.stringify({
    projectPath: setup.exportedPath,
    originalProjectPath: setup.originalPath,
    originalProjectDocumentID: "source-document",
    expected: { name: "메인 시퀀스", durationSeconds: 90, frameRate: 24, width: 1920, height: 1080 }
  })));
  assert.equal(inspected.ok, true, inspected.error);
  assert.equal(inspected.data.exportedSequenceID, "exported-guid");
  assert.equal(setup.app.project.path, setup.originalPath);
  assert.equal(setup.exportedProject.closed, true);

  const imported = JSON.parse(api.importSequenceVaultProject(JSON.stringify({
    projectPath: setup.exportedPath,
    sequenceIDs: [inspected.data.exportedSequenceID],
    isolatedProjectPath: setup.isolatedPath
  })));
  assert.equal(imported.ok, true, imported.error);
  assert.equal(imported.data.importedCount, 2);
  assert.equal(imported.data.imported[0].sequenceID, "imported-guid");
  assert.equal(imported.data.primaryImported.sequenceID, "imported-guid");
  assert.equal(imported.data.dependencyImportedCount, 1);
  assert.equal(imported.data.imported.some(item => item.name === "가져오면 안 되는 시퀀스"), false);
  assert.equal(imported.data.importResult, true);
  assert.equal(imported.data.sourceSequenceCount, 2);
  assert.equal(imported.data.isolatedSequenceCount, 2);
  assert.equal(imported.data.destinationBinPath, "TF 시퀀스 보관함 / 메인 시퀀스");
  assert.equal(setup.importRootBin.children[0].name, "TF 시퀀스 보관함");
  assert.equal(setup.importRootBin.children[0].children[0].name, "메인 시퀀스");
  assert.deepEqual(setup.movedProjectItems.map(item => item.name), ["메인 시퀀스 01", "필수 중첩 시퀀스"]);
  assert.equal(setup.movedProjectItems.every(item => item.target === setup.importRootBin.children[0].children[0]), true);
  assert.equal(setup.isolatedProject.closed, true);
  assert.deepEqual(Array.from(setup.openProjects, project => project.path), [setup.originalPath], "sequence vault import must leave only the original Premiere project open");
});
