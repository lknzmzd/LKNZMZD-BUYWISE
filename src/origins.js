// Accept the production hostname, the Pages project, or this named Worker in a single account namespace.
export function isBuyWiseSite(url) {
  try {
    const u = new URL(url)
    return (
      u.protocol === 'https:' &&
      !u.port &&
      !u.username &&
      !u.password &&
      (u.hostname === 'buywise.lknzmzd.com' ||
        u.hostname === 'lknzmzd-buywise.pages.dev' ||
        /^lknzmzd-buywise\.[a-z0-9-]+\.workers\.dev$/.test(u.hostname))
    )
  } catch {
    return false
  }
}
