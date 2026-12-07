# Build a signed Android App Bundle for Google Play

The Android application ID is `ru.robotmitya.comrade`. Google Play releases use
an **upload key**, not the key Google Play uses to sign APKs delivered to users.

1. Keep `release_keystore.jks` and `upload_certificate.pem` in a safe location
   outside this Git repository. Make sure the certificate corresponds to the
   **Upload key certificate** listed in Play Console (not App signing certificate).
2. Copy `android/keystore.properties.example` to `android/keystore.properties`.
   Fill in the keystore/certificate paths and key alias. For passwords, use
   environment-variable references:

   ```properties
   storePassword=${env:CC_ANDROID_STORE_PASSWORD}
   keyPassword=${env:CC_ANDROID_KEY_PASSWORD}
   ```

   Both Gradle and the npm release script resolve these references from their
   process environment. Literal passwords are not supported.
   A standard `.properties` file does *not* interpolate environment variables
   without this project-specific handling. The local file is Git-ignored; on
   Linux use `chmod 600 android/keystore.properties`.

   The release command automatically prompts for missing referenced passwords
   when run in an interactive terminal. For unattended builds (including CI/CD),
   define the environment variables in advance. For Bash (Linux/macOS), you can
   set them without displaying the password:

   ```bash
   read -rsp 'Keystore password: ' CC_ANDROID_STORE_PASSWORD; echo
   export CC_ANDROID_STORE_PASSWORD
   read -rsp 'Key password: ' CC_ANDROID_KEY_PASSWORD; echo
   export CC_ANDROID_KEY_PASSWORD
   ```

   For an interactive build you may leave both variables unset; the command
   will request them without echo. In CI/CD, all referenced secrets must be
   provided in advance. These variables only need to exist during the release
   build; Android Studio Gradle Sync and debug builds do not require them. To build a
   release from Android Studio instead, launch Studio with the variables in its
   environment. Do not store actual passwords in shell scripts, shell history,
   or the repository.
   Build output and error messages must not reveal the password values.
3. Bump the version using `npm version ...`. The existing version hook updates
   the Android `versionName` and increments `versionCode`. Confirm the new
   `versionCode` exceeds every bundle previously uploaded to Google Play.
4. From the repository root, run:

   ```bash
   npm run build:android:aab
   ```

The command performs `npm run sync:android`, builds `:app:bundleRelease`
with the local upload key, verifies the AAB's JAR signature using `jarsigner`,
and compares its signer SHA-256 against `upload_certificate.pem` using `keytool`.
It then copies the validated result to:

```text
artifacts/android/calculator-comrade-VERSION-VERSION_CODE.aab
```

Both `artifacts/` and `android/keystore.properties` are Git-ignored. Neither
private keys nor passwords are passed as command-line flags. Do not publish
these files or put credentials in CI logs. An AAB is intended for Play Console,
not for direct installation with `adb`; use an APK or a testing track to test
on actual devices.

## One command for local and CI/CD builds

Run the same command in an interactive terminal or in CI/CD:

```bash
npm run build:android:aab
```

If `${env:...}` signing variables are already set, their values are used without
prompting. Otherwise, after frontend preparation, the command asks **only for
missing passwords** in an interactive terminal, with no password echo; if both
properties reference the same variable, it is requested just once. The parent
shell is not modified.

In CI/CD, use this release command directly with the required signing variables.
Missing signing variables cause a clear error instead of waiting for input.
The configured signing variables are removed from the environment passed to
frontend preparation (`npm run sync:android`) and signature verification, even
when supplied in advance. Only the Gradle release invocation receives them;
it uses `--no-daemon` to avoid reusing a persistent Gradle daemon.

Secrets are never passed as command-line arguments. This limits inheritance
of signing variables, not access by untrusted local code or Gradle plugins.
Use trusted build tools and avoid logging environment variables. Press Ctrl+C
or Escape to cancel interactive input. For `start:android`, prefer interactive
password entry rather than exporting signing variables to the entire workflow.

## Isolated frontend build output

`npm run build:android:web-assets` writes its Vite assets to `dist/android/`.
`npm run sync:android` syncs this directory because
`capacitor.config.ts` sets `webDir: "dist/android"`.

The other builds are isolated: `dist/web/`, `dist/pages/`, and
`dist/desktop/`. Running a subsequent web, Pages, or desktop build does not
replace the Android frontend, and a new Android build does not invalidate the
last Pages preview. The signed release AAB/APK files still go to
`artifacts/android/`, unchanged.

