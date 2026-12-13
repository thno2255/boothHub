import { cookies } from 'next/headers'
import { LANG_COOKIE, type Lang } from '@/lib/i18n'

/** Language of the current request (dashboards, admin, server actions). Defaults to Arabic. */
export async function getLang(): Promise<Lang> {
  try {
    return (await cookies()).get(LANG_COOKIE)?.value === 'en' ? 'en' : 'ar'
  } catch {
    return 'ar'
  }
}
