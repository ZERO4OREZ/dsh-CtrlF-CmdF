# Security policy

## Scope

`@local/conversation-find` is a local DeepSeek Harness (DSH) bundle. It adds a
find bar to the current conversation and a small Host route that queries the
local Session index. It does not package a server, a daemon, or a browser
extension.

## Security properties

- The Host route is registered through `ctx.connection.fetch` as an exact
  Fetch route. DSH's connection carrier admits only local-owner peers to exact
  routes; other principals receive `403`.
- Request bodies are validated before use: a non-empty `sessionId`, a trimmed
  query of at most 512 characters, and a clamped result limit. The query is
  passed to `ctx.sessionQuery.searchEvents()` as data, never as SQL or FTS
  syntax.
- The route is read-only. It does not write Session events, profile files, or
  the filesystem, and it runs no shell commands or subprocesses.
- Apart from the update check, the plugin makes no external network requests.
  The update check is one anonymous GET to the public GitHub Releases API,
  made only when the find bar opens and cached for 60 seconds per Host process.
  It sends no conversation text, query, Session id, credential, or other
  identifier. Set the local storage key `dsh.conversationFind.updateCheck` to
  `off` to disable it. The browser calls only document-relative local routes.
- The **Update** button is the only self-modifying action: after an explicit
  click, and only while a newer cached release is known, the Host runs one
  fixed `git -C <plugin package> pull --ff-only` with no shell, a 30-second
  timeout, and `GIT_TERMINAL_PROMPT=0`. It refuses non-git installs. It then
  asks DSH HMR to recompose. No background update ever runs.
- The full-text index is in memory (`:memory:`); the plugin writes no index
  file and leaves the profile's shared Session index untouched. It mounts an
  isolated `@deepseek-ai/dsh-session-query-sqlite` provider in its own group
  and warms it after activation.
- The plugin does not collect telemetry, log queries, or send search terms
  anywhere.
- Recent queries are kept in this browser's `localStorage` under
  `dsh.conversationFind.history:<sessionId>`. They may contain sensitive text;
  the panel's **Clear** action removes them, or you can delete that key.
- No credentials or API keys are read, stored, or transmitted by the plugin.


## Residual considerations

- Search snippets and the in-memory index describe conversation content.
  Treat the local browser profile and `localStorage` as sensitive on shared
  machines.
- Jumping to a result relies on Chat's stable `data-chat-node-key` DOM anchors
  and the Session Controller's `loadThrough(seq)` API. A future DSH change to
  those interfaces is a functional compatibility risk, not an authorization
  bypass.
- The plugin trusts DSH's theme and locale services; it does not read other
  users' Sessions or bypass the active Session scope.

## Reporting

Report a vulnerability through GitHub's private advisory form:

<https://github.com/ZERO4OREZ/dsh-CtrlF-CmdF/security/advisories/new>

Please include the DSH version, steps to reproduce, and the affected browser.
Do not open a public issue for an unpatched vulnerability.
