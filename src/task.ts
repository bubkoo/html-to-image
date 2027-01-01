import { CSSAnimationSnapshots } from './css-animation-snapshots.js'
import { queryCaptureRoot, readDOMMethod, readDOMProperty } from './dom.js'
import { readDocumentProperty } from './document.js'
import type {
  CaptureDiagnostic,
  CaptureOutput,
  CaptureStage,
  ExtensionContext,
  Options,
} from './types.js'
import { ResourceLoader } from './resource-loader.js'
import type { EmbeddedImagePhase } from './webkit-fractional-grid.js'
import type { FractionalFixedTransform } from './root-fixed-origin.js'

const tasks = new WeakMap<Options, CaptureTask>()

export function getTask(options: Options) {
  return tasks.get(options)
}

export function copyOptions(
  defaults: Options,
  overrides: Options = {},
): Options {
  const options = { ...defaults, ...overrides }
  options.style = { ...defaults.style, ...overrides.style }
  options.resources = { ...defaults.resources, ...overrides.resources }
  options.plugins = [
    ...(defaults.plugins || []),
    ...(overrides.plugins || []),
  ].map((plugin) => Object.freeze({ ...plugin }))
  options.exclude = options.exclude ? [...options.exclude] : undefined
  options.includeStyleProperties = options.includeStyleProperties
    ? [...options.includeStyleProperties]
    : undefined
  if (
    options.fetchRequestInit &&
    typeof options.fetchRequestInit !== 'function'
  ) {
    options.fetchRequestInit = {
      ...options.fetchRequestInit,
      headers: new Headers(options.fetchRequestInit.headers),
    }
  }
  return options
}

export class CaptureTask {
  readonly cssAnimations = new CSSAnimationSnapshots()
  readonly disabledStyles: HTMLElement[] = []
  slotPriorities?: [CSSStyleDeclaration, string][]
  naturalSecondLayers?: WeakSet<Element>

  progressAuthorStyles?: WeakMap<Document, string[] | null>
  readonly textStroke = {
    rules: new WeakMap<Node, boolean>(),
    ancestors: new WeakSet<Element>(),
  }

  getSVGTransform() {
    if (!this.cssAnimations.eligible) {
      this.cssAnimations.clear()
      return undefined
    }
    return this.transformSVG.bind(this)
  }

  private transformSVG(svg: SVGElement) {
    return this.cssAnimations.transform(svg, () => this.check())
  }

  svgShapeGrid?: EmbeddedImagePhase

  svgShapePaint = false

  readonly fractionalFixed = new Map<string, FractionalFixedTransform>()

  recordFractionalFixed(plan?: ReadonlyMap<string, FractionalFixedTransform>) {
    if (!plan?.size) return
    plan.forEach((value, element) => this.fractionalFixed.set(element, value))
  }

  readonly controller = new AbortController()

  readonly context: ExtensionContext

  readonly resources: ResourceLoader

  readonly diagnostics: CaptureDiagnostic[] = []

  paintRoots?: WeakMap<Element, Node>

  private cloneSources = new WeakMap<Element, Element>()

  private clonedSources = new WeakSet<Element>()

  private clonedStyles: {
    rule: string
    owner?: string
    insetScrollbarShadow: boolean
  }[] = []

  addClonedStyle(rule: string, owner?: string, insetScrollbarShadow = false) {
    this.clonedStyles.push({ rule, owner, insetScrollbarShadow })
  }

  getClonedStyles(root: Element) {
    const styles = this.clonedStyles.filter(
      ({ owner }) =>
        !owner ||
        queryCaptureRoot(root, 'matches', owner) ||
        queryCaptureRoot(root, 'querySelector', owner),
    )
    return {
      text: styles.map(({ rule }) => rule).join('\n'),
      insetScrollbarShadow: styles.some((style) => style.insetScrollbarShadow),
    }
  }

  private excludedSources = new WeakSet<Node>()

  excludeSource(node: Node) {
    this.excludedSources.add(node)
  }

  isExcludedSource(node: Node) {
    let current: Node | null = node
    while (current) {
      if (this.excludedSources.has(current)) return true
      current =
        readDOMProperty(current, 'parentNode') ||
        readDOMProperty(current as ShadowRoot, 'host') ||
        null
    }
    return false
  }

  registerClone(copy: Element, source: Element) {
    this.cloneSources.set(copy, source)
    this.clonedSources.add(source)
  }

  getCloneSource(copy: Element) {
    return this.cloneSources.get(copy)
  }

  hasClonedSource(source: Element) {
    return this.clonedSources.has(source)
  }

  clearCloneSources() {
    this.disabledStyles.length = 0
    this.slotPriorities = undefined
    this.paintRoots = undefined
    this.cloneSources = new WeakMap()
    this.clonedSources = new WeakSet()
    this.excludedSources = new WeakSet()
  }

  clearSnapshotResources() {
    this.cssAnimations.clear()
    this.fractionalFixed.clear()
    this.naturalSecondLayers = undefined
    this.svgShapeGrid = undefined
    this.svgShapePaint = false
    this.clonedStyles = []
    this.resources.clear()
  }

  private inheritedStyles = new WeakMap<
    Element,
    { style: CSSStyleDeclaration; values: Map<string, string> }
  >()

  private cleanups: (() => void)[] = []

  private disposed = false

