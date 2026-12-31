[Читать на русском](README.ru.md)

# kekeke

[Open the editor](https://phys-winner.github.io/kekeke/) · [Source code](https://github.com/phys-winner/kekeke)

kekeke is a static web app for changing the Android package name of [game ports by phys-winner](https://github.com/stars/phys-winner/lists/pc-to-android-ports). You can try other apps too. The editor has no allowlist, but compatibility with other apps is not guaranteed. Your browser processes and signs the APK locally. Everything needed to host the site is in `docs`. There’s no backend, build step, npm dependency, CDN, analytics service, or server-side signing.

## Running the editor

From the project root, run this command in PowerShell.

```powershell
python -m http.server 8080 --bind 127.0.0.1 --directory docs
```

Open [localhost](http://localhost:8080/). Double-clicking the HTML file won’t work because the browser needs to load ES modules over HTTP or HTTPS. To test hosting under a subpath, run `python -m http.server 8080 --bind 127.0.0.1` from the project root and open the [docs subdirectory](http://localhost:8080/docs/). Web Crypto requires HTTPS or localhost. If you open the site on your phone over plain HTTP using your computer’s local network address, signing won’t work.

To deploy on GitHub Pages, add the project to a repository. Under **Settings → Pages → Deploy from a branch**, select your branch and the `/docs` folder. The project URL will look like `https://OWNER.github.io/REPO/`. All internal links are relative, and the folder includes `.nojekyll`. Keep APKs, firmware, tools, and personal signing keys out of the site folder.

## Using the editor

1. Select one APK or drag it onto the drop area. The editor checks the ZIP central directory and looks for exactly one `AndroidManifest.xml`. It decompresses the manifest, verifies its length and CRC-32, parses the binary XML, and checks the original package name. Opening a file does not scan the entire archive or verify its original signature.
2. Choose a category and an app. The package name field is read-only until you select **Custom package name**. Enter at least two dot-separated segments. Each segment must start with an ASCII letter and may contain more ASCII letters, digits, or underscores. The editor uses `^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$` and limits the name to 255 characters. See the [Android application ID rules](https://developer.android.com/build/configure-app-module#application-id).
3. Select **Build APK**, then select the filename under **APK is ready** to download the copy. To replace the input file, select its name. Changing the file, profile, or package name invalidates the previous download link.

The original package field shows the application ID. The label under the app icon stays the same. Your file stays on your device. The first screen loads one language. Opening the file picker or dropping a file loads the catalog and editor modules from the same site. Switching languages loads the corresponding translation. These static requests contain no APK data. The Content Security Policy blocks fetch and WebSocket connections. Once the modules are loaded, the build runs locally. Each percentage tracks the current stage (bytes read, ZIP entries processed, or bytes hashed). On slow storage, the browser may temporarily keep an additional copy of the input to avoid repeated reads. The browser stores your language preference and the last successful package mapping for each game in `localStorage`. External links open only when you follow them.

## Building another copy

After a successful build, the browser saves the category and target ID under `kekeke.last.<original package>`. Selecting an app or typing a name alone saves nothing. When you open another version with the same original ID, the editor restores the previous name and input mode and displays **Name restored from the previous build**. You can switch profiles or edit a custom name. Builds always start manually.

The editor never writes the APK, its filename, or its contents to `localStorage`. Storage is scoped to the browser origin. Different GitHub Pages projects owned by the same account may share an origin. Clearing site data removes saved mappings. If storage is unavailable, you can still build copies without saving your choices. Select the output filename again to download the same copy without rebuilding.

The menu contains 401 unique packages, 224 from HyperOS (POCO X7 Pro) and 230 from OxygenOS (OnePlus 15), with 53 in both. **Games** and **Benchmarks and tests** combine only thermal profiles from both firmwares. While **OxygenOS** is on, they and **Popular games** leave out names that it pins to 60 Hz, such as Genshin Impact. Settings found in only one of them are under **Other**. Public sources provide names for 264 IDs, comments in the OnePlus firmware for 92, and technical family labels for 9. The remaining 36 show the exact package ID. See the [sources for app names](catalog-sources.json), [examples of actual HyperOS settings](FIRMWARE.md), and the [OnePlus lists compared with HyperOS](FIRMWARE-ONEPLUS.md) (both in Russian).

After you select an APK, the **HyperOS** and **OxygenOS** switches appear below the editor and filter the lists by firmware. Both are on by default. Turning off the last one turns the other on. While both are on, apps found in both firmwares are marked with ⭐ and shown first. If a saved name belongs to a hidden list, the editor changes the switches to restore it.

## Installation and signing

Choose an unused package name for each game. Android treats apps with the same application ID as the same package. A different signing certificate usually causes an installation conflict. With a matching certificate and a compatible version, your copy could replace another game. Avoid deleting original apps or their data just to free up a name. A different ID installs the app separately, and it may request permissions again. The editor does not migrate shared saves. Back up your data before uninstalling any app. See [Android’s update rules](https://developer.android.com/google/play/app-updates).

Every copy is automatically signed with the same public RSA test key from `docs/test-key.js`. **Anyone can use this key to sign a compatible update for your copy.** Install only builds you trust. To use your own key, re-sign the APK separately before installing it for the first time and use that same key for future updates. Keep your personal key out of the site. The script `tests/debug.py` documents how to generate a test key pair. Running it overwrites the key and breaks update compatibility.

## What changes in the APK

- `manifest.js` appends strings to the AXML string pool, preserves existing indices, and updates sizes, offsets, `rawValue`, and `typedValue`. It supports UTF-8 and UTF-16. The editor resolves relative component class names and references against the original package and leaves fully qualified names intact. It performs no global string replacement.
- `apk.js` preserves the payloads of other entries without recompressing them. It removes the old signing block, JAR signatures, and source stamp. It rebuilds ZIP headers, offsets, the central directory, CRC values, and alignment padding. Uncompressed entries are aligned to 4 bytes and uncompressed `.so` files to 16 KiB. ELF segment alignment stays unchanged.
- `sign.js` uses Web Crypto with RSA PKCS#1 v1.5 and SHA-256 to generate [APK Signature Scheme v2](https://source.android.com/docs/security/features/apksigning/v2) and [v3.0](https://source.android.com/docs/security/features/apksigning/v3) signatures. It hashes chunks of up to 1 MiB and keeps large entries as `Blob` slices. The original file is never overwritten.
- The editor supports standalone ZIP32 APKs with Stored or Deflate entries and a binary manifest. You need a modern browser with `DecompressionStream` support for `deflate-raw`. Both v2 and v3.0 signatures go into one APK. Android 7 and later can verify v2, and Android 9 and later can verify v3.0. The port’s original `minSdk` still applies. If the APK declares support for older versions, `apksigner` may require v1. ZIP64, encrypted archives, split APK sets, AAB, XAPK, and APKS are unsupported. The editor imposes no file size cap. Available memory and storage depend on the browser.
- The editor leaves DEX files, `resources.arsc`, native code, provider authorities, permissions, license checks, and hardcoded paths untouched. Changing the package name and signing certificate can break apps that depend on them. The editor does not check whether the APK contents are safe.

See the [firmware sources and catalog](FIRMWARE.md) and the [test and language coverage report](CHECKS.md).

## License

Copyright © 2026 phys-winner. This project is licensed under the [GNU Affero General Public License, version 3](LICENSE) only (`AGPL-3.0-only`).
