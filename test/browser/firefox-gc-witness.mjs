/* Sequential attempts share one absolute diagnostic deadline. */
/* eslint-disable no-await-in-loop */
import { appendFile, mkdir, copyFile, writeFile } from 'node:fs/promises'
import { resolve, basename } from 'node:path'
import { getGCRunnerFrame } from './gc-frame.mjs'
import { withinWitnessBudget } from './gc-witness-budget.mjs'

let serial = 0
const errorText = (error) => String(error?.stack || error)
const consume = (promise) => {
  void promise.catch(() => {})
}

// One serialized O_APPEND JSON line per event. Only primitive diagnostics enter
// this queue; it never holds a Page, Frame, JSHandle, or application object.
function phaseRecorder(folder, requestID) {
  let tail = Promise.resolve()
  let sequence = 0
  let errors = 0
  return {
    record(phase, details = {}) {
      const primitives = {}
      Object.entries(details).forEach(([key, value]) => {
        primitives[key] =
          value == null ||
          ['string', 'number', 'boolean'].includes(typeof value)
            ? typeof value === 'string'
              ? value.slice(0, 1500)
              : value
            : 'unsupported-nonprimitive'
      })
      const line =
        JSON.stringify({
          requestID,
          sequence: ++sequence,
          utc: new Date().toISOString(),
          phase,
          ...primitives,
        }) + '\n'
      tail = tail
        .then(() =>
          appendFile(resolve(folder, 'phase.jsonl'), line, { flag: 'a' }),
        )
        .catch((error) => {
          errors += 1
          console.warn(
            'CSS animation GC phase write incomplete',
            requestID,
            errorText(error),
          )
        })
      return tail
    },
    flush: () => tail,
    errors: () => errors,
  }
}

