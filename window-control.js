/**
 * Desktop window control for the wheel menu Host half.
 *
 * DSH Desktop runs its Host as a child process of the Electron main process.
 * The Web half cannot reach Electron's BrowserWindow from the page, so a
 * desktop window action is executed here: the Host enumerates the top-level
 * windows owned by its parent (the Electron main process) and asks user32 to
 * minimize or maximize/restore the largest one. A visible window is preferred;
 * when DSH has been closed to the tray its main window is hidden, so a hidden
 * titled window is the fallback and ShowWindow reveals it again. The Windows
 * API is reached through the `koffi` copy shipped with the running DSH
 * installation.
 *
 * The Host imports this module, and the module refuses to load unless it is
 * running in the DSH Desktop Host process on Windows. Other installations
 * produce a structured `unsupported` error; the module never falls back to
 * guessing another process's window.
 */

import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const SW_MINIMIZE = 6
const SW_MAXIMIZE = 3
const SW_RESTORE = 9
const GWL_EXSTYLE = -20
const WS_EX_TOOLWINDOW = 0x00000080
const MIN_WINDOW_WIDTH = 120
const MIN_WINDOW_HEIGHT = 80
const DEVTOOLS_TITLE = /^(?:devtools|developer tools|开发者工具|開發者工具)(?:\s*[-–—:：]|$)/iu
const DSH_WINDOW_NAME = 'deepseek harness'

let backend = null

function koffiRequireAnchors() {
  const anchors = []
  const addPath = (value) => {
    if (typeof value !== 'string' || value.trim() === '') return
    const candidate = value.trim()
    anchors.push(candidate.startsWith('file:') ? candidate : pathToFileURL(resolve(candidate)))
  }
  // DSH_INSTALL_DIR belongs to the shell environment of individual commands;
  // the Host process does not inherit it. Honor it when it is present anyway.
  const installDir = process.env.DSH_INSTALL_DIR
  if (typeof installDir === 'string' && installDir.trim() !== '') {
    addPath(join(installDir.trim(), 'package.json'))
  }
  // Desktop starts the Host with its own entry module inside the installation
  // (for example .../@deepseek-ai/dsh-desktop-host/lib/index.js). Resolving
  // koffi from that entry reaches the koffi copy shipped in the installation's
  // node_modules even though this plugin lives outside the installation.
  addPath(process.argv[1])
  // Last resort: a plugin that vendors its own koffi dependency.
  anchors.push(import.meta.url)
  return anchors
}

function loadKoffi() {
  let lastError
  for (const anchor of koffiRequireAnchors()) {
    try {
      return createRequire(anchor)('koffi')
    } catch (error) {
      lastError = error
    }
  }
  throw lastError ?? new Error('koffi is unavailable')
}

function unsupported(message) {
  const error = new Error(message)
  error.code = 'unsupported'
  return error
}

/**
 * The window APIs belong only to the Desktop Host. DSH Desktop starts this
 * entry as a child of the Electron main process; a CLI or Web Host must not
 * reach its parent's or launcher's window.
 */
function isDesktopHost() {
  if (typeof process.versions?.electron !== 'string' || process.versions.electron === '') return false
  const entry = typeof process.argv[1] === 'string' ? process.argv[1] : ''
  return /(?:^|[\\/])dsh-desktop-host(?:[\\/]|$)/u.test(entry)
}

