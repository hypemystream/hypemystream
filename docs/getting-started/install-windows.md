---
title: Install on Windows
parent: Getting started
nav_order: 1
---

# Install on Windows
{: .no_toc }

HypeMyStream is released as a Windows installer for Windows 10 and 11 (64-bit). It installs for your Windows user
only and does not need administrator rights.

1. TOC
{:toc}

## Download

1. Open [GitHub Releases](https://github.com/hypemystream/hypemystream/releases).
2. Under the newest release (for example **HypeMyStream 0.4.0**, tag `v0.4.0`), open **Assets**.
3. Download `HypeMyStream-<version>-setup.exe`.

You only need the `.exe`. The `.blockmap` and `latest.yml` files next to it are update metadata.

{: .note }
The release with the tag `mods-v1` holds the game mods. You don't download those yourself: the
app fetches each one when you install a game.

## Run the installer

1. Double-click `HypeMyStream-<version>-setup.exe`.
2. The installer is **not code-signed**, so Windows SmartScreen may show **Windows protected your PC**. Click
   **More info**, check that the file name is the one you downloaded, then click **Run anyway**.
3. The installer runs without further questions. It adds a **HypeMyStream** shortcut to the Start menu and the
   desktop, then starts the app.

To be sure the file is the published one, compare its SHA-512 with the `sha512:` line in the release's `latest.yml`.
In PowerShell, in your Downloads folder (use your file name):

```powershell
$bytes = [IO.File]::ReadAllBytes("$PWD\HypeMyStream-0.4.0-setup.exe")
[Convert]::ToBase64String([Security.Cryptography.SHA512]::Create().ComputeHash($bytes))
```

The output must match the `sha512:` value exactly.

{: .warning }
This release uses the same app identity as the original HypeMyStream app. If the original app is installed on the
same Windows user, this installer replaces it and uses its data folder.

## First start

The app opens straight on the **Play** page. There is nothing to sign up for and no login. It asks for your TikTok
username first; [First run]({{ '/getting-started/first-run.html' | relative_url }}) takes it from there.

![The first-run window: What's your TikTok username?]({{ '/assets/screenshots/first-run-tiktok-username.webp' | relative_url }})

## Where your data lives

Everything you set up stays on your computer, in the app's data folder:

| System | Data folder |
| --- | --- |
| Windows | `%APPDATA%\hypemystream` |
| macOS (from source) | `~/Library/Application Support/hypemystream-dev` |
| Linux (from source) | `~/.config/hypemystream-dev` |

When you run the app from source, it uses a separate `hypemystream-dev` folder (on Windows
`%APPDATA%\hypemystream-dev`), so a test run never touches the data of your installed app. See
[Build from source]({{ '/getting-started/build-from-source.html' | relative_url }}).

What is inside:

| File or folder | What it holds |
| --- | --- |
| `local-unlimited-state.json` | Your setup: games, gift events, sounds, jumpscares, overlays, Lucky Wheel and Cards, Mute Wheel, TTS settings. Uploaded sounds and pictures are stored inside this file. |
| `local-settings.json` | The TikTok LIVE settings, including your Euler Stream sign key. |
| `sessions/` | App logs. |
| `web-games/` | The hosted web games (Dropper, Strimmer, Leaf Blower) you have launched, downloaded on first launch. Safe to delete; they are downloaded again. |

- **Back up:** close HypeMyStream and copy the whole folder.
- **Start over:** close HypeMyStream and delete (or rename) the folder.
- **Mods** are not in this folder. They are installed into each game's own folder.

To open the folder, press <kbd>Win</kbd>+<kbd>R</kbd>, type `%APPDATA%\hypemystream` and press <kbd>Enter</kbd>.

## Update

The app does not update itself. To update:

1. Download the newer `HypeMyStream-<version>-setup.exe` from
   [GitHub Releases](https://github.com/hypemystream/hypemystream/releases).
2. Close HypeMyStream.
3. Run the new installer. It installs over the old version and keeps your data.

In the app, **Settings → App** says **New versions are on GitHub Releases**, with a **Releases** button that opens the
Releases page. **Help & support** has the same link under **New versions on GitHub**.

![Help & support in the self-hosted version: GitHub issues, Discord and the Releases link]({{ '/assets/screenshots/help-support-self-hosted.webp' | relative_url }})

## Uninstall

1. Open Windows **Settings → Apps → Installed apps** (on Windows 10: **Settings → Apps → Apps & features**).
2. Find **HypeMyStream** and choose **Uninstall**.

The uninstaller removes the app but leaves your data folder (`%APPDATA%\hypemystream`) and the mods inside your game
folders. Delete the data folder yourself if you want it gone. To remove a mod, use the game's page in HypeMyStream
before you uninstall.

## Other systems

There is no installer for macOS or Linux. You can run the app from source there; see
[Build from source]({{ '/getting-started/build-from-source.html' | relative_url }}).
