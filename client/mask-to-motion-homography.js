(function (root, factory) {
  "use strict";
  var api = factory();
  if (root) root.TFAgentMaskToMotionHomography = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function conversionError(message) {
    var error = new Error(message);
    error.code = "MASK_CONVERSION_INVALID";
    return error;
  }

  function solveLinear(matrix, values) {
    var size = values.length;
    var augmented = matrix.map(function (row, index) { return row.slice().concat([values[index]]); });
    var pivotColumn;
    for (pivotColumn = 0; pivotColumn < size; pivotColumn += 1) {
      var pivotRow = pivotColumn;
      var scanRow;
      for (scanRow = pivotColumn + 1; scanRow < size; scanRow += 1) {
        if (Math.abs(augmented[scanRow][pivotColumn]) > Math.abs(augmented[pivotRow][pivotColumn])) pivotRow = scanRow;
      }
      if (Math.abs(augmented[pivotRow][pivotColumn]) < 1e-12) throw conversionError("퍼스펙티브 마스크 변환을 계산할 수 없습니다.");
      if (pivotRow !== pivotColumn) {
        var swapped = augmented[pivotColumn];
        augmented[pivotColumn] = augmented[pivotRow];
        augmented[pivotRow] = swapped;
      }
      var divisor = augmented[pivotColumn][pivotColumn];
      var normalizeColumn;
      for (normalizeColumn = pivotColumn; normalizeColumn <= size; normalizeColumn += 1) {
        augmented[pivotColumn][normalizeColumn] /= divisor;
      }
      var eliminateRow;
      for (eliminateRow = 0; eliminateRow < size; eliminateRow += 1) {
        if (eliminateRow === pivotColumn) continue;
        var factor = augmented[eliminateRow][pivotColumn];
        var eliminateColumn;
        for (eliminateColumn = pivotColumn; eliminateColumn <= size; eliminateColumn += 1) {
          augmented[eliminateRow][eliminateColumn] -= factor * augmented[pivotColumn][eliminateColumn];
        }
      }
    }
    return augmented.map(function (row) { return row[size]; });
  }

  function solve(source, target) {
    var matrix = [];
    var values = [];
    var index;
    for (index = 0; index < 4; index += 1) {
      var x = source[index][0];
      var y = source[index][1];
      var u = target[index][0];
      var v = target[index][1];
      matrix.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
      values.push(u);
      matrix.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
      values.push(v);
    }
    return solveLinear(matrix, values).concat([1]);
  }

  function transform(matrix, point) {
    var denominator = matrix[6] * point[0] + matrix[7] * point[1] + matrix[8];
    if (Math.abs(denominator) < 1e-12) throw conversionError("퍼스펙티브 꼭짓점 위치를 계산할 수 없습니다.");
    return [
      (matrix[0] * point[0] + matrix[1] * point[1] + matrix[2]) / denominator,
      (matrix[3] * point[0] + matrix[4] * point[1] + matrix[5]) / denominator
    ];
  }

  return { solve: solve, transform: transform };
}));