function loadBackend() {
  if (backend !== null) return backend
  if (process.platform !== 'win32') {
    throw unsupported('window control is available only in DSH Desktop on Windows')
  }
  if (!isDesktopHost()) {
    throw unsupported('window control is available only in the DSH Desktop Host process')
  }
  let koffi
  try {
    koffi = loadKoffi()
  } catch (error) {
    throw unsupported(`Windows window control is unavailable: ${error?.message || error}`)
  }
  try {
    const user32 = koffi.load('user32.dll')
    // Koffi registers named types in the process-global koffi module. A Host
    // reload replaces this module without unloading the old one, so each load
    // must claim fresh type names instead of colliding with the previous copy.
    const suffix = `${process.pid}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
    const rectName = `WheelMenuDesktopRect_${suffix}`
    const enumProcName = `WheelMenuEnumWindowsProc_${suffix}`
    koffi.struct(rectName, {
      left: 'long',
      top: 'long',
      right: 'long',
      bottom: 'long',
    })
    const EnumWindowsProc = koffi.proto(`bool __stdcall ${enumProcName}(uintptr_t hwnd, intptr_t lparam)`)
    const EnumWindowsProcPtr = koffi.pointer(EnumWindowsProc)
    const EnumWindows = user32.func('EnumWindows', 'bool', [EnumWindowsProcPtr, 'intptr_t'])
    const GetWindowThreadProcessId = user32.func(
      'uint32_t GetWindowThreadProcessId(uintptr_t hwnd, _Out_ uint32_t *pid)',
    )
    const IsWindowVisible = user32.func('bool IsWindowVisible(uintptr_t hwnd)')
    const IsIconic = user32.func('bool IsIconic(uintptr_t hwnd)')
    const IsZoomed = user32.func('bool IsZoomed(uintptr_t hwnd)')
    const GetWindowRect = user32.func(`bool GetWindowRect(uintptr_t hwnd, _Out_ ${rectName} *rect)`)
    const GetWindowLongPtrW = user32.func('intptr_t GetWindowLongPtrW(uintptr_t hwnd, int index)')
    const GetWindowTextW = user32.func('int GetWindowTextW(uintptr_t hwnd, uint16_t *buffer, int max)')
    const ShowWindow = user32.func('bool ShowWindow(uintptr_t hwnd, int command)')
    backend = {
      koffi,
      EnumWindowsProcPtr,
      EnumWindows,
      GetWindowThreadProcessId,
      IsWindowVisible,
      IsIconic,
      IsZoomed,
      GetWindowRect,
      GetWindowLongPtrW,
      GetWindowTextW,
      ShowWindow,
    }
    return backend
  } catch (error) {
    throw unsupported(`Windows window control could not load user32: ${error?.message || error}`)
  }
}

function findOwnedWindow(api, pid) {
  let bestVisible = null
  let bestHidden = null
  const titleBuffer = Buffer.alloc(1024)
  const readTitle = hwnd => {
    const length = api.GetWindowTextW(hwnd, titleBuffer, 512)
    if (!(length > 0)) return ''
    return titleBuffer.toString('utf16le', 0, Math.min(length, 512) * 2).trim()
  }
  const callback = api.koffi.register(hwnd => {
    try {
      if (pid > 0) {
        const owner = new Uint32Array(1)
        api.GetWindowThreadProcessId(hwnd, owner)
        if (owner[0] !== pid) return true
      }
      const exStyle = Number(api.GetWindowLongPtrW(hwnd, GWL_EXSTYLE))
      if ((exStyle & WS_EX_TOOLWINDOW) !== 0) return true
      const rect = {}
      if (!api.GetWindowRect(hwnd, rect)) return true
      const width = rect.right - rect.left
      const height = rect.bottom - rect.top
      const iconic = Boolean(api.IsIconic(hwnd))
      if (!iconic && (width < MIN_WINDOW_WIDTH || height < MIN_WINDOW_HEIGHT)) return true
      const visible = Boolean(api.IsWindowVisible(hwnd))
      const title = readTitle(hwnd)
      // A detached DevTools window belongs to the same Electron process and can
      // be larger than the application window; it is not the DSH window. The
      // main window keeps the product name in its title, so a conversation
      // title that merely starts with "DevTools" is not excluded.
      if (DEVTOOLS_TITLE.test(title) && !title.toLowerCase().includes(DSH_WINDOW_NAME)) return true
      // Hidden helper windows (tray, IME, power) carry no title. DSH's main
      // BrowserWindow keeps its page title after close-to-tray, so it is the
      // one hidden top-level window worth controlling.
      if (!visible && title === '') return true
      const area = iconic ? 0 : width * height
      const branded = title.toLowerCase().includes(DSH_WINDOW_NAME)
      const best = visible ? bestVisible : bestHidden
      if (best === null || (branded && !best.branded) || (branded === best.branded && area > best.area)) {
        const candidate = { hwnd: Number(hwnd), width, height, area, title, visible, iconic, branded }
        if (visible) bestVisible = candidate
        else bestHidden = candidate
      }
    } catch {
      // A window that disappeared or refused inspection is simply skipped.
    }
    return true
  }, api.EnumWindowsProcPtr)
  try {
    api.EnumWindows(callback, 0)
  } finally {
    try {
      api.koffi.unregister(callback)
    } catch {
      // Unregistering a failed registration is harmless.
    }
  }
  return bestVisible ?? bestHidden
}

/**
 * Minimize or toggle maximize/restore for the DSH desktop window.
 * @param {'minimize'|'maximize'} action - requested window action.
 * @param {{ pid?: number }} [options] - test override for the owning process.
 * @returns {{ action: string, state: 'minimized'|'maximized'|'normal', visible: boolean }}
 */
export function controlWindow(action, options = {}) {
  if (action !== 'minimize' && action !== 'maximize') {
    const error = new Error(`unsupported window action: ${String(action)}`)
    error.code = 'bad-request'
    throw error
  }
  const api = loadBackend()
  const targetPid = Number.isInteger(options.pid) ? options.pid : process.ppid
  if (!Number.isInteger(targetPid) || targetPid <= 0) {
    throw unsupported('the DSH Desktop parent process is unavailable')
  }
  const found = findOwnedWindow(api, targetPid)
  if (found === null) {
    const error = new Error('window control is available only in the running DSH Desktop window')
    error.code = 'no-window'
    throw error
  }
  if (action === 'minimize') {
    api.ShowWindow(found.hwnd, SW_MINIMIZE)
  } else if (api.IsZoomed(found.hwnd)) {
    api.ShowWindow(found.hwnd, SW_RESTORE)
  } else {
    api.ShowWindow(found.hwnd, SW_MAXIMIZE)
  }
  const state = api.IsIconic(found.hwnd) ? 'minimized' : api.IsZoomed(found.hwnd) ? 'maximized' : 'normal'
  return { action, state, visible: Boolean(api.IsWindowVisible(found.hwnd)) }
}

/** Whether this Host can offer desktop window control at all. */
export function supportsWindowControl() {
  try {
    loadBackend()
    return true
  } catch {
    return false
  }
}
