# Skill URL 导入的下载边界

核查日期：2026-12-04。本文记录 HTTP 下载能力与本次产品范围的区别。

普通 HTTP/HTTPS URL 没有通用的“递归下载文件夹”协议。HTTP GET 取得目标资源的当前表示；URL 看起来像目录路径，并不能证明响应包含目录或其中的文件。RFC 9110 特别说明，资源标识符不应被等同于远程文件系统路径，服务端可以返回程序生成的内容。参见 [RFC 9110 §9.3.1 GET](https://httpwg.org/specs/rfc9110.html#GET)。

服务器可以提供目录索引，但索引本身通常是页面。Apache 的官方文档说明，目录请求可以返回 `index.html`，或者服务器生成的文件列表。这种列表不构成跨服务器通用的递归下载契约；自动抓取链接还需要定义目录边界、分页和资源选择规则。参见 [Apache mod_autoindex](https://httpd.apache.org/docs/2.4/mod/mod_autoindex.html)。

GitHub 提供专门的源码压缩包下载 URL，格式为 ZIP 或 tarball，按分支、标签或提交生成。它与仓库网页中的目录浏览不是同一个下载入口；将目录网页转换成文件树，需要另行实现 GitHub API 或 Git 操作。本次可使用官方 ZIP 下载链接，再交给现有 ZIP 导入规则。参见 [GitHub 下载源码归档](https://docs.github.com/en/repositories/working-with-files/using-files/downloading-source-code-archives)。单文件应使用 Raw 内容入口，而不是文件展示页面；GitHub 官方也将 Raw 查看与下载作为单独操作说明。参见 [GitHub 查看文件原始内容](https://docs.github.com/en/repositories/working-with-files/using-files/viewing-and-understanding-files#viewing-or-copying-the-raw-file-content)。

因此，本次 URL 导入采用文件下载契约：仅接受 HTTP/HTTPS 的 `.skill`、`.zip` 和 `SKILL.md` 文件；不递归抓取目录网页，也不引入按托管平台识别的克隆行为。`.skill` 和 `.zip` 下载后沿用 local 导入的目录发现、校验、冲突与事务规则。单独 `SKILL.md` 使用其 YAML 元数据中的 `name` 作为仓库目录名，复用现有名称、描述和 Markdown 校验；单文件响应无法自动携带旁边的 assets 或 references。这个支持范围是产品选择，并非声称 HTTP 无法传输包含目录的压缩包。
