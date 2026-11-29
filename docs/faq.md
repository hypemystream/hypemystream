---
title: FAQ
nav_order: 85
---

# Frequently asked questions

## Is HypeMyStream affiliated with TikTok?

No. HypeMyStream is an independent project. It is not affiliated with, endorsed by or sponsored by TikTok or
ByteDance, or by the makers of the games it supports. It connects to TikTok LIVE through the open-source
`tiktok-live-connector` library, an unofficial connection that can break when TikTok changes things.

## Is it free? Do I need an account?

It is free and open source (MIT license). There is no account, no login and no subscription, and everything is
unlocked. The app runs on your computer and saves your setup there.

## Does it need the internet?

Only for these:

- **TikTok LIVE**: the connection to your LIVE, the Euler Stream sign server, and TikTok's pictures (avatars, gift
  icons).
- **Mod downloads**: mods come from GitHub when you install a game.
- **Hosted web games**: Dropper, Strimmer and Leaf Blower are downloaded from GitHub the first time you launch them.
- **Game runtimes**: some games need a mod loader from its own site (for example UE4SS, BepInEx, CLEO Redux,
  ScriptHookV), and Minecraft - Survival downloads its server and Java the first time.

Everything else runs on your computer: your setup, sounds, overlays (`127.0.0.1`), text to speech and the offline
simulation. There is no HypeMyStream cloud. The full list is in
[Self-hosted: what the app talks to]({{ '/self-hosted.html' | relative_url }}).

## Can I try it without going LIVE?

Yes. Turn on **Settings → TikTok LIVE → Offline simulation** and press **Go LIVE**. The app goes LIVE without
TikTok. Use the **Test** buttons on a game's gift events, **Play** / **Test** in **Sounds & Scares**, **Test play** on
the Lucky page and **Test mute spin** on the Mute Wheel. See
[Go LIVE on TikTok]({{ '/usage/go-live-tiktok.html' | relative_url }}).

## Do I need an Euler Stream key?

No, but it helps. Without a key the app uses Euler Stream's shared free limits, which are often busy. A free key
from [eulerstream.com](https://www.eulerstream.com) gives you your own limits. Paste it in
**Settings → TikTok LIVE → Euler Stream sign key**. It stays on your computer.

## Which systems does it run on?

The installer is for Windows 10 and 11 (x64). You can run it from source on macOS and Linux, but keyboard actions and
the mods for Windows games don't work there, and Linux has no text to speech. See
[Install on Windows]({{ '/getting-started/install-windows.html' | relative_url }}) and
[Build from source]({{ '/getting-started/build-from-source.html' | relative_url }}).

## Does it work with OBS and TikTok LIVE Studio?

Yes. Overlays, the banner, the Lucky widgets and the Mute Wheel each have a link you add as a **Browser** source in
OBS or a **Link** source in LIVE Studio. OBS or LIVE Studio has to run on the same computer. See
[OBS and LIVE Studio overlays]({{ '/features/obs-overlays.html' | relative_url }}).

## Why do all text to speech voices sound the same?

The voice list comes from the original app's cloud voices. The self-hosted version uses your computer's own voice
for every message. To change it, set `HMS_LOCAL_TTS_VOICE`; see
[Text to speech]({{ '/features/text-to-speech.html' | relative_url }}#voices).

## Does the Mute Wheel mute my microphone?

No. It shows a mute timer on stream and tells you when to mute and unmute. You mute your own mic.

## Why doesn't my game work?

Some games in the library need the original HypeMyStream cloud or a missing file and don't work in this release:
the Roblox games, Minecraft Parkour, Minecraft Dropper and Rollin' Ravioli. Keyboard Game works but starts with no
gift events; add your own. See [Games and mods]({{ '/usage/games-and-mods.html' | relative_url }}). For other games, see
[Troubleshooting]({{ '/troubleshooting.html' | relative_url }}#the-game-doesnt-react).

## Can I play Dropper, Strimmer and Leaf Blower?

Yes. These hosted web games ran on HypeMyStream's servers in the original app; this release runs the original game
files on your own computer. The first **Launch** downloads the game from GitHub (Strimmer about 37 MB, Leaf Blower
about 61 MB); after that it starts without the internet. The six other hosted web games (Let's Build Up, Diamond
Hunter, Flapping Frenzy, Hopping Havoc, Planet Blaster and Spiral Drop) are not available, because no copy of their
files exists for this release. See
[Hosted web games]({{ '/usage/games-and-mods.html' | relative_url }}#hosted-web-games).

## Is modding safe for my game account?

Modding a game may be against its terms of service, and online or anti-cheat protected games may reject mods or
synthetic input. Use the mods at your own risk.

## Where is my data? How do I back it up?

Everything is in the app's data folder (on Windows `%APPDATA%\hypemystream`). Back up that folder to keep your
setup, including your sounds and pictures; delete it to start over. See
[Where your data lives]({{ '/getting-started/install-windows.html' | relative_url }}#where-your-data-lives).

## How do I update?

There are no automatic updates. Download the new installer from
[GitHub Releases](https://github.com/hypemystream/hypemystream/releases) and run it over the old version. Your
settings are kept.

## Where do I get help?

Open the account menu → **Help & support**, or go straight to
[GitHub issues](https://github.com/hypemystream/hypemystream/issues) or
[Discord](https://discord.hypemystream.com). The self-hosted version has no private support tickets.
