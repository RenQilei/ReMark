<p align="center">
  <img src="build/icon.svg" alt="ReMark logo with Re and a solid down arrow" width="128">
</p>

<h1 align="center">ReMark</h1>

<p align="center">
  <strong>A document-first Markdown reader and editor for macOS and Windows</strong><br>
  Open a file. Start writing. Nothing in the way.
</p>

<p align="center">
  <strong>English</strong> · <a href="Readme.zh-CN.md">简体中文</a>
</p>

ReMark opens local Markdown files directly—no vaults, workspace imports, accounts, or file manager. Its default view is a live preview editor, with a full source editor one click away.

| Native light | Native dark |
| --- | --- |
| ![ReMark in Native light](docs/assets/remark-light.png) | ![ReMark in Native dark](docs/assets/remark-dark.png) |

## Download

**Requirements:** macOS 13 Ventura or later, or 64-bit Windows 10/11.

### macOS

Choose the package that matches **Apple menu > About This Mac > Chip**.

| Your Mac | Package |
| --- | --- |
| Apple Silicon (M1 or later) | [Download ReMark for Apple Silicon](https://github.com/RenQilei/ReMark/releases/download/v0.2.0-alpha.1/ReMark-0.2.0-alpha.1-unsigned-arm64.dmg) |
| Intel | [Download ReMark for Intel](https://github.com/RenQilei/ReMark/releases/download/v0.2.0-alpha.1/ReMark-0.2.0-alpha.1-unsigned-x64.dmg) |

Open the DMG and drag **ReMark** into **Applications**. The current macOS prereleases use ad-hoc signing and are not notarized. Do not disable Gatekeeper or lower system security settings.

### Windows x64

Version `0.2.0-alpha.1` introduces two Windows formats on [GitHub Releases](https://github.com/RenQilei/ReMark/releases), published after the macOS and Windows checks pass:

- [`ReMark-0.2.0-alpha.1-setup-x64.exe`](https://github.com/RenQilei/ReMark/releases/download/v0.2.0-alpha.1/ReMark-0.2.0-alpha.1-setup-x64.exe): a per-user NSIS installer. It lets you choose an installation directory, creates shortcuts, associates Markdown files, and upgrades the same registered installation without requiring administrator rights.
- [`ReMark-portable-x64.exe`](https://github.com/RenQilei/ReMark/releases/download/v0.2.0-alpha.1/ReMark-portable-x64.exe): a portable application that does not register file associations or create an installed application entry. Keep its filename unchanged so a later version can replace the same file. Settings and recovery snapshots are still stored in the current user's application-data directory.

These links point to the published, verified GitHub assets. Gitee provides source code and tags. Large binary Releases there remain paused; the [Gitee Releases page](https://gitee.com/renqilei/remark/releases) does not imply that an attachment exists.

### Verify your download

Download [SHA256SUMS.txt](https://github.com/RenQilei/ReMark/releases/download/v0.2.0-alpha.1/SHA256SUMS.txt) into the same directory as the downloaded package. The combined checksum file covers all platforms, so check the entry for your actual file rather than requiring every package to be present.

For the Apple Silicon package, for example:

```bash
grep 'ReMark-0.2.0-alpha.1-unsigned-arm64.dmg' SHA256SUMS.txt | shasum -a 256 -c -
```

Replace the filename for Intel or a newer release. On Windows, run `certutil -hashfile ReMark-0.2.0-alpha.1-setup-x64.exe SHA256` (or the portable filename) and compare the result with that file's entry in `SHA256SUMS.txt`. If you downloaded every listed asset, `shasum -a 256 -c SHA256SUMS.txt` also checks the complete set on macOS.

## Updates

Choose **Help > Check for Updates…** to view the current version, available version, release notes, and download options. An explicitly requested update check contacts GitHub; ReMark does not perform analytics or telemetry.

- **Signed Windows NSIS installation:** official `electron-updater` verifies the update source and signing publisher, downloads the update, asks you to save dirty documents, and then replaces the same installation and restarts ReMark.
- **Unsigned Windows installation:** download and verify the newer installer, close ReMark, and install over the same directory. Unsigned builds do not claim to support automatic background installation.
- **Windows portable:** download `ReMark-portable-x64.exe` and `SHA256SUMS.txt`, verify the file with `certutil -hashfile ReMark-portable-x64.exe SHA256`, close ReMark, and replace the old executable at the same path with that exact filename. No helper script or second application copy is required.
- **macOS:** download and verify the matching DMG, close ReMark, and replace the existing app in **Applications**. The current macOS release does not include an in-app automatic installer.

## Quick start

- **Open a document:** Use `⌘O`, Finder, Dock drop, or drag a file onto ReMark.
- **Edit visually:** Headings, lists, quotes, tables, code, formulas, and other content are rendered instead of showing their Markdown markers.
- **Switch to source:** Choose **源码 / Source** to edit the exact Markdown text. Unsaved content follows you between modes.
- **Save:** Press `⌘S`. Use `⇧⌘S` for Save As. Manual save is the default; automatic save is optional.
- **Work with multiple files:** Files open below the fixed formatting toolbar. New documents open immediately to the right of the active tab. Use the Window menu or tab dragging to detach a document or merge windows without reloading its content. On Windows, use `Ctrl` instead of `⌘` for application shortcuts.
- **Zoom the page:** Use `⌘+` / `⌘-` to change zoom, `⌘0` to reset, or the minus, percentage, and plus controls at the bottom-right. Each document tab zooms independently.
- **Close documents:** Closing the last document window also quits ReMark on macOS. Documents with real unsaved edits still ask for confirmation first.

| Action | Shortcut |
| --- | --- |
| New document | `⌘N` |
| New tab | `⌘T` |
| Open file | `⌘O` |
| Save | `⌘S` |
| Save As | `⇧⌘S` |
| Find and replace | `⌘F` |
| Undo | `⌘Z` |
| Redo | `⇧⌘Z` |
| Zoom in / out | `⌘+` / `⌘-` |
| Reset zoom | `⌘0` |
| Settings | `⌘,` |

## Features

### Documents without the overhead

- preview and source editing with consistent unsaved content and cross-mode undo checkpoints.
- Cross-platform document tabs, independent windows, per-document editing and zoom, recent files, and duplicate-file focusing.
- Find and replace within the current document, plus a heading outline.
- Manual save, optional autosave, close protection, crash recovery, and external-change conflict handling.

### Technical Markdown

- CommonMark and GFM, including tables, task lists, strikethrough, and code highlighting.
- Footnotes and KaTeX inline/block math.
- Mermaid diagrams with editable source available in source mode.
- Sanitized raw HTML previews that preserve the original markup.
- Local and remote images, relative paths, and image import into a document's `assets` directory.

### A workspace that adapts to you

- Native, GitHub, Solarized, and Nord themes, each with light and dark variants.
- System-following, fixed-light, or fixed-dark appearance.
- Adjustable font, font size, content width, line height, and status bar.
- Configurable default editor mode and tab/window behavior.

## Privacy and document safety

ReMark does not require an account and includes no analytics or telemetry. Your documents remain local unless you open remote content or links, which may contact external servers.

- **Atomic saves:** Changes are written to a temporary file beside the document and renamed only after a successful write.
- **Conflict protection:** If another app changes the file, ReMark does not silently overwrite either version.
- **Recovery snapshots:** Unsaved content is stored in the app's local Application Support recovery directory and removed after a successful save or clean close.
- **Controlled resources:** Relative images cannot escape the document directory. Absolute image paths require an explicit user selection.
- **Untrusted markup:** Raw HTML is sanitized. Mermaid runs in strict mode and its SVG is sanitized; document scripts do not execute.

See [SECURITY.md](SECURITY.md) for the security model and vulnerability reporting.

## Build from source

**Requirements:** Node.js 24+ and npm on macOS 13+ or 64-bit Windows 10/11. macOS packaging also needs Xcode Command Line Tools, not a full Xcode installation.

```bash
npm ci
npm run dev
```

Run the standard checks:

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
```

Build installers and verify the packaged app:

```bash
npm run dist:mac:unsigned   # Apple Silicon
npm run dist:mac:x64        # Intel
npm run smoke:packaged      # Open, edit, and save in the packaged arm64 app
npm run dist:win:x64        # Windows x64 NSIS + portable packages
npm run smoke:windows       # Real Windows install/edit/save/uninstall + portable checks
npm run checksums
```

Installers are written to `release/`. See [docs/RELEASING.md](docs/RELEASING.md) for signing, notarization, and publishing instructions.

### Technical overview

ReMark uses Electron, React, and TypeScript. Milkdown/ProseMirror powers visual editing, CodeMirror 6 powers source editing, and a shared `MarkdownDocumentSession` owns the unsaved Markdown buffer, dirty state, and mode-switch history. Each document has an isolated `WebContentsView`; a lightweight shell owns the stable toolbar and custom tab strip. Renderer access to files and native resources goes through a sandboxed, typed IPC layer.

## Project status and limitations

ReMark is in early development. Please evaluate it on copies of important documents.

- Current DMGs are unsigned prereleases; Apple notarization and stable Gatekeeper validation are not complete.
- Visual editing may normalize some Markdown formatting. Unknown HTML and extension syntax are preserved through opaque nodes, but byte-for-byte source preservation is not guaranteed after a visual edit.
- Mermaid diagrams use a maintained local adapter with native SVG text labels, strict sanitization, and on-demand renderer loading.
- Split view, cloud sync, collaboration, a plugin system, AI features, custom theme files, and Mac App Store distribution are not included in this release.
- Windows automatic installation requires a signed NSIS build with matching signing-publisher metadata. Unsigned and portable builds use verified manual replacement; macOS uses manual DMG replacement.
- Linux packages are not currently provided.
- The current app interface is Simplified Chinese. English UI localization is planned; the English documentation does not imply an English interface.

## Documentation and license

- [Contributing](CONTRIBUTING.md) · [中文贡献指南](CONTRIBUTING.zh-CN.md)
- [Security](SECURITY.md) · [中文安全说明](SECURITY.zh-CN.md)
- [Maintainer release guide](docs/RELEASING.md)
- [Changelog](CHANGELOG.md)
- [Third-party notices](NOTICE.md)

ReMark is licensed under the [GNU General Public License v3.0](LICENSE).
