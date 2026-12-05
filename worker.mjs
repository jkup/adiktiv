// Social crawlers read the initial HTML. Keep the playable challenge in both
// URL tags, without reflecting tracking parameters or the incoming Host.
function challenge(path, input) {
  const output = new URLSearchParams()
  function number(key, max, min = 0) {
    const value = input.get(key)
    if (/^\d+$/.test(value) && +value >= min && +value <= max)
      output.set(key, String(+value))
  }
  function daily(key) {
    const day = input.get(key)
    if (
      day === 'today' ||
      (/^\d{4}-\d{2}-\d{2}$/.test(day) &&
        Number.isFinite(Date.parse(day)) &&
        new Date(day).toISOString().startsWith(day))
    )
      output.set(key, day)
    return output.has(key)
  }

  switch (path) {
    case '/echo/':
      if (!daily('daily')) number('seed', 0xffffffff)
      number('beat', 999999999)
      break
    case '/orbit/':
      number('beat', 999999999, 1)
      break
    case '/bounce/':
      number('beat', 99999999, 1)
      if (output.has('beat')) number('seed', 0xffffffff)
      break
    case '/vault/':
      if (/^[gr][0-9a-z]{1,15}$/.test(input.get('run')))
        output.set('run', input.get('run'))
      else daily('run')
      if (output.has('run')) number('beat', 999999)
      break
    case '/gulp/classic':
      number('beat', 999999999, 1)
      break
    case '/gulp/':
      if (!daily('daily')) {
        number('dive', 2147483646, 1)
        if (output.has('dive')) number('lessons', 1, 1)
      }
      if (output.size) number('beat', Number.MAX_SAFE_INTEGER)
      break
    case '/fuse/':
      number('board', Number.MAX_SAFE_INTEGER, 1)
      if (output.has('board')) number('v', 1, 1)
      break
  }
  return output.toString()
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const query = url.search && challenge(url.pathname, url.searchParams)
    if (!query || !['GET', 'HEAD'].includes(request.method))
      return env.ASSETS.fetch(request)

    // Always read a complete template. Its static ETag and byte ranges
    // cannot validate a response containing a different player's target.
    url.search = ''
    const asset = await env.ASSETS.fetch(url.href, { method: request.method })
    if (
      asset.status !== 200 ||
      !asset.headers.get('content-type')?.startsWith('text/html')
    )
      return asset

    const headers = new Headers(asset.headers)
    for (const key of [
      'etag',
      'last-modified',
      'content-length',
      'content-encoding',
      'accept-ranges',
    ])
      headers.delete(key)
    headers.set('cache-control', 'private, no-store')
    if (request.method === 'HEAD') return new Response(null, { headers })

    const base = 'https://adiktiv.jonkuperman.com' + url.pathname
    const link = base + '?' + query.replaceAll('&', '&amp;')
    const html = (await asset.text())
      .replace(
        'rel="canonical" href="' + base + '"',
        'rel="canonical" href="' + link + '"',
      )
      .replace(
        'property="og:url" content="' + base + '"',
        'property="og:url" content="' + link + '"',
      )
    return new Response(html, { headers })
  },
}
