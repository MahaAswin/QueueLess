import { getApiBaseUrl } from '../api/config';

export type GoogleAuthStage =
  | 'AUTH_START'
  | 'GOOGLE_AUTH_OPENED'
  | 'GOOGLE_CALLBACK_RECEIVED'
  | 'ID_TOKEN_RECEIVED'
  | 'BACKEND_REQUEST_STARTED'
  | 'BACKEND_RESPONSE_RECEIVED'
  | 'JWT_STORED'
  | 'NAVIGATION_COMPLETED';

let traceStartMs: number | null = null;
let lastStageMs: number | null = null;

function formatDetails(details?: Record<string, string | number | boolean | undefined>): string {
  if (!details) return '';
  return Object.entries(details)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}=${String(v)}`)
    .join(' ');
}

export function startGoogleAuthTrace(platform: 'android-native' | 'web', mode: 'login' | 'register'): void {
  const now = performance.now();
  traceStartMs = now;
  lastStageMs = now;
  const backendUrl = getApiBaseUrl() || '(relative-origin)';
  console.info(
    `[QueueLessGoogleAuth] ts=${new Date().toISOString()} stage=AUTH_START stageMs=0 totalMs=0 platform=${platform} mode=${mode} backendUrl=${backendUrl}`
  );
}

export function logGoogleAuthStage(
  stage: GoogleAuthStage,
  details?: Record<string, string | number | boolean | undefined>
): void {
  const now = performance.now();
  if (traceStartMs === null) {
    traceStartMs = now;
  }
  const prev = lastStageMs ?? now;
  const stageMs = Math.round(now - prev);
  const totalMs = Math.round(now - traceStartMs);
  lastStageMs = now;

  const extra = formatDetails(details);
  const suffix = extra ? ` ${extra}` : '';
  console.info(
    `[QueueLessGoogleAuth] ts=${new Date().toISOString()} stage=${stage} stageMs=${stageMs} totalMs=${totalMs}${suffix}`
  );
}
