/**
 * Saudi IBAN: SA + 22 digits, with a valid ISO 13616 check (mod 97 = 1).
 * The check catches a mistyped or swapped digit, which would otherwise send every transfer to the wrong account.
 */
export function isValidSaudiIban(value: string): boolean {
  const iban = value.replace(/\s/g, '').toUpperCase()
  if (!/^SA\d{22}$/.test(iban)) return false
  const moved = iban.slice(4) + iban.slice(0, 4)
  const digits = moved.replace(/[A-Z]/g, c => String(c.charCodeAt(0) - 55))
  let rest = 0
  for (const d of digits) rest = (rest * 10 + Number(d)) % 97
  return rest === 1
}
