// Only the swimmer and arrays mutate during a shot. Share individual fish
// between frames, and reconstruct the timeline from one saved launch on reload.
function makeRewind(engine) {
  const copy = (s) => ({
    ...s,
    player: { ...s.player },
    fish: s.fish.slice(),
    mines: s.mines.slice(),
  })
  let frames = [],
    index = 0
  function clear() {
    frames = []
    index = 0
  }
  function record(s) {
    if (!s.turn || s.phase === 'pick') {
      clear()
      return
    }
    index = frames.length
    frames.push(copy(s))
  }
  function seek(i) {
    index = Math.min(frames.length - 1, Math.max(0, Math.round(i)))
    return copy(frames[index])
  }
  // Only mark the lesson junction when the player actually swam through
  // it and collected the first crown. A different shot can still rewind freely.
  function junction() {
    const start = frames[0]
    if (
      !start?.guided ||
      start.level !== 2 ||
      start.shots !== start.shotsMax - 1
    )
      return -1
    let best = -1,
      distance = 32
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i]
      const d = Math.hypot(f.player.x - 112, f.player.y - 310)
      if (
        d >= distance ||
        f.phase !== 'moving' ||
        f.fish.some((a) => a.crown && a.x === 112)
      )
        continue
      distance = d
      best = i
    }
    return best
  }
  function save() {
    return frames.length
      ? { start: frames[0], length: frames.length, index }
      : null
  }
  function restore(data) {
    clear()
    if (!data) return
    const sim = engine.create(data.start.seed, undefined, copy(data.start))
    record(sim.s)
    for (let i = 1; i < data.length && sim.s.phase === 'moving'; i++) {
      sim.step()
      record(sim.s)
    }
    index = data.index
  }
  return {
    clear,
    record,
    seek,
    junction,
    save,
    restore,
    get frames() {
      return frames
    },
    get index() {
      return index
    },
    get end() {
      return frames.length - 1
    },
    get max() {
      return (
        frames.length - (frames[frames.length - 1]?.phase === 'moving' ? 1 : 2)
      )
    },
  }
}
if (typeof module !== 'undefined') module.exports = makeRewind
