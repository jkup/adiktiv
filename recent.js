// Only remember the game and its playable options, never referral parameters.
// Read again on exit because some games switch modes without a navigation.
;(() => {
  const key = 'arcade.recent'
  const options = [
    'daily',
    'run',
    'beat',
    'seed',
    'dive',
    'lessons',
    'board',
    'v',
  ]
  const root = new URL('.', document.currentScript.src)
  let previous
  function remember(leaving) {
    const url = new URL(location.href)
    const path = url.pathname
      .slice(root.pathname.length)
      .replace(/index\.html$/, '')
      .replace(/^gulp\/classic$/, 'gulp/classic.html')
    const query = new URLSearchParams()
    for (const name of options) {
      const value = url.searchParams.get(name)
      if (value && /^[a-zA-Z0-9_-]{1,64}$/.test(value)) query.set(name, value)
    }
    const next = path + (query.size ? '?' + query : '')
    try {
      if (leaving && localStorage.getItem(key) !== previous) return
      localStorage.setItem(key, next)
      previous = next
    } catch {
      // Private browsing may disable storage.
    }
  }
  window.addEventListener('pageshow', () => remember(false))
  window.addEventListener('pagehide', () => remember(true))
  document.addEventListener('visibilitychange', () => remember(document.hidden))
})()
