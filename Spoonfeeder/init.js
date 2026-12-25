"use strict";
// Spoonfeeder by @motionkartik (Hammerspoon 2 port)
// Menubar manager for Hammerspoon scripts and Spoons, with auto reload
const configDir = hs.appinfo.configDir;
const spoonPath = `${configDir}/Spoons`;
const KEY = {
    disabled: "spoonfeeder.disabled",
    editor: "spoonfeeder.editor",
    autoReload: "spoonfeeder.autoReload",
    reopen: "spoonfeeder.reopen",
};
const PANEL_WIDTH = 320;
const MENUBAR_SYMBOL = "hammer.circle"; // any SF Symbol name
// Only installed editors are listed. Add more as [name, bundle ID]
const EDITORS = [
    ["System Default", ""],
    ["VS Code", "com.microsoft.VSCode"],
    ["Cursor", "com.todesktop.230313mzl4w4u92"],
    ["Sublime Text", "com.sublimetext.4"],
    ["Zed", "dev.zed.Zed"],
    ["Nova", "com.panic.Nova"],
    ["BBEdit", "com.barebones.bbedit"],
    ["CotEditor", "com.coteditor.CotEditor"],
];
const isInstalled = (id) => id === "" || !!hs.application.pathForBundleID(id);
// Falls back to the system default if the saved editor is gone
function currentEditor() {
    const saved = hs.userdefaults.get(KEY.editor) || "";
    return isInstalled(saved) ? saved : "";
}
const disabled = hs.userdefaults.get(KEY.disabled) || {};
let autoReload = hs.userdefaults.get(KEY.autoReload) !== false;
const items = [];
let panel = null;
let pendingReload = null;
const message = (e) => e instanceof Error ? `${e.message}\n${e.stack ?? ""}` : String(e);
const hasStop = (v) => typeof v?.stop === "function";
// ---- Discovery ----
function scan(path) {
    const dirs = [];
    const found = { script: [], spoon: [] };
    for (const file of hs.fs.list(path) ?? []) {
        if (file.startsWith(".") || file === "node_modules")
            continue;
        const full = `${path}/${file}`;
        const add = (kind, name) => found[kind].push({ kind, name, path: full, id: full.slice(configDir.length + 1), loaded: false });
        if (hs.fs.isDirectory(full)) {
            if (file.endsWith(".spoon2"))
                add("spoon", file.replace(/\.spoon2$/, ""));
            else
                dirs.push(full);
        }
        else if (file.endsWith(".js")) {
            add("script", file);
        }
    }
    dirs.forEach(scan);
    items.push(...found.script, ...found.spoon);
}
// ---- Loading ----
function load(item) {
    item.loaded = true;
    item.error = undefined;
    try {
        let result;
        if (item.kind === "script") {
            // require() caches, so clear it to run the file again.
            // A script can set module.exports = { stop() {} } to be switched off without a reload
            delete require.cache[item.path];
            result = require(item.path);
        }
        else {
            result = hs.spoons.load(item.name, { path: item.path });
        }
        if (hasStop(result))
            item.stop = () => result.stop();
        console.log(`Loaded: ${item.id}`);
    }
    catch (e) {
        item.error = message(e);
        console.error(`Error loading: ${item.id}\n${item.error}`);
    }
}
// Returns false if the item can't be switched off in place
function unload(item) {
    if (!item.stop)
        return false;
    try {
        item.stop();
    }
    catch (e) {
        console.error(message(e));
        return false;
    }
    item.loaded = false;
    item.stop = undefined;
    return true;
}
// Restarts one item. Without stop() the old copy can't be removed, so everything reloads
function restart(item) {
    if (disabled[item.id])
        return;
    if (!unload(item))
        return reload();
    // Spoons stay cached by require(), so clear that to pick up edits
    if (item.kind === "spoon")
        delete require.cache[`${item.path}/init.js`];
    load(item);
    updateTitle();
    panel?.web.loadHTML(buildHTML());
    toast(item.error ? `Error in ${item.name}` : `Reloaded ${item.name}`);
}
// Hammerspoon's own windows
const thisApp = () => hs.application.matchingBundleID(hs.appinfo.bundleIdentifier);
function showSettings() {
    closePanel();
    const app = thisApp();
    if (!app)
        return;
    app.activate();
    // There is no API for this window, so use the app's menu item, or its shortcut
    if (!app.selectMenuItemByName("Settings…"))
        hs.eventtap.keyStroke(["cmd"], ",", app);
}
function showDocs() {
    closePanel();
    thisApp()?.activate();
    hs.docs.show(); // same call as the app's "API Documentation" menu item
}
// ---- Actions ----
function reload() {
    // Reopen the panel after reloading, if it was open
    if (panel)
        hs.userdefaults.set(KEY.reopen, panel.anchor);
    hs.reload();
}
// Gives every script a chance to clean up, however the reload was triggered
hs.onShutdown = () => {
    for (const item of items)
        if (item.loaded && item.kind === "script")
            unload(item);
};
const toast = (text) => { hs.ui.alert(text).duration(2).show(); };
function open(args) {
    hs.task.runAsync("/usr/bin/open", args)
        .then(r => { if (r.exitCode !== 0)
        toast(`Could not open: ${r.stderr}`); })
        .catch(e => toast(`Could not open: ${message(e)}`));
}
function openInEditor(item) {
    const path = item.kind === "spoon" ? `${item.path}/init.js` : item.path;
    const editor = currentEditor();
    open(editor ? ["-b", editor, path] : ["-t", path]);
}
// ---- Panel UI ----
const ICON_RELOAD = `<svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2-4.9M17 3v4.500h-4.500"/></svg>`;
const ICON_EDIT = `<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>`;
const ICON_FOLDER = `<svg viewBox="0 0 24 24"><path d="M3 6h6l2 2h10v11H3z"/></svg>`;
const STYLE = `
:root { color-scheme: light; --bg:#f6f6f6; --fg:#1d1d1f; --dim:#86868b; --hover:#0000000d; --line:#0000001a; --off:#c7c7cc; }
@media (prefers-color-scheme: dark) {
  :root { color-scheme: dark; --bg:#2a2a2c; --fg:#f5f5f7; --dim:#98989d; --hover:#ffffff14; --line:#ffffff1f; --off:#545458; }
}
* { box-sizing:border-box; margin:0; padding:0; -webkit-user-select:none; cursor:default; }
html, body { height:100%; background:transparent; }
body { font:13px -apple-system; color:var(--fg); }
.view { height:100%; display:flex; flex-direction:column; background:var(--bg); border:1px solid var(--line); border-radius:12px; overflow:hidden; padding:6px; }
.hidden { display:none; }
.list { flex:0 1 auto; min-height:0; overflow-y:auto; }
h4 { font-size:11px; color:var(--dim); padding:8px 8px 4px; }
h4:not(:first-child) { border-top:1px solid var(--line); margin-top:6px; }
.row { display:flex; align-items:center; gap:6px; padding:5px 8px; border-radius:6px; }
.row:hover { background:var(--hover); }
.name { flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
button { font:inherit; color:inherit; background:none; border:0; border-radius:6px; }
.icon { width:24px; height:22px; display:flex; align-items:center; justify-content:center; color:var(--dim); }
.icon:hover { background:var(--hover); color:var(--fg); }
.icon svg { width:15px; height:15px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linejoin:round; }
.switch { appearance:none; -webkit-appearance:none; width:30px; height:18px; border-radius:9px; background:var(--off); position:relative; flex:none; }
.switch::after { content:""; position:absolute; top:2px; left:2px; width:14px; height:14px; border-radius:7px; background:#fff; transition:left .15s; }
.switch:checked { background:#34c759; }
.switch:checked::after { left:14px; }
.foot { flex:none; border-top:1px solid var(--line); padding-top:4px; }
.action { display:block; width:100%; text-align:left; padding:6px 8px; }
.action:hover { background:var(--hover); }
`;
// Runs inside the web view, so it stays plain JavaScript
const SCRIPT = `
function send(action, value) { webkit.messageHandlers.spoonfeeder.postMessage({ action, value }); }
function show(id) {
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('hidden', v.id !== id));
  fit();
}
function setAll(on) {
  document.querySelectorAll('.item').forEach(c => c.checked = on);
  send('all', on);
}
// Size the window to whatever the visible view contains
function fit() {
  const view = document.querySelector('.view:not(.hidden)');
  const foot = view.querySelector('.foot');
  send('resize', view.querySelector('.list').scrollHeight + (foot ? foot.offsetHeight : 0) + 14);
}
function pickEditor(el, i) {
  document.querySelectorAll('.tick').forEach(t => t.textContent = '');
  el.querySelector('.tick').textContent = '✓ ';
  send('editor', i);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') send('close'); });
fit();
`;
const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escapeHTML = (text) => text.replace(/[&<>"]/g, c => ENTITIES[c]);
function itemRow(item, i) {
    const name = escapeHTML(item.id.replace(/^Spoons\//, ""));
    const error = item.error
        ? `<button class="icon" title="Copy error" onclick="send('copy',${i})">⚠️</button>`
        : "";
    return `<div class="row"><span class="name" title="${name}">${name}</span>${error}
<button class="icon" title="Reload" onclick="send('restart',${i})">${ICON_RELOAD}</button>
<button class="icon" title="Open in Editor" onclick="send('edit',${i})">${ICON_EDIT}</button>
<button class="icon" title="Show in Finder" onclick="send('reveal',${i})">${ICON_FOLDER}</button>
<input type="checkbox" class="switch item" title="Enabled" ${disabled[item.id] ? "" : "checked"} onchange="send('toggle',${i})"></div>`;
}
function buildHTML() {
    const section = (kind, title) => {
        const rows = items.map((item, i) => (item.kind === kind ? itemRow(item, i) : "")).join("");
        return rows && (title ? `<h4>${title}</h4>` : "") + rows; // Empty sections are hidden
    };
    const current = currentEditor();
    const editors = EDITORS.map(([name, id], i) => isInstalled(id)
        ? `<button class="action" onclick="pickEditor(this,${i})"><span class="tick">${id === current ? "✓ " : ""}</span>${name}</button>`
        : "").join("");
    return `<meta charset="utf-8"><style>${STYLE}</style>
<div class="view" id="main"><div class="list"><h4>Spoonfeeder</h4>${section("script", "")}${section("spoon", "Spoons")}</div>
<div class="foot">
<button class="action" onclick="send('reload')">Reload All</button>
<button class="action" onclick="show('prefs')">Preferences…</button>
</div></div>
<div class="view hidden" id="prefs"><div class="list">
<button class="action" onclick="show('main')">‹ Back</button>
<h4>Scripts &amp; Spoons</h4>
<button class="action" onclick="setAll(true)">Enable All</button>
<button class="action" onclick="setAll(false)">Disable All</button>
<div class="row"><span class="name">Auto Reload</span>
<input type="checkbox" class="switch" ${autoReload ? "checked" : ""} onchange="send('auto',this.checked)"></div>
<button class="action" onclick="send('folder')">Open Spoons Folder</button>
<h4>Hammerspoon</h4>
<button class="action" onclick="send('settings')">Settings…</button>
<button class="action" onclick="send('console')">Console</button>
<button class="action" onclick="send('docs')">API Documentation</button>
<h4>Editor</h4>${editors}</div></div>
<script>${SCRIPT}</script>`;
}
// ---- Panel window ----
function closePanel() {
    if (!panel)
        return;
    if (panel.clicks)
        hs.eventtap.removeWatcher(panel.clicks);
    panel.window.destroy(); // also destroys the web view
    panel = null;
}
const later = (seconds, fn) => { hs.timer.doAfter(seconds, fn); };
function openPanel(anchor) {
    closePanel();
    const screen = hs.screen.all().find(s => {
        const f = s.fullFrame;
        return anchor.x >= f.x && anchor.x < f.x + f.w && anchor.y >= f.y && anchor.y < f.y + f.h;
    }) ?? hs.screen.main();
    if (!screen)
        return;
    const f = screen.frame;
    const frame = {
        x: Math.max(f.x + 8, Math.min(anchor.x - PANEL_WIDTH / 2, f.x + f.w - PANEL_WIDTH - 8)),
        y: f.y + 4,
        w: PANEL_WIDTH,
        // Starting guess; the page reports its real height once loaded
        h: Math.min(100 + items.length * 32, f.h - 16),
    };
    const web = hs.ui.webview()
        .contentBackground(false)
        .onMessage("spoonfeeder", (body) => handleMessage(body))
        .loadHTML(buildHTML());
    const window = hs.ui.window(frame)
        .titled(false)
        .allowKeyboardFocus(true)
        .acceptFirstClick(true)
        .level("popUpMenu")
        .backgroundColor("#00000000")
        .webview(web)
        .frame({ w: "100%", h: "100%" })
        .show();
    const current = { window, web, clicks: null, anchor, frame, maxHeight: f.h - 16 };
    panel = current;
    // Close only when clicking outside the panel
    const types = hs.eventtap.eventTypes;
    current.clicks = hs.eventtap.addWatcher([types.leftMouseDown, types.rightMouseDown], event => {
        const { x = 0, y = 0 } = event.location;
        const r = current.frame;
        const inside = x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
        // The menubar icon handles its own click
        const onIcon = y < f.y && Math.abs(x - anchor.x) < 20;
        if (!inside && !onIcon)
            later(0, closePanel);
        return undefined;
    }, true);
    current.clicks?.start();
}
// ---- Messages ----
function updateTitle() {
    const errors = items.filter(i => i.error).length;
    menubar.title = errors ? `${errors}⚠️` : "";
}
// Applies switches immediately. Turning off something without stop() needs a reload.
function applyChanges() {
    for (const item of items) {
        if (item.loaded && disabled[item.id] && !unload(item))
            return reload();
    }
    let failed = false;
    for (const item of items) {
        if (item.loaded || disabled[item.id])
            continue;
        load(item);
        failed ||= item.error !== undefined;
    }
    if (failed) {
        updateTitle();
        panel?.web.loadHTML(buildHTML());
    }
}
function setDisabled(item, off) {
    if (off)
        disabled[item.id] = true;
    else
        delete disabled[item.id];
}
function saveDisabled() {
    hs.userdefaults.set(KEY.disabled, disabled);
    later(0.2, applyChanges); // Short delay lets the switch finish animating
}
function handleMessage(msg) {
    switch (msg.action) {
        case "toggle": {
            const item = items[msg.value];
            if (!item)
                return;
            setDisabled(item, !disabled[item.id]);
            return saveDisabled();
        }
        case "all":
            items.forEach(item => setDisabled(item, !msg.value));
            return saveDisabled();
        case "restart": {
            const item = items[msg.value];
            // Deferred so the callback finishes before the page is rebuilt
            if (item)
                later(0.1, () => restart(item));
            return;
        }
        case "settings":
            return later(0.1, showSettings);
        case "docs":
            return later(0.1, showDocs);
        case "edit": {
            const item = items[msg.value];
            if (item)
                openInEditor(item);
            return;
        }
        case "reveal": {
            const item = items[msg.value];
            if (item)
                open(["-R", item.path]);
            return;
        }
        case "copy": {
            const error = items[msg.value]?.error;
            if (error && hs.pasteboard.writeString(error))
                toast("Error copied");
            return;
        }
        case "editor":
            hs.userdefaults.set(KEY.editor, EDITORS[msg.value]?.[1] ?? "");
            return;
        case "auto":
            autoReload = !!msg.value;
            hs.userdefaults.set(KEY.autoReload, autoReload);
            return;
        case "folder":
            return open([spoonPath]);
        case "console":
            return hs.openConsole();
        // Deferred so the callback finishes before the window or runtime goes away
        case "reload":
            return later(0.1, reload);
        case "close":
            return later(0, closePanel);
        case "resize":
            if (!panel)
                return;
            panel.frame.h = Math.min(msg.value, panel.maxHeight);
            panel.window.setFrame(panel.frame);
            return;
    }
}
// ---- Start ----
if (!hs.fs.exists(spoonPath))
    hs.fs.mkdir(spoonPath);
// Menu is created first, so it exists even while scripts are loading
const menubar = hs.menubar.create();
const icon = HSImage.fromSymbol(MENUBAR_SYMBOL);
if (icon) icon.template = true; // follows light and dark menubar
menubar.setIcon(icon);
menubar.setTooltip("Spoonfeeder");
scan(spoonPath);
for (const item of items)
    if (!disabled[item.id])
        load(item);
updateTitle();
menubar.setClickCallback(() => {
    if (panel)
        closePanel();
    else
        openPanel(hs.mouse.absolutePosition());
});
// Debounced, because a compiler or git can write many files at once
const watcher = hs.fs.createPathWatcher(configDir)
    .setCallback(paths => {
    const relevant = paths.some(p => !p.includes("/node_modules/") && (p.endsWith(".js") || p.includes(".spoon2/")));
    if (!autoReload || !relevant)
        return;
    pendingReload?.stop();
    pendingReload = hs.timer.doAfter(0.5, reload);
})
    .start();
// Holds references so the menu and watcher are never garbage collected
globalThis["spoonfeeder"] = { menubar, watcher };
const reopen = hs.userdefaults.get(KEY.reopen);
if (reopen) {
    hs.userdefaults.clear(KEY.reopen);
    openPanel(reopen);
}
else {
    toast("Config Loaded");
}
