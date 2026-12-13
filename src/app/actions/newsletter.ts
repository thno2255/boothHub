'use server'

import { createClient } from '@/lib/supabase/server'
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

  if (!cleanEmail || !emailRegex.test(cleanEmail)) {
    return {
      success: false,
      message: L('يرجى إدخال بريد إلكتروني صحيح', 'Enter a valid email address')
    }
  }

  try {
    const supabase = await createClient()
    
    // Check if table exists and insert subscriber
    const { error } = await supabase
      .from('newsletter_subscribers')
      .insert({ email: cleanEmail, status: 'active' })

    if (error) {
      // 23505 is PostgreSQL unique constraint violation
      if (error.code === '23505' || error.message.includes('unique') || error.message.includes('already exists')) {
        return {
          success: false,
          message: L('هذا البريد مسجل بالفعل في النشرة البريدية', 'This email is already subscribed to the newsletter')
        }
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
