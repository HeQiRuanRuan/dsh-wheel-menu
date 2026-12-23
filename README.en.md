# Wheel menu for DeepSeek Harness

[中文](README.md) · **English**

`dsh-wheel-menu` adds a two-ring radial menu to the DeepSeek Harness Web GUI
**on Windows**. Hold the right mouse button and drag the mouse to activate the
wheel; release over a cell to run that cell's action.

> **Platform and permission risk**
>
> - This bundle currently supports **Windows DSH Web GUI only**; window actions
>   additionally require the Windows DSH Desktop app. macOS and Linux are not
>   supported yet, and the wheel menu does not work there.
> - Permission switching from the wheel takes effect immediately and **bypasses
>   DSH's own permission confirmation**, including Full access and Auto review.
>   Configure these cells deliberately.

![The four wheel themes](assets/themes.png)

*Four themes: Dark Classic, Light Classic, Glacier Glass, and Hot Pink.*

## What it does

- **24 configurable cells.** 8 inner cells and 16 outer cells.
- **Four appearance themes: Dark Classic, Light Classic, Glacier Glass, and Hot Pink.**
  All four share the same two-ring, 24-wedge geometry, hit areas, and drag behaviour;
  only their material and colour tokens change:
  - **Dark Classic** — graphite gradient facets, hairline divisions, a radial hub,
    and a bright pointer hover.
  - **Light Classic** — warm-white diffused surfaces, a soft ambient shadow, and
    dark labels.
  - **Glacier Glass** — translucent blue-cyan facets, backdrop blur scoped to the
    wheel disc, a radial hub, and — in the Settings preview — ambient light,
    moving curves, and motes. A local glint follows the pointer.
  - **Hot Pink** — rose gradient facets and a neon hover glow, with flowing
    ribbons and particles in the Settings preview.
  Switch them from the 2×2 theme cards under **Settings → Wheel menu → Appearance**;
  the choice saves automatically. New layouts and legacy `default` layouts start
  with Dark Classic. Glass and Pink hold a static frame under
  `prefers-reduced-motion`.
  **The full-screen theme backdrop exists only in the Settings preview stage. The
  live wheel paints just the floating wheel: no full-screen background, no tinted
  overlay, and everything outside the wheel stays visible.**
- **Action kinds.**
  - **Quick command** — a dropdown in the cell dialog selects one branch:
    - **DSH command** — fills the command, and optional arguments, into the
      input box for confirmation.
    - **Plugin mention (@ plugin)** — inserts a one-click native @plugin
      reference chip for a plugin installed in the current profile. The
      reference travels with the message; the message itself is not sent
      automatically. The dialog also accepts a manually typed package name.
    - **Custom command** — fills arbitrary text into the input box; when the
      box already holds text, it appends instead of overwriting.
  - **Plugin page** — opens a plugin page that **registered a position in the
    left sidebar**. The picker reads the sidebar registry only, so a plugin that
    registered no sidebar position never appears in the list.
  - **Quick switch** — a dropdown in the cell dialog selects one branch:
    - **Switch permission** — switches the current conversation to the chosen
      permission preset (Read Only, Workspace Write, Full access, Auto review,
      or whatever the Host offers). The switch takes effect immediately without
      the composer confirmation and **without DSH's own permission confirmation**;
      it affects only the current conversation and leaves the default for new
      conversations unchanged. Full access and Auto review are particularly
      risky; put them only on cells you will not hit by mistake.
    - **Switch mode** — switches the current conversation to the chosen Agent
      mode (a DSH Agent preset: Standard, Chat, Creator, PTC, Minimal, or a
      custom mode). The switch takes effect immediately without the composer
      confirmation; it affects only the current conversation and leaves the
      default for new conversations unchanged. As with DSH's own mode picker, a
      conversation cannot change mode after its first turn has started under
      that mode.
  - **Shortcut** — a dropdown in the cell dialog selects one branch:
    - **DSH shortcut** — runs a function from the shortcuts DSH registered in
      the current window, and keeps following that function if its binding
      changes.
    - **Custom shortcut** — runs a key combination recorded in the cell dialog.
  - **Window** — minimizes the DSH window, or toggles maximize/restore. Windows
    DSH Desktop only.
  - **Empty** — releases over the cell do nothing.
- **Commands are confirmed, never executed automatically.** A command cell only
  fills the input box, and the command runs only after Enter. When the input box
  already holds text, including a partially typed slash command, a DSH command
  is refused instead of overwriting it, while custom text is appended to the
  end of the existing draft. Plugin pages, plugin mentions, permission and mode
  switches, and window actions run immediately on release instead. Permission
  switches additionally bypass DSH's own risk confirmation, including Full access
  and Auto review.
