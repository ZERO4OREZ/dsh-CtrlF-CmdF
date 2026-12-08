window.__ModuleLoader__.load({
  id: '@local/conversation-find',
  factory(require) {
    const React = require('react')
    const { createPortal } = require('react-dom')
    const h = React.createElement

    /** Client locale namespace shared by the trigger, the panel, and its copy. */
    const NS = 'conversationFind'
    const HISTORY_LIMIT = 8
    const MAX_RESULTS = 200
    const NODE_TEXT_LIMIT = 6000
    const IS_MAC = /mac/i.test(navigator.platform)
    /** Document-relative exact route registered by this bundle's Host half. */
    /** Plugin context captured in apply(), used to resolve the live sessions service lazily. */
    let pluginContext
    const REPOSITORY_URL = 'https://github.com/ZERO4OREZ/dsh-CtrlF-CmdF'
    const REPOSITORY_LABEL = 'ZERO4OREZ/dsh-CtrlF-CmdF'
    const UPDATE_ROUTE = 'api/conversationFind.update'
    const UPDATE_OPT_OUT_KEY = 'dsh.conversationFind.updateCheck'
    const FIND_HIGHLIGHT_NAME = 'conversation-find-match'
    const HOST_SEARCH_ROUTE = 'api/conversationFind.search'
    const HOST_SEARCH_LIMIT = 40
    const HOST_SEARCH_DEBOUNCE_MS = 180
    const HOST_SEARCH_TIMEOUT_MS = 180000
/** Bound a single history jump so the panel cannot stay in 'loading'. */
const HISTORY_LOAD_TIMEOUT_MS = 20000
    const EMPTY_ITEMS = []
    const INITIAL_HOST_STATE = { status: 'idle', query: '', items: EMPTY_ITEMS, hasMore: false, code: null }

    /** Node kinds that carry no searchable prose (or duplicate another row). */
    const SKIP_KINDS = new Set(['system-prompt', 'turn-process', 'turn-tail', 'unknown'])
    /** Object keys whose values are identity, layout, or accounting rather than text. */
    const SKIP_KEYS = new Set([
      'id', 'callId', 'sessionId', 'kind', 'type', 'phase', 'status', 'role', 'time', 'timestamp',
      'turn', 'step', 'seq', 'anchorSeq', 'visibility', 'groupTree', 'location', 'key', 'target',
      'atSeq', 'usage', 'finalNode', 'provider', 'model', 'reasoningEffort', 'state', 'revision',
      'version', 'ttftMs', 'durationMs', 'tokens', 'cost',
    ])

    const KIND_LABEL = {
      user: 'kind.you',
      steering: 'kind.you',
      'assistant-step': 'kind.assistant',
      'tool-call': 'kind.tool',
      command: 'kind.command',
      'command-input': 'kind.command',
      context: 'kind.context',
      compaction: 'kind.compaction',
      'manual-compaction': 'kind.compaction',
      'model-retry': 'kind.retry',
      'turn-error': 'kind.error',
      'turn-max-tokens': 'kind.limit',
      'question-reply': 'kind.answer',
      'turn-trigger': 'kind.trigger',
      'workflow-run': 'kind.workflow',
    }

    /** Searchable Session event types mapped to the badge wording used by the panel. */
    const EVENT_LABEL = {
      'user/message': 'kind.you',
      'assistant/message': 'kind.assistant',
      'tool/call': 'kind.tool',
      'tool/result': 'kind.tool',
      'command/run': 'kind.command',
      'command/done': 'kind.command',
      'request/context': 'kind.context',
      'developer/message': 'kind.context',
      'system/message': 'kind.system',
      'compaction/summary': 'kind.compaction',
      'todo/write': 'kind.todo',
      'llm/retry': 'kind.retry',
    }

    const CSS = `
.dshcf-trigger-wrap{position:relative;display:inline-flex;flex:none;margin-left:4px}
.dshcf-trigger{display:inline-flex;flex:none;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:28px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.dshcf-trigger[aria-expanded="true"]{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}
@media (hover:hover){.dshcf-trigger:hover{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}}
.dshcf-trigger:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dshcf-panel{position:fixed;top:88px;right:20px;z-index:700;display:flex;flex-direction:column;width:min(440px,calc(100vw - 24px));max-height:min(560px,calc(100vh - 112px));border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:var(--dsw-elevation-prominent,0 16px 44px color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent));overflow:hidden}
.dshcf-head{display:flex;align-items:center;gap:8px;padding:7px 8px 7px 12px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.dshcf-icon{display:inline-flex;flex:none;color:var(--dsw-alias-label-secondary)}
.dshcf-input{flex:1;min-width:0;height:34px;padding:0;border:0;outline:none;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:34px}
.dshcf-input::placeholder{color:var(--dsw-alias-label-secondary)}
.dshcf-count{flex:none;color:var(--dsw-alias-label-secondary);font-size:11px;font-variant-numeric:tabular-nums;white-space:nowrap}
.dshcf-close{display:inline-flex;flex:none;align-items:center;justify-content:center;width:26px;height:26px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
@media (hover:hover){.dshcf-close:hover{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent)}}
.dshcf-close:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dshcf-body{flex:1;min-height:64px;overflow:auto;padding:4px;overscroll-behavior:contain}
.dshcf-body::-webkit-scrollbar{width:8px}
.dshcf-body::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l2);border-radius:8px}
.dshcf-row{display:flex;flex-direction:column;gap:3px;box-sizing:border-box;width:100%;padding:7px 9px;border:0;border-radius:10px;background:transparent;color:inherit;text-align:left;cursor:pointer}
.dshcf-row[aria-selected="true"]{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 13%,transparent)}
.dshcf-row:hover:not([aria-selected="true"]){background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent)}
.dshcf-row:focus-visible{outline:none}
.dshcf-meta{display:flex;align-items:center;gap:6px;min-width:0;color:var(--dsw-alias-label-secondary);font-size:10px;line-height:14px}
.dshcf-badge{flex:none;padding:0 5px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-secondary);letter-spacing:.02em}
.dshcf-snippet{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px;overflow-wrap:anywhere}
.dshcf-snippet mark{padding:0 1px;border-radius:3px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,transparent);color:var(--dsw-alias-label-primary)}
.dshcf-empty{display:flex;flex-direction:column;gap:3px;padding:10px 8px 12px}
.dshcf-empty-title-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 9px 3px}
.dshcf-empty-title{color:var(--dsw-alias-label-secondary);font-size:10px;line-height:15px}
.dshcf-clear{padding:1px 5px;border:0;border-radius:4px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:10px;line-height:15px;cursor:pointer}
@media (hover:hover){.dshcf-clear:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-primary)}}
.dshcf-clear:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dshcf-empty-hint{padding:6px 9px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
.dshcf-history{display:flex;flex-direction:column}
.dshcf-history button{display:flex;align-items:center;gap:8px;padding:7px 9px;border:0;border-radius:9px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;text-align:left;cursor:pointer;overflow-wrap:anywhere}
@media (hover:hover){.dshcf-history button:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent)}}
.dshcf-history button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-1px}
.dshcf-history .dshcf-icon{color:var(--dsw-alias-label-secondary)}
.dshcf-foot{display:flex;flex-wrap:wrap;align-items:center;gap:8px;row-gap:4px;padding:6px 12px;border-top:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:10px;line-height:16px}
.dshcf-foot .dshcf-spacer{flex:1}
.dshcf-kbd{display:inline-flex;align-items:center;padding:0 4px;margin-right:3px;border:1px solid var(--dsw-alias-border-l1);border-radius:4px;color:var(--dsw-alias-label-secondary);font-size:10px;line-height:14px}
.dshcf-repo{padding:1px 2px;border-radius:3px;color:var(--dsw-alias-label-secondary);font-size:10px;line-height:15px;text-decoration:none;white-space:nowrap}
@media (hover:hover){.dshcf-repo:hover{color:var(--dsw-alias-label-primary);text-decoration:underline}}
.dshcf-repo:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dshcf-update-dot{position:absolute;top:2px;right:3px;width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-brand-primary);pointer-events:none}
::highlight(conversation-find-match){background-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.dshcf-update-button{padding:1px 6px;border:1px solid var(--dsw-alias-brand-primary);border-radius:999px;background:transparent;color:var(--dsw-alias-brand-primary);font:inherit;font-size:10px;line-height:15px;cursor:pointer}
@media (hover:hover){.dshcf-update-button:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent)}}
.dshcf-update-button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dshcf-update-button:disabled{opacity:.6;cursor:default}
.dshcf-status{padding:5px 12px 0;color:var(--dsw-alias-label-secondary);font-size:10px;line-height:15px;overflow-wrap:anywhere}
.dshcf-status-warn{color:var(--dsw-alias-state-warn-primary)}
`

    const en = {
      'title': 'Find in conversation',
      'trigger': 'Find in conversation ({shortcut})',
      'placeholder': 'Search this conversation',
      'results.selection': '{index} of {count}',
      'results.capped': '{count} matches · showing the first {shown}',
      'results.more': 'More matches exist — refine the query.',
      'results.turn': 'Turn {turn}',
      'hint.jump': 'Enter to jump',
      'hint.move': '↑↓ to move',
      'hint.loading': 'Loading older history…',
      'hint.preparing': 'Preparing the search index — the first search can take a minute.',
      'hint.localOnly': 'Full-history search is unavailable here, so loaded rows only are searched.',
      'repo.open': 'Open ZERO4OREZ/dsh-CtrlF-CmdF on GitHub',
      'update.badge': 'Update available',
      'update.hint': 'Update this plugin with git pull',
      'update.button': 'Update',
      'update.buttonBusy': 'Updating…',
      'update.notClone': 'This install is not a git clone. Reinstall from the release.',
      'update.upToDate': 'Already up to date.',
      'update.failed': 'Update failed. Open the repository for instructions.',
      'update.reloading': 'Updated to {version} — reloading…',
      'update.restart': 'Updated to {version} — restart DSH to activate.',
      'empty.recents': 'Recent searches',
      'empty.clear': 'Clear',
      'a11y.clearHistory': 'Clear recent searches',
      'empty.hint': 'Type a word or phrase. Searches the whole conversation, including older turns.',
      'empty.none': 'No matches in the loaded transcript.',
      'empty.searching': 'Searching the whole conversation…',
      'empty.nochat': 'Open the Chat view to search this conversation.',
      'a11y.close': 'Close find',
      'notice.hidden': 'That row is not visible right now. Expand a folded section or open the Chat view, then search again.',
      'notice.loadFailed': "Couldn't load that part of the history. Try again.",
      'jump.done': 'Located the match',
      'kind.you': 'You',
      'kind.assistant': 'Assistant',
      'kind.tool': 'Tool',
      'kind.command': 'Command',
      'kind.context': 'Context',
      'kind.compaction': 'Compaction',
      'kind.retry': 'Retry',
      'kind.error': 'Error',
      'kind.limit': 'Limit',
      'kind.answer': 'Answer',
      'kind.trigger': 'Notice',
      'kind.system': 'System',
      'kind.todo': 'Todo',
      'kind.workflow': 'Workflow',
      'kind.other': 'Message',
    }

    const zh = {
      'title': '对话内查找',
      'trigger': '在对话中查找（{shortcut}）',
      'placeholder': '搜索这段对话',
      'results.selection': '第 {index} / {count} 条',
      'results.capped': '共 {count} 处命中，仅显示前 {shown} 处',
      'results.more': '还有更多命中，请输入更具体的关键词。',
      'results.turn': '第 {turn} 回合',
      'hint.jump': '回车跳转',
      'hint.move': '↑↓ 选择',
      'hint.loading': '正在载入更早的历史…',
      'hint.preparing': '正在准备搜索索引，首次搜索可能需要一分钟。',
      'hint.localOnly': '完整历史搜索暂不可用，这里只搜索已载入的内容。',
      'repo.open': '在 GitHub 打开 ZERO4OREZ/dsh-CtrlF-CmdF',
      'update.badge': '有新版本',
      'update.hint': '通过 git pull 更新插件',
      'update.button': '更新',
      'update.buttonBusy': '更新中…',
      'update.notClone': '当前安装不是 git 克隆，请从 Release 重新安装。',
      'update.upToDate': '已是最新版本。',
      'update.failed': '更新失败，请打开仓库查看说明。',
      'update.reloading': '已更新到 {version}，正在刷新…',
      'update.restart': '已更新到 {version}，重启 DSH 后生效。',
      'empty.recents': '最近搜索',
      'empty.clear': '清除',
      'a11y.clearHistory': '清除最近搜索',
      'empty.hint': '输入关键词，搜索整段对话（包括更早的回合）。',
      'empty.none': '已载入的对话里没有匹配。',
      'empty.searching': '正在搜索整段对话…',
      'empty.nochat': '打开 Chat 视图后才能搜索这段对话。',
      'a11y.close': '关闭查找',
      'notice.hidden': '这一行当前不可见。展开折叠部分或打开 Chat 视图后，再搜索一次。',
      'notice.loadFailed': '无法载入这段历史，请重试。',
      'jump.done': '已定位到命中',
      'kind.you': '你',
      'kind.assistant': '助手',
      'kind.tool': '工具',
      'kind.command': '命令',
      'kind.context': '上下文',
      'kind.compaction': '压缩',
      'kind.retry': '重试',
      'kind.error': '错误',
      'kind.limit': '上限',
      'kind.answer': '回答',
      'kind.trigger': '通知',
      'kind.system': '系统',
      'kind.todo': '待办',
      'kind.workflow': '工作流',
      'kind.other': '消息',
    }

    /** @param {string} sessionId @returns {string} */
    function historyKey(sessionId) {
      return 'dsh.conversationFind.history:' + sessionId
    }

    /** @param {string} sessionId @returns {string[]} */
    function readHistory(sessionId) {
      try {
        const parsed = JSON.parse(localStorage.getItem(historyKey(sessionId)) ?? '[]')
        return Array.isArray(parsed)
          ? parsed.filter(item => typeof item === 'string' && item.trim() !== '').slice(0, HISTORY_LIMIT)
          : []
      } catch {
        return []
      }
    }

    /** @param {string} sessionId */
    function clearHistory(sessionId) {
      try { localStorage.removeItem(historyKey(sessionId)) } catch {}
    }

    /** @param {string} sessionId @param {string[]} items */
    function writeHistory(sessionId, items) {
      try {
        localStorage.setItem(historyKey(sessionId), JSON.stringify(items.slice(0, HISTORY_LIMIT)))
      } catch {}
    }

    /**
     * Collect human-readable strings from one node payload, skipping identity
     * and accounting fields and dropping repeated fragments.
     * @param {unknown} value
     * @param {string[]} parts
     * @param {Set<string>} seen
     * @param {number} depth
     */
    function collectText(value, parts, seen, depth) {
      if (parts.length >= 40) return
      if (typeof value === 'string') {
        const text = value.replace(/\s+/g, ' ').trim()
        if (text !== '' && !seen.has(text)) {
          seen.add(text)
          parts.push(text)
        }
        return
      }
      if (value === null || typeof value !== 'object' || depth >= 7) return
      if (Array.isArray(value)) {
        for (const item of value) collectText(item, parts, seen, depth + 1)
        return
      }
      for (const key of Object.keys(value)) {
        if (SKIP_KEYS.has(key)) continue
        collectText(value[key], parts, seen, depth + 1)
      }
    }

    /** @param {any} node @returns {string} */
    function nodeText(node) {
      const parts = []
      collectText(node.data, parts, new Set(), 0)
      return parts.join(' ').slice(0, NODE_TEXT_LIMIT)
    }

    /**
     * Read the owning Turn from the engine's resolved Location.
     * @param {unknown} location
     * @returns {number | null}
     */
    function locationTurn(location) {
      if (location === null || typeof location !== 'object') return null
      if (location.kind !== 'turn' && location.kind !== 'step') return null
      return typeof location.turn?.turn === 'number' ? location.turn.turn : null
    }

    /**
     * Find the owning Turn, which some kinds nest inside the payload
     * (a Tool root, a Retry chain, a command) instead of at the top level.
     * @param {unknown} value
     * @param {number} depth
     * @returns {number | null}
     */
    function findTurn(value, depth) {
      if (value === null || typeof value !== 'object' || depth >= 4) return null
      if (Array.isArray(value)) {
        for (const item of value) {
          const turn = findTurn(item, depth + 1)
          if (turn !== null) return turn
        }
        return null
      }
      if (typeof value.turn === 'number') return value.turn
      for (const key of Object.keys(value)) {
        if (key === 'turn') continue
        const turn = findTurn(value[key], depth + 1)
        if (turn !== null) return turn
      }
      return null
    }

    /**
     * Build the searchable rows of one loaded Chat window, in the same order
     * Chat renders them. `snapshot.order` already excludes hidden rows; hidden
     * nodes are retained in the store and would otherwise produce dead hits.
     * @param {any} snapshot
     */
    function buildDocuments(snapshot) {
      const documents = []
      for (const key of snapshot.order) {
        const node = snapshot.nodes.get(key)
        if (node === undefined || SKIP_KINDS.has(node.kind)) continue
        const text = nodeText(node)
        if (text === '') continue
        const turn = locationTurn(node.location)
          ?? (typeof node.data?.turn === 'number' ? node.data.turn : findTurn(node.data, 0))
        documents.push({
          key: node.key,
          kind: node.kind,
          turn,
          anchorSeq: node.anchorSeq,
          text,
          lower: text.toLowerCase(),
        })
      }
      return documents
    }

    /** @param {string} value */
    function escapeRegExp(value) {
      return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    }

    /** @param {string} text @param {number} at */
    function snippetAround(text, at) {
      const start = Math.max(0, at - 48)
      const end = Math.min(text.length, at + 120)
      return (start > 0 ? '… ' : '') + text.slice(start, end) + (end < text.length ? ' …' : '')
    }

    /**
     * Search loaded documents. Every whitespace-separated term must appear;
     * terms are matched literally and case-insensitively.
     * @param {ReturnType<typeof buildDocuments>} documents
     * @param {string} query
     */
    function searchDocuments(documents, query) {
      const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
      if (terms.length === 0) return { hits: [], total: 0, terms }
      const hits = []
      for (const document of documents) {
        let first = -1
        let complete = true
        for (const term of terms) {
          const at = document.lower.indexOf(term)
          if (at < 0) {
            complete = false
            break
          }
          if (first < 0 || at < first) first = at
        }
        if (!complete) continue
        hits.push({ document, snippet: snippetAround(document.text, first) })
      }
      return { hits: hits.slice(0, MAX_RESULTS), total: hits.length, terms }
    }

    const TIME_FORMAT = new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })

    /** @param {unknown} time @returns {string} */
    function formatTime(time) {
      return typeof time === 'number' && Number.isFinite(time) ? TIME_FORMAT.format(new Date(time)) : ''
    }

    /**
     * Ask the Host half for ranked current-surface hits across the whole Session.
     * @param {string} sessionId
     * @param {string} query
     * @param {AbortSignal} signal
     */
    async function requestHostSearch(sessionId, query, signal) {
      const response = await fetch(HOST_SEARCH_ROUTE, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sessionId, query, limit: HOST_SEARCH_LIMIT }),
        signal,
      })
      let payload = null
      try {
        payload = await response.json()
      } catch {}
      if (!response.ok) {
        const error = new Error('host search failed')
        error.code = (payload !== null && typeof payload === 'object' && typeof payload.code === 'string')
          ? payload.code
          : 'HTTP_' + response.status
        throw error
      }
      if (payload === null || typeof payload !== 'object' || !Array.isArray(payload.items)) {
        const error = new Error('host search response is malformed')
        error.code = 'INVALID_RESPONSE'
        throw error
      }
      return {
        items: payload.items.filter(item => (
          item !== null && typeof item === 'object'
          && typeof item.seq === 'number'
          && typeof item.type === 'string'
          && typeof item.snippet === 'string'
        )).map(item => ({
          seq: item.seq,
          type: item.type,
          time: typeof item.time === 'number' ? item.time : null,
          snippet: item.snippet,
        })),
        hasMore: payload.hasMore === true,
      }
    }

    /**
     * Page the Chat window until it covers a host-search event seq.
     * Resolves the sessions service lazily so activation timing cannot leave it undefined.
     * @param {string} sessionId
     * @param {number} seq
     * @returns {Promise<void>}
     */
    function loadThroughHistory(sessionId, seq) {
      const sessions = pluginContext?.get?.('sessions')
      const binding = sessions?.binding?.(sessionId)
      if (binding === undefined || binding.session === undefined) {
        return Promise.reject(new Error('session binding unavailable'))
      }
      return binding.session.loadThrough(seq)
    }

    /**
     * Resolve one event seq to the Chat row that best represents it.
     * @param {any} snapshot
     * @param {number} seq
     * @returns {string | null} stable Chat node key
     */
    function findNearestLoadedKey(snapshot, seq) {
      if (snapshot === null || snapshot === undefined || typeof seq !== 'number') return null
      let best = null
      let bestSeq = -Infinity
      for (const key of snapshot.order) {
        const node = snapshot.nodes.get(key)
        if (node === undefined) continue
        const anchor = node.anchorSeq
        if (anchor === seq) return key
        if (typeof anchor === 'number' && anchor <= seq && anchor > bestSeq) {
          best = key
          bestSeq = anchor
        }
      }
      return best
    }

    /** @param {string} text @param {string[]} terms */
    function highlightParts(text, terms) {
      if (terms.length === 0) return [{ text, match: false }]
      const expression = terms.map(escapeRegExp).join('|')
      const parts = []
      let last = 0
      for (const match of text.matchAll(new RegExp('(' + expression + ')', 'gi'))) {
        if (match.index === undefined || match.index < last) continue
        if (match.index > last) parts.push({ text: text.slice(last, match.index), match: false })
        parts.push({ text: match[0], match: true })
        last = match.index + match[0].length
      }
      if (last < text.length) parts.push({ text: text.slice(last), match: false })
      return parts
    }

    /**
     * Remove the transient in-row match highlight.
     */
    function clearFindHighlight() {
      if (typeof CSS === 'undefined' || CSS.highlights === undefined) return
      try { CSS.highlights.delete(FIND_HIGHLIGHT_NAME) } catch {}
    }

    /**
     * Highlight every literal query term inside one Chat row with the CSS
     * Highlight API. No markup is changed, so React retains ownership.
     * @param {HTMLElement} element
     * @param {string[]} terms
     * @returns {Range | null} first match range, when highlighting is available
     */
    function installFindHighlight(element, terms) {
      clearFindHighlight()
      if (terms.length === 0 || typeof Highlight !== 'function') return null
      if (typeof CSS === 'undefined' || CSS.highlights === undefined) return null
      const ranges = []
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const value = node.nodeValue
          if (value === null || value.trim() === '') return NodeFilter.FILTER_REJECT
          const parent = node.parentElement
          if (parent !== null && parent.closest('script, style') !== null) return NodeFilter.FILTER_REJECT
          return NodeFilter.FILTER_ACCEPT
        },
      })
      while (walker.nextNode() && ranges.length < 80) {
        const node = walker.currentNode
        const text = node.nodeValue ?? ''
        const lower = text.toLowerCase()
        for (const term of terms) {
          let from = 0
          while (ranges.length < 80) {
            const at = lower.indexOf(term, from)
            if (at < 0) break
            const range = document.createRange()
            range.setStart(node, at)
            range.setEnd(node, at + term.length)
            ranges.push(range)
            from = at + term.length
          }
        }
      }
      if (ranges.length === 0) return null
      try {
        CSS.highlights.set(FIND_HIGHLIGHT_NAME, new Highlight(...ranges))
      } catch {
        return null
      }
      return ranges[0]
    }

    /** @param {string} key */
    function findNodeElement(key) {
      for (const element of document.querySelectorAll('[data-chat-node-key]')) {
        if (element.getAttribute('data-chat-node-key') === key) return element
      }
      return null
    }

    /** @param {Element | null} element */
    function isRendered(element) {
      return element !== null && element.getClientRects().length > 0
    }

    /** @param {any} props */
    function TriggerIcon() {
      return h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true },
        h('circle', { cx: 6.6, cy: 6.6, r: 4.2, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 }),
        h('line', { x1: 9.8, y1: 9.8, x2: 13.4, y2: 13.4, stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
      )
    }

    function CloseIcon() {
      return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', 'aria-hidden': true },
        h('line', { x1: 4, y1: 4, x2: 12, y2: 12, stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
        h('line', { x1: 12, y1: 4, x2: 4, y2: 12, stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
      )
    }

    function HistoryIcon() {
      return h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', 'aria-hidden': true },
        h('circle', { cx: 8, cy: 8, r: 5.4, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4 }),
        h('path', { d: 'M8 5v3.2l2 1.2', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }),
      )
    }

    /**
     * Render the Session-header find entry and its portaled find bar.
     * @param {any} props
     */
    function ConversationFind(props) {
      const { sessionId, useChat, t } = props
      const tr = typeof t === 'function' ? t : key => key
      const chatAvailable = typeof useChat === 'function'

      const [open, setOpen] = React.useState(false)
      const [query, setQuery] = React.useState('')
      const [selected, setSelected] = React.useState(0)
      const [history, setHistory] = React.useState(() => readHistory(sessionId))
      const [notice, setNotice] = React.useState(null)
      const [update, setUpdate] = React.useState(null)
      const [updating, setUpdating] = React.useState(false)
      const [updateMessage, setUpdateMessage] = React.useState(null)
      const [jumpNote, setJumpNote] = React.useState(null)
      const [pending, setPending] = React.useState(null)
      const [host, setHost] = React.useState(INITIAL_HOST_STATE)
      const [debounced, setDebounced] = React.useState('')
      const uid = 'dshcf-' + React.useId().replace(/:/g, '')
      const panelId = uid + '-panel'
      const resultsId = uid + '-results'
      const rowId = index => uid + '-result-' + index

      // Subscribe only while the bar is open: a closed bar must not rerender on
      // every streamed token. The selector keeps the snapshot identity stable when closed.
      const chat = chatAvailable ? useChat(snapshot => (open ? snapshot ?? null : null)) : undefined
      // A membership signal that changes when rows appear or disappear, not on
      // every streamed token: the local index is rebuilt only when the row set moves.
      const chatOrder = chatAvailable ? useChat(snapshot => (open ? snapshot?.order ?? null : null)) : null
      const chatRef = React.useRef(null)
      if (chat !== null && chat !== undefined) chatRef.current = chat
      const inputRef = React.useRef(null)
      const triggerRef = React.useRef(null)
      const panelRef = React.useRef(null)
      const listRef = React.useRef(null)
      /** Invalidate in-flight history jumps when the bar closes or the Session changes. */
      const jumpToken = React.useRef(0)
      const jumpNoteTimer = React.useRef(0)
      const highlightTimer = React.useRef(0)

      React.useEffect(() => {
        setOpen(false)
        setQuery('')
        setSelected(0)
        setNotice(null)
        setPending(null)
        setJumpNote(null)
        setHost(INITIAL_HOST_STATE)
        setDebounced('')
        setHistory(readHistory(sessionId))
        jumpToken.current += 1
        clearTimeout(jumpNoteTimer.current)
        clearTimeout(highlightTimer.current)
        clearFindHighlight()
      }, [sessionId])

      const documents = React.useMemo(() => {
        if (!open || !chatAvailable || query.trim() === '') return []
        const snapshot = chatRef.current
        return snapshot === null || snapshot.nodes === undefined ? [] : buildDocuments(snapshot)
      }, [open, chatAvailable, query, chatOrder])

      const localResult = React.useMemo(
        () => (open && query.trim() !== '' ? searchDocuments(documents, query) : null),
        [open, query, documents],
      )

      React.useEffect(() => {
        if (!open) {
          setDebounced('')
          return
        }
        const trimmed = query.trim()
        if (trimmed === '') {
          setDebounced('')
          return
        }
        const timer = setTimeout(() => setDebounced(trimmed), HOST_SEARCH_DEBOUNCE_MS)
        return () => clearTimeout(timer)
      }, [open, query])

      React.useEffect(() => {
        if (!open || debounced === '') return
        const controller = new AbortController()
        let timedOut = false
        const timer = setTimeout(() => {
          timedOut = true
          controller.abort()
        }, HOST_SEARCH_TIMEOUT_MS)
        setHost({ status: 'loading', query: debounced, items: EMPTY_ITEMS, hasMore: false, code: null, slow: false })
        const slowTimer = setTimeout(() => {
          setHost(current => (current.status === 'loading' && current.query === debounced
            ? { ...current, slow: true }
            : current))
        }, 3000)
        requestHostSearch(sessionId, debounced, controller.signal)
          .then(payload => {
            if (controller.signal.aborted && !timedOut) return
            setHost({
              status: 'ready',
              query: debounced,
              items: payload.items,
              hasMore: payload.hasMore === true,
              code: null,
            })
          })
          .catch(error => {
            if (controller.signal.aborted && !timedOut) return
            setHost({
              status: 'error',
              query: debounced,
              items: EMPTY_ITEMS,
              hasMore: false,
              code: (error !== null && typeof error === 'object' && typeof error.code === 'string')
                ? error.code
                : 'SEARCH_FAILED',
            })
          })
        return () => {
          clearTimeout(timer)
          clearTimeout(slowTimer)
          controller.abort()
        }
      }, [open, debounced, sessionId])

      const trimmed = query.trim()
      const terms = trimmed === '' ? [] : trimmed.split(/\s+/).filter(Boolean)
      const hostReady = trimmed !== '' && host.status === 'ready' && host.query === trimmed
      const localHits = localResult === null ? [] : localResult.hits
      const hostHits = hostReady ? host.items : []
      const showHost = hostReady && (hostHits.length > 0 || localHits.length === 0)
      const items = showHost
        ? hostHits.map(item => ({
            id: 'h' + item.seq,
            seq: item.seq,
            key: null,
            label: tr(EVENT_LABEL[item.type] ?? 'kind.other'),
            meta: formatTime(item.time),
            snippet: item.snippet,
          }))
        : localHits.map(hit => ({
            id: 'l' + hit.document.key,
            seq: hit.document.anchorSeq,
            key: hit.document.key,
            label: tr(KIND_LABEL[hit.document.kind] ?? 'kind.other'),
            meta: hit.document.turn === null ? '' : tr('results.turn', { turn: hit.document.turn }),
            snippet: hit.snippet,
          }))

      const hostSearching = trimmed !== '' && !hostReady
        && !(host.status === 'error' && host.query === trimmed)
      const hostLocalOnly = trimmed !== '' && !showHost
        && host.status === 'error' && host.query === trimmed

      React.useEffect(() => {
        if (items.length === 0) {
          if (selected !== 0) setSelected(0)
          return
        }
        if (selected >= items.length) setSelected(0)
      }, [items.length, selected])

      // Local placeholders and Host results are different rows for the same
      // query; do not carry a selection across that replacement.
      React.useEffect(() => { setSelected(0) }, [showHost])

      const refreshUpdate = React.useCallback(() => {
        let optedOut = false
        try { optedOut = localStorage.getItem(UPDATE_OPT_OUT_KEY) === 'off' } catch {}
        if (optedOut) {
          setUpdate(null)
          return
        }
        fetch(UPDATE_ROUTE, { headers: { accept: 'application/json' } })
          .then(response => (response.ok ? response.json() : null))
          .then(payload => {
            if (payload === null || typeof payload !== 'object') return
            const current = typeof payload.current === 'string' ? payload.current : null
            const latest = typeof payload.latest === 'string' ? payload.latest : null
            const available = payload.available === true
              && current !== null
              && latest !== null
              && current !== latest
              && typeof payload.url === 'string'
            if (available) setUpdate({ latest, url: payload.url })
            else setUpdate(null)
          })
          .catch(() => {})
      }, [])

      const remember = React.useCallback(value => {
        const trimmedValue = value.trim()
        if (trimmedValue === '') return
        setHistory(current => {
          const next = [trimmedValue, ...current.filter(item => item !== trimmedValue)].slice(0, HISTORY_LIMIT)
          writeHistory(sessionId, next)
          return next
        })
      }, [sessionId])

      const openFind = React.useCallback(() => {
        jumpToken.current += 1
        setOpen(true)
        setQuery('')
        setSelected(0)
        setDebounced('')
        setNotice(null)
        setUpdateMessage(null)
        setPending(null)
        setJumpNote(null)
        setHost(INITIAL_HOST_STATE)
        clearTimeout(jumpNoteTimer.current)
        clearTimeout(highlightTimer.current)
        clearFindHighlight()
        refreshUpdate()
      }, [refreshUpdate])

      const requestUpdate = () => {
        if (updating || update === null) return
        setUpdating(true)
        setUpdateMessage(null)
        setNotice(null)
        fetch('api/conversationFind.applyUpdate', {
          method: 'POST',
          headers: { accept: 'application/json' },
        })
          .then(async response => {
            let payload = null
            try { payload = await response.json() } catch {}
            if (!response.ok || payload === null || payload.updated !== true) {
              const reason = payload !== null && typeof payload.reason === 'string' ? payload.reason : null
              setUpdateMessage({
                text: reason === 'not-a-clone'
                  ? tr('update.notClone')
                  : reason === 'up-to-date'
                    ? tr('update.upToDate')
                    : tr('update.failed'),
                warn: true,
              })
              setUpdating(false)
              return
            }
            const version = typeof payload.version === 'string' ? payload.version : update.latest
            const reloading = payload.reloading === true
            setUpdate(null)
            setUpdating(false)
            setUpdateMessage({
              text: reloading
                ? tr('update.reloading', { version })
                : tr('update.restart', { version }),
              warn: !reloading,
            })
            if (reloading) {
              setTimeout(() => {
                try { window.location.reload() } catch {}
              }, 2500)
            }
          })
          .catch(() => {
            setUpdateMessage({ text: tr('update.failed'), warn: true })
            setUpdating(false)
          })
      }

      const closeFind = React.useCallback((restoreFocus = true) => {
        remember(query)
        jumpToken.current += 1
        setPending(null)
        setSelected(0)
        setQuery('')
        setDebounced('')
        setNotice(null)
        setJumpNote(null)
        clearTimeout(jumpNoteTimer.current)
        clearTimeout(highlightTimer.current)
        clearFindHighlight()
        setOpen(false)
        if (restoreFocus) triggerRef.current?.focus?.()
      }, [query, remember])

      /**
       * Briefly outline a host Chat row without mutating its markup or styles.
       * Uses one transient Web Animation resolved from the active theme token.
       * @param {HTMLElement} element
       */
      const flash = element => {
        if (typeof element.animate !== 'function') return
        try {
          const color = getComputedStyle(document.documentElement)
            .getPropertyValue('--dsw-alias-brand-primary').trim() || 'currentColor'
          const animation = element.animate([
            { outline: '2px solid transparent', outlineOffset: '0px' },
            { outline: '2px solid ' + color, outlineOffset: '4px', offset: 0.25 },
            { outline: '2px solid transparent', outlineOffset: '10px' },
          ], { duration: 1500, easing: 'ease-out' })
          animation.onfinish = () => animation.cancel()
        } catch {}
      }

      const reveal = element => {
        // Move the row, then re-assert on Chat's own scrollport if its follow
        // controller (or a nested group scroll) kept the row out of view.
        element.scrollIntoView({ block: 'center', behavior: 'smooth' })
        const port = element.closest('[data-conversation-scroll]')
          ?? document.querySelector('[data-conversation-scroll]')
        if (port === null || port === undefined || typeof port.scrollTo !== 'function') return
        const row = element.getBoundingClientRect()
        const box = port.getBoundingClientRect()
        if (row.top >= box.top && row.bottom <= box.bottom) return
        const target = port.scrollTop + row.top - box.top - (port.clientHeight - row.height) / 2
        port.scrollTo({ top: Math.max(0, target), behavior: 'smooth' })
      }

      const showMatchHighlight = (element, terms) => {
        clearTimeout(highlightTimer.current)
        const range = installFindHighlight(element, terms)
        highlightTimer.current = setTimeout(clearFindHighlight, 5000)
        return range
      }

      const revealRange = (element, range) => {
        if (range === null) {
          reveal(element)
          return
        }
        range.startContainer.parentElement?.scrollIntoView({ block: 'center', behavior: 'smooth' })
        const port = element.closest('[data-conversation-scroll]')
          ?? document.querySelector('[data-conversation-scroll]')
        if (port === null || port === undefined || typeof port.scrollTo !== 'function') return
        const match = range.getBoundingClientRect()
        const box = port.getBoundingClientRect()
        if (match.height > 0 && match.top >= box.top && match.bottom <= box.bottom) return
        const target = port.scrollTop + match.top - box.top - (port.clientHeight - match.height) / 2
        port.scrollTo({ top: Math.max(0, target), behavior: 'smooth' })
      }

      const announceJump = () => {
        setJumpNote(tr('jump.done'))
        clearTimeout(jumpNoteTimer.current)
        jumpNoteTimer.current = setTimeout(() => setJumpNote(null), 1800)
      }

      /**
       * Locate a keyed row, expanding any collapsed process groups around it.
       * Completed tool/process rows are folded by default, so a direct
       * `scrollIntoView` would target a clipped row without this step.
       * @param {string} key
       */
      const jumpToKey = (key, terms = []) => {
        setNotice(null)
        const token = jumpToken.current
        const attempt = remaining => {
          if (jumpToken.current !== token) return
          const element = findNodeElement(key)
          if (element === null) {
            setNotice(tr('notice.hidden'))
            return
          }
          const groups = []
          let node = element.parentElement
          while (node !== null) {
            if (node.hasAttribute('data-chat-group-key')) groups.push(node)
            node = node.parentElement
          }
          // Outer groups first, so nested collapsed groups become reachable.
          let opened = false
          for (const group of groups.reverse()) {
            const header = group.querySelector('button[data-process-activity][aria-expanded="false"]')
            if (header instanceof HTMLElement) {
              header.click()
              opened = true
            }
          }
          if (opened) {
            if (remaining <= 0) {
              setNotice(tr('notice.hidden'))
              return
            }
            setTimeout(() => attempt(remaining - 1), 400)
            return
          }
          if (!isRendered(element)) {
            setNotice(tr('notice.hidden'))
            return
          }
          const range = showMatchHighlight(element, terms)
          revealRange(element, range)
          flash(element)
          announceJump()
        }
        attempt(4)
      }

      const jumpToSeq = (seq, terms = []) => {
        if (typeof seq !== 'number' || !Number.isFinite(seq)) {
          setNotice(tr('notice.loadFailed'))
          return
        }
        setNotice(null)
        if (chat !== null && chat !== undefined) {
          const key = findNearestLoadedKey(chat, seq)
          if (key !== null) {
            jumpToKey(key, terms)
            return
          }
        }
        const token = ++jumpToken.current
        setPending({ seq, terms, token, status: 'loading', attempts: 0 })
        Promise.resolve()
          .then(() => Promise.race([
            loadThroughHistory(sessionId, seq),
            new Promise((_resolve, reject) => {
              setTimeout(() => reject(new Error('history load timed out')), HISTORY_LOAD_TIMEOUT_MS)
            }),
          ]))
          .then(() => {
            if (jumpToken.current !== token) return
            setPending(current => (current !== null && current.token === token
              ? { ...current, status: 'locating' }
              : current))
          })
          .catch(() => {
            if (jumpToken.current !== token) return
            setPending(null)
            setNotice(tr('notice.loadFailed'))
          })
      }

      const updateQuery = value => {
        jumpToken.current += 1
        setPending(null)
        setNotice(null)
        setJumpNote(null)
        clearTimeout(jumpNoteTimer.current)
        clearTimeout(highlightTimer.current)
        clearFindHighlight()
        setQuery(value)
      }

      const commitJump = item => {
        remember(query)
        jumpToken.current += 1
        setPending(null)
        if (item.key !== null) jumpToKey(item.key, terms)
        else jumpToSeq(item.seq, terms)
      }

      React.useEffect(() => {
        const onKeyDown = event => {
          if (event.defaultPrevented || event.altKey || event.shiftKey) return
          if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'f') return
          if (document.querySelector('[role="dialog"][aria-modal="true"]') !== null) return
          event.preventDefault()
          if (open) {
            inputRef.current?.focus()
            inputRef.current?.select()
            return
          }
          openFind()
        }
        document.addEventListener('keydown', onKeyDown)
        return () => { document.removeEventListener('keydown', onKeyDown) }
      }, [open, openFind])

      React.useEffect(() => {
        if (!open) return
        const onPointerDown = event => {
          const target = event.target
          if (!(target instanceof Node)) return
          if (panelRef.current?.contains(target) === true) return
          if (triggerRef.current?.contains(target) === true) return
          closeFind(false)
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        return () => { document.removeEventListener('pointerdown', onPointerDown, true) }
      }, [open, closeFind])

      React.useEffect(() => {
        if (!open) return
        const onEscape = event => {
          if (event.key !== 'Escape' || event.isComposing) return
          event.preventDefault()
          event.stopPropagation()
          closeFind()
        }
        document.addEventListener('keydown', onEscape, true)
        return () => { document.removeEventListener('keydown', onEscape, true) }
      }, [open, closeFind])

      React.useEffect(() => {
        if (!open) return
        const frame = requestAnimationFrame(() => {
          inputRef.current?.focus()
          inputRef.current?.select()
        })
        return () => { cancelAnimationFrame(frame) }
      }, [open])

      React.useEffect(() => { setSelected(0) }, [query])

      React.useEffect(() => {
        if (!open || selected < 0) return
        const row = listRef.current?.children?.[selected]
        row?.scrollIntoView?.({ block: 'nearest' })
      }, [open, selected])

      React.useEffect(() => {
        if (pending === null || pending.status !== 'locating') return
        const key = findNearestLoadedKey(chat, pending.seq)
        if (key !== null) {
          const element = findNodeElement(key)
          if (element !== null) {
            setPending(current => (current !== null && current.token === pending.token ? null : current))
            jumpToKey(key, pending.terms ?? [])
            return
          }
        }
        if (pending.attempts >= 20) {
          setPending(null)
          setNotice(tr('notice.hidden'))
          return
        }
        const timer = setTimeout(() => {
          setPending(current => (current !== null && current.token === pending.token
            ? { ...current, attempts: current.attempts + 1 }
            : current))
        }, 250)
        return () => clearTimeout(timer)
      }, [pending, chat, tr])

      React.useEffect(() => () => {
        jumpToken.current += 1
        clearTimeout(jumpNoteTimer.current)
        clearTimeout(highlightTimer.current)
        clearFindHighlight()
      }, [])

      const hasUpdate = update !== null
      let statusNote = null
      let statusWarn = false
      if (notice !== null) {
        statusNote = notice
        statusWarn = true
      } else if (pending !== null) {
        statusNote = tr('hint.loading')
      } else if (jumpNote !== null) {
        statusNote = jumpNote
      } else if (host.status === 'loading' && host.slow === true && host.query === trimmed) {
        statusNote = tr('hint.preparing')
      } else if (hostLocalOnly) {
        statusNote = tr('hint.localOnly')
        statusWarn = true
      } else if (updateMessage !== null) {
        statusNote = updateMessage.text
        statusWarn = updateMessage.warn
      } else if (showHost && host.hasMore) {
        statusNote = tr('results.more')
      } else if (!showHost && localResult !== null && localHits.length < localResult.total) {
        statusNote = tr('results.capped', { shown: localHits.length, count: localResult.total })
      }

      const triggerLabel = tr('trigger', { shortcut: IS_MAC ? '⌘F' : 'Ctrl+F' })
        + (hasUpdate ? ' · ' + tr('update.badge') : '')
      const trigger = h('div', { className: 'dshcf-trigger-wrap' },
        hasUpdate ? h('span', { key: 'dot', className: 'dshcf-update-dot', 'aria-hidden': true }) : null,
        h('button', {
          ref: triggerRef,
          type: 'button',
          className: 'dshcf-trigger',
          'data-conversation-find': '',
          'aria-label': triggerLabel,
          'aria-expanded': open,
          'aria-controls': panelId,
          title: triggerLabel,
          onClick: () => { if (open) closeFind(); else openFind() },
        }, h(TriggerIcon)),
      )

      const head = h('div', { className: 'dshcf-head' },
        h('span', { className: 'dshcf-icon' }, h(TriggerIcon)),
        h('input', {
          ref: inputRef,
          className: 'dshcf-input',
          type: 'text',
          autoComplete: 'off',
          value: query,
          placeholder: tr('placeholder'),
          'aria-label': tr('title'),
          role: 'combobox',
          'aria-controls': resultsId,
          'aria-expanded': items.length > 0,
          'aria-activedescendant': items[selected] === undefined ? undefined : rowId(selected),
          'aria-autocomplete': 'list',
          spellCheck: false,
          onChange: event => updateQuery(event.currentTarget.value),
          onKeyDown: event => {
            // Let an IME own Enter/Escape/arrows until the composition commits.
            if (event.isComposing || event.keyCode === 229) return
            if (event.key === 'Escape') {
              event.preventDefault()
              closeFind()
              return
            }
            if (event.key === 'Enter') {
              event.preventDefault()
              const item = items[selected]
              if (item !== undefined) commitJump(item)
              return
            }
            if (event.key === 'ArrowDown' && items.length > 0) {
              event.preventDefault()
              setSelected(current => (current + 1) % items.length)
              return
            }
            if (event.key === 'ArrowUp' && items.length > 0) {
              event.preventDefault()
              setSelected(current => (current + items.length - 1) % items.length)
            }
          },
        }),
        items.length === 0
          ? null
          : h('span', { className: 'dshcf-count', 'aria-live': 'polite' },
              tr('results.selection', {
                index: Math.min(selected + 1, items.length),
                count: items.length,
              })),
        h('button', {
          type: 'button',
          className: 'dshcf-close',
          'aria-label': tr('a11y.close'),
          onClick: () => closeFind(),
        }, h(CloseIcon)),
      )

      let body
      if (!chatAvailable) {
        body = h('div', { className: 'dshcf-empty' },
          h('p', { className: 'dshcf-empty-hint' }, tr('empty.nochat')),
        )
      } else if (trimmed === '') {
        body = h('div', { className: 'dshcf-empty' },
          history.length > 0
            ? [
                h('div', { key: 'title', className: 'dshcf-empty-title-row' },
                  h('span', { className: 'dshcf-empty-title' }, tr('empty.recents')),
                  h('button', {
                    type: 'button',
                    className: 'dshcf-clear',
                    'aria-label': tr('a11y.clearHistory'),
                    onClick: () => {
                      setHistory([])
                      clearHistory(sessionId)
                    },
                  }, tr('empty.clear')),
                ),
                h('div', { key: 'list', className: 'dshcf-history' },
                  history.map((item, index) => h('button', {
                    key: index,
                    type: 'button',
                    onClick: () => {
                      updateQuery(item)
                      inputRef.current?.focus()
                    },
                  }, h('span', { className: 'dshcf-icon' }, h(HistoryIcon)), h('span', null, item))),
                ),
              ]
            : h('p', { className: 'dshcf-empty-hint' }, tr('empty.hint')),
        )
      } else if (items.length === 0) {
        body = h('div', { className: 'dshcf-empty' },
          h('p', { className: 'dshcf-empty-hint' }, tr(hostSearching ? 'empty.searching' : 'empty.none')),
        )
      } else {
        body = h('div', {
          ref: listRef,
          className: 'dshcf-body',
          id: resultsId,
          role: 'listbox',
          'aria-label': tr('title'),
        },
          items.map((item, index) => h('div', {
            key: item.id,
            id: rowId(index),
            role: 'option',
            className: 'dshcf-row',
            'aria-selected': index === selected,
            onMouseEnter: () => setSelected(index),
            onClick: () => {
              setSelected(index)
              commitJump(item)
              inputRef.current?.focus?.({ preventScroll: true })
            },
          },
            h('div', { className: 'dshcf-meta' },
              h('span', { className: 'dshcf-badge' }, item.label),
              item.meta === '' ? null : h('span', null, item.meta),
            ),
            h('div', { className: 'dshcf-snippet' },
              highlightParts(item.snippet, terms).map((part, partIndex) => (
                part.match ? h('mark', { key: partIndex }, part.text) : part.text
              )),
            ),
          )),
        )
      }

      const statusLine = statusNote === null
        ? null
        : h('div', {
            className: 'dshcf-status' + (statusWarn ? ' dshcf-status-warn' : ''),
            'aria-live': 'polite',
          }, statusNote)

      const footer = h('div', { className: 'dshcf-foot' },
        items.length > 0 && pending === null
          ? [
              h('span', { key: 'jump' }, h('span', { className: 'dshcf-kbd' }, '↵'), tr('hint.jump')),
              h('span', { key: 'move' }, h('span', { className: 'dshcf-kbd' }, '↑↓'), tr('hint.move')),
            ]
          : null,
        h('span', { key: 'spacer', className: 'dshcf-spacer' }),
        hasUpdate
          ? h('button', {
              key: 'update',
              type: 'button',
              className: 'dshcf-update-button',
              disabled: updating,
              title: tr('update.hint'),
              onClick: requestUpdate,
            }, updating ? tr('update.buttonBusy') : tr('update.button'))
          : null,
        h('a', {
          key: 'repo',
          className: 'dshcf-repo',
          href: REPOSITORY_URL,
          target: '_blank',
          rel: 'noopener noreferrer',
          title: tr('repo.open'),
          'aria-label': tr('repo.open'),
        }, REPOSITORY_LABEL),
      )

      const panel = open
        ? createPortal(h('div', {
            ref: panelRef,
            id: panelId,
            className: 'dshcf-panel',
            role: 'dialog',
            'aria-modal': false,
            'aria-label': tr('title'),
          }, head, body, statusLine, footer), document.body)
        : null

      return h(React.Fragment, null, h('style', null, CSS), trigger, panel)
    }

    /** @param {any} ctx */
    function apply(ctx) {
      pluginContext = ctx
      ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'conversation-find: dictionaries')
      ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
        name: 'conversation.session.header.utilities',
        id: 'conversation-find',
        order: 6,
        locale: NS,
      }, ConversationFind))
    }

    return { inject: ['slots', 'locale', 'sessions'], apply }
  },
})
