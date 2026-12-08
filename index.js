/**
 * Host half of conversation-find.
 *
 * Owns one authenticated exact Fetch route over the live-preferred session
 * corpus. The browser sends `{ sessionId, query, limit }` and receives ranked
 * current-surface event hits; older history is never shipped wholesale.
 * The Client half owns rendering, history paging (`loadThrough`) and jumping.
 */

export const inject = ['connection']

/** Absolute route below `/api`; the browser addresses its document-relative form. */
const SEARCH_PATH = '/api/conversationFind.search'

const MAX_QUERY_CHARS = 512
const DEFAULT_LIMIT = 30
const MAX_LIMIT = 60
/** Bound provider pages used to refill after shadowed hits are dropped. */
const MAX_PAGES = 3
const SKIP_EVENT_TYPES = new Set(['system/message'])

/**
 * Register the search route.
 * @param {any} ctx - Host context carrying `connection` and, lazily, `sessionQuery`.
 */
export function apply(ctx) {
  ctx.connection.fetch.register({
    path: SEARCH_PATH,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => searchResponse(ctx, request),
  })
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

  try {
    const items = []
    let cursor
    let hasMore = false
    for (let pageIndex = 0; pageIndex < MAX_PAGES; pageIndex += 1) {
      const page = await sessionQuery.searchEvents({
        sessionId: spec.sessionId,
        query: spec.query,
        limit: spec.limit,
        ...(cursor === undefined ? {} : { cursor }),
      }, { signal: request.signal })
      for (const hit of page.items) {
        // Hidden replaced surfaces and system prompts are no longer part of the conversation.
        if (hit.surface !== 'current' || SKIP_EVENT_TYPES.has(hit.type)) continue
        items.push({
          seq: hit.seq,
          type: hit.type,
          time: hit.time,
          snippet: hit.snippet,
        })
        if (items.length >= spec.limit) break
      }
      if (items.length >= spec.limit) {
        hasMore = page.nextCursor !== undefined
        break
      }
      if (page.nextCursor === undefined) {
        hasMore = false
        break
      }
      cursor = page.nextCursor
      hasMore = true
    }
    return json(200, { items, hasMore })
  } catch (error) {
    const code = typeof error?.code === 'string' ? error.code : 'SESSION_QUERY_FAILED'
    const status = code === 'SESSION_QUERY_SEARCH_DISABLED'
      ? 501
      : code === 'SESSION_QUERY_SESSION_NOT_FOUND'
        ? 404
        : code === 'SESSION_QUERY_INVALID_QUERY' || code === 'SESSION_QUERY_INVALID_LIMIT'
          ? 400
          : 502
    return json(status, { error: 'search-failed', code })
  }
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
