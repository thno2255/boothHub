/**
 * The visitor's IP address as Vercel reports it. Vercel sets x-real-ip and x-vercel-forwarded-for
 * itself, so a visitor can't forge them. Returns null for anything that doesn't look like an IP.
 */
export function clientIpFrom(h: { get(name: string): string | null }): string | null {
  const ip = (
    h.get('x-real-ip') ||
    h.get('x-vercel-forwarded-for')?.split(',')[0] ||
    h.get('x-forwarded-for')?.split(',').pop() ||
    ''
  ).trim()
  return /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : null
}
