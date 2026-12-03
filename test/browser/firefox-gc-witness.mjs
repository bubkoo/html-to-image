/* Sequential attempts share one absolute diagnostic deadline. */
/* eslint-disable no-await-in-loop */
import { mkdir, copyFile, writeFile } from 'node:fs/promises'
import { resolve, basename } from 'node:path'
import { getGCRunnerFrame } from './gc-frame.mjs'
import { withinWitnessBudget } from './gc-witness-budget.mjs'

let serial = 0
const errorText = (error) => String(error?.stack || error)
const consume = (promise) => {
  void promise.catch(() => {})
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
  const report = {
    label: request.label,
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
      rootPathsMayIncludeInspectorReferences: true,
      absentTargetIsNoWitness: true,
      nativeOperationCancelled: false,
      nativeOperationMayOutliveBudget: observerInstalled,
      devToolsPriorStateWithoutReceipt: observerInstalled
        ? 'unknown'
        : 'not-requested',
      lateHandleDisposal: observerInstalled
        ? 'requested-on-settlement'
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
    if (request.primary.nativeCollected && request.primary.capturedCollected) {
      report.status = 'primary-passed-no-heap-requested'
      return
    }
    if (
      !/^__hti_css_animation_gc_witness_\d+_\d+$/.test(
        request.registryKey || '',
      )
    )
      throw new Error('Invalid witness registry key')
    target = await withinWitnessBudget(
      () => getGCRunnerFrame(page),
      operationDeadline,
    )
    // Sequential processing shares this same absolute deadline. Never restart
    // its budget for the second primary failure.
    const roles = ['native', 'captured']
    for (let index = 0; index < roles.length; index += 1) {
      const role = roles[index]
      if (request.primary[`${role}Collected`]) continue
      const attempt = { role, status: 'no-witness' }
      report.attempts.push(attempt)
      let handle,
        properties,
        abandoned = false
      try {
        const pendingHandle = target.evaluateHandle(
          ({ key, role }) => {
            const reference = globalThis[key]?.[role]
            if (!reference)
              throw new Error('Witness WeakRef registry is unavailable')
            return { __codexHeap: true, reference }
          },
          { key: request.registryKey, role },
        )
        consume(
          pendingHandle.then((late) => {
            if (abandoned) consume(late.dispose())
          }),
        )
        handle = await withinWitnessBudget(
          () => pendingHandle,
          operationDeadline,
        )
        report.heapRequested = true
        const pendingProperties = handle.getProperties()
        consume(
          pendingProperties.then((late) => {
            if (abandoned)
              late.forEach((property) => consume(property.dispose()))
          }),
        )
        properties = await withinWitnessBudget(
          () => pendingProperties,
          operationDeadline,
        )
        const value = properties.get('__codex_heap_paths')
        if (!value) throw new Error('Patched Juggler heap result is missing')
        const graph = JSON.parse(
          await withinWitnessBudget(() => value.jsonValue(), operationDeadline),
        )
        attempt.graph = graph
        if (graph.file) {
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
      } finally {
        abandoned = true
        properties?.forEach((property) => consume(property.dispose()))
        if (handle) consume(handle.dispose())
      }
    }
    report.status = report.attempts.some(
      (attempt) => attempt.status === 'postfailure-target-witness',
    )
      ? 'postfailure-witness-only'
      : 'no-witness'
  } catch (error) {
    report.error = errorText(error)
  } finally {
    report.finishedUTC = new Date().toISOString()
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
    } catch (error) {
      console.warn(
        'CSS animation GC witness report incomplete',
        basename(folder),
        errorText(error),
      )
    }
  }
}
