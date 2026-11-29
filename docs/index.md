---
title: Home
layout: home
nav_order: 1
description: "HypeMyStream lets your TikTok LIVE viewers' gifts, likes, follows, shares and chat control your game, play sounds and drive OBS overlays. Free, open source, runs on your computer."
permalink: /
---

# HypeMyStream
{: .fs-9 }

Let your TikTok LIVE viewers play along. Their gifts, likes, follows, shares and chat set off actions in the game
you are playing, sounds, jumpscares, on-stream overlays, text to speech, a Lucky Wheel and more.
{: .fs-6 .fw-300 }

[Download for Windows](https://github.com/hypemystream/hypemystream/releases){: .btn .btn-primary .fs-5 .mb-4 .mb-md-0 .mr-2 }
[Get started]({{ '/getting-started/' | relative_url }}){: .btn .fs-5 .mb-4 .mb-md-0 .mr-2 }
[View on GitHub](https://github.com/hypemystream/hypemystream){: .btn .fs-5 .mb-4 .mb-md-0 }

![The Play page while LIVE: diamonds this stream, top gifters, stream extras, your games and the live activity feed]({{ '/assets/screenshots/hero.webp' | relative_url }})

---

## What it is

HypeMyStream is a desktop app for streamers. This is the open-source, self-hosted release:

- **It runs on your computer.** There is no account, no login, no subscription and no HypeMyStream cloud. Your setup
  is saved in a folder on your PC.
- **Everything is unlocked.** No plans, no limits.
- **It connects straight to TikTok LIVE** from your computer. An offline simulation lets you try everything without
  going live.
- **It comes with the original game library:** 107 games are offered, 99 of them work in this release. Mods are
  downloaded when you install a game and checked before they are used.

The Windows installer is on [GitHub Releases](https://github.com/hypemystream/hypemystream/releases). You can also
[build it from source]({{ '/getting-started/build-from-source.html' | relative_url }}) on Windows, macOS or Linux.

{: .note }
HypeMyStream is an independent project. It is not affiliated with, endorsed by or sponsored by TikTok or ByteDance,
or by the makers of the games it supports.

## Feature tour

### Viewers control your game

Pick a game from the **Library**, install its mod with the setup wizard, and choose which gift does what. A Rose
can make you jump, a Galaxy can raise the lava. Likes, new followers, shares and chat commands like `!jump` can set
off game actions too. Each gift event has a **Test** button, so you can try it before you go live.

![Library with the featured game, filter chips and the New on HypeMyStream row]({{ '/assets/screenshots/library.webp' | relative_url }})

![Game page with the Gift events table: which gift sets off which action in the game]({{ '/assets/screenshots/game-page-gift-events.webp' | relative_url }})

More: [Games and mods]({{ '/usage/games-and-mods.html' | relative_url }}) and
[Commands, gifts and likes]({{ '/usage/commands-and-gifts.html' | relative_url }}).

### Overlays for OBS and TikTok LIVE Studio

Like goals, top gifters, follower alerts, a coin jar, gift rain, king of the hill and more, plus a banner that shows
viewers which gift does what. Each overlay has its own link on `http://127.0.0.1:39217`. Add it once as a browser
source in OBS or a Link source in TikTok LIVE Studio, then change it in the app any time.

![Overlays page with the Top gifters overlay open in the editor]({{ '/assets/screenshots/overlays-editor.webp' | relative_url }})

More: [OBS and LIVE Studio overlays]({{ '/features/obs-overlays.html' | relative_url }}).

### Sounds, jumpscares and text to speech

A soundboard and full-screen jumpscares that viewers set off with gifts, follows, shares, likes and chat. Text to
speech reads chat aloud with your computer's own voices.

More: [Sounds and scares]({{ '/features/sounds-and-scares.html' | relative_url }}) and
[Text to speech]({{ '/features/text-to-speech.html' | relative_url }}).

### Lucky Wheel, Lucky Cards and Mute Wheel

Gifts spin a wheel or draw a card that picks a random game event. The Mute Wheel shows a mute timer on stream that
viewers can add to, or take time off.

![Lucky Wheel page with events, a test spin and the style options]({{ '/assets/screenshots/lucky-wheel.webp' | relative_url }})

More: [Features]({{ '/features/' | relative_url }}).

### Test without going live

Turn on **Offline simulation** in **Settings → TikTok LIVE** and press **Go LIVE**. The app goes LIVE at once without
TikTok. Then use the **Test** buttons on your gift events, in **Sounds & Scares**, on the **Lucky Wheel** (**Test
play**) and on the **Mute Wheel** to check your game, sounds and widgets.

More: [Go LIVE on TikTok]({{ '/usage/go-live-tiktok.html' | relative_url }}).

## Quick start

1. Download `HypeMyStream-<version>-setup.exe` from
   [GitHub Releases](https://github.com/hypemystream/hypemystream/releases) and run it.
   [Install on Windows]({{ '/getting-started/install-windows.html' | relative_url }}) explains the SmartScreen warning.
2. When the app asks **What's your TikTok username?**, type your @username and click **Save**.
3. Open **Library**, find your game and click **Add**.
4. Open the game and click **Install & Set Up**. The wizard finds your game and installs the mod.
5. Under **Gift events**, click **Add gift event**, pick a gift and what it does in the game. Click **Test** to try it.
6. Start your LIVE in TikTok or TikTok LIVE Studio, then click **Go LIVE** in the top bar of HypeMyStream.

The full walkthrough is in [First run]({{ '/getting-started/first-run.html' | relative_url }}).

## Get help

- [Troubleshooting]({{ '/troubleshooting.html' | relative_url }}) and [FAQ]({{ '/faq.html' | relative_url }})
- [GitHub issues](https://github.com/hypemystream/hypemystream/issues) for bugs and ideas
- [Discord](https://discord.hypemystream.com) to chat with other streamers
