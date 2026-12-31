import { recoverPreferences, recoverRideStats, validCheckpoint } from './recovery.js'

// The two existing slots stay readable by earlier builds. Keep their exact
// serialized values out of the render model, including the detached retry.
const career = 'rf2.express.1'
const run = career + '.run'
const sessions = new WeakMap()

export function loadSaves(a) {
  const state = { stored: new Map(), pending: new Map(), damaged: new Set() }
  sessions.set(a, state)
  function read(key) {
    let raw = null
    try {
      raw = localStorage.getItem(key) ?? null
    } catch {
      // A denied read isn't permission to replace an existing save with
      // defaults. When access returns we still compare against an empty slot.
      a.offline = true
    }
    state.stored.set(key, raw)
    try {
      return JSON.parse(raw)
    } catch {
      state.damaged.add(key)
      return null
    }
  }
  const raw = read(career)
  if (raw !== null && (!raw?.prof || typeof raw.prof !== 'object' || Array.isArray(raw.prof)))
    state.damaged.add(career)
  const prefs = recoverPreferences(raw)
  const check = read(run)
  if (check !== null && !validCheckpoint(check)) {
    state.damaged.add(run)
    return { prefs, check: null }
  }
  recoverRideStats(check)
  return { prefs, check }
}

// Compare BOTH slots even for a settings edit or a deletion. Another tab
// can progress a ride without changing the career (and vice versa).
function current(a, state) {
  if (a.staleSave) return false
  try {
    for (const [key, expected] of state.stored) {
      if ((localStorage.getItem(key) ?? null) !== expected) {
        a.staleSave = true
        a.offline = true
        return false
      }
    }
    return true
  } catch {
    a.offline = true
    return false
  }
}

export function checkSaves(a, key = null) {
  if (key !== null && key !== run && key !== career) return true
  return current(a, sessions.get(a))
}

function write(key, json) {
  try {
    localStorage.setItem(key, json)
    return json
  } catch (err) {
    // Clearing an ended ride must work even at the storage limit.
    if (key !== run || json !== 'null' || !localStorage.removeItem) throw err
    localStorage.removeItem(key)
    if (localStorage.getItem(key) != null) throw err
    return null
  }
}

function flush(a, state) {
  if (!current(a, state)) return false
  // A smaller checkpoint (in particular retiring the ride) can free
  // space for the final unlocks. Retry any pending career after it.
  for (const key of [run, career]) {
    if (!state.pending.has(key)) continue
    const json = state.pending.get(key)
    try {
      if (state.damaged.has(key)) {
        // Preserve unreadable bytes before a migration or new ride replaces them.
        localStorage.setItem(key + '.damaged', state.stored.get(key))
        state.damaged.delete(key)
      }
      if (state.stored.get(key) !== json) state.stored.set(key, write(key, json))
      state.pending.delete(key)
    } catch {
      // Keep the failed slot queued. A smaller successful write to the
      // other slot must never be mistaken for a durable checkpoint.
    }
  }
  a.offline = state.pending.size !== 0
  return !a.offline
}

export function saveCareer(a, data) {
  const state = sessions.get(a)
  state.pending.set(career, JSON.stringify(data))
  return flush(a, state)
}

export function saveRun(a, json) {
  const state = sessions.get(a)
  state.pending.set(run, json)
  return flush(a, state)
}

// A cancelled deletion must never be retried by a later settings change.
export function discardRun(a) {
  const state = sessions.get(a)
  // End ride is the escape hatch for an in-memory session. Never schedule
  // a later deletion of a checkpoint owned by a different tab.
  const stored = state.stored.get(run)
  if (a.staleSave || stored === null || stored === 'null') {
    state.pending.delete(run)
    return true
  }
  const previous = state.pending.get(run)
  saveRun(a, 'null')
  if (!state.pending.has(run)) return true
  if (previous !== undefined) state.pending.set(run, previous)
  else state.pending.delete(run)
  return false
}
