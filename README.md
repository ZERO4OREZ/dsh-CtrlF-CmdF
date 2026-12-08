# dsh-CtrlF-CmdF

A minimal, local **find in conversation** plugin for DeepSeek Harness (DSH). Press **⌘F** and search the conversation you are already in — including turns that are no longer loaded on screen.

Unofficial community plugin; not affiliated with DeepSeek.

## Features

- **⌘F / Ctrl+F** or a magnifier button in the Session header opens a find bar.
- **Whole-conversation search** through DSH's local Session index, not just the visible transcript.
- **Instant local feedback** while the Host query runs; automatic fallback to loaded rows when the index is unavailable.
- **Jump to the match**: older results page history in through the Session Controller, then scroll to the nearest Chat row and outline it briefly.
- **Per-conversation recent searches** (last eight), stored locally and clearable.
- Keyboard-first: **Enter** jumps, **↑/↓** selects, **Esc** closes.
- English and Chinese UI; light and dark themes via DSH theme tokens.

## Install

1. Clone the repository:

   ```bash
   git clone https://github.com/ZERO4OREZ/dsh-CtrlF-CmdF.git
   ```

2. In DSH open **Plugins → Add plugin** and choose the cloned directory. Keep it enabled.
3. Reload the page once if the find bar is not visible yet.

The bundle mounts its own isolated in-memory Session index
(`@deepseek-ai/dsh-session-query-sqlite`, `path: :memory:`, `openAt: first-search`).
It does not edit the profile's shared index and writes no index file. The Host
warms the index after activation; the first full-text search in a process can
take up to a minute while it builds, and the bar says so. The index is rebuilt
after a restart. When linked files change, DSH replaces the plugin at its next
recomposition; if the bar reports that full-history search is unavailable after
an update, restart DSH once.

## Updates

GitHub releases are published from `v*` tags. In the app, the Session-header
magnifier shows a small dot when the public GitHub Releases API reports a newer
version. The check runs **every time the find bar opens**, is cached in the Host
for 60 seconds, and sends only an anonymous GET to the public GitHub API — no
conversation text, query, Session id, or credentials. It can be disabled by
setting the local storage key `dsh.conversationFind.updateCheck` to `off`.

The find bar's bottom-right shows the repository link and, when a newer release
exists, an **Update** button beside it. Clicking it runs `git pull --ff-only` in
this plugin's clone, asks DSH's HMR to recompose the plugin, and reloads the page
after the response. A non-git install is told to reinstall from the release.
To update manually, run `git -C <your clone> pull` and reload DSH.

## Use it

- Press **⌘F** on macOS, **Ctrl+F** on Windows and Linux, or click the magnifier in the Session header.
- Type a query. Every word must appear in a match; matching is literal and case-insensitive.
- **Enter** jumps to the selected match, **↑/↓** moves the selection, **Esc** closes. A jump scrolls to the matched text and highlights the query words in the row for a few seconds.
- The bar opens empty and lists the eight most recent queries for this conversation. Choose one to run it again, or use **Clear** to delete the history.

## How search works

- The panel immediately searches rows already loaded in Chat.
- After a short debounce it asks the Host for ranked full-text hits across the whole Session log (`ctx.sessionQuery.searchEvents`). When the Host returns hits, they replace the instant local list.
- Selecting an older hit calls `ctx.sessions.binding(sessionId).session.loadThrough(seq)` to page the missing history, then scrolls to the nearest loaded Chat row. Deep jumps can take a moment; the bar stays open and reports when a row cannot be revealed.
- If the Host route or index is unavailable, the bar keeps searching loaded, visible rows and says so. The in-memory index is rebuilt for each process; the first search may wait, and a search made while a turn is actively writing can fail with a persistence-stability error — retry once the Session is idle.

## Limits

- Whole-Session search covers user messages, assistant replies and reasoning, tool calls and results, commands, injected context, turn notices, todos, errors, and compaction summaries. System prompts and replaced/shadowed events are excluded.
- Results are ranked by the full-text index and capped at 40 with a "more matches" note; refine the query to narrow them. The first full-text search in a process may take up to a minute while the isolated index builds; the bar reports this.
- When a host hit sits inside a collapsed process group, the find bar expands that group before scrolling to the row.
- Jumping only scrolls the Chat view. When another View is active, the transcript is not on screen and the bar reports that the row is not visible.
- The local fallback reads at most 6,000 characters per row and skips identity, accounting, and image fields.
- Search history is local to this browser and Session; it is not synchronized anywhere.

