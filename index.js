/**
 * Host half of conversation-find.
 *
 * Owns one authenticated exact Fetch route over the live-preferred session
 * corpus. The browser sends `{ sessionId, query, limit }` and receives ranked
 * current-surface event hits; older history is never shipped wholesale.
 * The Client half owns rendering, history paging (`loadThrough`) and jumping.
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const inject = ['connection']

/** Absolute route below `/api`; the browser addresses its document-relative form. */
const SEARCH_PATH = '/api/conversationFind.search'
const UPDATE_PATH = '/api/conversationFind.update'

/** Public release feed; the update check sends no conversation data or credentials. */
const RELEASES_API = 'https://api.github.com/repos/ZERO4OREZ/dsh-CtrlF-CmdF/releases/latest'
const UPDATE_TTL_MS = 6 * 60 * 60 * 1000
const UPDATE_RETRY_MS = 30 * 60 * 1000
const UPDATE_TIMEOUT_MS = 5000

/** Installed bundle version from the package manifest beside this Host module. */
const PLUGIN_VERSION = readVersion()


const MAX_QUERY_CHARS = 512
const DEFAULT_LIMIT = 30
const MAX_LIMIT = 60
/** Bound provider pages used to refill after shadowed hits are dropped. */
const MAX_PAGES = 3
/** Background warm-up delay so activation does not compete with app startup. */
const WARM_DELAY_MS = 1500
/** A benign query: the provider opens and reconciles its index before ranking. */
const WARM_QUERY = 'conversation'
const SKIP_EVENT_TYPES = new Set(['system/message'])

/**
 * Register the search route.
 * @param {any} ctx - Host context carrying `connection` and, lazily, `sessionQuery`.
 */
export function apply(ctx) {
  const updateCache = { checkedAt: 0, failedAt: 0, latest: null, url: null }
  ctx.connection.fetch.register({
    path: SEARCH_PATH,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => searchResponse(ctx, request),
  })
  ctx.connection.fetch.register({
    path: UPDATE_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: () => updateResponse(updateCache),
  })
  // Open and reconcile the isolated index before the first find bar use.
  // Failures are silent: the next explicit search retries the observation.
  ctx.effect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => { void warmIndex(ctx, controller.signal) }, WARM_DELAY_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, 'conversation-find: index warm-up')
}

/**
 * Trigger the provider's first-search reconciliation without a client request.
 * @param {any} ctx
 * @param {AbortSignal} signal
 * @returns {Promise<void>}
 */
async function warmIndex(ctx, signal) {
  const sessionQuery = ctx.get('sessionQuery')
  if (sessionQuery === undefined) return
  try {
    const sessions = await sessionQuery.listSessions(signal)
    for (const record of sessions.slice(0, 3)) {
      try {
        await sessionQuery.searchEvents({
          sessionId: record.header.id,
          query: WARM_QUERY,
          limit: 1,
        }, { signal })
        return
      } catch {
        if (signal.aborted) return
      }
    }
  } catch {}
}

/**
 * Answer one search request.
 * @param {any} ctx
 * @param {Request} request
 * @returns {Promise<Response>}
 */
async function searchResponse(ctx, request) {
  let input
  try {
    input = await request.json()
  } catch {
    return json(400, { error: 'invalid-json' })
  }
  const spec = validate(input)
  if (spec.error !== undefined) return json(400, { error: spec.error })

  const sessionQuery = ctx.get('sessionQuery')
  if (sessionQuery === undefined) {
    return json(503, { error: 'unavailable', code: 'SESSION_QUERY_UNAVAILABLE' })
  }

  const first = await collectHits(sessionQuery, spec, request.signal).catch(error => ({ failure: error }))
  if (first.failure === undefined) return json(200, first)

  const code = codeOf(first.failure)
  // A live Turn can change the persistence snapshot while the first index
  // observation runs. One short retry usually finds a quiet cut.
  if (RETRYABLE_CODES.has(code) && !request.signal.aborted) {
    await delay(400)
    if (!request.signal.aborted) {
      try {
        return json(200, await collectHits(sessionQuery, spec, request.signal))
      } catch (retryError) {
        return errorResponse(retryError)
      }
    }
  }
  return errorResponse(first.failure)
}

const RETRYABLE_CODES = new Set(['SESSION_QUERY_PERSISTENCE_FAILED', 'SESSION_QUERY_INDEX_FAILED'])

/**
 * @param {unknown} error
 * @returns {string}
 */
function codeOf(error) {
  return (error !== null && typeof error === 'object' && typeof error.code === 'string')
    ? error.code
    : 'SESSION_QUERY_FAILED'
}

/**
 * @param {unknown} error
 * @returns {Response}
 */
function errorResponse(error) {
  const code = codeOf(error)
  const status = code === 'SESSION_QUERY_SEARCH_DISABLED'
    ? 501
    : code === 'SESSION_QUERY_SESSION_NOT_FOUND'
      ? 404
      : code === 'SESSION_QUERY_INVALID_QUERY' || code === 'SESSION_QUERY_INVALID_LIMIT'
        ? 400
        : 502
  return json(status, { error: 'search-failed', code })
}

/**
 * Query the provider, drop hidden surfaces, and refill up to MAX_PAGES.
 * @param {any} sessionQuery
 * @param {{ sessionId: string, query: string, limit: number }} spec
 * @param {AbortSignal} signal
 * @returns {Promise<{ items: unknown[], hasMore: boolean }>}
 */
