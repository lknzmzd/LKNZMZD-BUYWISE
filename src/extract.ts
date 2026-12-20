import { cleanUrl, currencies, type Spec } from './model'
export type Capture = {
  name: string
  shop: string
  url: string
  currency: string
  price: string
  delivery: string
  returns: string
  terms: string
  warranty: string
  image: string
  specs: Spec[]
  notice: string
}

// This function is serialized into the user-selected tab. Keep it self-contained.
export function readProduct(): Capture {
  type Obj = Record<string, any>
  const list = (v: any): any[] => (Array.isArray(v) ? v : v == null ? [] : [v])
  const str = (v: any, n = 200) =>
    typeof v === 'string' || typeof v === 'number'
      ? String(v).replace(/\s+/g, ' ').trim().slice(0, n)
      : ''
  const type = (o: any, t: string) =>
    list(o?.['@type']).some((s) => typeof s === 'string' && s.split('/').pop() === t)
  const one = (v: any): Obj =>
    list(v).length === 1 && typeof list(v)[0] === 'object' ? list(v)[0] || {} : {}
  const get = (sel: string) => {
    const e = document.querySelector(sel)
    return str(e?.getAttribute('content') || e?.textContent)
  }
  const byId = new Map<string, Obj>(),
    products: Obj[] = []
  function visit(o: any, d = 0) {
    if (d > 6 || !o || typeof o !== 'object') return
    if (Array.isArray(o)) {
      o.slice(0, 150).forEach((v) => visit(v, d + 1))
      return
    }
    if (type(o, 'Product')) products.push(o)
    if (typeof o['@id'] === 'string' && Object.keys(o).length > 1) byId.set(o['@id'], o)
    for (const k of ['@graph', 'mainEntity', 'hasVariant']) visit(o[k], d + 1)
  }
  for (const s of Array.from(document.querySelectorAll('script[type="application/ld+json"]')).slice(
    0,
    30,
  )) {
    const json = s.textContent || ''
    if (json.length < 800000)
      try {
        visit(JSON.parse(json))
      } catch {
        /* Ignore unrelated malformed metadata. */
      }
  }
  const resolve = (v: any) => {
    const o = one(v)
    return byId.get(o['@id']) || o
  }
  const matched = products.filter((p) =>
    [p.url, p['@id']].some(
      (v) => typeof v === 'string' && v.split('#')[0] === location.href.split('#')[0],
    ),
  )
  const p: Obj = products.length === 1 ? products[0] : matched.length === 1 ? matched[0] : {}
  const offer = resolve(p.offers),
    pricing = resolve(offer.priceSpecification)
  const ambiguous =
    (!p.name && products.length > 1) || list(p.offers).length > 1 || type(offer, 'AggregateOffer')
  const prop = (s: string) => get('[itemprop="' + s + '"]')
  const heading = get(
    '#productTitle,h1[itemprop="name"],h1[data-testid="product-title"],[data-product-title]',
  )
  const visiblePrice = get(
    '#corePriceDisplay_desktop_feature_div .priceToPay .a-offscreen, #corePrice_feature_div .priceToPay .a-offscreen, [data-testid="product-price"], [data-product-price], #priceblock_ourprice, [itemprop="price"]',
  )
  const isProduct = !!(
    p.name ||
    (heading && visiblePrice) ||
    get('meta[property="product:price:amount"]') ||
    get('meta[property="og:type"]').toLowerCase().includes('product') ||
    document.querySelector('[itemtype$="/Product"]')
  )
  const name =
    str(p.name) ||
    (isProduct
      ? heading || get('meta[property="og:title"]') || get('h1') || prop('name') || str(document.title)
      : '')
  const shop = get('meta[property="og:site_name"]') || location.hostname.replace(/^www\./, '')
  const amount = (x: any) => {
    const s = str(x).replace(/\s/g, '')
    return /^\d{1,10}([.,]\d{1,4})?$/.test(s)
      ? s
          .replace(',', '.')
          .replace(/(\.\d*?)0+$/, '$1')
          .replace(/\.$/, '')
      : ''
  }
  // Visible prices are only a fallback. Reject ranges and currency guesses for ambiguous symbols.
  const textPrice = visiblePrice
    .replace(/[\s\u00a0\u202f]/g, '')
    .replace(/^(EUR|USD|GBP|CHF|AZN|TRY|PLN|[€$£₺₼])|(?:EUR|USD|GBP|CHF|AZN|TRY|PLN|[€$£₺₼])$/gi, '')
  const numeric = /^\d{1,3}(?:\.\d{3})+,\d{2}$/.test(textPrice)
    ? textPrice.replaceAll('.', '')
    : /^\d{1,3}(?:,\d{3})+\.\d{2}$/.test(textPrice)
      ? textPrice.replaceAll(',', '')
      : textPrice
  const symbol = visiblePrice.match(/[€£₺₼]/)?.[0]
  const visibleCurrency =
    new Map([
      ['€', 'EUR'],
      ['£', 'GBP'],
      ['₺', 'TRY'],
      ['₼', 'AZN'],
    ]).get(symbol || '') ||
    visiblePrice.match(/EUR|USD|GBP|CHF|AZN|TRY|PLN/i)?.[0] ||
    ''
  const price =
    !isProduct || ambiguous
      ? ''
      : amount(
          offer.price ??
            pricing.price ??
            (get('meta[property="product:price:amount"], meta[property="og:price:amount"]') ||
              amount(prop('price')) ||
              (/^[0-9]+[.,][0-9]{3}$/.test(numeric) ? '' : numeric)),
        )
  const currency = (
    str(offer.priceCurrency) ||
    str(pricing.priceCurrency) ||
    get('meta[property="product:price:currency"], meta[property="og:price:currency"]') ||
    prop('priceCurrency') ||
    visibleCurrency
  ).toUpperCase()
  const shipping = resolve(offer.shippingDetails ?? p.shippingDetails),
    rate = resolve(shipping.shippingRate)
  const delivery =
    !ambiguous &&
    currency &&
    str(rate.currency).toUpperCase() === currency &&
    !shipping.doesNotShip &&
    !shipping.eligibleTransactionVolume &&
    !rate.eligibleTransactionVolume
      ? amount(rate.value)
      : ''
  const policy = resolve(offer.hasMerchantReturnPolicy ?? p.hasMerchantReturnPolicy)
  const label = (v: any) => str(v).split('/').pop() || ''
  const category = label(policy.returnPolicyCategory),
    days = str(policy.merchantReturnDays)
  const returns =
    category === 'MerchantReturnNotPermitted'
      ? 'No returns'
      : category === 'MerchantReturnUnlimitedWindow'
        ? 'Unlimited'
        : /^\d+$/.test(days)
          ? days + ' days'
          : ''
  const terms = [label(policy.returnFees), label(policy.returnMethod)]
    .filter(Boolean)
    .map((s) => s.replace(/([a-z])([A-Z])/g, '$1 $2'))
    .join(' · ')
  const guarantee = resolve(offer.warranty ?? p.warranty)
  const duration = one(guarantee.durationOfWarranty)
  const unit =
    new Map([
      ['MON', 'months'],
      ['ANN', 'years'],
      ['DAY', 'days'],
      ['WEE', 'weeks'],
    ]).get(str(duration.unitCode)) || str(duration.unitText)
  const warranty =
    duration.value != null && unit
      ? str(str(duration.value) + ' ' + unit)
      : str(guarantee.name || guarantee.description || offer.warranty || p.warranty)
  const specs: Spec[] = [],
    seen = new Set<string>()
  function add(k: any, v: any, u?: any) {
    const l = str(k, 80),
      s = str(v, 270),
      key = l.toLowerCase()
    if (l && s && specs.length < 30 && !seen.has(key)) {
      seen.add(key)
      specs.push({ label: l, value: str(s + ' ' + str(u, 25), 300) })
    }
  }
  for (const x of list(p.additionalProperty).slice(0, 40)) add(x?.name, x?.value, x?.unitText)
  for (const k of [
    'brand',
    'model',
    'color',
    'size',
    'material',
    'weight',
    'width',
    'height',
    'depth',
    'sku',
  ]) {
    const v = p[k]
    add(
      k === 'sku' ? 'SKU' : k[0].toUpperCase() + k.slice(1),
      v?.name ?? v?.value ?? v,
      v?.unitText ?? v?.unitCode,
    )
  }
  if (isProduct)
    for (const tr of Array.from(
      document.querySelectorAll(
        'table[id*="spec" i] tr,table[class*="spec" i] tr,[id*="spec" i] table tr',
      ),
    ).slice(0, 30)) {
      const cells = tr.querySelectorAll('td,th')
      if (cells.length === 2) add(cells[0].textContent, cells[1].textContent)
    }
  // Draw only a product image already loaded and readable by the browser. No fetch.
  let image = ''
  if (isProduct)
    try {
      const img = list(p.image)[0],
        src =
          img?.url ||
          img?.contentUrl ||
          str(img, 2048) ||
          document.querySelector('meta[property="og:image"]')?.getAttribute('content')
      const wanted = src ? new URL(src, location.href).href : ''
      const el = Array.from(document.images).find(
        (e) =>
          e.complete &&
          e.naturalWidth > 60 &&
          (e.matches('[itemprop="image"]') || e.src === wanted || e.currentSrc === wanted),
      )
      if (el) {
        const canvas = document.createElement('canvas'),
          scale = 320 / Math.max(el.naturalWidth, el.naturalHeight)
        canvas.width = Math.max(1, Math.round(el.naturalWidth * scale))
        canvas.height = Math.max(1, Math.round(el.naturalHeight * scale))
        canvas.getContext('2d')!.drawImage(el, 0, 0, canvas.width, canvas.height)
        const photo = canvas.toDataURL('image/webp', 0.84)
        if (photo.length <= 150000) image = photo
      }
    } catch {
      /* Cross-origin photos are optional. */
    }
  const notice = !isProduct
    ? 'No clear product found. Enter the details manually.'
    : ambiguous
      ? 'Multiple offers found. Enter the price for your variant.'
      : 'Check the selected variant, price, shipping destination and shop terms before saving.'
  return {
    name,
    shop: str(shop, 100),
    url: location.href,
    currency,
    price,
    delivery,
    warranty,
    returns,
    terms,
    image,
    specs,
    notice,
  }
}
export async function activeProduct(): Promise<Capture> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id || !/^https?:\/\//i.test(tab.url || ''))
    throw Error('Open a product page to detect details, or enter them manually.')
  const [entry] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readProduct })
  const result = entry?.result
  if (!result) throw Error('Page unavailable')
  result.url = cleanUrl(result.url)
  if (!currencies.includes(result.currency)) {
    if (result.price)
      result.notice = 'The shop did not specify a recognized currency. Verify the amount and currency.'
    result.currency = ''
    result.delivery = ''
  }
  return result
}
