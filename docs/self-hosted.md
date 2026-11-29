---
title: "Self-hosted: what the app talks to"
parent: Development
nav_order: 1
---

# Self-hosted: what the app talks to

The desktop app runs in local mode unless it is started with `HMS_CLOUD=1`. In local mode it sends nothing to the
HypeMyStream cloud: every `/api/...` request is answered in-process by `apps/desktop/src/main/local-dev-api.ts`, and
artwork, gift icons and OBS pages come from the loopback server (`local-obs-server.ts`, `127.0.0.1`).

`apps/desktop/src/main/self-hosted.test.ts` checks this: the cloud API names (`api.` / `tts.hypemystream.com`,
`supabase.co`) may only appear in the three files that run with `HMS_CLOUD=1`, the renderer CSP has none, and the
features listed below as "not available" answer with `SELF_HOSTED_UNAVAILABLE`.

## Cloud touchpoints and what local mode does

| Touchpoint (original) | Local mode |
| --- | --- |
| API base `api.hypemystream.com` (`api-client.ts`): auth, `/api/me`, settings, mappings, overlays, uploads… | Answered in-process by `local-dev-api.ts`, saved to `local-unlimited-state.json` in userData. |
| Login, session cookie, password reset, impersonate deep link | No login. `/api/auth/*` is a no-op; the local user is always signed in. |
| Presence heartbeat, feature flags, app status / forced update | Local answers: online, a fixed local flag set (product features on; payments, regional gift catalog and remote Minecraft minigames off), no maintenance, no minimum version. |
| Telemetry: usage, gift events, domain events, desktop logs, command executions, TTS usage, live-connection events | Accepted and dropped locally. Nothing leaves the computer. There is no Sentry or other crash reporter. |
| Payments, upgrade, pricing, billing portal | Off: no limits, `paymentsEnabled: false`, payment routes refuse. |
| Game catalog, commands, gift catalog, artwork | Bundled (`apps/desktop/resources/catalog`), served locally. |
| Mod downloads (cloud storage) | GitHub Releases `mods-v1`, checked against the original sha256. |
| TikTok LIVE relay `wss://api.hypemystream.com/ws/live` | Direct connection from the computer (`tiktok-direct-connector.ts`), or offline simulation. |
| TTS `tts.hypemystream.com` | The computer's own voices (macOS `say`, Windows speech). |
| Hosted web games `api.hypemystream.com/play` | Dropper, Strimmer and Leaf Blower: the original files are downloaded from GitHub Releases `web-games-v1` on first launch (sha256 checked), extracted to `web-games/` in the app's data folder and served by the local server at `http://127.0.0.1:39217/play/<game>/`; no session cookie. The other 6 are not listed; launching one is refused: "isn't available in the self-hosted version". |
| Remote Minecraft servers (`<code>.play.hypemystream.com`), Roblox games (cloud relay) | Listed, but linking and commands answer "isn't available in the self-hosted version". |
| Auto-updater feed `api.hypemystream.com/api/updates` | Auto-updater off. Builds publish update metadata to GitHub Releases of `hypemystream/hypemystream`; Settings shows "New versions are on GitHub Releases" with a Releases button. |
| Support tickets, bug reports | Off. Help & support points to GitHub issues and Discord; the floating bug button is hidden. |
| Share codes for gift-event setups | Off: the Share / Import buttons are hidden. |
| News and changelog feeds | Empty (local). |
| Renderer CSP: `*.supabase.co`, `api.hypemystream.com`, `api.staging.hypemystream.com` | Removed. |

## Public services that are still used

Only when the feature needs them: TikTok (LIVE, its CDN for avatars and gift pictures, the Euler Stream sign server),
YouTube and Twitch APIs, fonts.bunny.net (fonts), github.com (mods, UE4SS), PaperMC, Adoptium and Hangar (Minecraft
server, Java, ViaVersion), the GTA / BepInEx runtime sites, and Steam or Epic store links. Links to hypemystream.com and
its Discord open in your browser only when you click them.
