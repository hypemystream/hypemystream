# Third-party notices

The [MIT license](LICENSE) covers the HypeMyStream source code in this repository. It does **not** cover the
third-party material listed below, which stays with its owners under its own terms. If you redistribute HypeMyStream,
or the mod packages, you have to follow those terms too.

The license names below are given as known at the time of writing. Check the upstream project before you rely on
them.

## In this repository and the installer

| What | Where | Owner and terms |
| --- | --- | --- |
| Game artwork (covers, logos, banners) | `apps/desktop/resources/catalog/art` | The developers and publishers of each game. Shown to identify the games; not licensed under MIT. |
| TikTok gift icons | `apps/desktop/resources/catalog/gifts/tiktok` | TikTok / ByteDance. Not licensed under MIT. |
| Gift catalogs for Twitch, YouTube and Kick | `apps/desktop/resources/catalog/gifts` | Names and images belong to the respective platforms. |
| Inter typeface | `apps/desktop/src/renderer/src/assets/inter-*.woff2` | The Inter Project Authors, [SIL Open Font License 1.1](https://github.com/rsms/inter/blob/master/LICENSE.txt). |
| Country flag images | `apps/desktop/src/renderer/src/assets/*.svg`, `components/locale-flags.tsx` | National flags; check the source of each file before reusing it outside this app. |
| npm dependencies | `node_modules` (bundled into the installer) | Each package's own license; see its `LICENSE` file. `tiktok-live-connector` is pinned to 2.4.0, the last MIT release (newer releases are AGPL-3.0). |

## In the mod packages (GitHub release `mods-v1`)

The 85 mod packages are the original HypeMyStream packages, unchanged. Besides HypeMyStream's own plugin files,
many of them contain third-party mod loaders and libraries:

| Component | Found in | License (upstream) |
| --- | --- | --- |
| [BepInEx](https://github.com/BepInEx/BepInEx) (core, preloader, IL2CPP support) | 49 Unity packages | LGPL-2.1 |
| [Unity Doorstop](https://github.com/NeighTools/UnityDoorstop) (`winhttp.dll`, `doorstop_config.ini`) | 52 Unity packages | LGPL-2.1 |
| [Il2CppInterop](https://github.com/BepInEx/Il2CppInterop) / Il2CppAssemblyUnhollower | 17+ Unity IL2CPP packages | LGPL-3.0 |
| [HarmonyX](https://github.com/BepInEx/HarmonyX) (`0Harmony.dll`), [MonoMod](https://github.com/MonoMod/MonoMod) | Unity packages | MIT |
| [Mono.Cecil](https://github.com/jbevain/cecil) | Unity packages | MIT |
| [Cpp2IL](https://github.com/SamboyCoding/Cpp2IL), Il2CppDumper, Iced, AssetRipper libraries | Unity IL2CPP packages | See upstream (mostly MIT) |
| [Dobby](https://github.com/jmpews/Dobby) | Unity IL2CPP packages | Apache-2.0 |
| Mono class libraries (`mscorlib.dll` and others) | 19 Unity packages | MIT (Mono project) |
| [UE4SS](https://github.com/UE4SS-RE/RE-UE4SS) | 21 Unreal packages | MIT |
| CLEO | GTA San Andreas package | See upstream |
| Unity engine module assemblies (`BepInEx/unity-libs/UnityEngine.*Module.dll`, 63 files) | PowerWash Simulator package | Unity Technologies, proprietary. See the note in [docs/releasing.md](docs/releasing.md). |

The LGPL components are included as unmodified binaries. Their source code is available from the upstream projects
linked above, and you may replace them with your own builds of the same version.

## In the hosted web games (GitHub release `web-games-v1`)

The three hosted web games (HMS - Dropper, HMS - Strimmer, HMS - Leaf Blower) are the original HypeMyStream game
builds, unchanged: minified JavaScript, CSS, 3D models (`.glb`), textures and fonts. The zips contain no licence or
credits files. Third-party parts that can be identified in them:

| Component | Found in | License (upstream) |
| --- | --- | --- |
| [three.js](https://github.com/mrdoob/three.js) r184, bundled into `assets/index-*.js` | All three games | MIT |
| [Fredoka](https://fonts.google.com/specimen/Fredoka) variable font (`assets/fredoka-*-wght-normal-*.woff2`, Hebrew, Latin and Latin Extended subsets) | HMS - Strimmer, HMS - Leaf Blower | [SIL Open Font License 1.1](https://openfontlicense.org) |
| Poly Haven textures White Planks Clean, Brown Planks 09, Weathered Brown Planks, Roof 09 and Farm Soil (`paintwood-*`, `sleeper-*`, `shiplap-*`, `claytile-*`, `soil-*` `.jpg`) | HMS - Leaf Blower | [CC0](https://polyhaven.com/license) (public domain) |

The Poly Haven entries come from the texture credits that Leaf Blower carries inside its JavaScript bundle. The
origin of the other textures and of the 3D models is not recorded in the game files.

## Downloaded at install time

Some games need runtimes that the app downloads from their own publishers when you set up the game: Ultimate ASI
Loader, CLEO Redux, ScriptHookV, UE4SS and BepInEx. Those files come with their own terms, which you accept when the
app installs them for you.

## Trademarks

TikTok, Twitch, YouTube, Kick, Roblox, Minecraft and the names of the supported games are trademarks of their owners.
HypeMyStream is not affiliated with or endorsed by them.
