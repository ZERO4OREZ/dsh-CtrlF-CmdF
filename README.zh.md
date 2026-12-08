# dsh-CtrlF-CmdF

一个极简、本地的 **对话内查找** 插件，面向 DeepSeek Harness（DSH）。按 **⌘F** 即可在当前对话里搜索——包括那些已经不在屏幕上的更早回合。

非官方社区插件，与 DeepSeek 没有隶属关系。

## 功能

- **⌘F / Ctrl+F** 或会话标题栏的放大镜按钮，打开查找条。
- **整段对话搜索**：查询 DSH 本地的 Session 索引，而不只是屏幕上的转写。
- **即时本地反馈**：Host 查询进行时先显示已载入行的命中；索引不可用时自动回退。
- **跳到命中**：较早的结果会通过 Session Controller 载入缺失历史，再滚动到最近的 Chat 行并短暂描边。
- **每个对话的最近搜索**（最多八条），本地保存、可一键清除。
- 键盘优先：**回车**跳转，**↑/↓** 选择，**Esc** 关闭。
- 中英文界面；浅色与深色主题都使用 DSH 主题令牌。

## 安装

1. 克隆仓库：

   ```bash
   git clone https://github.com/ZERO4OREZ/dsh-CtrlF-CmdF.git
   ```

2. 在 DSH 打开 **Plugins → Add plugin**，选择克隆下来的目录并保持启用。
3. 如果查找条还没有出现，刷新一次页面。

插件会在自己的隔离 group 里挂载一份**内存中的** Session 索引
（`@deepseek-ai/dsh-session-query-sqlite`，`path: :memory:`，`openAt: first-search`），
不修改 profile 的共享索引，也不写索引文件。Host 在激活后会在后台预热索引；
每次进程启动后的第一次整段搜索可能需要约一分钟建立索引，面板会提示。索引在
重启后重建。链接文件发生变化后，DSH 会在下一次重组时替换插件；如果更新后
面板提示整段搜索不可用，重启一次 DSH 即可。

## 更新

GitHub Release 通过 `v*` 标签发布。应用内，会话标题栏的放大镜在公开 GitHub Releases API 报告新版本时会显示一个小圆点。检查在**每次打开查找条时**运行，在 Host 内缓存 60 秒；请求只是对公开 GitHub API 的匿名 GET，不包含对话文本、查询、Session id 或凭据。把本地存储键 `dsh.conversationFind.updateCheck` 设为 `off` 即可关闭。

查找条右下角显示仓库链接；有新版本时旁边会出现 **更新** 按钮。点击后会在插件的克隆目录执行 `git pull --ff-only`，请 DSH 的 HMR 重组插件，并在响应后刷新页面。非 git 安装会提示从 Release 重新安装。手动更新可在克隆目录执行 `git -C <你的克隆> pull`，然后刷新 DSH。

## 使用

- macOS 上按 **⌘F**，Windows 和 Linux 上按 **Ctrl+F**，或点击会话标题栏里的放大镜。
- 输入关键词。多个词必须同时出现在同一处；匹配不区分大小写，按字面匹配。
- **回车**跳到选中的命中，**↑/↓** 切换选中项，**Esc** 关闭。跳转会滚动到命中的文字，并在行内高亮关键词几秒钟。
- 面板打开时是空输入，并列出这段对话最近八次查询。点击一条重新执行，或点 **清除** 删除记录。

## 搜索方式

- 面板先即时搜索 Chat 已载入的行。
- 短暂防抖后，它向 Host 查询整段 Session 日志的全文命中（`ctx.sessionQuery.searchEvents`）。Host 返回命中后替换本地即时列表。
- 选择更早的命中时，插件调用 `ctx.sessions.binding(sessionId).session.loadThrough(seq)` 载入缺失历史，再滚动到最近的已载入 Chat 行。很深的历史可能需要一点时间；面板保持打开，无法显示时会给出提示。
- 如果 Host 路由或索引不可用，面板继续搜索已载入且可见的行，并说明这一情况。索引每个进程重建；首次搜索可能需要等待，而在回合仍在写入时搜索可能遇到持久化稳定性错误，等 Session 空闲后重试即可。

## 限制

- 整段搜索覆盖用户消息、助手回复与推理、工具调用与结果、命令、注入上下文、回合通知、待办、错误和压缩摘要。系统提示和被替换/遮蔽的事件不在范围内。
- 结果由全文索引排序，最多返回 40 条，更多时会提示；输入更具体的关键词即可收窄。每次进程启动后的第一次整段搜索可能需要约一分钟建立索引，面板会提示。
- Host 命中位于折叠的工具组时，查找条会先展开该组再滚动到对应行。
- 跳转只会滚动 Chat 视图。当前在别的 View 时，对话不在屏幕上，面板会提示该行当前不可见。
- 本地回退对每一行最多读取 6,000 个字符，并跳过标识、计费与图片字段。
- 搜索历史只存在当前浏览器和当前 Session 中，不会同步到任何地方。

