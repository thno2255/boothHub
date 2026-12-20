import { createClient } from '@/lib/supabase/server';
import { getOrganizerExhibitions } from '@/app/actions/exhibitions';
import { getOrganizerBookings, getOrganizerBooths } from '@/app/actions/bookings';
import OrganizerDashboardClient from '@/components/organizer/OrganizerDashboardClient';
import { redirect } from 'next/navigation';
import { profileFromRow } from '@/lib/organization-profile';

export default async function OrganizerDashboard({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?next=/dashboard/organizer');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (profile?.account_type !== 'organizer' && user.user_metadata?.account_type !== 'organizer') {
    redirect('/dashboard/exhibitor');
  }

  // Strict Organizer Isolation: Fetch ONLY exhibitions, bookings and booths owned by this user
  const [exhibitions, bookings, booths, { data: membership }, { data: notifications }] = await Promise.all([
    getOrganizerExhibitions(),
    getOrganizerBookings(),
    getOrganizerBooths(),
    supabase
      .from('organization_members')
      .select('organizations(name, phone, bank_name, bank_account_name, iban, approval_status, review_note)')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle(),
    supabase
      .from('notifications')
      .select('id, title, message, type, is_read, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30),
  ]);
  type Org = { name: string; phone: string | null; bank_name: string | null; bank_account_name: string | null; iban: string | null; approval_status: string; review_note: string | null };
  const embedded = (membership as { organizations?: Org | Org[] | null } | null)?.organizations;
  const org = (Array.isArray(embedded) ? embedded[0] : embedded) ?? null;
  const organizationReview = org ? { name: org.name, approval_status: org.approval_status, review_note: org.review_note } : null;
  // Phone and bank account: required before the first exhibition (migration 028)
  const organizationProfile = profileFromRow(org);

  return (
    <OrganizerDashboardClient
      initialExhibitions={exhibitions}
      initialBookings={bookings}
      initialBooths={booths}
      profile={profile}
      organizationReview={organizationReview}
      organizationProfile={organizationProfile}
      notifications={notifications || []}
      initialTab={tab}
    />
  );
}
