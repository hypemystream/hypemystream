# HypeMyStream

HypeMyStream is a desktop app for live streamers. Your viewers' TikTok LIVE gifts, likes, follows, shares and chat
trigger things on your stream: actions inside the game you are playing, sounds, jumpscares, on-stream overlays,
text-to-speech, a Lucky Wheel and more.

This is the open-source, self-hosted release. It runs entirely on your computer: **no account, no login, no
subscription and no HypeMyStream cloud.** Everything is unlocked.

![HypeMyStream while LIVE: diamonds this stream, top gifters, stream extras and the live activity feed](docs/assets/screenshots/hero.webp)

**Documentation:** install, first run, going LIVE on TikTok, overlays, troubleshooting and FAQ at
[hypemystream.github.io/hypemystream](https://hypemystream.github.io/hypemystream/).

## Features

- **Play** – pick a game, go LIVE, and gifts, likes, follows, shares and chat run that game's commands (spawn
  enemies, flip the car, launch the player…). Each game comes with its original commands, and you choose which gift
  or event triggers which command.
- **Library** – the original HypeMyStream game library (see [Supported games](#supported-games)). Mods are
  downloaded and installed into your game folder on demand.
- **Sounds & Scares** – a soundboard and jumpscares (image or video with sound) triggered by gifts and events.
  Jumpscares appear in a transparent window on top of your screen.
- **Overlays** – browser-source widgets for OBS or TikTok LIVE Studio: like, share, follower and coin goals,
  follower alerts, top gifter / liker / gift / streak, last gifter / follower / sharer / liker, coin jar,
  gift rain, balloon pop and king of the hill, plus a scrolling banner.
- **Lucky Wheel and Lucky Cards** – gift-triggered spins and card draws with themes, shown on stream.
- **Mute Wheel** – viewer actions spin a wheel that adds to (or takes off) a countdown during which the streamer
  has to stay muted, shown as an OBS widget.
- **TTS** – reads chat or gift messages aloud with your computer's own voices, with audience filters.
- **Webhooks** – send your own HTTP requests when stream events happen.
- **Offline simulation** – test everything with simulated events, without going LIVE.
- Interface in English, German, Spanish, French, Italian, Japanese, Korean, Portuguese and Romanian.

## Screenshots

<table>
  <tr>
    <td width="50%" valign="top"><a href="docs/assets/screenshots/library.webp"><img src="docs/assets/screenshots/library.webp" alt="Library: the original game library, ready to add" width="400"></a><br><sub>Library: the original game library, ready to add</sub></td>
    <td width="50%" valign="top"><a href="docs/assets/screenshots/game-page-gift-events.webp"><img src="docs/assets/screenshots/game-page-gift-events.webp" alt="Gift events: pick which gift does what in the game" width="400"></a><br><sub>Gift events: pick which gift does what in the game</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="docs/assets/screenshots/overlays-editor.webp"><img src="docs/assets/screenshots/overlays-editor.webp" alt="Overlays for OBS and TikTok LIVE Studio, each with its own link" width="400"></a><br><sub>Overlays for OBS and TikTok LIVE Studio, each with its own link</sub></td>
    <td width="50%" valign="top"><a href="docs/assets/screenshots/banner-editor.webp"><img src="docs/assets/screenshots/banner-editor.webp" alt="Banner overlay: show viewers which gift does what" width="400"></a><br><sub>Banner overlay: show viewers which gift does what</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="docs/assets/screenshots/sounds-and-scares.webp"><img src="docs/assets/screenshots/sounds-and-scares.webp" alt="Sounds &amp; Scares: gift sounds and jumpscares for your viewers" width="400"></a><br><sub>Sounds &amp; Scares: gift sounds and jumpscares for your viewers</sub></td>
    <td width="50%" valign="top"><a href="docs/assets/screenshots/tts-settings.webp"><img src="docs/assets/screenshots/tts-settings.webp" alt="Text to speech: chat read aloud, with your own rules" width="400"></a><br><sub>Text to speech: chat read aloud, with your own rules</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="docs/assets/screenshots/lucky-wheel.webp"><img src="docs/assets/screenshots/lucky-wheel.webp" alt="Lucky Wheel: gifts spin a wheel of game events" width="400"></a><br><sub>Lucky Wheel: gifts spin a wheel of game events</sub></td>
    <td width="50%" valign="top"><a href="docs/assets/screenshots/mute-wheel.webp"><img src="docs/assets/screenshots/mute-wheel.webp" alt="Mute Wheel: viewers add to, or take off, a mute timer" width="400"></a><br><sub>Mute Wheel: viewers add to, or take off, a mute timer</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="docs/assets/screenshots/obs-banner.webp"><img src="docs/assets/screenshots/obs-banner.webp" alt="The gift banner as an OBS browser source" width="400"></a><br><sub>The gift banner as an OBS browser source</sub></td>
    <td width="50%" valign="top"><a href="docs/assets/screenshots/settings-tiktok-live.webp"><img src="docs/assets/screenshots/settings-tiktok-live.webp" alt="Settings: Euler Stream sign key and offline simulation" width="400"></a><br><sub>Settings: Euler Stream sign key and offline simulation</sub></td>
  </tr>
</table>

More screenshots and step-by-step guides are on the [documentation site](https://hypemystream.github.io/hypemystream/).

## Supported games

The bundled catalog is the original HypeMyStream 0.3.150 library plus HMS - Leaf Blower: **113 games, of which 107
are offered in this release.** 85 of them use a mod package; those packages are not inside the installer, they are
downloaded on demand from the GitHub release [`mods-v1`](https://github.com/hypemystream/hypemystream/releases/tag/mods-v1)
and checked against their sha256 before they are installed. You need your own copy of each game. The 3 hosted web
games (HMS - Dropper, HMS - Strimmer, HMS - Leaf Blower) are downloaded from the GitHub release
[`web-games-v1`](https://github.com/hypemystream/hypemystream/releases/tag/web-games-v1) the first time you launch
them, checked against their sha256 and run from the app's local server; nothing else is needed.

Not all 107 can be played in this release: **99 work locally, and 8 are listed but do not work without the
HypeMyStream cloud or a missing file** (the 4 Roblox games, Minecraft Parkour, Minecraft Dropper, Rollin' Ravioli and
Keyboard Game, which has no default mappings; see [Limitations](#limitations-of-the-self-hosted-version)). Of the 99,
GameTik: League of Monsters is marked Coming Soon, as in the original, and can't be added yet.

![HMS - Leaf Blower, one of the hosted web games, running from the app's local server](docs/assets/screenshots/web-game-leaf-blower.webp)

<details>
<summary>All 107 games by engine</summary>

- **Unity** (53): 7 Days to Die, A Difficult Game About Climbing, A Weird Game About Sausage, Blind Box Shop Simulator, Bookshop Simulator, Brick by Brick: Tidy Up the Small Town!, Bunker Tidy Up, Can 'Em All, ClusterTruck, CRACK, Drive UP: Together, Driving Is Hard, Dumb Ways to Build, Egging On, Flipping is Hard, Fluff'n'Roll, Fruit Mountain, Gamble With Your Friends, Get To Work, Getting Over It, GRASS.EXE, Hamster Ballers, How to Fish, Log Riders, Marble Trap, MegaStore Simulator, Megastore: Tidy Up Together, Moon Sweepers, Needle In A Haystack, One Million Coins, Paddle Paddle Paddle, Playrooms, Post Office Tidy Up!, Potato Simulato: Together Co-op, PowerWash Simulator, Punch The Walls, R.E.P.O., Raft, Shelve the Potions!, SHRED A BILLION, Sort Them Ducks, Supermarket Chaos, Supermarket Simulator, TCG Card Shop Simulator, The Classrooms, The Game of Sisyphus, Too Many Balls, Too Many Toys!, Trees Hate You, Unharvest, Valheim, Waterpark Simulator, Wheel Make It Demo
- **Unreal Engine** (22): Better Mart Simulator, Chained Together, Choo-Choo Charles, Climb With Wheelbarrow, Don't Drop The Cake, Escape the Backrooms, Granny: Escape Together, Handstand Hank, Hogwarts Legacy, I'm a Wizard, But I Dig, Meccha Chameleon, Only Climb: Better Together, Palworld, Paver: Tidy Up Together, Quarantine Zone: The Last Check, Retro Rewind, Return to Moria, Rollin' Ravioli, Scarlet Skips, Shelves and Sorcery, Slackers — Carts of Glory, Sort The Capybaras
- **GameTik webhook games** (11, the GameTik apps receive events on `localhost`): GameTik: Farm Fields, GameTik: Food Avalanche, GameTik: Interactive Kart, GameTik: Interactive Ladder, GameTik: Interactive Runner, GameTik: Interactive Shooter, GameTik: Interactive Swimmer, GameTik: Interactive Tower, GameTik: League of Monsters, GameTik: Props Avalanche, GameTik: Props Cleaner
- **GTA San Andreas / GTA V** (8): GTA San Andreas: Chaos Mode, GTA San Andreas: Mt Chiliad, GTA V Enhanced: Chaos Mode, GTA V Enhanced: Mt Chiliad, GTA V Enhanced: Mt Chiliad V2, GTA V Legacy: Chaos Mode, GTA V Legacy: Mt Chiliad, GTA V Legacy: Mt Chiliad V2
- **Roblox** (4): HMS - Backrooms Parkour, HMS - Marble Run, HMS - Tidy Up, Roblox: Parkour
- **Minecraft** (3): Minecraft - Survival, Minecraft Dropper, Minecraft Parkour
- **Hosted web games** (3, run by the app itself): HMS - Dropper, HMS - Leaf Blower, HMS - Strimmer
- **Insomniac** (1): Marvel's Spider-Man Remastered
- **Call of Duty Zombies** (1): Call of Duty: Black Ops III Zombies
- **Keyboard input** (1): Keyboard Game

</details>

Some of these have limits in the self-hosted version, see [Limitations](#limitations-of-the-self-hosted-version).
More detail: [docs/self-hosted-game-library.md](docs/self-hosted-game-library.md).

## Download and install (Windows)

1. Download `HypeMyStream-<version>-setup.exe` from
   [GitHub Releases](https://github.com/hypemystream/hypemystream/releases).
2. Run it. The installer is a one-click, per-user install (no administrator rights needed).
3. The installer is **not code-signed**, so Windows SmartScreen may show "Windows protected your PC". Click
   **More info → Run anyway**. You can check the download against the release's `latest.yml` (sha512) if you want
   to be sure it is the published file.

The app opens straight into the main screen. There is nothing to sign up for.

Updates are not installed automatically: download the new installer from Releases and run it over the old version.
Your settings are kept.

The app is built for Windows 10/11 x64. It can be run from source on macOS and Linux, but keyboard actions and the
mods for Windows games do not work there.

## Build from source

Requirements: **Node.js 22.12 or newer (22 LTS recommended)** and **npm 10 or newer**. Building the Windows
installer needs Windows. Python is only needed to regenerate the bundled catalog (maintainers).

```bash
git clone https://github.com/hypemystream/hypemystream.git
cd hypemystream
npm ci                 # npm workspaces: apps/desktop + packages/*
npm run build          # electron-vite build -> apps/desktop/out
npm test               # desktop tests (vitest)
```

Run it:

```bash
npm run dev            # development mode with hot reload (electron-vite dev)
npm start              # run the production build from apps/desktop/out
```

Build the Windows installer (on Windows):

```bash
npm run dist:win       # -> apps/desktop/dist/HypeMyStream-<version>-setup.exe
```

The repository layout:

| Path | What it is |
| --- | --- |
| `apps/desktop` | The Electron app: `src/main` (main process, local backend, game engines), `src/preload`, `src/renderer` (React UI) |
| `apps/desktop/resources/catalog` | The bundled game catalog, commands, artwork and gift catalogs |
| `packages/*` | Shared `@hms/*` packages: game manifests, mod engines (install/launch logic per engine), overlays, Lucky, Mute Wheel, i18n, API contract, feature flags |
| `tools/import-original-catalog.py` | Rebuilds `resources/catalog` and the mod release assets from the original asset package |
| `tools/package-web-games.py`, `tools/import-web-games.py` | Package the hosted web games for the `web-games-v1` release and point the catalog at the zips |
| `tools/mac-dmg` | Optional helpers for an unsigned macOS DMG built on Linux (not part of the release; you have to put `mkfs.hfsplus`, libdmg-hfsplus and `rcodesign` into `tools/mac-dmg/bin` yourself, that folder is not in git) |
| `docs/` | Notes on the self-hosted version, TikTok LIVE, the game library and releasing |

### Environment variables

All optional.

| Variable | Effect |
| --- | --- |
| `SIGN_API_KEY` | Euler Stream sign key, used when none is saved in Settings |
| `HMS_LIVE_SIMULATION=1` | Start with the offline simulation instead of a real TikTok connection |
| `HMS_LOCAL_OBS_PORT` | Port of the local overlay server (default `39217`) |
| `HMS_LOCAL_TTS_VOICE` | Name of the system voice used for TTS |
| `HMS_DEV_USER_DATA_DIR` | Data folder for `npm run dev` |
| `YT_API_KEY` | YouTube Data API key, needed for YouTube live chat |
| `TWITCH_CLIENT_ID`, `TWITCH_OAUTH_TOKEN` | Your own Twitch application credentials, needed for Twitch |
| `HMS_CLOUD=1` | Legacy: use the original HypeMyStream cloud backend instead of the local one. Not supported in this release. |

## TikTok LIVE setup

1. In the app, set your TikTok username and press **Go LIVE** while you are live on TikTok. The app connects to your
   live stream directly from your computer (via the MIT-licensed
   [`tiktok-live-connector`](https://github.com/zerodytrash/TikTok-Live-Connector)).
2. TikTok's LIVE connection has to be signed by a sign server ([Euler Stream](https://www.eulerstream.com)). It works
   without a key on Euler Stream's shared free limits, but those are often busy. For a reliable connection, create a
   free key at eulerstream.com and paste it in **Settings → TikTok LIVE → Euler Stream sign key**. The key stays on
   your computer; only its last four characters are shown.
3. To try things out without being live, turn on **Settings → TikTok LIVE → Offline simulation** and send test
   events from the app.

If connecting fails, the error tells you why (not live, user not found, rate limited, key not accepted, no internet…).
Details: [docs/tiktok-live.md](docs/tiktok-live.md).

## OBS / TikTok LIVE Studio overlays

Overlays, the Lucky Wheel / Cards, the Mute Wheel and the banner are served by a small web server inside the app,
on your own computer only (`http://127.0.0.1:39217/obs/...`).

1. Open the overlay (or Lucky / Mute Wheel) in the app and click **Copy link**.
2. In OBS, under **Sources**, click **+** and add a **Browser** source. In TikTok LIVE Studio, add a **Link** source.
3. Paste the link into **URL** and set the width and height the app shows.

The links stay the same across restarts, as long as the port is free. Keep HypeMyStream running while you stream:
the overlays are served by the app. OBS has to run on the same computer, because the server only answers on
`127.0.0.1`. Keep the links private: anyone with a link can show that overlay.

## Where your data is stored

Everything stays on your computer, in the app's data folder:

- Windows: `%APPDATA%\hypemystream` (`%APPDATA%\hypemystream-dev` when running `npm run dev`)
- macOS: `~/Library/Application Support/hypemystream`
- Linux: `~/.config/hypemystream`

| File | Content |
| --- | --- |
| `local-unlimited-state.json` | Your setup: games, gift mappings, sounds, jumpscares, overlays, Lucky, Mute Wheel, TTS settings |
| `local-settings.json` | TikTok LIVE settings, including your sign key |
| `sessions/` | App logs |
| `web-games/` | The hosted web games you have launched (downloaded on first launch; safe to delete) |

Uploaded sounds and images are stored inside `local-unlimited-state.json`. Back up the folder to keep your setup;
delete it to start over. Mods are installed into the game folders of the games themselves.

## Limitations of the self-hosted version

The original HypeMyStream used a cloud service. Features that only worked through it are off:

- **Hosted web games**: Dropper, Strimmer and Leaf Blower run locally (see above). The other six (Let's Build Up,
  Diamond Hunter, Flapping Frenzy, Hopping Havoc, Planet Blaster, Spiral Drop) ran on HypeMyStream's servers and are
  not included.
- **Roblox games** (4) are listed, but commands cannot reach Roblox without the cloud relay.
- **Minecraft Parkour and Minecraft Dropper** were hosted servers and are not available. Minecraft – Survival (local
  server) works.
- **Rollin' Ravioli** has no mod package and cannot be installed. **Keyboard Game** starts without default mappings.
- **TikTok LIVE** uses an unofficial connection that depends on TikTok and the Euler Stream sign server; it can break
  when TikTok changes things.
- **TTS** uses your system's voices (Windows speech, macOS `say`); the original cloud voices are gone. Linux has no TTS.
- **YouTube and Twitch** need your own developer credentials (see the environment variables).
- **No automatic updates, bug reports, support tickets or share codes.** Use GitHub issues instead.
- Mod downloads (GitHub) and some third-party mod runtimes (UE4SS, CLEO Redux, Ultimate ASI Loader, ScriptHookV,
  BepInEx) still need the internet when a game is installed. The hosted web games need it once, on their first
  launch.
- The installer is not code-signed.

What the app still talks to, and what was switched off: [docs/self-hosted.md](docs/self-hosted.md).

## Contributing

Issues and pull requests are welcome at https://github.com/hypemystream/hypemystream.

- Run `npm run build` and `npm test` (desktop) before opening a pull request; CI runs both, plus
  `npm run test:packages` (the `packages/*` tests).
- Code style follows the [Biome](https://biomejs.dev) settings in `biome.json`: 2 spaces, 120 columns, double quotes,
  trailing commas. Biome is not installed as a dependency; run it yourself if you want to (`npx @biomejs/biome`).
- Much of `apps/desktop/src` was restored from the 0.3.150 release build rather than kept as hand-written source: it
  is plain JavaScript in `.ts`/`.tsx` files (so `tsc` does not pass on it), with build-style names (`t2`, `game2`)
  and hashed asset file names, including a compiled CSS bundle. Follow the style of the file you edit.
- `npm run test:local` and `npm run test:obs` (in `apps/desktop`) drive a running app over the Chrome DevTools
  protocol: start it with `ELECTRON_CDP_PORT=9333` set, preferably with a throwaway data folder
  (`HMS_DEV_USER_DATA_DIR`), because the checks add games and mappings. They write screenshots to
  `apps/desktop/test-artifacts/` (ignored by git).
- Keep the app working without an account or cloud service.
- Release steps are in [docs/releasing.md](docs/releasing.md).

## License

[MIT](LICENSE) © 2026 HypeMyStream. The MIT license covers the source code only. Game artwork, TikTok gift icons,
fonts, the mod loaders inside the mod packages (BepInEx and others) and the third-party parts of the hosted web games
(three.js, the Fredoka font, textures) belong to their owners and keep their own terms: see
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Third-party npm packages keep their own licenses. `tiktok-live-connector` is pinned to 2.4.0, the last MIT release;
newer releases are AGPL-3.0.

## Disclaimer

HypeMyStream is an independent project. It is not affiliated with, endorsed by or sponsored by TikTok, ByteDance,
or the developers or publishers of any of the games it supports. All product names, logos and trademarks belong to
their owners. Modding a game may be against its terms of service, and online or anti-cheat protected games may
reject mods or synthetic input; use the mods at your own risk.
