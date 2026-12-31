# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

kekeke is a static site that changes the package name of an APK in the browser and signs the copy, so that Xiaomi and OnePlus firmware may apply the profile it keeps for that name. Everything served is in `docs/`. There is no build step, linter, package manager or backend.

## Commands

```powershell
python -m http.server 8080 --bind 127.0.0.1 --directory docs   # run locally, ES modules need HTTP
python tests/check.py                                          # full test on a synthetic APK, about 15 s
python tests/check.py ../ports/game.apk                        # the same, plus real APKs, opened read-only
python tests/startup.py                                        # size of the first screen, optional docs path
```

`check.py` is one end-to-end script, single tests cannot be selected. It needs Playwright Chromium, Java, `ANDROID_HOME` with Platform 36 and Build Tools 37.0.0 (`KEKEKE_BT` overrides the version). It drives the page as desktop and as mobile, then verifies the APK with `apksigner`. `KEKEKE_LARGE=1` adds a 400 MiB entry. Screenshots go to `%TEMP%/kekeke-*.png`.

Regenerating data needs unpacked firmware, which is not in the repository:

```powershell
python tests/profiles.py EXTRACTED_ROOT                 # HyperOS -> docs/profiles.js
python -I -X utf8 tests/oneplus.py EXTRACTED_ROOT       # OxygenOS -> docs/oneplus.js, oneplus-lists.json, comparison
python tests/dates.py INPUT.json [MORE.json]            # rewrites docs/dates.js from the inputs only
```

## Architecture

- **Two loading stages.** `index.html`, `style.css`, `app.js`, `translations.js`, one `lang/*.js` and two SVGs form the first screen. `app.js` imports the APK engine and the catalog in `prepare()`, when the user opens the file picker or drops a file. `check.py` fails if the first screen requests anything else or exceeds 11,500 bytes of gzip bodies in the largest language. That leaves room for response headers within 14,336 bytes. Put new logic and data into the deferred modules.
- **APK engine.** `apk.js` reads the ZIP by ranges, rewrites it as a `Blob` and never holds the whole APK in memory. Slow Android document providers are detected by timing and copied once (`snapshot`). `manifest.js` edits binary XML and keeps string indices intact. `sign.js` writes v2 and v3 signatures with the public key in `test-key.js`. All copies share this key on purpose.
- **Catalog.** `catalog.js` merges `profiles.js` (HyperOS) and `oneplus.js` (OxygenOS) into categories. Each category keeps a separate list per firmware, which the two switches filter. "Games" and "Benchmarks" hold thermal profiles only. Settings found in one firmware go under "Other". OxygenOS pins some HyperOS names to 60 Hz (`60 Hz` in `oneplus.js`), and the shared categories hide them while its switch is on. At least one switch is always on. While both are on, packages known to both get a star and come first. Sorting then follows `dates.js`, which is never displayed.
- **Saved choices.** `localStorage` keys `kekeke.last.<original package>` hold the target name and category. An update installs over the old copy only under the same name, so `restore()` must keep returning names saved under categories that no longer exist.
- **Languages.** All 76 `lang/*.js` files must have the same keys as `en.js`. Brand, firmware and setting names stay untranslated in the markup.

## Data rules

- Package IDs are case-sensitive and copied exactly from the firmware.
- Every displayed name has a source in `catalog-sources.json`. IDs without one are shown as is. Do not invent names, dates or the meaning of a setting.
- `profiles.js` also keeps groups that the menu does not use, for auditing (`class0`, `camera`, `navigation`, `video`, `demo`, `huanji`, `list60`, `list60_game`).
- `FIRMWARE.md`, `FIRMWARE-ONEPLUS.md` and `CHECKS.md` are in Russian. They record sources, hashes, counts and test results, so update them together with the lists. `README.md` and `README.ru.md` mirror each other.

## Publishing

GitHub Pages serves `/docs` from `main`, so a push to `main` deploys the site. Commits are signed with GPG, and the owner enters the passphrase.