  private cloneSliceStartedAt?: number

  constructor(readonly options: Options) {
    const names = new Set<string>()
    options.plugins?.forEach(({ name }) => {
      if (!name || names.has(name)) {
        throw new Error(`Capture plugin names must be unique: "${name}"`)
      }
      names.add(name)
    })
    if (
      options.timeout != null &&
      (!Number.isFinite(options.timeout) || options.timeout < 0)
    ) {
      throw new Error('Capture timeout must be a finite, non-negative number')
    }
    if (
      options.cloneTimeSliceMs != null &&
      (!Number.isFinite(options.cloneTimeSliceMs) ||
        options.cloneTimeSliceMs < 0)
    ) {
      throw new Error('cloneTimeSliceMs must be a finite, non-negative number')
    }
    if (
      options.stabilizationAttempts != null &&
      (!Number.isInteger(options.stabilizationAttempts) ||
        options.stabilizationAttempts < 1 ||
        options.stabilizationAttempts > 10)
    ) {
      throw new Error('stabilizationAttempts must be an integer from 1 to 10')
    }
    this.context = Object.freeze({ signal: this.controller.signal })
    this.resources = new ResourceLoader(options, this.context, (diagnostic) =>
      this.warn(diagnostic),
    )
    const init = options.fetchRequestInit
    const signals = [
      options.signal,
      typeof init === 'function' ? undefined : init?.signal,
    ]
    signals.forEach((signal) => {
      if (!signal) return
      const abort = () => this.controller.abort(signal.reason)
      if (signal.aborted) abort()
      else {
        signal.addEventListener('abort', abort, { once: true })
        this.cleanups.push(() => signal.removeEventListener('abort', abort))
      }
    })
    tasks.set(options, this)
  }

  warn(diagnostic: CaptureDiagnostic) {
    this.diagnostics.push(diagnostic)
    this.options.onEvent?.(Object.freeze({ type: 'warning', diagnostic }))
  }

  check() {
    if (this.disposed) throw new Error('Capture has been disposed')
    if (this.controller.signal.aborted) {
      throw this.controller.signal.reason
    }
  }

  getInheritedStyleValue(node: Element, name: string): string {
    let cached = this.inheritedStyles.get(node)
    if (!cached) {
      cached = {
        style: readDOMMethod(
          readDocumentProperty(
            readDOMProperty(node, 'ownerDocument'),
            'defaultView',
          ) || window,
          'getComputedStyle',
        )(node),
        values: new Map(),
      }
      this.inheritedStyles.set(node, cached)
    }
    if (!cached.values.has(name)) {
      cached.values.set(
        name,
        readDOMMethod(cached.style, 'getPropertyValue')(name),
      )
    }
    return cached.values.get(name)!
  }

  clearInheritedStyles() {
    this.inheritedStyles = new WeakMap()
  }

  maybeYieldClone(): Promise<void> | undefined {
    const slice = this.options.cloneTimeSliceMs ?? 16
    if (slice === 0) return undefined
    const now = performance.now()
    if (this.cloneSliceStartedAt == null) {
      this.cloneSliceStartedAt = now
      return undefined
    }
    if (now - this.cloneSliceStartedAt < slice) return undefined
    // A message task yields to the event loop without a timer delay.
    return new Promise<void>((resolve) => {
      const channel = new MessageChannel()
      channel.port1.onmessage = () => {
        channel.port1.close()
        channel.port2.close()
        resolve()
      }
      channel.port2.postMessage(undefined)
    }).then(() => {
      this.check()
      this.cloneSliceStartedAt = performance.now()
    })
  }

  stage(stage: CaptureStage) {
    this.check()
    this.options.onEvent?.(Object.freeze({ type: 'stage', stage }))
    this.check()
  }

  output(output: CaptureOutput) {
    this.check()
    this.options.onEvent?.(
      Object.freeze({ type: 'output', output: Object.freeze(output) }),
    )
    this.check()
  }

  async run<T>(operation: () => Promise<T>): Promise<T> {
    this.check()
    const { signal } = this.controller
    return new Promise<T>((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | undefined
      const clean = () => {
        if (timer != null) clearTimeout(timer)
        signal.removeEventListener('abort', abort)
      }
      const abort = () => {
        clean()
        reject(
          signal.aborted
            ? signal.reason
            : new DOMException('Capture aborted', 'AbortError'),
        )
      }
      signal.addEventListener('abort', abort, { once: true })
      const timeout = this.options.timeout ?? 30000
      if (timeout > 0) {
        timer = setTimeout(() => {
          this.controller.abort(
            new DOMException('Capture timed out', 'TimeoutError'),
          )
        }, timeout)
      }
      Promise.resolve()
        .then(() => {
          this.check()
          return operation()
        })
        .then(
          (value) => {
            clean()
            if (signal.aborted) abort()
            else resolve(value)
          },
          (error) => {
            clean()
            reject(error)
          },
        )
    })
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.clearSnapshotResources()
    this.controller.abort(new DOMException('Capture disposed', 'AbortError'))
    this.cleanups.forEach((cleanup) => cleanup())
    this.cleanups = []
    this.clearInheritedStyles()
    this.clearCloneSources()
    // Weak entries expire with options. Pending async stages still need to see
    // this disposed task so they cannot resume work after cancellation.
  }
}
