const nf = new Map<number, Intl.NumberFormat>()

function formatter(digits: number): Intl.NumberFormat {
  let f = nf.get(digits)
  if (!f) {
    f = new Intl.NumberFormat('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits })
    nf.set(digits, f)
  }
  return f
}

/** 29.38 -> "29,4" with Indonesian decimal comma. */
export function num(value: number, digits = 1): string {
  // avoid "-0,0"
  const v = Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value
  return formatter(digits).format(v)
}

export function signed(value: number, digits = 1): string {
  const s = num(value, digits)
  if (s === num(0, digits)) return s
  return value > 0 ? `+${s}` : s.replace('-', '−')
}

export function pValue(p: number): string {
  if (p < 0.001) return 'p < 0,001'
  return `p = ${num(p, 3)}`
}
