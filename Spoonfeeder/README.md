# 🥄 Spoonfeeder

**A little menu bar manager for your Hammerspoon scripts and Spoons.**

Keep your Hammerspoon configuration organised, manage scripts without digging through files, and reload everything with a click.

Spoonfeeder puts your scripts and installed Spoons right where they belong — just a click away in your macOS menu bar.

<p align="center">
  <img src="assets/demo.gif" alt="Spoonfeeder demonstration" width="420">
</p>

<p align="center">
  <strong>Manage. Toggle. Edit. Reload.</strong>
  <br>
  All from one tiny menu bar panel.
</p>

---

## ✨ Features

- **Menu Bar Management** — Access all your Lua scripts and Spoons from a single, lightweight panel.
- **Enable & Disable** — Toggle individual scripts or Spoons without manually editing your configuration.
- **Bulk Controls** — Enable or disable everything at once.
- **Automatic Discovery** — Recursively discovers Lua scripts and `.spoon` directories inside your Spoons folder.
- **Auto Reload** — Automatically reloads Hammerspoon when Lua files or Spoons change.
- **Quick Editor Access** — Open any script directly in your preferred code editor.
- **Finder Integration** — Reveal scripts and Spoons in Finder instantly.
- **Error Detection** — Displays loading errors and highlights them directly in the menu bar.
- **Copy Errors** — Copy error details to your clipboard for quick debugging.
- **Persistent Preferences** — Remembers disabled scripts, editor selection, and auto-reload preference.
- **Native Appearance** — Automatically adapts to macOS Light and Dark Mode.
- **Dynamic Panel** — Adjusts its height to accommodate your scripts.
- **Multi-Display Support** — Opens the panel on the display containing your menu bar icon.

## 🖥️ Screenshots

<p align="center">
  <img src="assets/screenshot-1.png" alt="Spoonfeeder main panel" width="420">
  <br>
  <em>Main panel — manage scripts and Spoons.</em>
</p>

<p align="center">
  <img src="assets/screenshot-2.png" alt="Spoonfeeder preferences" width="420">
  <br>
  <em>Preferences — customise your editor and behaviour.</em>
</p>

---

## 🚀 Installation

### Requirements

- macOS
- [Hammerspoon](https://www.hammerspoon.org/)

### Setup

1. Make sure Hammerspoon is installed and running.
2. Open your Hammerspoon configuration directory:

   ```bash
   open ~/.hammerspoon
   ```

3. Back up your existing `init.lua`, then place Spoonfeeder's `init.lua` in your Hammerspoon configuration directory.
4. Ensure your scripts and Spoons are inside:

   ```text
   ~/.hammerspoon/
   ├── init.lua
   └── Spoons/
       ├── MyScript.lua
       ├── AnotherScript.lua
       ├── MySpoon.spoon/
       │   └── init.lua
       └── Utilities/
           └── Helper.lua
   ```

5. Reload Hammerspoon from its menu bar icon.

That's it! Spoonfeeder will automatically discover and load your scripts and Spoons.

> **Note:** Back up your existing Hammerspoon configuration before replacing `init.lua`. Spoonfeeder is intended to act as the main configuration entry point.

---

## ⚙️ Preferences

Spoonfeeder includes a small preferences panel accessible directly from the main menu.

| Setting | Description |
|---|---|
| Enable All | Enables every discovered script and Spoon. |
| Disable All | Disables every discovered script and Spoon. |
| Auto Reload | Automatically reloads Hammerspoon when relevant files change. |
| Editor | Select your preferred editor for opening scripts. |
| Open Spoons Folder | Opens your Spoons directory in Finder. |
| Open Console | Opens the Hammerspoon Console. |
| Reload All | Manually reloads the Hammerspoon configuration. |

### Supported Editors

Spoonfeeder detects installed editors and only displays the ones available on your Mac.

- System Default
- Visual Studio Code
- Cursor
- Sublime Text
- Zed
- Nova
- BBEdit
- CotEditor

---

## 🔄 How Auto Reload Works

When enabled, Spoonfeeder watches your Hammerspoon configuration directory for changes to:

- `.lua` files
- `.spoon` directories

When a relevant change is detected, Hammerspoon automatically reloads.

Auto Reload is enabled by default and can be turned off from Preferences.

---

## 🛠️ Script Behaviour

Spoonfeeder supports two types of items:

**Regular Lua Scripts**

Lua files are loaded using `dofile()`. Scripts can optionally return a table containing a `stop()` function:

```lua
-- Your script

local function stop()
    -- Clean up timers, watchers, etc.
end

return {
    stop = stop
}
```

This allows Spoonfeeder to stop a running script when it is disabled, without requiring a complete Hammerspoon reload.

Scripts without a `stop()` function are disabled through a Hammerspoon reload.

**Hammerspoon Spoons**

Directories ending in `.spoon` are discovered and loaded through Hammerspoon's Spoon loader.

Nested Spoons are supported as well.

---

## 💾 Preferences & Persistence

Spoonfeeder uses Hammerspoon's built-in settings storage to remember your preferences across reloads and restarts.

Your saved settings include:

- Disabled scripts and Spoons
- Preferred code editor
- Auto Reload state

There is no separate configuration file to maintain.

---

## 🧩 Built With

- [Hammerspoon](https://www.hammerspoon.org/) — macOS automation framework.
- Lua — Core scripting and application logic.
- Hammerspoon WebView — Lightweight interface.
- macOS Native APIs — Menu bar integration, file watching, application launching and system interactions.

---

## 🤝 Contributing

Suggestions, bug reports, and contributions are welcome!

If you encounter an issue or have an idea for an improvement, feel free to open an issue or submit a pull request.

---

## 📄 License

Spoonfeeder is open-source software licensed under the [MIT License](LICENSE).

You are free to use, modify, distribute, and include this software in your own projects, subject to the terms of the license.

---

<p align="center">
  Made with 🥄 for the Hammerspoon community.
  <br>
  <strong>Spoonfeeder</strong> · by <a href="https://github.com/motionkartik">@motionkartik</a>
</p>
