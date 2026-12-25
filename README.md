# Calculator Comrade

Calculator Comrade is a multiplatform application and project site for an
old-school 8-digit pocket calculator emulator. It currently includes the web
application, GitHub Pages site, PWA files, legal/support pages, and desktop
wrappers for Linux and Windows.

The calculator engine is developed as our separate open-source library
[calculator-comrade-lib](https://github.com/calculator-comrade/calculator-comrade-lib).

This repository contains the product/application layer built around that
library. The library sources are included as a Git submodule at
`calculator-comrade-lib/`, pinned to a specific commit. Application builds
currently use the prebuilt WebAssembly assets in `public/wasm/`; they do not
require the C++ or Emscripten toolchain.

## License

This project is licensed under the MIT License.

Copyright (c) 2019-2026 Dmitry Dzakhov (dmitrydzz).

See [LICENSE](LICENSE) for details.

Third-party open-source components and assets are listed in
[THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES).

## Authors

See [AUTHORS.md](AUTHORS.md).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## Quick start

See [quick-start.md](quick-start.md) for installation, local development,
release preparation, and publishing the project site.

## Android build

The Android application is built with Capacitor. The frontend is built by Vite
in `android` mode and then synced into the native Android project.

Install the project dependencies from the lock file:

```bash
npm ci
```

Build the Android frontend assets and sync them into the Android project:

```bash
npm run sync:android
```

Build, analyze, install and launch the R8-optimized release on a connected
Android device or emulator:

```bash
npm run start:android
# With multiple devices, pick one interactively, or specify:
npm run start:android -- --serial emulator-5554
```

This command requires `JAVA_HOME`, `BUNDLETOOL_JAR`, `adb` and signing
configuration. It invokes `build:android:aab`, `analyze:android:aab` (optional
Android CLI), and `convert:android:aab-to-apk` before installation. See
[Android release documentation](docs/android-release.md) for details,
including debug APK signing and how it differs from Google Play signing.

Open the native Android project in Android Studio:

```bash
npm run open:android:studio
```

The Android project lives in:

```text
android/
```

The Android Vite mode writes frontend assets to `dist/android/`, which is also
the `webDir` configured for Capacitor. It uses relative asset paths, the same
as desktop mode, because the native WebView loads packaged local assets.

The first Android implementation uses Capacitor for the native shell, browser
links, sharing and haptic feedback. Short calculator sounds still use the
existing web sound player for now; a small native Android sound layer can be
added later if WebView audio startup behavior is not good enough on devices.

## Desktop builds

The desktop application is built with Tauri. The frontend is still built by
Vite, but desktop builds use `desktop` mode and native Rust commands for
platform integration such as sound playback.

Desktop packages are built on the matching host operating system:

- build the Linux app on a Linux host;
- build the Windows app on a Windows host.

The `build:desktop:linux` and `build:desktop:windows` commands check the host
OS before starting the frontend or native build. A mismatched host produces an
error instead of silently building a binary for the host platform.
Cross-compilation is not configured for these commands.

### Common requirements

Install the project dependencies from the lock file:

```bash
npm ci
```

Node.js 24 or newer is required by the frontend toolchain.
If an older Node.js version is selected on the machine, switch to Node.js 24
or newer before running `npm ci`.

The desktop build also requires Rust 1.92 or newer and Cargo. Install them with
`rustup` if they are not already available on the host machine.

### Web development and preview

Run the web application on localhost in development mode:

```bash
npm start
# Equivalent to: npm run start:web
```

Both `npm start` and `npm run start:web` launch the same Vite development server. Open the localhost URL printed by Vite
in a browser.

To check a production-style frontend build locally, build the web app and serve
the generated files with Vite preview:

```bash
npm run build:web
npm run preview:web
```

Do not open files from `dist/web/` directly in a browser. The built application
is expected to be served by a web server, even for local testing.

Each Vite build has its own output directory:

```text
dist/
  web/       # npm run build:web; npm run preview:web
  pages/     # npm run build:pages; npm run start:pages; GitHub Pages
  desktop/   # npm run build:desktop:web-assets; Tauri frontend
  android/   # npm run build:android:web-assets; Capacitor webDir
```

Building one target does **not** overwrite the output of another target. The
Pages build additionally creates a temporary `dist/pages/.ssg/` directory for
server-side rendering, which is removed after prerendering. All directories
under `dist/` remain Git-ignored.

### Desktop development

Run the desktop app in development mode:

```bash
npm run start:desktop
```

This starts the Vite dev server in `desktop` mode and launches the Tauri shell.

### Build scripts

Use the explicit platform build scripts instead of relying on the default Tauri
bundle target list:

```json
"build:desktop:linux": "node scripts/check-desktop-build-platform.js linux && tauri build --bundles deb,appimage",
"build:desktop:windows": "node scripts/check-desktop-build-platform.js windows && tauri build --bundles nsis"
```

The frontend-only desktop build is still available separately:

```bash
npm run build:desktop:web-assets
```

It writes the Vite output to:

```text
dist/desktop/
```

This command only builds the frontend assets for the desktop mode. It does not
create a native executable or installer, and the generated `dist/desktop/`
directory still needs to be served by a web server if you want to inspect it
in a browser.

The full Tauri build creates a native executable and then packages it for the
selected platform.

### Linux host build

On Ubuntu 24.04 or Ubuntu 26.04, install the Tauri build dependencies and
ALSA development files required by the native desktop sound backend:

```bash
sudo apt update
sudo apt install \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libgtk-3-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev \
  patchelf \
  pkg-config \
  libwebkit2gtk-4.1-dev \
  libasound2-dev
```

On Ubuntu 26.04, `libgtk-3-dev` provides GTK/Pango/Cairo build metadata,
`libwebkit2gtk-4.1-dev` provides WebKitGTK and libsoup development files, and
`librsvg2-dev` is also needed by the `linuxdeploy` GTK plugin when packaging
AppImage.

On Ubuntu 24.04 and newer, the runtime ALSA package is usually
`libasound2t64`. On Ubuntu 22.04 and older, it is usually `libasound2`.
The Debian package metadata declares the dependency as
`libasound2 | libasound2t64` to support both families.

Build the Linux app and packages:

```bash
npm run build:desktop:linux
```

The native release executable is written under:

```text
src-tauri/target/release/
```

The Linux packages are generated under:

```text
src-tauri/target/release/bundle/deb/
src-tauri/target/release/bundle/appimage/
```

The `.deb` package includes Debian dependency metadata for ALSA runtime
libraries. AppImage does not have Debian dependency metadata; it still expects
the host system to provide a working Linux audio stack.

For arm64 Linux, prefer building on an actual arm64 Linux machine or arm64 CI
runner. Cross-compilation is possible, but it needs matching WebKitGTK, OpenSSL
and ALSA development packages for the target architecture.

### Windows host build

On Windows, install the Tauri Windows prerequisites before building:

- Node.js and npm;
- Rust and Cargo via `rustup`;
- Microsoft C++ Build Tools with the **Desktop development with C++** workload;
- Microsoft Edge WebView2 Runtime.

Windows 11 usually already includes WebView2, but it is still worth checking if
a clean machine fails to start the Tauri app.

Build the Windows app and NSIS installer:

```powershell
npm run build:desktop:windows
```

The native release executable is written under:

```text
src-tauri/target/release/
```

On Windows, the executable currently uses the Rust package name from
`src-tauri/Cargo.toml`, so the raw executable may be named like this:

```text
src-tauri/target/release/calculator-comrade.exe
```

The Windows NSIS installer is generated under:

```text
src-tauri/target/release/bundle/nsis/
```

The installer file name is based on the Tauri product name, version and target
architecture, for example:

```text
Calculator Comrade_1.0.0_x64-setup.exe
```

## GitHub Pages and search indexing

The GitHub Pages build generates one `index.html` per known route, a `404.html`
for unknown routes, and `sitemap.xml`:

```bash
npm run build:pages
npm run start:pages
```

The static site is built in `dist/pages/`. Open `http://localhost:4173/` to
preview the Pages build, even after building Android or desktop assets.

On pushes to `master`, `.github/workflows/deploy-pages.yml` builds and checks
that directory, then publishes its contents to `site/` in the public
`calculator-comrade/calculator-comrade.github.io` deployment repository. The
workflow also copies the deployment-only workflow from
`.github/pages-deployment/deploy-pages.yml` to the destination repository.
The destination's GitHub Pages source must be set to **GitHub Actions**;
its workflow uploads `site/` as the Pages artifact without rebuilding it.

The source repository requires a `pages-deployment` environment restricted to
the `master` branch. The environment must contain the `PAGES_DEPLOY_KEY` secret:
a private SSH key whose public counterpart is a write-enabled deploy key on the
destination repository only. The destination must be empty or have a `master`
branch (set as its default). Do not edit generated site files in the destination.
The shared page metadata and route paths are defined in
`src/shared/routeDefinitions.ts`. The build script
`scripts/generate-pages.js` adds per-page titles, descriptions, canonical URLs,
Open Graph tags, and `noindex` for non-indexable pages. All generated HTML
files reference the same Vite-built application assets. The informational pages
are prerendered; calculator and settings routes are client-rendered.

For search engines, the public sitemap URL is:

```text
https://calculator-comrade.github.io/sitemap.xml
```

After deploying, use Google Search Console to verify ownership of the site,
submit that sitemap URL, and inspect/request indexing for each of the six
indexable URLs in the sitemap.
Search Console requires access to the account controlling site verification;
local build checks cannot verify search engine indexing.

The Open Graph image currently uses the existing
`public/screenshots/screenshot-wide.png` asset.