## Java used for Android release builds

Set `JAVA_HOME` in your OS or CI configuration to the root directory of a
**complete JDK**, not just a JRE. The release script does **not** search for a
specific Java version or change the system default. It checks that `JAVA_HOME`
is set and that `java`, `javac`, `keytool` and `jarsigner` are present, then
passes that JDK to Gradle and other child processes. The same release
command uses this setting in both local and CI/CD builds.

The project uses Capacitor 9, Gradle Wrapper **9.8.2**, Android Gradle Plugin
**9.4.1**, and Android SDK **37** (minimum API **26**). Use JDK **21** for
Android builds and Android Studio **2026.1.4** or newer when using the IDE.
The Gradle distribution is pinned by its SHA-256 checksum in
`android/gradle/wrapper/gradle-wrapper.properties`.

Examples of setting `JAVA_HOME` persistently:

- **Linux:** configure `JAVA_HOME` in your usual shell/session environment,
  such as `/usr/lib/jvm/java-21-openjdk-amd64` on Ubuntu; reopen the shell
  after changing the configuration.
- **Windows:** configure `JAVA_HOME` in System Properties → Environment
  Variables, pointing to the JDK installation folder (not its `bin` folder);
  reopen the terminal after changing it.
- **macOS:** configure `JAVA_HOME` to the JDK's `Contents/Home` directory, for
  example via `/usr/libexec/java_home -v 21` in your shell startup script.
- **CI/CD:** use the Java setup action for your CI provider (e.g.
  `actions/setup-java`) to establish `JAVA_HOME` before the npm build command.

Check your configuration from the same terminal where you build:

```bash
# Linux/macOS
"$JAVA_HOME/bin/java" -version
"$JAVA_HOME/bin/javac" -version

# Windows PowerShell
& "$env:JAVA_HOME\bin\java.exe" -version
& "$env:JAVA_HOME\bin\javac.exe" -version
```

After installing a JDK while an existing Gradle Daemon is running, you may
need to run `gradlew --stop` once so Gradle re-detects the compiler.

## R8 DEX optimization (release only)

`android/app/build.gradle` enables R8 for `release` builds:

- `minifyEnabled true` performs native Java/Kotlin/DEX shrinking, code
  optimization and obfuscation.
- `proguard-android-optimize.txt` permits code optimization; the older
  `proguard-android.txt` file disables important R8 optimizations.
- Android resource shrinking remains disabled until runtime-only resource
  references have been checked. This setting does not disable DEX code shrinking.
- `android/app/proguard-rules.pro` keeps Capacitor annotation types used
  through reflection by the Capacitor bridge. Do not broadly keep the entire app,
  Capacitor, or AndroidX packages, as this would defeat R8 optimization.

The release script requires an R8 `mapping.txt` and saves a versioned copy
alongside the signed AAB in `artifacts/android/`. Keep that mapping file with
its corresponding release for retracing obfuscated native stack traces.
The AAB also contains Google Play's native-code mapping metadata.

To inspect the optimization metadata in a newly built AAB (when present):

```bash
unzip -p artifacts/android/calculator-comrade-VERSION-VERSION_CODE.aab \
  BUNDLE-METADATA/com.android.tools/r8.json
```

**Test the release variant on a device before uploading it.** Debug builds
have R8 disabled and will not reveal reflection/annotation issues. In particular,
verify Calculator startup, sounds/haptics, Settings, and Rate App / Share App.

Google Play reserves previously uploaded version codes. Before uploading a
newer AAB, increase to a versionCode not previously uploaded to Play Console (for
example via `npm version prerelease --preid=rc`).

## Local DEX optimization analysis (optional)

