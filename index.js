/**
 * Host half of the wheel-menu bundle.
 *
 * The wheel itself is browser-only; this half owns one small same-origin route
 * that persists the menu layout in `<DSH_HOME>/wheel-menu/state.json`. Keeping
 * the layout on the Host instead of page storage means the wheel survives a
 * changed GUI origin/port and follows the profile.
 *
 * The layout can contain user-authored command text, so both routes keep the
 * Web carrier's default `auth: 'required'` admission: the browser host admits
 * only a request carrying the GUI's authenticated peer, and its rejection
 * (401/403/503) reaches the caller before either handler runs.
 */

import { promises as fs } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { controlWindow, supportsWindowControl } from './window-control.js'

const ROUTE = '/dsh-wheel-menu/state'
const DIAG_ROUTE = '/dsh-wheel-menu/diag'
const WINDOW_ROUTE = '/dsh-wheel-menu/window'
// 24 cells of 4000 UTF-16 custom text units can serialize past 256 KiB of
// UTF-8 JSON (CJK text is three bytes per unit, escaped control characters up to
// six). Keep enough headroom for every layout the client can produce.
const MAX_BODY_BYTES = 1024 * 1024
const MAX_DIAG_BYTES = 200 * 1024
const CELL_COUNT = 24
// Legacy 'default' keeps older Host payloads valid; the Client migrates it to
// the first material theme ('dark').
const SKIN_VALUES = new Set(['dark', 'light', 'glass', 'pink', 'default'])
const CELL_TYPES = new Set([
  'empty',
  'command',
  'panel',
  'pluginRef',
  'shortcut',
  'dshShortcut',
  'custom',
  'permission',
  'mode',
  'windowMinimize',
  'windowMaximize',
])

function stateDir() {
  const home = typeof process.env.DSH_HOME === 'string' && process.env.DSH_HOME.trim() !== ''
    ? process.env.DSH_HOME
    : join(homedir(), '.dsh')
  return join(home, 'wheel-menu')
}

function statePath() {
  return join(stateDir(), 'state.json')
}

function diagPath() {
  return join(stateDir(), 'client.log')
}

async function appendDiag(payload) {
  const dir = stateDir()
  const file = diagPath()
  const line = `${new Date().toISOString()} ${JSON.stringify(payload)}\n`
  try {
    await fs.mkdir(dir, { recursive: true })
    try {
      const info = await fs.stat(file)
      if (info.size > MAX_DIAG_BYTES) await fs.rm(file, { force: true })
    } catch {
      // A missing log is the normal first-write case.
    }
    await fs.appendFile(file, line, 'utf8')
  } catch {
    // Diagnostics must never affect the feature.
  }
}

async function readDiag() {
  try {
    const text = await fs.readFile(diagPath(), 'utf8')
    return text.split('\n').filter(Boolean).slice(-80)
  } catch (error) {
    if (error?.code === 'ENOENT') return []
    throw error
  }
}

async function handleDiag(req, res) {
  if (req.method === 'GET' || req.method === 'HEAD') {
    try {
      const lines = await readDiag()
      sendJson(res, 200, { ok: true, data: lines })
    } catch (error) {
      sendJson(res, 500, { ok: false, error: String(error?.message || error) })
    }
    return
  }
  if (req.method === 'POST') {
    let payload
    try {
      const text = await readBody(req, 32 * 1024)
      payload = JSON.parse(text)
    } catch (error) {
      const status = error?.status === 413 ? 413 : 400
      sendJson(res, status, { ok: false, error: `invalid diagnostic: ${error?.message || error}` })
      return
    }
    if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
      sendJson(res, 400, { ok: false, error: 'invalid diagnostic shape' })
      return
    }
    await appendDiag(payload)
    sendJson(res, 200, { ok: true })
    return
  }
  res.setHeader('allow', 'GET, HEAD, POST')
  sendJson(res, 405, { ok: false, error: 'method not allowed' })
}

function sendJson(res, status, payload) {
  if (res.headersSent) {
    try { res.end() } catch { /* ignore */ }
    return
  }
  const body = JSON.stringify(payload)
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('x-content-type-options', 'nosniff')
  res.end(body)
}

function stringField(value, max) {
  return typeof value === 'string' && value.length <= max
}

