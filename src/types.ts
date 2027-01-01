export interface Options {
  /** Exclude matching elements and their descendants from the copy. */
  exclude?: readonly string[]
  /** Transform the detached copy before its resources are discovered. */
  onClone?: CloneTransform
  /** Synchronously edit each detached element after its children and styles are copied. */
  onCloneNode?: (original: CaptureNode, copy: CaptureNode) => void
  /** Select computed properties for one element and its pseudo-elements. */
  stylePropertiesForNode?: (node: CaptureNode) => readonly string[] | undefined
  /** Resource configuration scoped to this capture. */
  resources?: ResourceOptions
  /** Extensions run in registration order. Duplicate names are rejected. */
  plugins?: readonly CapturePlugin[]
  /** Cancel capture creation and subsequent output operations. */
  signal?: AbortSignal
  /** Timeout per operation in milliseconds; 0 disables it. Default: 30000. */
  timeout?: number
  /** Yield interval during cloning and between resource steps in milliseconds. Default: 16. Set 0 to disable. */
  cloneTimeSliceMs?: number
  /** Rasterize the frozen SVG this many times and use the last result. Overrides the browser default. */
  stabilizationAttempts?: number
  /** Observe capture stages, warnings, and completed outputs. */
  onEvent?: (event: CaptureEvent) => void
  /**
   * Width in pixels to be applied to node before rendering.
   */
  width?: number
  /**
   * Height in pixels to be applied to node before rendering.
   */
  height?: number
  /**
   * A string value for the background color, any valid CSS color value.
   */
  backgroundColor?: string
  /**
   * Width in pixels to be applied to canvas on export.
   */
  canvasWidth?: number
  /**
   * Height in pixels to be applied to canvas on export.
   */
  canvasHeight?: number
  /**
   * An object whose properties to be copied to node's style before rendering.
   */
  style?: Partial<CSSStyleDeclaration>
  /**
   * An array of style properties to be copied to node's style before rendering.
   * For performance-critical scenarios, users may want to specify only the
   * required properties instead of all styles.
   */
  includeStyleProperties?: string[]
  /**
   * A function taking DOM node as argument. Should return `true` if passed
   * node should be included in the output. Excluding node means excluding
   * it's children as well.
   */
  filter?: (domNode: HTMLElement) => boolean
  /**
   * A number between `0` and `1` indicating image quality (e.g. 0.92 => 92%)
   * of the JPEG image.
   */
  quality?: number
  /** JPEG print density in dots per inch. Use an integer from 1 to 65535. */
  jpegDpi?: number
  /**
   * Set to `true` to append the current time as a query string to URL
   * requests to enable cache busting. Blob URLs and video posters with
   * fragment-free data URLs stay unchanged.
   */
  cacheBust?: boolean
  /** Full URL is the resource identity by default. Set false for legacy query stripping. */
  includeQueryParams?: boolean
  /**
   * A replacement data URL for a failed image fetch. Use a transparent
   * image to leave the area empty. By default, an unhandled failure to
   * load or decode an `<img>` rejects capture.
   */
  imagePlaceholder?: string
  /**
   * The pixel ratio of captured image. Defalut is the actual pixel ratio of
   * the device. Set 1 to use as initial-scale 1 for the image
   */
  pixelRatio?: number
  /** Wait for the source document's font layout before measuring. Default: false. */
  waitForFonts?: boolean
  /**
   * Option to skip the fonts download and embed.
   */
  skipFonts?: boolean
  /**
   * Return false to skip a stylesheet when discovering fonts.
   * The href is null for inline and constructed stylesheets.
   */
  stylesheetFilter?: (stylesheet: { readonly href: string | null }) => boolean
  /**
   * The preferred font format. If specified all other font formats are ignored.
   */
  preferredFontFormat?:
    | 'woff'
    | 'woff2'
    | 'truetype'
    | 'opentype'
    | 'embedded-opentype'
    | 'svg'
    | string
  /**
   * A CSS string to specify for font embeds. If specified only this CSS will
   * be present in the resulting image. Use with `getFontEmbedCSS()` to
   * create embed CSS for use across multiple calls to library functions.
   */
  fontEmbedCSS?: string
  /**
   * A boolean to turn off auto scaling for truly massive images..
   */
  skipAutoScale?: boolean
  /**
   * A string indicating the image format. The default type is image/png; that type is also used if the given type isn't supported.
   */
  type?: string

  /**
   * The second parameter of `window.fetch` for the default resource fetch.
   * A function receives each resource request and returns the options for
   * that request, for example to send credentials to one origin only.
   */
  fetchRequestInit?: RequestInit | ResourceRequestInit
  /** Handle a detached image's load/decode failure; returned promises are awaited. */
  onImageErrorHandler?: OnErrorEventHandler
}

export type CaptureNode = HTMLElement | SVGElement

export interface ExtensionContext {
  readonly signal: AbortSignal
}

export interface CloneContext extends ExtensionContext {
  readonly root: CaptureNode
}

