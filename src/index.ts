import { collectSnapshot, emptyState, handleApi, jsonResponse, publicSnapshot, SECURITY_HEADERS, snapshotNeedsIngest, sourceCollectors } from '../server/service.mjs'
import { acquireLease, appendJevShadowEntries, readRecentJevShadowEntries, readState, releaseLease, saveState } from './storage'
import { explainClientKey, handleExplainRequest } from '../server/explain.mjs'
import { handleDemoApi, isDemoRequest } from '../server/demo.mjs'
import { jevShadowEnabled, shadowOpsEnvelope, triageAlertShadow } from '../server/jev-shadow.mjs'
import type { JevShadowEntry } from './relay-types'

export async function ingest(env: Env, collectors?: ReturnType<typeof sourceCollectors>): Promise<{ status: string }> {
  const token = crypto.randomUUID()
  if (!await acquireLease(env.DB, token, Date.now())) return { status: 'already-running' }
  try {
    const previous = await readState(env.DB)
    const apiKey = typeof env.DATA_GOV_IN_API_KEY === 'string' ? env.DATA_GOV_IN_API_KEY : undefined
    const next = await collectSnapshot(previous, collectors || sourceCollectors({ apiKey, cpcbEnabled: String(env.CPCB_ENABLED) === 'true' }))
    if (!await saveState(env.DB, token, next)) throw new Error('Ingestion lease expired')
    if (jevShadowEnabled(env)) {
      const { alerts } = publicSnapshot(next, Date.now())
      const generatedAt = next.generatedAt || new Date().toISOString()
      const entries: JevShadowEntry[] = []
      for (const alert of alerts) {
        const payload = await triageAlertShadow(alert, env)
        entries.push({ alertKey: payload.alertKey, generatedAt, payload })
        console.log(JSON.stringify({
          event: 'jev_shadow_triage',
          alertKey: payload.alertKey,
          provider: payload.provider,
          requestedModel: payload.requestedModel,
          model: payload.model,
          recommendation: payload.recommendation,
          confidenceBand: payload.confidenceBand,
          gate: payload.gate,
          hazardMismatch: payload.hazardMismatch,
        }))
      }
      await appendJevShadowEntries(env.DB, entries)
    }
    console.log(JSON.stringify({ event: 'ingestion_complete', generatedAt: next.generatedAt }))
    return { status: 'completed' }
  } finally {
    await releaseLease(env.DB, token)
  }
}

export function maybeScheduleRecovery(
  env: Env,
  state: Parameters<typeof snapshotNeedsIngest>[0],
  ctx: ExecutionContext,
  runIngest: (target: Env) => Promise<{ status: string }> = ingest,
): boolean {
  if (!['production', 'staging'].includes(env.ENVIRONMENT) || !snapshotNeedsIngest(state)) return false
  ctx.waitUntil(runIngest(env).then(
    () => undefined,
    () => console.error(JSON.stringify({ event: 'recovery_ingestion_failed' })),
  ))
  return true
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
      const path = new URL(request.url).pathname
      if (isDemoRequest(request)) {
        const response = await handleDemoApi(request) || jsonResponse(404, { error: 'Not found' })
        if (new URL(request.url).protocol === 'https:') response.headers.set('strict-transport-security', 'max-age=31536000')
        return response
      }
      if (path === '/api/jev/shadow') {
        if (!jevShadowEnabled(env)) return jsonResponse(404, { error: 'Jev shadow triage is disabled.' })
        const secure: Record<string, string> = new URL(request.url).protocol === 'https:'
          ? { 'strict-transport-security': 'max-age=31536000' }
          : {}
        if (request.method !== 'GET' && request.method !== 'HEAD') {
          return jsonResponse(405, { error: 'Method not allowed' }, { allow: 'GET, HEAD', ...secure })
        }
        const limit = Math.min(Math.max(Number(new URL(request.url).searchParams.get('limit') || 20), 1), 100)
        const entries = await readRecentJevShadowEntries(env.DB, limit)
        const response = jsonResponse(200, shadowOpsEnvelope(entries), secure)
        return request.method === 'HEAD' ? new Response(null, response) : response
      }
      if (path === '/api/explain') {
        const secrets = env as unknown as { GEMINI_API_KEY?: string, GEMINI_MODEL?: string }
        return handleExplainRequest(request, {
          GEMINI_API_KEY: secrets.GEMINI_API_KEY,
          GEMINI_MODEL: secrets.GEMINI_MODEL,
        }, { clientKey: explainClientKey(request.headers.get('cf-connecting-ip')) })
      }
      if (path === '/api' || path.startsWith('/api/')) {
        if (request.method !== 'GET' && request.method !== 'HEAD') return jsonResponse(405, { error: 'Method not allowed' }, { allow: 'GET, HEAD', ...(new URL(request.url).protocol === 'https:' ? { 'strict-transport-security': 'max-age=31536000' } : {}) })
        const staticApi = /^\/api(?:\/v1)?\/(?:meta|locations)$/.test(path)
        const state = staticApi ? emptyState() : await readState(env.DB)
        if (!staticApi) maybeScheduleRecovery(env, state, ctx)
        const firmsKey = typeof env.FIRMS_MAP_KEY === 'string' ? env.FIRMS_MAP_KEY : ''
        const situationalEnabled = String(env.SITUATIONAL_LAYERS_ENABLED) === 'true'
        const response = await handleApi(request, state, {
          environment: env.ENVIRONMENT,
          situationalEnabled,
          firmsMapKey: firmsKey,
          jevShadowEnabled: jevShadowEnabled(env),
        }) || jsonResponse(404, { error: 'Not found' })
        if (new URL(request.url).protocol === 'https:') response.headers.set('strict-transport-security', 'max-age=31536000')
        return response
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') return jsonResponse(405, { error: 'Method not allowed' }, { allow: 'GET, HEAD' })
      const asset = await env.ASSETS.fetch(request)
      const response = new Response(asset.body, asset)
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value)
      const url = new URL(request.url)
      if (env.ENVIRONMENT === 'production' && path === '/' &&
          url.origin === 'https://maharashtra-sachet.mangeshraut712.workers.dev' &&
          !url.search && response.headers.get('content-type')?.startsWith('text/html')) {
        const policy = SECURITY_HEADERS['content-security-policy']
          .replace("script-src 'self'", "script-src 'self' https://static.cloudflareinsights.com/beacon.min.js")
          .replace("connect-src 'self'", "connect-src 'self' https://cloudflareinsights.com/cdn-cgi/rum")
        response.headers.set('content-security-policy', policy)
      }
      if (url.protocol === 'https:') response.headers.set('strict-transport-security', 'max-age=31536000')
      return response
    } catch {
      console.error(JSON.stringify({ event: 'request_failed' }))
      return jsonResponse(503, { error: 'Relay data temporarily unavailable', status: 'unavailable' }, new URL(request.url).protocol === 'https:' ? { 'strict-transport-security': 'max-age=31536000' } : {})
    }
  },
  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    try {
      await ingest(env)
    } catch {
      console.error(JSON.stringify({ event: 'ingestion_failed' }))
      throw new Error('Ingestion failed')
    }
  },
} satisfies ExportedHandler<Env>