// Node-side budgets consume late rejections and dispose late remote handles.
// Heap/GC calls inside Gecko cannot be preempted by a JavaScript timer.
export async function recordFirefoxGCWitness(page, request) {
  if (
    process.platform !== 'linux' ||
    process.env.CSS_ANIMATION_GC_WITNESS !== '1'
  )
    return
  const observerInstalled =
    process.env.CSS_ANIMATION_GC_OBSERVER_INSTALLED === '1'
  const deadline = Math.min(request.deadline, Date.now() + 1750)
  const startedUTC = new Date().toISOString()
  const id = `${Date.now()}-${serial++}-${request.label.replace(/[^a-z0-9-]/gi, '_')}`
  const folder = resolve('.vitest/attachments/css-animation-gc-witness', id)
  const phases = phaseRecorder(folder, id)
  let finalized = false
  const report = {
    label: request.label,
    requestID: id,
    phaseFile: 'phase.jsonl',
    factor: process.env.CSS_ANIMATION_GC_WITNESS_FACTOR || 'unspecified',
    hookEnabled: process.env.CSS_ANIMATION_GC_WITNESS,
    observerInstalled: process.env.CSS_ANIMATION_GC_OBSERVER_INSTALLED,
    heapRequested: false,
    primary: { ...request.primary },
    startedUTC,
    registryKey: request.registryKey,
    observation: 'after-cached-primary-only',
    observerLimits: {
      patchedBrowser: observerInstalled,
      introducedWeakRefWrapperHold: !!request.registryKey,
      introducedTargetHold: false,
      snapshotMayGC: observerInstalled,
      laterGCAndCCAreDiagnosticOnly: true,
      postSnapshotGCAndCCRequested: false,
      rootPathsMayIncludeInspectorReferences: true,
      absentTargetIsNoWitness: true,
      nativeOperationCancelled: false,
      nativeOperationMayOutliveBudget: observerInstalled,
      devToolsPriorStateWithoutReceipt: observerInstalled
        ? 'unknown'
        : 'not-requested',
      lateHandleDisposal: observerInstalled
        ? 'phase-receipts-on-settlement; native release acknowledgement unknown'
        : 'not-requested',
      browserProcessExit: 'not-observed-by-this-command',
    },
    status: 'diagnostic-await-pending',
    attempts: [],
    frameMetadata: page.frames().map((frame, index, frames) => ({
      index,
      name: frame.name(),
      url: frame.url(),
      detached: frame.isDetached(),
      parent: frames.indexOf(frame.parentFrame()),
    })),
  }
  const operationDeadline = deadline - 200
  let target
  try {
    await withinWitnessBudget(
      () => mkdir(folder, { recursive: true }),
      deadline,
    )
    phases.record('request-begin', { deadline, operationDeadline })
    await withinWitnessBudget(
      () =>
        writeFile(
          resolve(folder, 'primary.json'),
          JSON.stringify(report.primary, null, 2) + '\n',
        ),
      deadline,
    )
    await withinWitnessBudget(
      () =>
        writeFile(
          resolve(folder, 'witness.json'),
          JSON.stringify(report, null, 2) + '\n',
        ),
      deadline,
    )
    if (!observerInstalled) {
      report.status = 'observer-disabled'
      return
    }
    if (
      request.primary.nativeCollected !== false &&
      request.primary.capturedCollected !== false
    ) {
      report.status = 'primary-passed-no-heap-requested'
      return
    }
    if (
      !/^__hti_css_animation_gc_witness_\d+_\d+$/.test(
        request.registryKey || '',
      )
    )
      throw new Error('Invalid witness registry key')
    target = await withinWitnessBudget(() => {
      phases.record('frame-select-begin')
      return getGCRunnerFrame(page)
    }, operationDeadline)
    report.selectedFrame = (() => {
      const frames = page.frames()
      return {
        index: frames.indexOf(target),
        name: target.name(),
        url: target.url(),
        detached: target.isDetached(),
        parent: frames.indexOf(target.parentFrame()),
      }
    })()
    phases.record('frame-selected', report.selectedFrame)
    // Sequential processing shares this same absolute deadline. Never restart
    // its budget for the second primary failure.
    const roles = ['native', 'captured']
    for (let index = 0; index < roles.length; index += 1) {
      const role = roles[index]
      if (request.primary[`${role}Collected`] !== false) continue
      const attemptID = `${id}-${role}`
      const attempt = { requestID: attemptID, role, status: 'no-witness' }
      report.attempts.push(attempt)
      let handle,
        properties,
        abandoned = false
      let handleDispatched = false
      let handleAcquisitionPending = false
      let propertyAcquisitionPending = false
      const disposal = {
        handle: 'not-acquired',
        propertyPending: 0,
        propertySettled: 0,
        propertyErrors: 0,
      }
      const record = (phase, details = {}) =>
        phases.record(phase, {
          attemptID,
          role,
          afterFinalization: finalized,
          ...details,
        })
      const dispose = (value, kind, key = '') => {
        record(`${kind}-dispose-dispatch`, { key, nativeAck: 'unknown' })
        let pending
        try {
          pending = value.dispose()
        } catch (error) {
          pending = Promise.reject(error)
        }
        consume(
          Promise.resolve(pending).then(
            () => {
              if (kind === 'handle') disposal.handle = 'api-fulfilled'
              else {
                disposal.propertyPending -= 1
                disposal.propertySettled += 1
              }
              return record(`${kind}-dispose-settled`, {
                key,
                ack: 'Playwright dispose promise fulfilled',
                nativeAck: 'unknown',
              })
            },
            (error) => {
              if (kind === 'handle') disposal.handle = 'api-rejected'
              else {
                disposal.propertyPending -= 1
                disposal.propertyErrors += 1
              }
              return record(`${kind}-dispose-error`, {
                key,
                error: errorText(error),
                nativeAck: 'unknown',
              })
            },
          ),
        )
      }
      const disposeHandle = () => {
        if (!handle || handleDispatched) return
        handleDispatched = true
        disposal.handle = 'pending'
        const owned = handle
        handle = undefined
        dispose(owned, 'handle')
      }
      const disposeProperties = (owned = properties) => {
        if (!owned) return
        if (owned === properties) properties = undefined
        owned.forEach((property, key) => {
          disposal.propertyPending += 1
          dispose(property, 'property', String(key))
        })
      }
      const preserveLateResult = async (owned) => {
        // Juggler sends the graph by value. Read the completed result without
        // returning to the tester or waiting on the original command.
        const lateDeadline = Date.now() + 1000
        try {
          let raw
          try {
            const value = owned.get('__codex_heap_paths')
            if (!value)
              throw new Error('Patched Juggler heap result is missing')
            raw = await withinWitnessBudget(
              () => value.jsonValue(),
              lateDeadline,
            )
          } finally {
            disposeProperties(owned)
          }
          const graph = JSON.parse(raw)
          if (graph.requestID !== attemptID)
            throw new Error('Native heap requestID mismatch')
          const graphFile = `${role}-late-graph.json`
          await withinWitnessBudget(
            () => writeFile(resolve(folder, graphFile), raw + '\n'),
            lateDeadline,
          )
          record('late-graph-saved', {
            file: graphFile,
            nativeRequestIDMatched: true,
            targetPresent: !!graph.ids?.target,
          })
          if (graph.file) {
            const snapshotFile = `${role}-late.fxsnapshot`
            await withinWitnessBudget(
              () => copyFile(graph.file, resolve(folder, snapshotFile)),
              lateDeadline,
            )
            record('late-snapshot-saved', { file: snapshotFile })
          }
        } catch (error) {
          record('late-result-error', { error: errorText(error) })
        }
      }
      try {
        attempt.stage = 'evaluateHandle'
        disposal.handle = 'acquisition-pending'
        handleAcquisitionPending = true
        record('evaluateHandle-dispatch')
        const pendingHandle = target.evaluateHandle(
          ({ key, role, requestID }) => {
            const reference = globalThis[key]?.[role]
            if (!reference)
              throw new Error('Witness WeakRef registry is unavailable')
            return { __codexHeap: true, requestID, reference }
          },
          { key: request.registryKey, role, requestID: attemptID },
        )
        consume(
          pendingHandle.then(
            (late) => {
              handleAcquisitionPending = false
              handle = late
              disposal.handle = 'acquired'
              record('evaluateHandle-resolved', { abandoned })
              if (abandoned) disposeHandle()
            },
            (error) => {
              handleAcquisitionPending = false
              return record('evaluateHandle-error', {
                error: errorText(error),
                abandoned,
              })
            },
          ),
        )
        await withinWitnessBudget(() => pendingHandle, operationDeadline)
        report.heapRequested = true
        attempt.stage = 'getProperties'
        propertyAcquisitionPending = true
        record('getProperties-dispatch')
        const pendingProperties = handle.getProperties()
        consume(
          pendingProperties.then(
            (late) => {
              propertyAcquisitionPending = false
              record('getProperties-resolved', {
                abandoned,
                propertyCount: late.size,
              })
              if (abandoned) consume(preserveLateResult(late))
              else properties = late
            },
            (error) => {
              propertyAcquisitionPending = false
              return record('getProperties-error', {
                error: errorText(error),
                abandoned,
              })
            },
          ),
        )
        await withinWitnessBudget(() => pendingProperties, operationDeadline)
        const value = properties.get('__codex_heap_paths')
        if (!value) throw new Error('Patched Juggler heap result is missing')
        attempt.stage = 'jsonValue'
        const graph = JSON.parse(
          await withinWitnessBudget(() => {
            record('jsonValue-begin')
            const pending = value.jsonValue()
            consume(
              pending.then(
                () => record('jsonValue-resolved', { abandoned }),
                (error) =>
                  record('jsonValue-error', {
                    error: errorText(error),
                    abandoned,
                  }),
              ),
            )
            return pending
          }, operationDeadline),
        )
        attempt.graph = graph
        if (graph.requestID !== attemptID)
          throw new Error('Native heap requestID mismatch')
        record('graph-parsed', {
          nativeRequestIDMatched: true,
          ccRequested: graph.cc?.requested,
        })
        if (graph.file) {
          attempt.stage = 'copySnapshot'
          await withinWitnessBudget(
            () => copyFile(graph.file, resolve(folder, `${role}.fxsnapshot`)),
            operationDeadline,
          )
          attempt.snapshotSaved = true
        }
        attempt.status =
          graph.ids?.target && attempt.snapshotSaved
            ? 'postfailure-target-witness'
            : 'no-target-witness'
        attempt.logCopies = []
        const logs = Array.isArray(graph.cc?.logs) ? graph.cc.logs : []
        if (!logs.length) attempt.rawLogObservation = 'no-cc-log-list-returned'
        for (let logIndex = 0; logIndex < logs.length; logIndex += 1) {
          const log = logs[logIndex]
          const scope = log.isParent === true ? 'parent' : 'child'
          const kinds = ['gc', 'cc']
          for (let kindIndex = 0; kindIndex < kinds.length; kindIndex += 1) {
            const kind = kinds[kindIndex]
            const source = kind === 'gc' ? log.gcFile : log.file
            const receipt = {
              logIndex,
              scope,
              kind,
              source: source || null,
              status: 'not-copied',
            }
            attempt.logCopies.push(receipt)
            if (!source) {
              receipt.reason = 'native-log-path-missing'
              continue
            }
            const destination = `${role}-${scope}-${logIndex}.${kind}.log`
            try {
              await withinWitnessBudget(
                () => copyFile(source, resolve(folder, destination)),
                operationDeadline,
              )
              receipt.status = 'copied'
              receipt.destination = destination
            } catch (error) {
              receipt.reason = errorText(error)
            }
          }
        }
        // These are boolean observations, not proof about native registration
        // counts. Preserve every original state and compare with the prior one.
        if (graph.opened?.length === 1 && graph.closed?.length === 1) {
          attempt.devToolsObservedStates = {
            openBefore: graph.opened[0].before,
            openAfter: graph.opened[0].after,
            closeBefore: graph.closed[0].before,
            closeAfter: graph.closed[0].after,
          }
          attempt.observedPriorStateRestored =
            typeof graph.opened[0].before === 'boolean' &&
            graph.opened[0].after === true &&
            graph.closed[0].before === true &&
            graph.closed[0].after === graph.opened[0].before
        }
      } catch (error) {
        attempt.error = errorText(error)
        record('stage-error', {
          stage: attempt.stage,
          error: attempt.error,
          deadline: operationDeadline,
          deadlineReached: Date.now() >= operationDeadline,
        })
      } finally {
        abandoned = true
        disposeProperties()
        disposeHandle()
        attempt.disposalAtAttemptReturn = {
          ...disposal,
          handleAcquisitionPending,
          propertyAcquisitionPending,
        }
        record('attempt-return', {
          handle: disposal.handle,
          propertyPending: disposal.propertyPending,
          handleAcquisitionPending,
          propertyAcquisitionPending,
          nativeAck: 'unknown',
          pendingDisposalAck:
            handleAcquisitionPending ||
            propertyAcquisitionPending ||
            disposal.handle === 'pending' ||
            disposal.propertyPending > 0
              ? 'unknown'
              : 'see individual phase receipts',
        })
      }
    }
    report.status = report.attempts.some(
      (attempt) => attempt.status === 'postfailure-target-witness',
    )
      ? 'postfailure-witness-only'
      : 'no-witness'
  } catch (error) {
    report.error = errorText(error)
    phases.record('command-error', {
      error: report.error,
      deadline: operationDeadline,
    })
  } finally {
    report.finishedUTC = new Date().toISOString()
    report.phaseWriteErrorsAtFinalization = phases.errors()
    // Persisted primary.json is authoritative. Budget exhaustion may leave a
    // missing final report/raw dump; that is incomplete evidence, never a pass.
    try {
      await withinWitnessBudget(
        () =>
          writeFile(
            resolve(folder, 'witness.json'),
            JSON.stringify(report, null, 2) + '\n',
          ),
        deadline,
      )
      await withinWitnessBudget(() => phases.flush(), deadline)
    } catch (error) {
      console.warn(
        'CSS animation GC witness report incomplete',
        basename(folder),
        errorText(error),
      )
    }
    finalized = true
    phases.record('command-finalized', {
      deadline,
      operationDeadline,
      phaseWriteErrors: phases.errors(),
      lateReceipts: 'appended while process lives; absent receipt is unknown',
    })
  }
}
