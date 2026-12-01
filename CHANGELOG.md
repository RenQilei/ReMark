# Changelog

All notable changes to ReMark are documented here. Versions follow [Semantic Versioning](https://semver.org/).

## [0.2.0-alpha.1] - 2026-12-02

### Fixed

- Queued global settings until the shell is ready, including menu and keyboard-triggered opens during startup.
- Made the global-settings regression exercise the actual application menu and preserved startup command coverage.
- Hardened Windows CI process cleanup, portable document-window verification, NSIS registration-path parsing, and the cross-platform electron-builder CLI invocation.

## [0.2.0-alpha.0] - 2026-12-02

### Added

- Added Windows x64 support with a per-user NSIS installer, file associations, desktop/start-menu shortcuts, and a registry-free portable executable.
- Added an update panel with real GitHub Release asset selection, release notes, architecture, progress, and SHA-256 download links.
- Enabled electron-updater for explicitly signed Windows NSIS builds, with signed-publisher verification and save-before-install confirmation.
- Added verified manual replacement instructions for unsigned installers, portable builds, and macOS.

### Fixed

- Inserted new documents immediately after the active tab, including files opened through a second application instance, instead of always placing them at the far right.
- Kept the formatting toolbar above the document tab strip and isolated document identity, file watching, editing, saving, recovery, external changes, and zoom by document View.
- Preserved dirty state, undo history, editor mode, and zoom when moving documents between tabs and windows without reloading their Views.
- Queued toolbar and menu commands until each document finishes bootstrap and kept document/save listeners stable across edits, preventing startup and mid-edit command loss.
- Added cross-platform file display names, Windows menus, and an ICO icon generated from the confirmed Re and solid-arrow vector artwork.

### Changed

- Replaced native window tabs with a cross-platform document View host and explicit active-tab selection.
- Built macOS and Windows packages in separate jobs, verified Windows installation/uninstallation and portable startup on a real Windows runner, and published one combined GitHub Release with filtered SHA-256 entries.

## [0.1.0-alpha.4] - 2026-11-26

### Fixed

- Restored real viewport scaling with keyboard shortcuts, presets, and minus/plus controls, with zoom isolated to the active document tab. Zoom no longer changes only the displayed percentage.
- Clarified that global settings apply to every document, tab, and window. Moved global settings to the application menu and removed the ambiguous toolbar entry.
- Renamed visual editing mode to Preview throughout the interface and documentation.

### Changed

- Unified the user-facing application brand as ReMark, including the app bundle, executable, menus, documentation, release titles, and DMG filenames.
- Preserved the existing bundle identifier, data directory, repository paths, protocols, environment variables, and internal compatibility identifiers.

## [0.1.0-alpha.3] - 2026-11-25

### Added

- Added per-document page zoom with keyboard shortcuts, common percentage presets, minus/plus controls, and a taller status bar. Zoom remains independent across tabs.

### Fixed

- Rendered Chinese and multiline Mermaid labels as native SVG text while preserving strict sanitization.
- Prevented editor normalization and selection updates from marking untouched documents as modified.
- Restored the clean native state after undoing back to the initial or saved version, while preserving unsaved-close protection.
- Quit after the last clean document window closes instead of leaving ReMark running in the Dock.

### Changed

- Replaced the deprecated Mermaid diagram plugin with a maintained local adapter and on-demand renderer loading.
- Avoided repeated full-file reads and hashing for unchanged files during external-change monitoring.
- Removed duplicated runtime dependencies from the application archive, reducing ASAR from 302,186,271 bytes to 16,820,351 bytes while keeping technical-document editing functional.
- Kept cold-start time comparable to the previous build and reduced idle memory in the local benchmark.

## [0.1.0-alpha.2] - 2026-11-25

### Fixed

- Prevented long inline code and URLs from overflowing table cells and allowed content-driven table column widths.
- Preserved the current content block and its viewport position when switching between visual and source modes, including fallback to the nearest surviving block after deletion.
- Kept native tabs above the application toolbar and scoped save and mode-switch actions to the focused document.
- Prevented document menu actions from falling back to the first window when no window is focused.

### Changed

- Refined the spacing of the Re and solid-arrow logo and synchronized the ICNS and packaged assets.
- Added regression coverage for table layout, viewport restoration, and per-document tab isolation.

## [0.1.0-alpha.1] - 2026-11-25

### Fixed

- Kept document status, find, outline, mode switching, and settings accessible at 1024px and narrower window widths.
- Added real Electron coverage for the responsive toolbar and primary editing controls.
- Disabled implicit electron-builder publishing so DMG builds only publish through the explicit release workflow and do not require an extra token.

## [0.1.0-alpha.0] - 2026-11-24

### Added

- Document-first macOS Markdown reading and editing without a file manager.
- preview and source modes with consistent unsaved content and cross-mode undo checkpoints.
- Native macOS tabs, independent windows, Finder opening, and duplicate-file focusing.
- Atomic saves, external-change protection, close confirmation, optional autosave, and crash recovery.
- CommonMark, GFM, tables, task lists, code highlighting, footnotes, KaTeX, Mermaid, and sanitized raw HTML.
- Current-document find/replace, heading outline, and safe local image loading/import.
- Native, GitHub, Solarized, and Nord light/dark themes with appearance and layout preferences.
- Apple Silicon and Intel DMG builds with SHA-256 checksums.
- English and Simplified Chinese documentation, contribution guidance, security policy, and maintainer release instructions.
- GitHub Actions CI and release workflows, plus dry-run-safe Gitee synchronization and release scripts.

### Known limitations

- This is an early alpha with ad-hoc signing and no Apple notarization.
- Visual editing may normalize some Markdown formatting.
- The current application interface is Simplified Chinese.
- Windows, Linux, split view, cloud sync, collaboration, AI, plugins, automatic updates, and Mac App Store distribution are not included.