- **Built-in commands follow the interface language.** Built-in slash commands
  display localized names and descriptions and fill the current language's
  alias (for example `/目标`, `/压缩`, `/权限`, `/导出` in Chinese), matching
  DSH's own command menu. Plugin-provided commands keep their names. The
  **DSH command** arguments field and the **custom command** text also have a
  **＋ @ plugin** button that inserts a plugin reference in one click.
- **Rearranging.** In the settings page, drag a configured cell onto another
  cell to swap the two positions; empty cells are valid drop targets.
- **Per-cell names.** Any cell can show a custom name instead of the action's
  default text.
- **Durable layout.** The layout is stored on the Host, so it survives reloads,
  restarts, and a changed local port. If Host storage is unavailable, the
  browser copy is used and the page says so.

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

The plugin currently runs in the DSH Web GUI on Windows and has been verified with
DSH 0.3.0-rc.4.

## Use

1. Hold the right mouse button inside the DSH Web GUI.
2. Drag away from the press point past the configured distance; the menu opens
   around the press point and shifts inward near a window edge so the whole
   wheel stays visible.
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
- **Appearance** — the 2×2 cards above the preview switch between **Dark Classic,
  Light Classic, Glacier Glass, and Hot Pink**. Each card carries a round theme
  swatch and a two-digit number; one `RENDER NOTES` block below the grid updates
  with the current theme. The large stage below previews the theme's backdrop,
  orbit lines, facets, hub, shadow, and Canvas ambient layer. That stage is
  preview-only and is not carried into the live wheel. The choice saves automatically.

The cell dialog configures one cell:

![Configuring a DSH command cell](assets/cell-command.png)

- **Display name** — optional; leave it empty to show the action's default text.
- **Action** — one of the action kinds above.

![Choosing the kind of a cell](assets/cell-types.png)

With **Plugin page**, the dialog lists only plugin pages that registered a
position in the left sidebar and can be switched to in the current window; a
plugin without a sidebar position is not listed.

With **Quick command**, the **Command type** dropdown at the top of the dialog
switches between three branches:

- **DSH command** — lists the commands available to the current conversation and
  accepts optional arguments.
- **Plugin mention (@ plugin)** — lists the plugins installed in the current
  profile; releasing over the cell inserts an atomic plugin reference into the
  composer. A package name can also be typed when the list is unavailable or
  does not show the target.
- **Custom command** — accepts arbitrary text and fills it into the composer
  when the cell is released.

With **Quick switch**, the **Switch type** dropdown at the top of the dialog
switches between two branches:

- **Switch permission** — lists the permission presets the current Host offers
  and marks the current conversation's value. Full access and Auto review reduce
  confirmation steps, and switching from the wheel **does not show DSH's own
  confirmation**; it takes effect immediately.
- **Switch mode** — lists the modes the current Host offers and marks the
  current conversation's value. A mode is a DSH Agent preset that chooses the
  agent's tools and how it works. Once a conversation starts its first turn
  under a mode, DSH fixes that mode: the dialog explains this and the wheel
  refuses the switch. The default mode for new conversations is left unchanged.

With **Window**, choose between **Minimize the DSH window** and **Maximize /
restore the DSH window**. Window control calls Windows window APIs from the DSH
Desktop Host process, so it is available only in the Windows Desktop app.

With **Shortcut** set to **DSH shortcut**, the dialog lists the shortcuts DSH
registered in the current window, with their current key bindings, so the
function can be picked by name or by key:

![Choosing a DSH shortcut](assets/cell-shortcut.png)

With **Shortcut** set to **Custom shortcut**, click the value box (or **Record
shortcut**), press the combination, and save. While recording, DSH's own shortcuts and menu
accelerators are suspended, so combinations such as Ctrl+R can be captured. A
custom shortcut needs at least one modifier or a function key.

**Trigger settings** holds the bundle's own switches: the enable switch, the
drag distance that opens the menu, the centre dead zone, and the menu size.

## Theme implementation

Each theme owns a set of colour tokens: preview backdrop, facet highlights and
shades, hairline stroke, label, accent, hub, shadow, and background gradient. The
wheel remains 24 SVG sectors: alternating wedges use two opposite facet gradients,
while the selected (or hovered) wedge brightens, takes the theme's accent outline,
and gets the matching glow. The hub uses its own radial gradient, and the pointer
glaze moves by updating the coordinates of an SVG `radialGradient`.

