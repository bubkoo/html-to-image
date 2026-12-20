export const autoScaleDownHTTPCases = [
  {
    mode: 'http-stable',
    diagnostics: [],
    selected: 'chosen',
    captureRequests: [['chosen', 200, false]],
  },
  {
    mode: 'http-small',
    diagnostics: [],
    selected: 'fallback',
    captureRequests: [['small', 200, false]],
  },
  {
    mode: 'http-missing',
    diagnostics: [
      {
        code: 'resource-error',
        kind: 'image',
        reason: 'http',
        status: 404,
        fallback: 'fallback-source',
      },
    ],
    selected: 'fallback',
    captureRequests: [['missing', 404, false]],
  },
  {
    mode: 'http-cors',
    diagnostics: [],
    selected: 'chosen',
    captureRequests: [['chosen', 200, true]],
  },
  {
    mode: 'http-cors-denied',
    diagnostics: [],
    selected: 'fallback',
    captureRequests: [],
  },
  {
    mode: 'http-cors-revoked',
    diagnostics: [
      {
        code: 'resource-error',
        kind: 'image',
        reason: 'network',
        fallback: 'fallback-source',
      },
    ],
    selected: 'fallback',
    captureRequests: [['chosen', 200, false]],
  },
] as const
