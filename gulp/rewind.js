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