function validConfig(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  if (!Array.isArray(value.cells) || value.cells.length !== CELL_COUNT) return false
  for (const cell of value.cells) {
    if (cell === null || typeof cell !== 'object' || Array.isArray(cell)) return false
    if (!CELL_TYPES.has(cell.type)) return false
    if (cell.label !== undefined && !stringField(cell.label, 80)) return false
    if (cell.type === 'empty') continue
    if (cell.type === 'shortcut') {
      if (cell.keys === null || cell.keys === undefined) continue
      if (typeof cell.keys !== 'object' || Array.isArray(cell.keys)) return false
      if (cell.keys.code !== undefined && !stringField(cell.keys.code, 60)) return false
      if (cell.keys.key !== undefined && !stringField(cell.keys.key, 30)) return false
      for (const key of ['ctrl', 'alt', 'shift', 'meta']) {
        if (cell.keys[key] !== undefined && typeof cell.keys[key] !== 'boolean') return false
      }
      continue
    }
    if (cell.type === 'dshShortcut') {
      if (!stringField(cell.id, 300)) return false
      continue
    }
    if (cell.type === 'custom') {
      if (!stringField(cell.text, 4000)) return false
      continue
    }
    if (cell.type === 'windowMinimize' || cell.type === 'windowMaximize') continue
    if (cell.type === 'permission') {
      if (!stringField(cell.id, 100)) return false
      continue
    }
    if (cell.type === 'mode') {
      if (!stringField(cell.id, 100)) return false
      continue
    }
    if (cell.type === 'pluginRef') {
      if (!stringField(cell.id, 300)) return false
      continue
    }
    if (!stringField(cell.id, 300)) return false
    if (cell.args !== undefined && !stringField(cell.args, 2000)) return false
  }
  if (value.skin !== undefined && !SKIN_VALUES.has(value.skin)) return false
  const trigger = value.trigger
  if (trigger === undefined) return true
  if (trigger === null || typeof trigger !== 'object' || Array.isArray(trigger)) return false
  if (trigger.enabled !== undefined && typeof trigger.enabled !== 'boolean') return false
  for (const key of ['dragThreshold', 'deadZone', 'size']) {
    if (trigger[key] !== undefined) {
      const number = Number(trigger[key])
      if (!Number.isFinite(number)) return false
    }
  }
  return true
}

async function readBody(req, limit = MAX_BODY_BYTES) {
  const chunks = []
  let total = 0
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    total += buffer.length
    if (total > limit) {
      const error = new Error('payload is too large')
      error.status = 413
      throw error
    }
    chunks.push(buffer)
  }
  return Buffer.concat(chunks).toString('utf8')
}

async function handleGet(res) {
  let text
  try {
    text = await fs.readFile(statePath(), 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') {
      sendJson(res, 200, { ok: true, data: null })
      return
    }
    sendJson(res, 500, { ok: false, error: `unable to read the wheel layout: ${error?.message || error}` })
    return
  }
  try {
    const data = JSON.parse(text.replace(/^\uFEFF/u, ''))
    // The Client normalizes every shape it receives. Returning an older or
    // hand-edited layout keeps it recoverable instead of failing the whole
    // route behind a 500 and forcing the browser-only fallback.
    sendJson(res, 200, { ok: true, data })
  } catch (error) {
    sendJson(res, 500, { ok: false, error: `the saved wheel layout cannot be parsed: ${error?.message || error}` })
  }
}

