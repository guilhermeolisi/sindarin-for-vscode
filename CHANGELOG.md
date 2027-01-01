# Change Log

All notable changes to the "sindarin-for-vscode" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

## [Unreleased, macOS]

- On Macs with Apple silicon, the automatic installation prefers a Sindarin package that
  includes .NET, and falls back to the portable package when it is not available.
- The command continues on its own after the .NET runtime is installed.
- An older .NET on the `PATH` no longer hides the runtime installed in `~/.dotnet`.
- **Update** finds the .NET runtime installed by the extension.
- On Linux and macOS, **Update** keeps the terminal open until the new version is
  installed. Before, the terminal closed too early and nothing was installed.
- On Linux, **Manual** leaves the manual open. Before, the PDF reader closed together
  with the terminal.
- On Linux, the shortcut of **Update** is `Ctrl+Alt+U`. The system uses `Ctrl+Shift+U`
  to type Unicode characters.

## [0.5.0]

- Removed the two **Telchar** commands (**Telchar** and **Telchar (no instrument)**),
  with their editor-title buttons and the `Ctrl+Shift+Up` shortcut. The Sindarin
  command line no longer runs Telchar: it runs in Nimloth and in the AI agent add-on.
  Update the extension before updating Sindarin.

## [Unreleased]

- Added two **Telchar** commands that run Sindarin's telchar automatic refinement
  on the current `.sin` file, each with a dedicated editor-title button and icon
  (the Telchar smith's hammer inside the Sindarin diffraction ring):
  - **Telchar** — runs `--telchar` (shortcut: `Ctrl+Shift+Up`).
  - **Telchar (no instrument)** — runs `--telchar --no-instrument`; its icon adds a
    small "−" badge to mark the variant.
- Updated the Sindarin grammar to the current engine language. Newly highlighted:
  `Site` and `SiteElement`, `TransformUanisToUiso`, `Temperature`, `USystematic`,
  `BondValenceRestraintThermal`, `SurfaceRoughness` (`CorrectionType`, `Suortti`,
  `Pitschke`) and `SpillOver` (`SpillOverType`, `Linear`, `Exact`, `Trapezoidal`,
  `Gaussian`).

## [0.2.0]

- The Sindarin TextMate grammar and language configuration are now sourced
  from the shared `sindarin-grammar` repository as a git submodule (mounted
  at `grammar/`), so the syntax is maintained in a single place.
- Rewrote the extension core: platform detection now uses Node's `os`/`process`
  instead of spawning shell commands, and the Sindarin executable is located by
  checking the filesystem and PATH instead of running the program.
- Fixed a bug where the active document was not actually awaited before running,
  and where `~` paths were not expanded on Linux/macOS.
- Added the `sindarin.executablePath` setting to override the Sindarin location.
- Modernized tooling: TypeScript 5, ESLint 9 (flat config), esbuild bundling,
  `@vscode/test-cli` integration tests, and updated the extension manifest.

## [Unreleased]

- Initial release