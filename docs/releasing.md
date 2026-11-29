---
title: "Releasing"
parent: Development
nav_order: 3
---

# Releasing

There are two kinds of GitHub releases in `hypemystream/hypemystream`:

| Release | What it holds | How it is made |
| --- | --- | --- |
| `v<version>` (e.g. `v0.4.0`) | The Windows installer `HypeMyStream-<version>-setup.exe`, its `.blockmap` and `latest.yml` | Automatically, by `.github/workflows/release.yml`, when a `v*` tag is pushed |
| `mods-v1` | The 85 original mod packages `<gameId>-<modVersion>.zip` and `index.json` | By hand, with `gh` (below). The app downloads mods from here. |

The release workflow only reacts to tags that start with `v`, so it never changes `mods-v1`.

## Before the first release

- **Create the `mods-v1` release before you announce the app** (see below). Until it exists, every mod install fails.
- **Decide about the PowerWash Simulator package** before you upload it: it contains 63 Unity engine assemblies
  (`BepInEx/unity-libs/UnityEngine.*Module.dll`), which belong to Unity Technologies. BepInEx can download those
  itself (`UnityBaseLibrariesSource` in its `BepInEx.cfg`), so a package without that folder should still work, but
  that has not been tested. A rebuilt package needs a new `modVersion`, sha256 and size in `games.json`.
- **Test once on a clean Windows PC:** `npm ci`, `npm run dev`, `npm run dist:win`, install the exe, then click
  through first run (the username prompt), Go LIVE with the offline simulation, one overlay in OBS and one mod install
  from the release.
- The app keeps the official app's identity (`appId: com.hypemystream.desktop`, the `hypemystream://` link scheme and
  the `hypemystream` data folder). Installing it replaces an existing official install and uses its data folder.
  Change `appId`, `productName` and the scheme in `apps/desktop/electron-builder.yml` and
  `apps/desktop/src/main/api-client.ts` if both should be installable side by side.

## App release

1. Set the new version in `apps/desktop/package.json` (`"version"`) and update `package-lock.json`
   (`npm install --package-lock-only`).
2. Check that `npm run build` and `npm test` pass, and commit.
3. Tag and push:

   ```bash
   git tag v0.4.0
   git push origin main v0.4.0
   ```

4. The workflow builds on `windows-latest` with `npm ci` and `npm run dist:win`, creates the GitHub release for the tag
   if it does not exist yet (with generated notes), and uploads the installer. It only uses the built-in
   `GITHUB_TOKEN`. Edit the release notes on GitHub afterwards if you like.

The installer is not code-signed. To sign it, provide a certificate to electron-builder (`CSC_LINK` and
`CSC_KEY_PASSWORD` as repository secrets, passed to the "Build installer" step).

## Mod packages (`mods-v1`)

The bundled catalog (`apps/desktop/resources/catalog/games.json`) points every mod at

```
https://github.com/hypemystream/hypemystream/releases/download/mods-v1/<gameId>-<modVersion>.zip
```

and stores its `modSha256` and `modSize`. The app refuses a download whose sha256 does not match, so the files on the
release must be exactly the ones the catalog was built from. They are not in git (they are about 680 MB).

`tools/import-original-catalog.py` writes them into a release-assets folder of your choice, as `mods/*.zip` plus
`mods/index.json`:

```bash
python3 -I tools/import-original-catalog.py <original-assets> apps/desktop/resources/catalog <release-assets>
```

Below, `<release-assets>` is that folder. You need the [GitHub CLI](https://cli.github.com) signed in with write
access to the repository (`gh auth login`).

### First upload

```bash
gh release create mods-v1 --repo hypemystream/hypemystream \
  --title "Original mod packages" \
  --notes "Mod packages for the HypeMyStream game library. The app downloads them on demand; do not rename files." \
  --latest=false \
  <release-assets>/mods/*.zip <release-assets>/mods/index.json
```

`--latest=false` keeps the app release marked as the latest release on the Releases page.

### Re-upload or add packages

To replace files that are already there (same names), or to add missing ones:

```bash
gh release upload mods-v1 --repo hypemystream/hypemystream --clobber \
  <release-assets>/mods/*.zip <release-assets>/mods/index.json
```

To upload a single package, name just that file. If a mod changes, give it a new `modVersion` (and so a new file
name) and update `games.json` with the new version, sha256 and size, rather than replacing a file in place: installed
copies of the app check the old hash.

### Check the upload

```bash
gh release view mods-v1 --repo hypemystream/hypemystream --json assets --jq '.assets | length'   # 86 (85 zips + index.json)
```

To check a file end to end, download it and compare its sha256 with the catalog:

```bash
gh release download mods-v1 --repo hypemystream/hypemystream --pattern '<gameId>-<modVersion>.zip' --dir /tmp/mods-check
shasum -a 256 /tmp/mods-check/*.zip
```
