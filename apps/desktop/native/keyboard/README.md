# HypeMyStream Keyboard Addon

Thin N-API wrapper around Windows `SendInput` used by the keyboard-engine game
dispatcher. Exposes two functions to JavaScript:

- `keyDown(keys: string[]) => number` — presses all listed keys simultaneously.
- `keyUp(keys: string[]) => number` — releases all listed keys (reverse order).

The desktop dispatcher holds keys for the desired duration by awaiting a timer
between `keyDown` and `keyUp`, so this addon stays synchronous and thin.

Events are emitted with `KEYEVENTF_SCANCODE` (and `KEYEVENTF_EXTENDEDKEY` where
needed), rather than as virtual-key-only events. Scan codes identify physical
keys, but do not guarantee that a particular game consumes synthetic input.

Windows only permits `SendInput` into applications at an equal or lower integrity
level. Prefer running both the game and HypeMyStream without administrator
privileges. An elevated game can reject input from a non-elevated HypeMyStream.
Games or anti-cheat systems that deliberately reject synthetic
input cannot be supported safely by this engine; those games need a native mod or
another game-specific integration.

## Building

Requires on Windows:

- Node.js, Python 3, and Visual Studio Build Tools with the C++ workload.

From this directory:

```
npm ci
npm run build
```

This produces `build/Release/keyboard.node`. The dispatcher loads the packaged
resource first, then the committed `prebuilt/keyboard.node`, then the local build.
A fresh local build therefore does not override an existing prebuilt binary.

## Packaging

`electron-builder.yml` already packages the committed binary:

```yaml
extraResources:
  - from: "native/keyboard/prebuilt/keyboard.node"
    to: "keyboard.node"
```

After a source change, build for Windows x64, verify the result, and copy
`build/Release/keyboard.node` to `prebuilt/keyboard.node`. Commit the source and
binary together. The desktop release workflow does not rebuild this addon.
The addon uses N-API version 8; verify loading under the desktop's Electron
runtime when changing its build configuration.

On macOS/Linux builds the addon returns zero events; this engine supports
Windows only. A successful `SendInput` count means Windows accepted the events,
not that a game acted on them. See
[the compatibility investigation](../../../../docs/keyboard-compatibility-investigation.md)
for diagnosis and manual verification.