export type CloneTransform = (context: CloneContext) => void | Promise<void>

export type ResourceKind = 'image' | 'font' | 'stylesheet'

export interface ResourceRequest {
  readonly url: string
  readonly kind: ResourceKind
  readonly contentType?: string
}

/**
 * Return the `fetch` options for one default resource request, or `undefined`
 * for the browser defaults. A returned `signal` is ignored; use the `signal`
 * option to cancel a capture. A thrown error rejects the capture like an error
 * from a resource resolver.
 */
export type ResourceRequestInit = (
  request: ResourceRequest,
) => RequestInit | undefined

export type ResourceResolver = (
  request: ResourceRequest,
  context: ExtensionContext,
) => Blob | undefined | Promise<Blob | undefined>

export interface ResourceOptions {
  /** Return undefined to continue with plugins and then the default fetch. */
  resolve?: ResourceResolver
}

export interface CapturePlugin {
  readonly name: string
  readonly transformClone?: CloneTransform
  readonly resolveResource?: ResourceResolver
}

export type ResourceFailureReason =
  'http' | 'network' | 'resolver' | 'decode' | 'unavailable'

export type ResourceFallback =
  | 'placeholder'
  | 'omit'
  | 'preserve'
  | 'fallback-source'
  | 'image-error-handler'
  | 'reject'

export type CaptureDiagnostic =
  | {
      readonly code: 'resource-error'
      readonly message: string
      readonly resource: string
      readonly kind: ResourceKind
      readonly reason: ResourceFailureReason
      /** The HTTP status, if the browser returned an unsuccessful response. */
      readonly status?: number
      /** Handling selected for this failure. A later decode can fail separately. */
      readonly fallback: ResourceFallback
    }
  | {
      readonly code: 'canvas-auto-scaled'
      readonly message: string
      readonly resource: 'canvas'
      readonly requestedWidth: number
      readonly requestedHeight: number
      readonly actualWidth: number
      readonly actualHeight: number
    }

export type CaptureStage =
  'clone' | 'transform' | 'resources' | 'serialize' | 'render'

export type CaptureEvent =
  | { readonly type: 'stage'; readonly stage: CaptureStage }
  | { readonly type: 'warning'; readonly diagnostic: CaptureDiagnostic }
  | { readonly type: 'output'; readonly output: CaptureOutput }

export interface EncodingOptions {
  type?: string
  quality?: number
  /** JPEG print density in dots per inch. Use an integer from 1 to 65535. */
  jpegDpi?: number
}

export interface CaptureRegion {
  /** Horizontal offset from the capture's left edge in CSS pixels. */
  readonly x: number
  /** Vertical offset from the capture's top edge in CSS pixels. */
  readonly y: number
  readonly width: number
  readonly height: number
}

/** Output dimensions are in CSS pixels for SVG and bitmap pixels otherwise. */
export type CaptureOutput = {
  readonly width: number
  readonly height: number
} & (
  | { readonly kind: 'svg' }
  | {
      readonly kind: 'raster'
      readonly requestedWidth: number
      readonly requestedHeight: number
    }
  | {
      readonly kind: 'region'
      readonly region: CaptureRegion
      readonly requiresFullRaster: boolean
    }
)

export interface CaptureCanvasOptions {
  /** A region within the capture's CSS bounds. */
  readonly region?: CaptureRegion
}

export interface Capture {
  readonly width: number
  readonly height: number
  readonly diagnostics: readonly CaptureDiagnostic[]
  /** Whether region output needs the full bitmap, even if it is already cached. */
  readonly regionRequiresFullRaster: boolean
  toSvg(): Promise<string>
  /** Returns an independently writable canvas of the capture or its region. */
  toCanvas(options?: CaptureCanvasOptions): Promise<HTMLCanvasElement>
  toPng(): Promise<string>
  toJpeg(options?: Pick<EncodingOptions, 'quality' | 'jpegDpi'>): Promise<string>
  toBlob(options?: EncodingOptions): Promise<Blob | null>
  toImageData(): Promise<ImageData>
  toPixelData(): Promise<Uint8ClampedArray>
  dispose(): void
}

export interface Renderer {
  capture(node: CaptureNode, options?: Options): Promise<Capture>
  toSvg(node: CaptureNode, options?: Options): Promise<string>
  toCanvas(node: CaptureNode, options?: Options): Promise<HTMLCanvasElement>
  toPng(node: CaptureNode, options?: Options): Promise<string>
  toJpeg(node: CaptureNode, options?: Options): Promise<string>
  toBlob(node: CaptureNode, options?: Options): Promise<Blob | null>
  toPixelData(node: CaptureNode, options?: Options): Promise<Uint8ClampedArray>
  toImageData(node: CaptureNode, options?: Options): Promise<ImageData>
  getFontEmbedCSS(node: CaptureNode, options?: Options): Promise<string>
  /** Cancels outstanding work and disposes captures owned by this renderer. */
  dispose(): void
}
