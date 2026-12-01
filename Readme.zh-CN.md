<p align="center">
  <img src="build/icon.svg" alt="带有 Re 与实心向下箭头的 ReMark 图标" width="128">
</p>

<h1 align="center">ReMark</h1>

<p align="center">
  <strong>文件优先的 macOS / Windows Markdown 阅读与编辑器</strong><br>
  打开文件，开始书写，没有其他干扰。
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong>
</p>

ReMark 直接打开本地 Markdown 文件，不需要 Vault、工作区导入、账号或文件管理器。默认就是真正的预览编辑器，一键即可切换完整源码编辑。

| 原生浅色 | 原生深色 |
| --- | --- |
| ![原生浅色主题下的 ReMark](docs/assets/remark-light.png) | ![原生深色主题下的 ReMark](docs/assets/remark-dark.png) |

## 下载

**系统要求：** macOS 13 Ventura 或更高版本，或 64 位 Windows 10/11。

### macOS

请根据 **苹果菜单 > 关于本机 > 芯片** 选择安装包。

| 你的 Mac | 安装包 |
| --- | --- |
| Apple Silicon（M1 及更新芯片） | [下载 Apple Silicon 版 ReMark](https://github.com/RenQilei/ReMark/releases/download/v0.2.0-alpha.1/ReMark-0.2.0-alpha.1-unsigned-arm64.dmg) |
| Intel | [下载 Intel 版 ReMark](https://github.com/RenQilei/ReMark/releases/download/v0.2.0-alpha.1/ReMark-0.2.0-alpha.1-unsigned-x64.dmg) |

打开 DMG，将 **ReMark** 拖入 **应用程序**。当前 macOS 预发布包使用 ad-hoc 签名，未经 Apple 公证。不要关闭 Gatekeeper 或降低系统安全设置。

### Windows x64

`0.2.0-alpha.1` 开始在 [GitHub Releases](https://github.com/RenQilei/ReMark/releases) 提供两种 Windows 格式，macOS 与 Windows 检查通过后才会发布：

- [`ReMark-0.2.0-alpha.1-setup-x64.exe`](https://github.com/RenQilei/ReMark/releases/download/v0.2.0-alpha.1/ReMark-0.2.0-alpha.1-setup-x64.exe)：当前用户 NSIS 安装版。可选择安装目录、创建快捷方式、关联 Markdown 文件，并在同一个已注册安装上升级，不需要管理员权限。
- [`ReMark-portable-x64.exe`](https://github.com/RenQilei/ReMark/releases/download/v0.2.0-alpha.1/ReMark-portable-x64.exe)：便携版，不注册文件关联，也不创建已安装应用项。请保持文件名不变，便于以后用新版覆盖同一个文件。设置和恢复快照仍会保存在当前用户的应用数据目录。

以上链接均指向已发布且经过校验的 GitHub 附件。Gitee 提供源码与 tag；大体量二进制 Release 目前暂缓，[Gitee Releases 页面](https://gitee.com/renqilei/remark/releases) 的存在不代表附件已经上传。

### 校验下载文件

下载 [SHA256SUMS.txt](https://github.com/RenQilei/ReMark/releases/download/v0.2.0-alpha.1/SHA256SUMS.txt)，放到已下载安装包的同一目录。合并后的清单覆盖所有平台，请校验实际下载的那个文件，不要求把全部安装包都下载下来。

例如校验 Apple Silicon 包：

```bash
grep 'ReMark-0.2.0-alpha.1-unsigned-arm64.dmg' SHA256SUMS.txt | shasum -a 256 -c -
```

Intel 或更新版本请替换文件名。Windows 可执行 `certutil -hashfile ReMark-0.2.0-alpha.1-setup-x64.exe SHA256`（便携版使用便携文件名），再与 `SHA256SUMS.txt` 中对应行比较。如果已下载清单中的所有文件，也可以在 macOS 上执行 `shasum -a 256 -c SHA256SUMS.txt` 校验整套文件。

## 更新

选择 **帮助 > 检查更新…**，可查看当前版本、可用版本、发布说明和下载方式。只有你主动检查时才会连接 GitHub；ReMark 不包含分析统计或遥测。

- **已签名的 Windows NSIS 安装版：** 官方 `electron-updater` 校验更新来源和签名发布者，下载更新，确认保存未修改文档，然后覆盖同一安装目录并重启 ReMark。
- **未签名的 Windows 安装版：** 下载并校验新版安装包，关闭 ReMark，再覆盖安装到原目录。未签名版本不宣称支持后台自动安装。
- **Windows 便携版：** 下载 `ReMark-portable-x64.exe` 和 `SHA256SUMS.txt`，用 `certutil -hashfile ReMark-portable-x64.exe SHA256` 校验，关闭 ReMark，再以完全相同的文件名覆盖原路径中的旧文件。不需要辅助脚本，也不会保留第二份应用。
- **macOS：** 下载并校验对应 DMG，关闭 ReMark，再替换 **应用程序** 中的现有应用。当前 macOS 版本不包含应用内自动安装。

## 快速开始

- **打开文档：** 使用 `⌘O`、Finder、Dock 拖入，或把文件拖到 ReMark 窗口。
- **直接编辑：** 标题、列表、引用、表格、代码和公式等内容直接呈现，不显示 Markdown 标记。
- **切换源码：** 点击 **源码 / Source** 编辑原始 Markdown 文本。未保存内容会跟随你切换模式。
- **保存：** 按 `⌘S`，另存为按 `⇧⌘S`。默认手动保存，也可在设置中开启自动保存。
- **处理多份文件：** 文档标签位于固定功能区下方，新文件紧跟在当前活动标签右侧打开。通过窗口菜单或拖动标签拆出独立窗口、合并窗口，不会重新加载文档。Windows 下使用 `Ctrl` 替代 macOS 的 `⌘` 快捷键。
- **缩放页面：** 使用 `⌘+`、`⌘-` 调整比例，`⌘0` 恢复 100%；也可使用右下角的“−、百分比、+”控件。每个标签页独立缩放。
- **关闭文档：** 关闭最后一份文档窗口后退出 ReMark。存在真实的未保存修改时，仍会先弹出确认。

| 操作 | 快捷键 |
| --- | --- |
| 新建文档 | `⌘N` |
| 新建标签 | `⌘T` |
| 打开文件 | `⌘O` |
| 保存 | `⌘S` |
| 另存为 | `⇧⌘S` |
| 查找和替换 | `⌘F` |
| 撤销 | `⌘Z` |
| 重做 | `⇧⌘Z` |
| 放大 / 缩小 | `⌘+` / `⌘-` |
| 恢复 100% | `⌘0` |
| 设置 | `⌘,` |

## 功能

### 文件优先，没有额外负担

- 预览与源码编辑共享未保存内容，支持跨模式撤销检查点。
- 跨平台文档标签、独立窗口、按文件隔离的编辑与缩放、最近文件和同文件去重。
- 当前文档查找替换，以及标题大纲导航。
- 手动保存、可选自动保存、关闭保护、崩溃恢复和外部修改冲突处理。

### 技术 Markdown

- CommonMark 与 GFM，包括表格、任务列表、删除线和代码高亮。
- 脚注、KaTeX 行内与块级公式。
- Mermaid 图表，可在源码模式编辑图表文本。
- 原始 HTML 经净化后预览，同时保留原始标记。
- 本地与远程图片、相对路径，以及导入图片到文档旁的 `assets` 目录。

### 按你的习惯调整

- 原生、GitHub、Solarized、Nord 四套主题，每套都有浅色和深色变体。
- 跟随系统、固定浅色或固定深色。
- 字体、字号、正文宽度、行高和状态栏设置。
- 默认编辑模式、标签页与窗口打开方式设置。

## 隐私与文件安全

ReMark 不需要账号，也不包含分析统计或遥测。文档始终保存在本机，除非你主动打开远程内容或链接；这些操作可能访问外部服务器。

- **原子保存：** 先写入文档旁的临时文件，成功后再原子替换，避免写坏原文件。
- **冲突保护：** 其他应用修改同一文件时，不会静默覆盖任何一个版本。
- **恢复快照：** 未保存内容存放在应用本地的 Application Support 恢复目录，成功保存或干净关闭后删除。
- **资源约束：** 相对图片不能逃逸文档目录；绝对图片路径必须由用户明确选择授权。
- **不可信标记：** 原始 HTML 经过净化；Mermaid 使用 strict 模式并净化 SVG，文档脚本不会执行。

详见[安全说明](SECURITY.md)与漏洞报告方式。

## 从源码运行

**环境要求：** macOS 13+ 或 64 位 Windows 10/11、Node.js 24+ 和 npm。macOS 打包还需要 Xcode Command Line Tools，无需完整 Xcode。

```bash
npm ci
npm run dev
```

执行标准检查：

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
```

构建安装包并验证打包应用：

```bash
npm run dist:mac:unsigned   # Apple Silicon
npm run dist:mac:x64        # Intel
npm run smoke:packaged      # 在打包后的 arm64 应用中打开、编辑和保存
npm run dist:win:x64        # Windows x64 NSIS 安装版与便携版
npm run smoke:windows       # 在真实 Windows 上安装、编辑、保存、卸载并验证便携版
npm run checksums
```

安装包输出到 `release/`。签名、公证与发布流程见[维护者发布指南](docs/RELEASING.md)。

### 技术概览

ReMark 使用 Electron、React 和 TypeScript。Milkdown/ProseMirror 负责预览，CodeMirror 6 负责源码编辑；共享 `MarkdownDocumentSession` 管理未保存 Markdown、脏状态和模式切换历史。每份文档使用独立的 `WebContentsView`，轻量壳层提供固定功能区与自定义标签栏。渲染进程通过沙箱隔离、带类型约束的 IPC 访问文件和原生资源。

## 项目状态与限制

ReMark 仍处于早期开发阶段，请先在自己的文档副本上试用。

- 当前 DMG 是未签名预发布包，尚未完成 Apple 公证和稳定版 Gatekeeper 验证。
- 富文本编辑可能规范化部分 Markdown 写法。未知 HTML 和扩展语法通过不透明节点保留，但富文本编辑后不承诺逐字节不变。
- Mermaid 使用本地维护的适配器，按需加载渲染库，以安全的 SVG 原生文字显示中文与换行标签。
- 本版本不包含双栏、云同步、协作、插件系统、AI、自定义主题文件或 App Store 上架。
- Windows 自动安装仅适用于签名发布者信息匹配的 NSIS 安装版；未签名版和便携版使用校验后的手动替换，macOS 使用 DMG 手动替换。
- 尚未提供 Linux 安装包。
- 当前应用界面为简体中文，英文界面仍在规划中；提供英文文档不代表已完成英文界面。

## 文档与许可证

- [Contributing](CONTRIBUTING.md) · [中文贡献指南](CONTRIBUTING.zh-CN.md)
- [Security](SECURITY.md) · [中文安全说明](SECURITY.zh-CN.md)
- [维护者发布指南](docs/RELEASING.md)
- [更新日志](CHANGELOG.md)
- [第三方组件声明](NOTICE.md)

ReMark 采用 [GNU General Public License v3.0](LICENSE) 开源。
