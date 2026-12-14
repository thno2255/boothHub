import { createClient } from '@/lib/supabase/server'

// Not a server action: lives outside 'use server' files so a browser can't call it with
// another account's id. Callers pass the signed-in user's own id and email.
export async function isUserExhibitionManager(
  userId: string,
  userEmail: string | undefined,
  exhibitionId: string
): Promise<boolean> {
  if (!userId || !exhibitionId) return false
  try {
    const supabase = await createClient()

    // 1. Fetch exhibition to get its organization_id
    const { data: exh } = await supabase
      .from('exhibitions')
      .select('id, organization_id')
      .eq('id', exhibitionId)
      .maybeSingle()

    if (!exh || !exh.organization_id) {
      return false
    }

    // 2. Check if user is an authorized organization member (owner / admin / member)
    const { data: member } = await supabase
      .from('organization_members')
      .select('id, role')
      .eq('organization_id', exh.organization_id)
      .eq('user_id', userId)
      .maybeSingle()

    if (member) {
      return true
    }

    // 3. Check if user email matches organization contact_email
    if (userEmail) {
      const { data: org } = await supabase
        .from('organizations')
        .select('id, contact_email')
        .eq('id', exh.organization_id)
        .maybeSingle()

      if (org?.contact_email && org.contact_email.trim().toLowerCase() === userEmail.trim().toLowerCase()) {
        return true
      }
    }

    return false
  } catch (err) {
    console.error('Error verifying exhibition manager permissions:', err)
    return false
  }
}