The Settings preview's ambient layer is **never mounted in the live wheel**. All four
themes paint a soft pointer-following glow; Glacier Glass adds flowing curves and
suspended motes, while Hot Pink adds seven soft wide ribbons and particles. To keep
per-frame cost low, the expensive blurred curves, motes, and glows are rasterised once
into static layers and slowly translated by the browser compositor; a small,
low-resolution canvas only updates the soft glow (about every 110ms). Animation stops
or restarts when `prefers-reduced-motion` changes. The live overlay mounts no ambient
layer and paints no full-screen backdrop or theme page colour: its transparent
`.wm-scrim` only catches pointer input, leaving the interface outside the wheel
visible. Glass backdrop blur is scoped to the wheel disc itself. Everything uses
native SVG, CSS, and Canvas — no runtime dependency was added.

## Bundle layout

| Part | Purpose |
| --- | --- |
| `index.js` | Host half: the same-origin layout, diagnostics, and window-control routes. |
| `window-control.js` | Host-side Windows window control (calls user32 through the koffi copy carried by the running DSH installation). |
| `client.js` | Web half: the menu, the settings page, and the cell dialog. |
| `cordis.patch.yml` | Bundle patch: inserts the `wheel-menu` row. |
| `locale/en.json`, `locale/zh.json` | English and Chinese plugin title and description. |
| `icon.svg` | Plugin icon. |

## Persistence and routing

- The layout is stored in `<DSH_HOME>/wheel-menu/state.json`; writes go through
  a temporary file and a rename, so a failed save cannot truncate the layout.
- All three Host routes (layout, diagnostics, and window control) keep the Web
  carrier's default `auth: 'required'` admission:
  only a request carrying the GUI's authenticated browser session reaches a
  handler, and the carrier rejects every other request itself (401/403/503).
- The window-control route works only inside the DSH Desktop Host process: it
  first verifies that it is running as that Host, then enumerates top-level
  windows owned by its parent (the Electron main process), skips detached
  DevTools windows, and prefers the visible one. When DSH has been closed to the
  system tray and its main window is hidden, it falls back to that titled hidden
  window and asks ShowWindow to restore or minimize it. It touches only those
  windows. A non-Desktop Web Host, other platforms, or a missing parent window
  report it as unavailable.
- If Host storage is unavailable, the page falls back to a browser copy of the
  layout and says so.

## Performance and size (1.7.0)

1.7.0 pre-builds the wheel and only detaches/re-attaches it on open. Moving between
settings cells updates just the old and new cells. In the Settings preview, the
expensive blurred ribbons, motes, and glows are rasterised once and moved by the
browser compositor. Three runs on the same computer, Edge browser, and layout took the
median values below (1.6.0 → 1.7.0):

- Drag to wheel visible: 1.1 ms → 0.2 ms.
- Move to another cell: 1.5 ms → 0.2 ms.
- Settings animation main-thread time over 4 s: 123 ms → 39 ms.
- Published executable scripts: about 296 KB → 144.5 KB (a 51.19% reduction).

Overall interaction is not 100× faster; the figures above are the measured values.
See the [before/after evidence sheet](assets/optimization-report.png). The existing
36-step browser regression, 130 additional interaction checks, Host routes, and real
window tests all passed.

## Limitations

- **Windows only for now.** The right-button drag trigger has not been adapted
  for macOS or Linux, where the wheel menu does not work; window actions also
  require the Windows DSH Desktop app.
- **Web GUI only.** The plugin listens inside the DSH Web GUI and does not
  intercept right-button input in other applications.
- **Sidebar-registered plugin pages only.** A plugin-page cell reads the left
  sidebar registry; a plugin that registered no sidebar position is not listed
  and is never started.
- **Synthetic key events.** Custom shortcuts are delivered as synthetic keyboard
  events, so they run in the Web GUI. The Desktop app resolves configurable
  bindings from its native keyboard bridge, where a DOM keyboard event is not
  seen; there, use a **DSH shortcut** cell instead.
- **Window control is Windows Desktop only.** The cell calls Windows window APIs
  from the Desktop Host process. A Web-only Host and other desktop platforms report
  that it is unavailable, and no other process's window is ever touched.
- **Permission switching is current-conversation only and asks for no confirmation.**
  It requires DSH's live permission catalog and an open conversation. The switch
  takes effect immediately and **bypasses DSH's own risk confirmation**, including
  Full access and Auto review; it does not change the default permission for
  future conversations (use DSH's Settings for that).
- **Mode switching is current-conversation only and can be locked.** It requires
  DSH's live Agent preset list and binding for the open conversation. After the
  conversation's first turn starts under its mode, DSH refuses all further mode
  changes (`agent-preset/locked`); the wheel reports that rule and does not
  bypass it. It also does not change the default mode for new conversations
  (use DSH's Settings for that).
- **Plugin mentions list installed bundles.** A package that is not installed in
  the current profile is reported as unavailable; plugin references, permissions,
  and modes require the DSH 0.3.0-rc.4 client APIs used here.

## License

MIT — see [LICENSE](LICENSE).
