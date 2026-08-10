(function (root, factory) {
  "use strict";
  var dependency = root && root.TFAutoEditModel;
  if (!dependency && typeof module === "object" && module && module.exports) {
    dependency = require("./auto-edit-model.js");
  }
  var api = factory(dependency);
  if (root) root.TFAutoEditTransaction = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function (model) {
  "use strict";

  function record(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function failure(result, fallback) {
    var fields = ["stage", "code", "reason", "error"];
    var values = [];
    var seen = {};
    var value;
    var error;
    var i;
    for (i = 0; i < fields.length; i += 1) {
      value = result && result[fields[i]] !== undefined ? String(result[fields[i]] || "").trim() : "";
      if (value && !seen[value]) {
        seen[value] = true;
        values.push(value);
      }
    }
    error = new Error(values.join(" · ") || fallback || "Automatic-edit transaction failed.");
    error.code = String(result && result.code || "AUTO_EDIT_TRANSACTION_FAILED");
    error.stage = String(result && result.stage || "transaction.request");
    error.hostResult = result || null;
    return error;
  }

  function requireValue(condition, code, message) {
    if (!condition) {
      throw failure({ code: code, reason: message }, message);
    }
  }

  async function hostData(dependencies, name, payload) {
    var raw = await dependencies.callHost(name, payload);
    var result = dependencies.parseResult(raw);
    if (!result || result.ok !== true || !record(result.data)) {
      throw failure(result, name + " returned no verified transaction data.");
    }
    return result.data;
  }

  function transactionRequest(input) {
    var analysis = input.analysis;
    var proposal = input.proposal;
    var plan = proposal.plan;
    return {
      version: 1,
      type: "autoEditTransactionRequest",
      sequenceKey: analysis.snapshot.sequence.key,
      snapshotFingerprint: String(input.snapshotFingerprint || ""),
      sequenceHash: analysis.snapshot.hash,
      proposalHash: proposal.proposalHash,
      runHash: model.stableHash({
        type: "autoEditTransactionRun",
        sequenceHash: analysis.snapshot.hash,
        snapshotFingerprint: String(input.snapshotFingerprint || ""),
        proposalHash: proposal.proposalHash,
        planHash: plan.planHash
      }),
      occurrences: analysis.snapshot.occurrences,
      plan: plan,
      planHash: plan.planHash
    };
  }

  function transactionPayload(transaction, stagingFingerprint) {
    return {
      transactionId: transaction.transactionId,
      transactionHash: transaction.transactionHash,
      runHash: transaction.runHash,
      planHash: transaction.planHash,
      expectedStagingFingerprint: stagingFingerprint
    };
  }

  async function rollback(dependencies, transaction) {
    return hostData(dependencies, "rollbackAutoEditTransaction", {
      transactionId: transaction.transactionId,
      transactionHash: transaction.transactionHash
    });
  }

  async function cleanupAfterFailure(dependencies, transaction, hostResult) {
    var method = hostResult && hostResult.nextAction === "retry-cleanup"
      ? "retryAutoEditCleanup"
      : "rollbackAutoEditTransaction";
    return hostData(dependencies, method, {
      transactionId: transaction.transactionId,
      transactionHash: transaction.transactionHash
    });
  }

  async function apply(input, dependencies) {
    var request;
    var authorization;
    var transaction = null;
    var current;
    var batch;
    var inspection;
    var finalized;
    var rollbackReceipt;
    var payload;
    var remaining;
    var batchSize;
    var closed = false;
    var hostRollbackCompleted = false;
    requireValue(model && typeof model.stableHash === "function", "AUTO_EDIT_MODEL_UNAVAILABLE", "TFAutoEditModel must load before transaction apply.");
    requireValue(input && input.analysis && input.proposal && input.proposal.plan, "AUTO_EDIT_TRANSACTION_INPUT_INVALID", "A validated analysis and plan are required.");
    requireValue(dependencies && typeof dependencies.callHost === "function" && typeof dependencies.parseResult === "function", "AUTO_EDIT_TRANSACTION_DEPENDENCY_INVALID", "Host transaction dependencies are unavailable.");
    request = transactionRequest(input);
    try {
      authorization = await hostData(dependencies, "authorizeAutoEditTransaction", request);
      requireValue(authorization.authorized === true && authorization.authorizationId && authorization.authorizationHash,
        "AUTO_EDIT_AUTHORIZATION_INVALID", "Host did not authorize the exact automatic-edit plan.");
      request.authorizationId = authorization.authorizationId;
      request.authorizationHash = authorization.authorizationHash;
      current = await hostData(dependencies, "beginAutoEditTransaction", request);
      transaction = current;
      requireValue(current.totalOperations > 0 && current.appliedCount === 0, "AUTO_EDIT_TRANSACTION_BEGIN_INVALID", "Host transaction did not begin with pending operations.");
      if (dependencies.onProgress) dependencies.onProgress(current);
      while (Number(current.appliedCount) < Number(current.totalOperations)) {
        remaining = Number(current.totalOperations) - Number(current.appliedCount);
        batchSize = Math.min(Number(current.maximumBatchSize || 1), remaining);
        requireValue(batchSize >= 1, "AUTO_EDIT_TRANSACTION_BATCH_INVALID", "Host transaction returned an invalid batch size.");
        payload = transactionPayload(transaction, current.stagingFingerprint);
        payload.batchSize = batchSize;
        payload.cancelRequested = !!(dependencies.isCancellationRequested && dependencies.isCancellationRequested());
        batch = await hostData(dependencies, "applyAutoEditBatch", payload);
        current = batch;
        if (dependencies.onProgress) dependencies.onProgress(current);
        if (batch.cancelled === true || batch.state === "rolledBack") {
          hostRollbackCompleted = true;
          closed = true;
          return {
            type: "autoEditTransactionResult",
            cancelled: true,
            structuralApplied: false,
            transactionId: transaction.transactionId,
            appliedCount: Number(batch.appliedCount || 0),
            rollback: batch.rollback || null
          };
        }
      }
      if (dependencies.isCancellationRequested && dependencies.isCancellationRequested()) {
        rollbackReceipt = await rollback(dependencies, transaction);
        closed = true;
        return {
          type: "autoEditTransactionResult",
          cancelled: true,
          structuralApplied: false,
          transactionId: transaction.transactionId,
          appliedCount: Number(current.appliedCount || 0),
          rollback: rollbackReceipt.rollback || rollbackReceipt
        };
      }
      inspection = await hostData(dependencies, "inspectAutoEditTransaction", {
        transactionId: transaction.transactionId,
        transactionHash: transaction.transactionHash
      });
      requireValue(inspection.originalUnchanged === true && inspection.originalNameUnchanged === true &&
        inspection.protectedCaptionFingerprintUnchanged === true && inspection.stagingExists === true &&
        inspection.stagingActive === true && Number(inspection.appliedCount) === Number(inspection.totalOperations),
      "AUTO_EDIT_TRANSACTION_INSPECTION_FAILED", "Host inspection did not verify the complete work sequence and preserved original.");
      payload = transactionPayload(transaction, inspection.stagingFingerprint);
      finalized = await hostData(dependencies, "finalizeAutoEditTransaction", payload);
      requireValue(finalized.state === "finalized" && finalized.stagingRetained === true &&
        finalized.stagingActive === true && Number(finalized.appliedCount) === Number(finalized.totalOperations),
      "AUTO_EDIT_TRANSACTION_FINALIZE_FAILED", "Host did not finalize the complete work sequence.");
      closed = true;
      return {
        type: "autoEditTransactionResult",
        cancelled: false,
        structuralApplied: true,
        transactionId: transaction.transactionId,
        planHash: transaction.planHash,
        originalIdentity: finalized.originalIdentity,
        stagingIdentity: finalized.stagingIdentity,
        appliedCount: Number(finalized.appliedCount),
        totalOperations: Number(finalized.totalOperations),
        originalUnchanged: finalized.originalUnchanged === true,
        finalSnapshot: finalized.finalSnapshot || null,
        stateTransitions: finalized.stateTransitions || []
      };
    } catch (error) {
      hostRollbackCompleted = !!(error && error.hostResult && error.hostResult.rollback &&
        error.hostResult.rollback.attempted === true && error.hostResult.rollback.ok === true);
      if (transaction && !closed && !hostRollbackCompleted) {
        try {
          error.rollback = await cleanupAfterFailure(dependencies, transaction, error.hostResult);
        } catch (rollbackError) {
          error.rollbackError = rollbackError;
        }
      }
      throw error;
    }
  }

  return Object.freeze({
    transactionRequest: transactionRequest,
    apply: apply
  });
}));