async function handlePost(req, res) {
  const contentType = req.headers['content-type']
  const essence = typeof contentType === 'string'
    ? contentType.split(';', 1)[0].trim().toLowerCase()
    : ''
  if (essence !== 'application/json') {
    sendJson(res, 415, { ok: false, error: 'content-type must be application/json' })
    return
  }
  let payload
  try {
    const text = await readBody(req)
    if (text.trim() === '') {
      sendJson(res, 400, { ok: false, error: 'missing wheel layout' })
      return
    }
    payload = JSON.parse(text)
  } catch (error) {
    const status = error?.status === 413 ? 413 : 400
    sendJson(res, status, { ok: false, error: `invalid wheel layout: ${error?.message || error}` })
    return
  }
  if (!validConfig(payload)) {
    sendJson(res, 400, { ok: false, error: 'invalid wheel layout shape' })
    return
  }
  const dir = stateDir()
  const file = statePath()
  const temp = `${file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  try {
    await fs.mkdir(dir, { recursive: true })
    await fs.writeFile(temp, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
    await fs.rename(temp, file)
    sendJson(res, 200, { ok: true, savedAt: new Date().toISOString() })
  } catch (error) {
    try { await fs.rm(temp, { force: true }) } catch { /* ignore */ }
    sendJson(res, 500, { ok: false, error: `unable to save the wheel layout: ${error?.message || error}` })
  }
}

async function handleWindow(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('allow', 'POST')
    sendJson(res, 405, { ok: false, error: 'method not allowed' })
    return
  }
  const contentType = req.headers['content-type']
  const essence = typeof contentType === 'string'
    ? contentType.split(';', 1)[0].trim().toLowerCase()
    : ''
  if (essence !== 'application/json') {
    sendJson(res, 415, { ok: false, error: 'content-type must be application/json' })
    return
  }
  let payload
  try {
    const text = await readBody(req, 32 * 1024)
    payload = JSON.parse(text)
  } catch (error) {
    const status = error?.status === 413 ? 413 : 400
    sendJson(res, status, { ok: false, error: `invalid window action: ${error?.message || error}` })
    return
  }
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    sendJson(res, 400, { ok: false, error: 'invalid window action shape' })
    return
  }
  const action = payload.action
  if (action !== 'minimize' && action !== 'maximize') {
    sendJson(res, 400, { ok: false, error: 'action must be minimize or maximize' })
    return
  }
  try {
    const result = controlWindow(action)
    void appendDiag({
      event: 'window-action',
      source: 'host',
      action,
      ok: true,
      state: result.state,
      visible: result.visible === true,
      platform: process.platform,
    })
    sendJson(res, 200, { ok: true, ...result })
  } catch (error) {
    const code = typeof error?.code === 'string' ? error.code : 'error'
    const status = code === 'bad-request' ? 400 : code === 'unsupported' || code === 'no-window' ? 501 : 500
    void appendDiag({
      event: 'window-action',
      source: 'host',
      action,
      ok: false,
      code,
      error: String(error?.message || error),
      platform: process.platform,
    })
    sendJson(res, status, {
      ok: false,
      code,
      error: String(error?.message || error),
    })
  }
}

async function handle(req, res) {
  if (req.method === 'GET' || req.method === 'HEAD') {
    if (req.method === 'HEAD') {
      res.statusCode = 200
      res.setHeader('content-type', 'application/json; charset=utf-8')
      res.setHeader('cache-control', 'no-store')
      res.setHeader('x-content-type-options', 'nosniff')
      res.end()
      return
    }
    await handleGet(res)
    return
  }
  if (req.method === 'POST') {
    await handlePost(req, res)
    return
  }
  res.setHeader('allow', 'GET, HEAD, POST')
  sendJson(res, 405, { ok: false, error: 'method not allowed' })
}

export function apply(ctx) {
  // The browser carrier authenticates `auth: 'required'` routes itself, so a
  // handler only ever sees a request the GUI's own peer admitted.
  ctx.inject(['webServer'], (scope) => {
    scope.effect(() => {
      const disposeState = scope.webServer.register({
        kind: 'exact',
        path: ROUTE,
        auth: 'required',
        handler: (req, res) => {
          Promise.resolve(handle(req, res)).catch((error) => {
            try {
              scope.logger?.warn?.(`[wheel-menu] state route failed: ${error?.stack || error}`)
            } catch { /* ignore */ }
            sendJson(res, 500, { ok: false, error: 'wheel layout storage failed' })
          })
        },
      })
      const disposeDiag = scope.webServer.register({
        kind: 'exact',
        path: DIAG_ROUTE,
        auth: 'required',
        handler: (req, res) => {
          Promise.resolve(handleDiag(req, res)).catch((error) => {
            try {
              scope.logger?.warn?.(`[wheel-menu] diagnostics route failed: ${error?.stack || error}`)
            } catch { /* ignore */ }
            sendJson(res, 500, { ok: false, error: 'diagnostics failed' })
          })
        },
      })
      const disposeWindow = scope.webServer.register({
        kind: 'exact',
        path: WINDOW_ROUTE,
        auth: 'required',
        handler: (req, res) => {
          Promise.resolve(handleWindow(req, res)).catch((error) => {
            try {
              scope.logger?.warn?.(`[wheel-menu] window route failed: ${error?.stack || error}`)
            } catch { /* ignore */ }
            sendJson(res, 500, { ok: false, error: 'window control failed' })
          })
        },
      })
      void appendDiag({
        event: 'host-apply',
        platform: process.platform,
        windowRoute: WINDOW_ROUTE,
        windowSupported: supportsWindowControl(),
      })
      return () => {
        try { disposeState() } catch { /* ignore */ }
        try { disposeDiag() } catch { /* ignore */ }
        try { disposeWindow() } catch { /* ignore */ }
      }
    }, 'wheel-menu: state routes')
  })
}
