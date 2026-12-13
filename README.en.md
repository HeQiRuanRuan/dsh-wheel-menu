# Wheel menu for DeepSeek Harness

[中文](README.md) · **English**

`dsh-wheel-menu` adds a two-ring radial menu to the DeepSeek Harness Web GUI.
Hold the right mouse button and drag the mouse to activate the wheel; release
over a cell to run that cell's action.

![The 24-cell radial menu](assets/wheel-menu.png)

## What it does

- **24 configurable cells.** 8 inner cells and 16 outer cells.
- **Seven kinds of cell.**
  - **DSH command** — fills the command, and optional arguments, into the input
    box for confirmation.
  - **Plugin page** — opens a plugin page that **registered a position in the
    left sidebar**. The picker reads the sidebar registry only, so a plugin that
    registered no sidebar position never appears in the list.
  - **DSH shortcut** — runs a function from the shortcuts DSH registered in the
    current window, and keeps following that function if its binding changes.
  - **Custom shortcut** — runs a key combination recorded in the cell dialog.
  - **Custom command** — fills arbitrary text into the input box; when the box
    already holds text, it appends instead of overwriting.
  - **Previous / next conversation** — moves through the last 10 conversations
    opened in this browser, like Back and Forward.
  - **Empty** — releases over the cell do nothing.
- **Commands are confirmed, never executed automatically.** A command cell only
  fills the input box, and the command runs only after Enter. When the input box
  already holds text, including a partially typed slash command, a DSH command
  is refused instead of overwriting it, while custom text is appended to the
  end of the existing draft.
- **Rearranging.** In the settings page, drag a configured cell onto another
  cell to swap the two positions; empty cells are valid drop targets.
- **Per-cell names.** Any cell can show a custom name instead of the action's
  default text.
- **Durable layout.** The layout is stored on the Host, so it survives reloads,
  restarts, and a changed local port. If Host storage is unavailable, the
  browser copy is used and the page says so.
- **Per-browser conversation history.** The last 10 opened conversations are
  recorded in this browser only and are never sent to the Host.

## Install

The package is a DSH bundle: `dsh.bundle.patch` mounts the `wheel-menu` row and
`dsh.client` loads the Web half when the bundle is enabled.

- **Install target:**
  `git+https://github.com/HeQiRuanRuan/dsh-wheel-menu.git`
- Add that spec through DSH's plugin manager — for example by asking a DSH agent
  to install it — then enable the `dsh-wheel-menu` bundle.
- From a local checkout, clone the repository and add the directory from the
  **Plugins** page.
- Optional: add
  `https://raw.githubusercontent.com/HeQiRuanRuan/dsh-wheel-menu/main/index.json`
  as a plugin index to browse and install the bundle from **Discover**.

The plugin runs in the DSH Web GUI and has been verified with DSH 0.3.0-rc.1.

## Use

1. Hold the right mouse button inside the DSH Web GUI.
2. Drag away from the press point past the configured distance; the menu opens
   in the centre of the window.
3. Move over a cell and release the button to run that cell's action, or release
   outside the menu to cancel.

A plain right-click without dragging is left untouched for DSH's own context
menu.

## Configure

Open **Settings → Wheel menu**. The page shows one large wheel with the same 24
cells as the menu.

![The wheel menu settings page](assets/settings.png)

- **Single-click** a cell to select it.
- **Double-click** a cell, or press Enter on a focused cell, to open its
  dialog.
- **Drag a configured cell onto another cell** to swap their positions. The
  change saves automatically.

The cell dialog configures one cell:

![Configuring a DSH command cell](assets/cell-command.png)

- **Display name** — optional; leave it empty to show the action's default text.
- **Action** — one of the seven cell kinds above.

![Choosing the kind of a cell](assets/cell-types.png)

With **Plugin page**, the dialog lists only plugin pages that registered a
position in the left sidebar and can be switched to in the current window; a
plugin without a sidebar position is not listed.

Inside **DSH shortcut**, the dialog lists the shortcuts DSH registered in the
current window, with their current key bindings, so the function can be picked
by name or by key:

![Choosing a DSH shortcut](assets/cell-shortcut.png)

For **Custom shortcut**, click the value box (or **Record shortcut**), press the
combination, and save. While recording, DSH's own shortcuts and menu
accelerators are suspended, so combinations such as Ctrl+R can be captured. A
custom shortcut needs at least one modifier or a function key.

**Trigger settings** holds the bundle's own switches: the enable switch, the
drag distance that opens the menu, the centre dead zone, and the menu size.

## Bundle layout

| Part | Purpose |
| --- | --- |
| `index.js` | Host half: the same-origin layout route and the diagnostics route. |
| `client.js` | Web half: the menu, the settings page, and the cell dialog. |
| `cordis.patch.yml` | Bundle patch: inserts the `wheel-menu` row. |
| `locale/en.json`, `locale/zh.json` | English and Chinese plugin title and description. |
| `icon.svg` | Plugin icon. |

## Persistence and routing

- The layout is stored in `<DSH_HOME>/wheel-menu/state.json`; writes go through
  a temporary file and a rename, so a failed save cannot truncate the layout.
- Both Host routes keep the Web carrier's default `auth: 'required'` admission:
  only a request carrying the GUI's authenticated browser session reaches a
  handler, and the carrier rejects every other request itself (401/403/503).
- If Host storage is unavailable, the page falls back to a browser copy of the
  layout and says so.
- Conversation history stays in this browser's local storage, keyed by GUI
  origin, and is limited to 10 entries.

## Limitations

- **Web GUI only.** The plugin listens inside the DSH Web GUI and does not
  intercept right-button input in other applications.
- **Sidebar-registered plugin pages only.** A plugin-page cell reads the left
  sidebar registry; a plugin that registered no sidebar position is not listed
  and is never started.
- **Synthetic key events.** Custom shortcuts are delivered as synthetic keyboard
  events, so they run in the Web GUI. The Desktop app resolves configurable
  bindings from its native keyboard bridge, where a DOM keyboard event is not
  seen; there, use a **DSH shortcut** cell instead.
- **History is local and lossy.** The history is kept per browser, not per
  profile. A deleted or archived conversation keeps its record until it is
  dropped, and choosing it again goes through DSH's normal failure notice.

## License

MIT — see [LICENSE](LICENSE).