async function collectHits(sessionQuery, spec, signal) {
  const items = []
  let cursor
  let hasMore = false
  for (let pageIndex = 0; pageIndex < MAX_PAGES; pageIndex += 1) {
    const page = await sessionQuery.searchEvents({
      sessionId: spec.sessionId,
      query: spec.query,
      limit: spec.limit,
      ...(cursor === undefined ? {} : { cursor }),
    }, { signal })
    let brokeAt = -1
    for (let index = 0; index < page.items.length; index += 1) {
      const hit = page.items[index]
      // Hidden replaced surfaces and system prompts are no longer part of the conversation.
      if (!isVisibleHit(hit)) continue
      items.push({
        seq: hit.seq,
        type: hit.type,
        time: hit.time,
        snippet: hit.snippet,
      })
      if (items.length >= spec.limit) {
        brokeAt = index
        break
      }
    }
    if (items.length >= spec.limit) {
      // A page can hold more current hits after the one that filled the
      // limit; the next cursor alone would under-report those.
      const remaining = brokeAt >= 0 && page.items
        .slice(brokeAt + 1)
        .some(isVisibleHit)
      hasMore = remaining || page.nextCursor !== undefined
      break
    }
    if (page.nextCursor === undefined) {
      hasMore = false
      break
    }
    cursor = page.nextCursor
    hasMore = true
  }
  return { items, hasMore }
}

/**
 * @param {number} milliseconds
 * @returns {Promise<void>}
 */
function delay(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds))
}

/**
 * @param {any} hit
 * @returns {boolean} whether the hit belongs to the current conversational surface.
 */
function isVisibleHit(hit) {
  return hit.surface === 'current' && !SKIP_EVENT_TYPES.has(hit.type)
}

/**
 * Read the installed version from the package manifest.
 * @returns {string | null}
 */
function readVersion() {
  try {
    const path = fileURLToPath(new URL('./package.json', import.meta.url))
    const version = JSON.parse(readFileSync(path, 'utf8')).version
    return typeof version === 'string' ? version : null
  } catch {
    return null
  }
}

/**
 * Recent release awareness for the find bar; cached in this Host process.
 * @param {{ checkedAt: number, failedAt: number, latest: string | null, url: string | null }} cache
 * @returns {Promise<Response>}
 */
async function updateResponse(cache) {
  const now = Date.now()
  if (now - cache.checkedAt < UPDATE_TTL_MS) {
    return json(200, updatePayload(cache))
  }
  if (now - cache.failedAt < UPDATE_RETRY_MS) {
    return json(200, { ...updatePayload(cache), error: 'check-failed' })
  }
  try {
    const response = await fetch(RELEASES_API, {
      headers: {
        accept: 'application/vnd.github+json',
        'user-agent': 'dsh-conversation-find/' + (PLUGIN_VERSION ?? 'unknown'),
      },
      signal: AbortSignal.timeout(UPDATE_TIMEOUT_MS),
    })
    if (!response.ok) throw new Error('release check failed')
    const release = await response.json()
    const tag = typeof release.tag_name === 'string' ? release.tag_name.replace(/^v/i, '') : null
    if (tag === null) throw new Error('release tag missing')
    cache.checkedAt = now
    cache.failedAt = 0
    cache.latest = tag
    cache.url = typeof release.html_url === 'string' ? release.html_url : null
    return json(200, updatePayload(cache))
  } catch {
    cache.failedAt = now
    return json(200, { ...updatePayload(cache), error: 'check-failed' })
  }
}

/**
 * @param {{ checkedAt: number, failedAt: number, latest: string | null, url: string | null }} cache
 * @returns {{ current: string | null, latest: string | null, available: boolean, url: string | null }}
 */
function updatePayload(cache) {
  const current = PLUGIN_VERSION
  const latest = cache.latest
  const available = current !== null
    && latest !== null
    && compareVersions(latest, current) > 0
  return { current, latest, available, url: cache.url }
}

/**
 * Compare dotted numeric versions; a missing segment counts as zero.
 * @param {string} left
 * @param {string} right
 * @returns {number}
 */
function compareVersions(left, right) {
  const split = value => String(value)
    .trim()
    .replace(/^v/i, '')
    .split('-')[0]
    .split('.')
    .map(part => Number.parseInt(part, 10) || 0)
  const a = split(left)
  const b = split(right)
  const length = Math.max(a.length, b.length)
  for (let index = 0; index < length; index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0)
    if (difference !== 0) return difference
  }
  return 0
}

/**
 * Validate the request body.
 * @param {unknown} input
 * @returns {{ sessionId: string, query: string, limit: number, error?: string }}
 */
function validate(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'invalid-body', sessionId: '', query: '', limit: DEFAULT_LIMIT }
  }
  const sessionId = input.sessionId
  if (typeof sessionId !== 'string' || sessionId.length === 0 || sessionId.length > 512) {
    return { error: 'invalid-session', sessionId: '', query: '', limit: DEFAULT_LIMIT }
  }
  const query = typeof input.query === 'string' ? input.query.trim() : ''
  if (query === '' || query.length > MAX_QUERY_CHARS) {
    return { error: 'invalid-query', sessionId: '', query: '', limit: DEFAULT_LIMIT }
  }
  const rawLimit = input.limit
  const limit = typeof rawLimit === 'number' && Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(MAX_LIMIT, Math.floor(rawLimit)))
    : DEFAULT_LIMIT
  return { sessionId, query, limit }
}

/**
 * @param {number} status
 * @param {unknown} body
 * @returns {Response}
 */
function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}