## 隐私与安全

- Host 通过 DSH 的 connection carrier 只暴露一个精确、只读的 Fetch 路由 `/api/conversationFind.search`。精确路由仅限**本地 owner**；其他 principal 会收到 `403`。
- 请求在使用前会做校验；查询作为数据传给 Session 索引，不会当作 SQL/FTS 语法执行。
- 全文索引保存在**内存**（`:memory:`），不写索引文件，也不修改 profile 的共享设置。
- 唯一的外部请求是打开查找条时对公开 GitHub Releases API 的匿名检查，每个 Host 进程缓存 60 秒；不包含对话文本、查询、Session id 或凭据。把本地存储键 `dsh.conversationFind.updateCheck` 设为 `off` 可关闭。
- **更新** 按钮是唯一的写入者：只有在缓存版本更新且用户点击时，Host 才执行一次固定的 `git -C <插件克隆> pull --ff-only`，不使用 shell、禁用凭据提示，30 秒超时；不会后台自动更新。
- 没有遥测、查询日志或其它外部请求。
- 最近查询保存在 `dsh.conversationFind.history:<sessionId>` 下，可能包含敏感文本；请使用面板里的 **清除** 或删除该键。
- 完整的安全说明与报告方式见 [SECURITY.md](SECURITY.md)。

## 实现说明

- `cordis.patch.yml` — 把 Host 半挂在一个隔离 group 里，并带上自己的内存 `@deepseek-ai/dsh-session-query-sqlite` provider；无需修改 profile 或共享索引即可搜索整段历史。
- `index.js` — Host 半。注册 `/api/conversationFind.search`，校验请求体，调用隔离的 `ctx.sessionQuery.searchEvents`，过滤遮蔽与系统事件，最多补齐三页，返回 `{ seq, type, time, snippet }` 和 `hasMore`，并在激活后后台预热索引。
- `client.js` — 客户端半。在 `conversation.session.header.utilities` 注册一个入口，通过插槽标准属性 `useChat` 读取 Chat 快照，把查找条 portal 到 `document.body`，向文档相对本地路由发请求，并用 `loadThrough(seq)` 载入历史。行通过 Chat 稳定的 `data-chat-node-key` 锚点定位；工具卡片内的事件用最近的 `anchorSeq` 行代表。跳转描边使用一次性的 Web Animation，不修改宿主标记。
- 查找条底部链接到 [ZERO4OREZ/dsh-CtrlF-CmdF](https://github.com/ZERO4OREZ/dsh-CtrlF-CmdF)。
- Host 更新路由 `/api/conversationFind.update` 读取已安装的 `package.json` 版本，调用公开 GitHub Releases API（60 秒缓存），返回 `{ current, latest, available, url }`；客户端在每次打开查找条时检查，并渲染放大镜圆点和底部 **更新** 按钮。
- `/api/conversationFind.applyUpdate` 只在按钮点击后运行；它用固定参数拉取克隆、安排 HMR 重组，返回 `{ updated, version, reloading }`。
- 没有第三方依赖；React、`react-dom`、DSH 服务和浏览器环境均由 DSH 提供。

## 分发与官方收录

DSH 官方仓库**不接受外部 PR**，随 DSH 发布的 Official 插件由 DeepSeek 自行挑选；目前没有公开的“提交到 Official”表单。官方支持的社区路径是：

1. 给仓库加上 GitHub topic **`dsh-plugin`**（已完成）；
2. 发布一个 format 1 的**插件索引**，放在静态站点上。本仓库包含 [`plugin-index.json`](plugin-index.json)，地址为：
   <https://raw.githubusercontent.com/ZERO4OREZ/dsh-CtrlF-CmdF/main/plugin-index.json>

在 DSH 中打开 **Plugins → Experimental plugins → Custom plugin indexes**，进入 **Discover → Add index source**，填入上面的地址即可看到卡片；卡片会安装索引里固定的 Git commit。这是官方支持的第三方分发路径，卡片仍属于第三方内容，不是 DeepSeek 的 Official 包。

如果改用 **npm** 分发，请发布到你拥有的公开包名（当前的 `@local/...` 只是本地约定，不会发布到 npm）。想让 DeepSeek 团队考虑官方收录，可以在 [DeepSeek Harness GitHub Discussions](https://github.com/deepseek-ai/deepseek-harness/discussions) 或 [Discord 社区](https://discord.gg/4MrtZUhpxg) 分享；是否官方收录由 DeepSeek 决定，不保证。

## 许可证

[MIT](LICENSE) © 2026 ZERO4OREZ