Install the official [Android CLI](https://developer.android.com/tools/agents/android-cli)
if you want optimization metrics without uploading the AAB to Google Play.
The analyzer is **not** required for building or signing releases.

Run from the repository root:

```bash
# Analyze the newest AAB in artifacts/android/
npm run analyze:android:aab

# Analyze a specific AAB, without changing its versionCode
npm run analyze:android:aab -- artifacts/android/calculator-comrade-2.0.0-rc.1-18.aab

# Compare versions: write a separate report for each AAB
npm run analyze:android:aab -- artifacts/android/calculator-comrade-2.0.0-rc.0-17.aab artifacts/android/calculator-comrade-2.0.0-rc.1-18.aab
```

For each AAB, the script executes Google's `android analyze --analysis=optimization`
in both human-readable and JSON modes. It prints the official human-readable output
and saves these adjacent to the analyzed AAB:

```text
calculator-comrade-VERSION-VERSION_CODE-analysis.md
calculator-comrade-VERSION-VERSION_CODE-analysis.json
```

The Markdown report includes AGP/R8 versions, DEX size, shrinking, optimization,
obfuscation, heuristic obfuscation when reported, full tool output, and the AAB
SHA-256. The JSON file contains the **original analyzer data** formatted for
readability (its schema is owned by the Android CLI). If R8 is disabled, the
corresponding metrics remain *Not reported* rather than being invented.

If `android` is not found in `PATH`, the command prints a notice and returns
success without producing reports. If Android CLI is installed but analysis
fails, the command exits with an error. This is separate from the release build.

## Generate a test APK from an existing AAB

Install [bundletool](https://github.com/google/bundletool/releases) once.
Set the environment variable `BUNDLETOOL_JAR` to the JAR path (absolute, or
relative to the project root). This is the only supported configuration method.
The script does not pin a bundletool version or download executables automatically.
It uses `JAVA_HOME` for Java and JDK `jar` on Windows/Linux/macOS.

```bash
# Uses the most recently modified AAB in artifacts/android/
npm run convert:android:aab-to-apk

# Or explicitly select an AAB, without bumping versionCode
npm run convert:android:aab-to-apk -- artifacts/android/calculator-comrade-2.0.0-rc.1-18.aab
```

For an input `calculator-comrade-VERSION-CODE.aab`, the command writes:

```text
artifacts/android/calculator-comrade-VERSION-CODE.apks
artifacts/android/calculator-comrade-VERSION-CODE-debug-signed.apk
```

The APK is a **universal APK** generated from the release AAB through bundletool,
so it contains the same R8-optimized native code. bundletool automatically signs
it with a **debug key**, since no release signing information is provided.
The `-debug-signed.apk` suffix distinguishes this test APK from distributable APKs.
No upload-keystore passwords are requested. Install it with:

```bash
adb install -r artifacts/android/calculator-comrade-VERSION-CODE-debug-signed.apk
```

An APK with this debug signature **cannot update** a Google Play installation
(or another APK signed with a different certificate). On a test device, uninstall
the existing `ru.robotmitya.comrade` package first if signatures differ; this
removes its local app data. Google Play delivers APKs signed with Google's
**app signing key**, which can differ from the upload key used for our AAB.
For testing the actual Play-signed APK and in-store features, use a Play
testing track. This command never uploads to Google Play or modifies the AAB.

## Build, install and start on an Android device

To test the complete **R8-optimized release** on a connected phone or emulator,
run one command from the repository root:

```bash
npm run start:android
```

The command checks for `adb`, `JAVA_HOME` and `BUNDLETOOL_JAR`, selects a
connected device, then runs these existing steps in order:

1. `build:android:aab` — rebuild the signed release AAB (including Vite assets,
   Capacitor Sync, Gradle/R8, and signature verification). As usual, missing
   signing passwords are requested only in an interactive terminal.
2. `analyze:android:aab` — analyze that exact AAB and save the reports. This
   step is skipped with a notice if Google Android CLI is not installed.
3. `convert:android:aab-to-apk` — generate a universal, debug-signed APK from
   that exact AAB via bundletool.
4. `adb install -r` — install the APK, then `adb shell am start` — launch it.

If exactly one device is ready, it is chosen automatically. If several are
ready, select one from the numbered list. To choose explicitly (including in
non-interactive scripts), specify a serial from `adb devices -l`:

```bash
npm run start:android -- --serial emulator-5554
# Or preselect with ANDROID_SERIAL in the environment.
```

Offline or unauthorized devices are not offered for selection. A missing or
ambiguous device in a non-interactive environment is an error; the script does
not silently choose a target. No version bump or Play Console upload is
performed.

**Signing note:** the AAB uses the configured upload key, but the generated
APK uses bundletool's local debug signing. It cannot be installed as an update
to an app signed by a different key, for example a Google Play installation.
The command never uninstalls anything automatically, so app data is protected.
If you intentionally uninstall the old app, its local data will be lost.

`start:android` is a *release* workflow, not a fast Android debug/hot-reload
mode. To use Android Studio for native debugging, use `open:android:studio`.
