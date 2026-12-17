'use server'

import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/server'
import { clientIpFrom } from '@/lib/client-ip'
import { allowAction } from '@/lib/rate-limit'
import { getLang } from '@/lib/lang-server'
import { tr } from '@/lib/i18n'

export type NewsletterResult = {
  success: boolean
  message: string
}

export async function subscribeNewsletter(email: string): Promise<NewsletterResult> {
  const lang = await getLang()
  const L = (ar: string, en: string) => tr(lang, ar, en)
  const cleanEmail = email?.trim()?.toLowerCase()
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  if (!cleanEmail || cleanEmail.length > 254 || !emailRegex.test(cleanEmail)) {
    return {
      success: false,
      message: L('يرجى إدخال بريد إلكتروني صحيح', 'Enter a valid email address')
    }
  }

  // 5 sign-ups per visitor every 10 minutes: enough for a person, slows down a bot filling the list
  const ip = clientIpFrom(await headers()) || 'unknown'
  if (!allowAction(`newsletter:${ip}`, 5, 10 * 60 * 1000)) {
    return { success: false, message: L('محاولات كثيرة. حاول بعد دقائق.', 'Too many attempts. Please try again in a few minutes.') }
  }

  const supabase = createAdminClient()
  if (!supabase) {
    return { success: false, message: L('تعذّر تسجيل اشتراكك الآن. حاول بعد قليل.', "We couldn't subscribe you right now. Please try again shortly.") }
  }

  try {
    // Visitors can't write to this table themselves (migration 027): the server adds the email
    const { error } = await supabase
      .from('newsletter_subscribers')
      .insert({ email: cleanEmail, status: 'active' })

    if (error) {
      // Already subscribed: answer the same as a new sign-up, so the form can't be used to check
      // which emails are on the list
      if (error.code === '23505') {
        return { success: true, message: L('تم تسجيل اشتراكك بنجاح! شكراً لانضمامك إلى بوث هب.', "You're subscribed! Thanks for joining Booth Hub.") }
      }
      console.error('Newsletter subscription error:', error.message)
      return { success: false, message: L('تعذّر تسجيل اشتراكك الآن. حاول بعد قليل.', "We couldn't subscribe you right now. Please try again shortly.") }
    }

    return {
      success: true,
      message: L('تم تسجيل اشتراكك بنجاح! شكراً لانضمامك إلى بوث هب.', "You're subscribed! Thanks for joining Booth Hub.")
    }
  } catch (err) {
    console.error('Unexpected newsletter error:', err)
    return { success: false, message: L('تعذّر تسجيل اشتراكك الآن. حاول بعد قليل.', "We couldn't subscribe you right now. Please try again shortly.") }
  }
}
