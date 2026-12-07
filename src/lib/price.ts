/** Google's price levels, cheapest first. */
const LEVELS: Record<string, number> = {
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
}

// Country (ISO 3166 region code) → currency (ISO 4217), for the countries people are likely to eat in.
const EURO = 'AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK AD MC SM VA ME XK'
const OTHERS =
  'US:USD CA:CAD MX:MXN GB:GBP IM:GBP JE:GBP GG:GBP CH:CHF LI:CHF NO:NOK SE:SEK DK:DKK IS:ISK PL:PLN CZ:CZK HU:HUF ' +
  'RO:RON RS:RSD BA:BAM MK:MKD AL:ALL MD:MDL UA:UAH TR:TRY GE:GEL AM:AMD AZ:AZN IL:ILS AE:AED SA:SAR QA:QAR ' +
  'KW:KWD BH:BHD OM:OMR JO:JOD LB:LBP EG:EGP MA:MAD TN:TND ZA:ZAR KE:KES NG:NGN GH:GHS TZ:TZS IN:INR PK:PKR ' +
  'LK:LKR NP:NPR BD:BDT TH:THB VN:VND MY:MYR SG:SGD ID:IDR PH:PHP KH:KHR LA:LAK CN:CNY HK:HKD MO:MOP TW:TWD ' +
  'KR:KRW JP:JPY AU:AUD NZ:NZD FJ:FJD BR:BRL AR:ARS CL:CLP CO:COP PE:PEN UY:UYU PY:PYG BO:BOB EC:USD PA:USD ' +
  'SV:USD PR:USD CR:CRC GT:GTQ HN:HNL NI:NIO DO:DOP JM:JMD TT:TTD BS:BSD BB:BBD CU:CUP'

const CURRENCY = new Map<string, string>([
  ...EURO.split(' ').map((c) => [c, 'EUR'] as [string, string]),
  ...OTHERS.split(' ').map((p) => p.split(':') as [string, string]),
])

export function currencyFor(regionCode: string | undefined): string | undefined {
  return regionCode ? CURRENCY.get(regionCode.toUpperCase()) : undefined
}

/** The currency's short symbol, e.g. "€", "$", "£", "¥", "CHF". */
function symbolFor(currency: string): string {
  try {
    const parts = new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).formatToParts(0)
    return parts.find((p) => p.type === 'currency')?.value ?? currency
  } catch {
    return currency
  }
}

/**
 * Price level in the place's own currency: "€€" in Italy, "$$" in the US, "¥¥" in Japan.
 * Symbols longer than one character are written once with the level, e.g. "CHF 2/4".
 * Unknown countries fall back to "$", as Google Maps does.
 */
export function priceLabel(level: string | undefined, regionCode: string | undefined): string | null {
  const n = level ? LEVELS[level] : undefined
  if (!n) return null
  const currency = currencyFor(regionCode)
  const symbol = currency ? symbolFor(currency) : '$'
  return [...symbol].length === 1 ? symbol.repeat(n) : `${symbol} ${n}/4`
}
