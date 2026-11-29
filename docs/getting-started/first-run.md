---
title: First run
parent: Getting started
nav_order: 2
---

# First run
{: .no_toc }

This page takes you from a fresh install to a game that reacts to gifts. It takes about ten minutes, plus the time
the mod download needs.

1. TOC
{:toc}

## 1. Tell the app your TikTok username

The first time HypeMyStream starts, it opens on the **Play** page and asks **What's your TikTok username?**

![The first-run window with the field Your TikTok username and the buttons Set up later and Save]({{ '/assets/screenshots/first-run-tiktok-username.webp' | relative_url }})

1. In **Your TikTok username**, type your @username: the part after the @ on your TikTok profile, not your display
   name. It is 2 to 24 letters, numbers, `_` or `.`.
2. Click **Save**.

Gifts sent to that account set off your events. You can change it any time: click your name in the top bar (the
pencil next to `@your_name`), or use **Change** at the top of **Settings**. It is locked while you are LIVE.

If you click **Set up later**, add the username from the top bar before you go LIVE.

## 2. Add a game

With no game yet, the **Play** page asks **Which game are you playing?**

1. Click **Browse games** (or the **Library** tab in the top bar).
2. Find your game. Search with **Search games and collections**, or filter with the chips such as **Available now**
   and the **All providers** menu.
3. Click **Add** on the game's card, or **Add to Library** in its preview. The card now shows **In Library**.
4. Click **View** on the card to open the game's page.

![All games grid with the sort menu, the Hide games in library switch and In Library badges]({{ '/assets/screenshots/library-all-games.webp' | relative_url }})

You need your own copy of the game, installed on this PC. Some games in the library don't work in this self-hosted
release; see [Games and mods]({{ '/usage/games-and-mods.html' | relative_url }}).

## 3. Install the mod

Most games need a small mod that lets HypeMyStream talk to the game. The game's page shows a **Game setup** checklist:
**Install the mod**, **Game connected** and **Picked for LIVE**.

1. Click **Install & Set Up**. The setup wizard opens.
2. The wizard looks for your game. If it can't find it, click **Locate folder** and pick the game's install folder.
   If the game is installed more than once, pick the copy you launch.
3. Some games need a mod loader first. Click **Install mod loader** when the wizard asks.
4. Click **Install**. The wizard downloads the mod from GitHub, checks it and copies it into your game folder.
5. Click **Launch** (or **Launch** and the game's name) in the wizard or on the game's page. When the game is
   running and the mod has connected, the checklist shows **Game connected**.
6. If the checklist still shows **Pick for LIVE**, click **Pick for LIVE** on the game's page. Gifts only go to the
   game that is picked for LIVE.
   You can switch games any time, even mid-stream, with **Switch** in the top bar.

{: .note }
Close the game before you install or update a mod. Mods are installed into the game's own folder.

## 4. Add your first gift events

A gift event says "when viewers send this, do that in the game". The table on the game's page has the columns
**When viewers send**, **This happens in game**, **Sound**, **On** and **Test**.

![The game page: Game setup checklist, Banner overlay card and the Gift events table]({{ '/assets/screenshots/game-page-gift-events.webp' | relative_url }})

1. Under **Gift events**, click **Add gift event**.
2. Pick a gift, for example **Rose**. You can also pick likes, a new follower, a share or a chat command such as
   `!jump`.
3. Pick what happens in the game, for example **Jump**.
4. Optional: add a sound.
5. Click **Add gift event**.
6. Click **Test** on the new row. With the game running, the action happens in the game right away.

Repeat for a few gifts at different prices. Tips on picking gifts are in
[Commands, gifts and likes]({{ '/usage/commands-and-gifts.html' | relative_url }}).

The **Play** page now shows your game card with **Run setup wizard**, **Edit gift events** and **Switch game**, and
the **Stream extras** you can turn on.

![The Play page while not live: game card, This stream, Stream extras and Your games]({{ '/assets/screenshots/play-not-live.webp' | relative_url }})

## 5. Try it with the offline simulation

You can go LIVE inside the app without being live on TikTok. That is the safest way to try your setup.

1. Click the round avatar at the top right (**Account**), then **Settings**.

   ![The account menu: Self-hosted, runs on this computer, with Settings, Webhooks, Lucky Wheel, Lucky Cards, Help & support and News & updates]({{ '/assets/screenshots/account-menu.webp' | relative_url }})

2. Scroll to **TikTok LIVE** and switch **Offline simulation** on.

   ![Settings, TikTok LIVE group with Offline simulation switched on]({{ '/assets/screenshots/settings-offline-simulation-on.webp' | relative_url }})

3. Click **Go LIVE** in the top bar. The app connects at once, without TikTok, and the top bar shows **LIVE** and a
   timer.
4. Press **Test** on your gift events. The game reacts right away. (Test fires the game event directly. It does not
   count as a viewer event, so the **Play** page totals stay at zero.)
5. Click **End LIVE** when you are done. There is no confirmation.

{: .warning }
Switch **Offline simulation** off again before a real stream. While it is on, **Go LIVE** never connects to TikTok.

## 6. Go LIVE for real

1. Start your LIVE in the TikTok app or in TikTok LIVE Studio.
2. In HypeMyStream, click **Go LIVE** in the top bar.
3. When the top bar shows **LIVE**, gifts, likes, follows, shares and chat reach your game. The **Play** page shows
   your diamonds, likes, top gifters and a live activity feed.

![The Play page while LIVE: diamonds this stream, top gifters and live activity]({{ '/assets/screenshots/play-live-dashboard.webp' | relative_url }})

If it doesn't connect, the top bar says why. The most common ones:

| The app says | What to do |
| --- | --- |
| **Couldn't connect** · "@your_name isn't LIVE on TikTok right now…" | Start your LIVE in the TikTok app first, then press **Try again**. |
| **Can't find @…** | The username is wrong. Press **Fix username** and enter the part after the @ on your profile. |
| **Couldn't connect** | Often the shared sign server is busy. Add your own free Euler Stream sign key. |

A free sign key from Euler Stream makes the connection more reliable. How to get one, and what every error means:
[Go LIVE on TikTok]({{ '/usage/go-live-tiktok.html' | relative_url }}).

## Next steps

- Put overlays and the gift banner on stream: [OBS and LIVE Studio overlays]({{ '/features/obs-overlays.html' | relative_url }})
- Add sounds and jumpscares: [Sounds and scares]({{ '/features/sounds-and-scares.html' | relative_url }})
- Have chat read aloud: [Text to speech]({{ '/features/text-to-speech.html' | relative_url }})
- Something not working? [Troubleshooting]({{ '/troubleshooting.html' | relative_url }})
