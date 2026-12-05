// A tab can only replace the snapshot it loaded or last saved. In particular,
// hiding a stale tab must never rewind another tab's game. Compare the actual
// snapshot so old saves need no migration and identical writes are harmless.
function runSlot(key) {
  let previous
  try {
    previous = localStorage.getItem(key)
  } catch {}
  function stale() {
    try {
      return localStorage.getItem(key) !== previous
    } catch {
      return false
    }
  }
  return {
    read() {
      try {
        return JSON.parse(previous)
      } catch {
        return null
      }
    },
    stale,
    save(value) {
      if (stale()) return false
      try {
        const next = JSON.stringify(value)
        if (next !== previous) localStorage.setItem(key, next)
        previous = next
      } catch {
        // Storage may be unavailable. Keep playing in memory.
      }
      return true
    },
  }
}
function followRun(current) {
  function refresh() {
    if (!document.hidden && current().stale()) location.reload()
  }
  window.addEventListener('storage', refresh)
  window.addEventListener('pageshow', refresh)
  document.addEventListener('visibilitychange', refresh)
}

// Distinct dives share one log. Add only this tab's progress to lifetime
// counters, and preserve records and unlocked trails from either dive.
function mergeLog(latest, previous, current) {
  const merged = { ...current, ...latest }
  for (const key of ['fish', 'turns', 'clears', 'aces', 'dailyWins'])
    merged[key] = Math.max(
      0,
      (latest[key] || 0) + (current[key] || 0) - (previous[key] || 0),
    )
  for (const key of ['level', 'combo', 'species', 'turnsAtLesson'])
    merged[key] = Math.max(latest[key] || 0, current[key] || 0)
  for (const [key, value] of Object.entries(current))
    if (value === true) merged[key] = true
  return merged
}
if (typeof module !== 'undefined')
  module.exports = { runSlot, followRun, mergeLog }