## Privacy and security

- The Host exposes one exact, read-only Fetch route, `/api/conversationFind.search`, through DSH's connection carrier. Exact routes are **local-owner only**; other principals receive `403`.
- Request input is validated before use; the query is passed to the Session index as data, never as SQL/FTS syntax.
- The full-text index is **in memory** (`:memory:`); the plugin writes no index file and changes no shared profile setting.
- The only outbound request is the anonymous public GitHub Releases API check when the find bar opens, cached for 60 seconds per Host process. It carries no conversation text, query, Session id, or credentials; set `dsh.conversationFind.updateCheck` to `off` in local storage to disable it.
- The **Update** button is the only writer: on click, and only when the cached release is newer, the Host runs one fixed `git -C <plugin clone> pull --ff-only` with no shell, disables credential prompts, and times out after 30 seconds. It never updates in the background.
- No telemetry, query logging, or other external requests.
- Recent queries live in `localStorage` under `dsh.conversationFind.history:<sessionId>` and may contain sensitive text; use **Clear** in the panel or delete that key.
- See [SECURITY.md](SECURITY.md) for the full security notes and reporting instructions.

## Implementation notes

- `cordis.patch.yml` mounts that Host half in an isolated group with its own in-memory `@deepseek-ai/dsh-session-query-sqlite` provider, so full history works without editing the profile or the shared Session index.
- `index.js` — Host half. Registers `/api/conversationFind.search`, validates the body, queries the isolated `ctx.sessionQuery.searchEvents`, filters shadowed and system events, refills up to three provider pages, returns `{ seq, type, time, snippet }` plus `hasMore`, and warms the index in the background after activation.
- `client.js` — Client half. Registers one entry in `conversation.session.header.utilities`, reads the Chat snapshot through the slot's `useChat` standard prop, portals the find bar to the document body, posts to the document-relative local route, and pages history with `loadThrough(seq)`. Rows are found through Chat's stable `data-chat-node-key` anchors; the nearest `anchorSeq` row represents an event inside a tool card. The jump outline uses a transient Web Animation, not a markup change.
- The find bar footer links to [ZERO4OREZ/dsh-CtrlF-CmdF](https://github.com/ZERO4OREZ/dsh-CtrlF-CmdF).
- The Host update route `/api/conversationFind.update` reads the installed `package.json` version, calls the public GitHub Releases API with a 60-second cache, and returns `{ current, latest, available, url }`; the Client checks it on every find-bar open and renders the trigger dot and the footer **Update** button.
- `/api/conversationFind.applyUpdate` only runs after that button is clicked; it pulls the clone with fixed arguments, schedules an HMR profile recomposition, and returns `{ updated, version, reloading }`.
- No third-party dependencies; React, `react-dom`, the DSH services, and the browser environment are provided by DSH.

## Distribution and official listing

DSH's official repository does **not accept external pull requests**, and the official bundles shipped with DSH are selected by DeepSeek; there is no public "submit to Official" form. The supported community path is:

1. add the GitHub topic **`dsh-plugin`** to the repository (done);
2. publish a format-1 **plugin index** and serve it from a static host. This repository ships [`plugin-index.json`](plugin-index.json), readable at:
   <https://raw.githubusercontent.com/ZERO4OREZ/dsh-CtrlF-CmdF/main/plugin-index.json>

To use it in DSH: enable **Plugins → Experimental plugins → Custom plugin indexes**, open **Discover → Add index source**, and paste that URL. The card installs the tagged Git commit listed in the index. This is the official-supported third-party distribution route; the card is third-party content, not an Official DeepSeek bundle.

For **npm** distribution instead of a Git source, publish under a public package name you own (the current `@local/...` name is a local convention and is not published to npm). To ask the DeepSeek team to consider an official listing, share the plugin in [DeepSeek Harness GitHub Discussions](https://github.com/deepseek-ai/deepseek-harness/discussions) or the [Discord community](https://discord.gg/4MrtZUhpxg); official inclusion is decided by DeepSeek and is not guaranteed.

## License

[MIT](LICENSE) © 2026 ZERO4OREZ
