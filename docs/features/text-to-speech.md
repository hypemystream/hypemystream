---
title: Text to speech
parent: Features
nav_order: 2
---

# Text to speech

Text to speech (TTS) reads your TikTok LIVE chat aloud while you're LIVE. It uses your computer's own voices, so
nothing is sent to a speech service.

| System | Voice engine |
| --- | --- |
| Windows | The Windows desktop speech voices (SAPI, through `System.Speech`) |
| macOS (when run from source) | The built-in `say` command |
| Linux (when run from source) | None. TTS does not work on Linux. |

The settings are the same for all your games.

## Turn it on

1. Click **TTS** in the top bar. The page is called **Text to speech**.
2. Switch on **Read chat aloud** at the top, or press **Turn on**.
3. Press **Preview** to hear a test message.
4. Go LIVE. Messages that pass your rules are read as they come in.

You can also switch it on or off on the **Play** page, under **Stream extras** → **Text to speech**.

![The Text to speech page: the voice, What gets read in five steps, How it sounds, Always read with two viewers, and the Random voice mix]({{ '/assets/screenshots/tts-settings.webp' | relative_url }})

## Choose what gets read

The **What gets read** panel checks each message in five steps. A message is read only if it passes all of them.

1. **Only read commands**: when on, only messages that start with the trigger symbol (default `!`) are read, without
   the symbol.
2. **Message length**: shorter or longer messages are skipped. The defaults are 2 to 280 letters.
3. **Skip spam**: skip messages with **Repeated letters (fffff)**, **@mentions**, or any of your **Blocked words**
   (separate them with commas).
4. **Who can be read**: **All viewers**, **Followers**, **Fan club** (with a lowest fan club level) or
   **Super Fans**. **Always read moderators** is on by default.
5. **One at a time per viewer**: each viewer is read at most once every few seconds (default 5 s).

On top of that, TTS reads at most one new message every half second. One that arrives sooner is skipped.

Use **Test a chat message** to type a message and see whether it would be read, and at which step it would be
skipped.

## Always read some viewers

Under **Always read**, add a viewer by TikTok username. Their chat is read even if they don't match **Who can be
read**. Length and spam checks still apply. Each viewer has an **On** switch, so you can pause them without
removing them.

## Volume and pause

**How it sounds** has the **Volume** and the **Pause between messages**. The pause is in seconds (default 1 sec);
**+** and **−** change it in half-second steps.

## Voices

The page shows a voice list (**Change voice**, **One voice** or **Random voice**) from the original HypeMyStream.
The self-hosted version has no cloud voices: **every message is spoken by your computer's default voice**, whichever
voice you pick in the list.

To use a different system voice, start the app with the environment variable `HMS_LOCAL_TTS_VOICE` set to the
voice's name.

**Windows**

1. List your installed voices in PowerShell:

   ```powershell
   Add-Type -AssemblyName System.Speech
   (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices().VoiceInfo.Name
   ```

2. Save the one you want, for example:

   ```powershell
   setx HMS_LOCAL_TTS_VOICE "Microsoft Zira Desktop"
   ```

3. Quit HypeMyStream and start it again.

If the name is wrong, the preview fails with "Couldn't make the preview: Local TTS generation failed".

**macOS (from source)**

```bash
say -v '?'                              # list the voices
HMS_LOCAL_TTS_VOICE=Samantha npm run dev
```

## Where it plays

TTS plays through the output in **Settings → Language & sound → Where sounds play**. Previews play there too, so
viewers can hear them if you're LIVE. Make sure your streaming app captures that output.

## Recently read

**Recently read** lists what was read aloud during this LIVE, newest first.

## If nothing is read

- Check that **Read chat aloud** is on and that you're LIVE.
- Press **Preview**. On Linux you get "Couldn't make the preview: Local TTS is only available on macOS and Windows".
- Check the five steps above. **Test a chat message** shows the step that skips a message.
- Check **Where sounds play** in Settings, and press **Test sound** there.
