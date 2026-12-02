const { app, BrowserWindow, nativeTheme, Menu } = require("electron");
const path = require("path");
const Store = require("electron-store");

const store = new Store({
  defaults: {
    timeFormat: "hhmmss",
    theme: null, // null = follow system, "light"/"dark" = override
    color: 222,
    alwaysOnTop: false,
  },
});

// Painted by the window itself before the first frame of the page arrives
// and on every theme switch, so these have to match --bg in style.css
// (:root for dark, the light block and the two data-theme blocks). Change
// one, change the other, or the window flashes the old color.
const BG_DARK = "#06080B";
const BG_LIGHT = "#F1F2F7";

function currentBg() {
  return nativeTheme.shouldUseDarkColors ? BG_DARK : BG_LIGHT;
}

// The application menu is global and outlives its window: closing the
// window doesn't quit the app on macOS (see window-all-closed), but the
// menu stays usable — and its click handlers still hold the window that
// was closed. Reaching into one throws "Object has been destroyed"
// synchronously, before the catch in runInPage can see anything. So every
// access to the window goes through here. The store is written either way,
// so a setting picked without a window takes effect when the next one
// opens from the dock and applyStoredSettings runs.
function onWindow(win, fn) {
  if (!win.isDestroyed()) fn(win);
}

// executeJavaScript rejects when the renderer isn't in a usable state (a
// menu click before did-finish-load, or during a reload/teardown). Without
// a catch that's an unhandled rejection, and the store has already been
// updated, so the failure is silent until the next load.
function runInPage(win, js) {
  onWindow(win, () => {
    win.webContents.executeJavaScript(js).catch((err) => {
      console.error("Renderer update failed:", err);
    });
  });
}

function setTimeFormat(win, format) {
  store.set("timeFormat", format);
  runInPage(
    win,
    `document.documentElement.setAttribute("data-format", ${JSON.stringify(format)})`
  );
}

// null = follow the system (see the nativeTheme "updated" handler in
// createWindow); "light"/"dark" = user override from the menu below.
function setTheme(win, theme, state) {
  store.set("theme", theme);
  state.themeOverride = theme;
  if (theme === null) {
    runInPage(win, `document.documentElement.removeAttribute("data-theme")`);
    onWindow(win, () => win.setBackgroundColor(currentBg()));
  } else {
    runInPage(
      win,
      `document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)})`
    );
    onWindow(win, () => win.setBackgroundColor(theme === "dark" ? BG_DARK : BG_LIGHT));
  }
}

function setColor(win, hue) {
  store.set("color", hue);
  runInPage(
    win,
    `document.documentElement.style.setProperty("--c", ${JSON.stringify(String(hue))})`
  );
}

function applyStoredSettings(win, state) {
  const { timeFormat, theme, color } = store.store;
  runInPage(win, `
    document.documentElement.setAttribute("data-shell", "electron");
    document.documentElement.setAttribute("data-format", ${JSON.stringify(timeFormat)});
    document.documentElement.style.setProperty("--c", ${JSON.stringify(String(color))});
    ${theme
      ? `document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)});`
      : `document.documentElement.removeAttribute("data-theme");`}
  `);
  state.themeOverride = theme;
  onWindow(win, () =>
    win.setBackgroundColor(theme ? (theme === "dark" ? BG_DARK : BG_LIGHT) : currentBg())
  );
}

function buildMenu(win, state) {
  const settings = store.store;
  const menu = Menu.buildFromTemplate([
    { role: "appMenu" },
    {
      label: "View",
      submenu: [
        {
          label: "HH:MM:SS",
          type: "radio",
          checked: settings.timeFormat === "hhmmss",
          click: () => setTimeFormat(win, "hhmmss"),
        },
        {
          label: "HH:MM",
          type: "radio",
          checked: settings.timeFormat === "hhmm",
          click: () => setTimeFormat(win, "hhmm"),
        },
        { type: "separator" },
        {
          label: "Theme: System",
          type: "radio",
          checked: settings.theme === null,
          click: () => setTheme(win, null, state),
        },
        {
          label: "Theme: Light",
          type: "radio",
          checked: settings.theme === "light",
          click: () => setTheme(win, "light", state),
        },
        {
          label: "Theme: Dark",
          type: "radio",
          checked: settings.theme === "dark",
          click: () => setTheme(win, "dark", state),
        },
        { type: "separator" },
        {
          label: "Color: Blue",
          type: "radio",
          checked: settings.color === 222,
          click: () => setColor(win, 222),
        },
        {
          label: "Color: Red",
          type: "radio",
          checked: settings.color === 10,
          click: () => setColor(win, 10),
        },
      ],
    },
    {
      label: "Window",
      submenu: [
        {
          label: "Always on Top",
          type: "checkbox",
          accelerator: "CmdOrCtrl+T",
          checked: settings.alwaysOnTop,
          click: (menuItem) => {
            store.set("alwaysOnTop", menuItem.checked);
            onWindow(win, () => win.setAlwaysOnTop(menuItem.checked));
          },
        },
        { type: "separator" },
        { role: "minimize" },
        { role: "close" },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 300,
    height: 300,
    title: "Broadcast Clock",
    titleBarStyle: "hiddenInset",
    backgroundColor: currentBg(),
  });
  win.setAspectRatio(1);
  win.setAlwaysOnTop(store.get("alwaysOnTop"));
  win.loadFile(path.join(__dirname, "web", "index.html"));

  const state = { themeOverride: store.get("theme") };

  // applyStoredSettings also sets data-shell, which is what switches on the
  // .drag-strip in the shared stylesheet — and with titleBarStyle
  // "hiddenInset" that strip is the only way to move the window. So it must
  // not rest on a single injection: dom-ready is the earliest point the
  // document takes the attribute, did-finish-load repeats it. Writing the
  // same attributes twice costs nothing and covers a first attempt that
  // failed, which runInPage only logs — and nobody reads a log in a packed
  // .app.
  win.webContents.on("dom-ready", () => applyStoredSettings(win, state));
  win.webContents.on("did-finish-load", () => applyStoredSettings(win, state));
  buildMenu(win, state);

  // clock.js retitles the document every 250ms, which is what you want in
  // a browser tab and not what you want for the window title in Mission
  // Control or the Window menu — keep the title from the options above.
  win.on("page-title-updated", (e) => e.preventDefault());

  // The .drag-strip is a -webkit-app-region: drag surface, and those never
  // deliver pointer events, so mousemove over it can't keep the cursor
  // alive. "move" fires continuously while the window is dragged, which
  // covers exactly the case where the cursor would vanish mid-drag.
  win.on("move", () => runInPage(win, "window.resetCursorIdleTimer?.()"));

  // Registered per window, so it has to go when the window does. Closing
  // the window doesn't quit the app on macOS (see window-all-closed), and
  // reopening from the dock runs createWindow again — a listener left
  // behind here would call setBackgroundColor on a destroyed window on the
  // next OS appearance change.
  const onNativeThemeUpdated = () => {
    if (state.themeOverride === null) {
      onWindow(win, () => win.setBackgroundColor(currentBg()));
    }
  };
  nativeTheme.on("updated", onNativeThemeUpdated);
  win.on("closed", () => nativeTheme.off("updated", onNativeThemeUpdated));
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
