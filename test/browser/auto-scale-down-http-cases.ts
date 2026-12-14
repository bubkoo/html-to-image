export const autoScaleDownHTTPCases = [
  {
    mode: 'http-stable',
    selected: 'chosen',
    captureRequests: [['chosen', 200, false]],
  },
  {
    mode: 'http-small',
    selected: 'fallback',
    captureRequests: [['small', 200, false]],
  },
  {
    mode: 'http-missing',
    selected: 'fallback',
    captureRequests: [['missing', 404, false]],
  },
  {
    mode: 'http-cors',
    selected: 'chosen',
    captureRequests: [['chosen', 200, true]],
  },
  {
    mode: 'http-cors-denied',
    selected: 'fallback',
    captureRequests: [],
  },
  {
    mode: 'http-cors-revoked',
    selected: 'fallback',
    captureRequests: [['chosen', 200, false]],
  },
] as const
