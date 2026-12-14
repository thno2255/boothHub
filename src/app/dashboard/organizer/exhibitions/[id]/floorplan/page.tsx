import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import OrganizerBoothManager from '@/components/hall/OrganizerBoothManager';
import { getExhibitionFloorplanData } from '@/app/actions/floorplan';
import { isUserExhibitionManager } from '@/lib/exhibition-access';
import { ArrowRight } from 'lucide-react';

export default async function OrganizerFloorplanPage({
  params
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=/dashboard/organizer/exhibitions/${id}/floorplan`);
  }

  // The data loader may use the service key, so check ownership here
  if (!(await isUserExhibitionManager(user.id, user.email, id))) {
    notFound();
  }

  const data = await getExhibitionFloorplanData(id);

  if (!data || !data.exhibition) {
    notFound();
  }

  return (
    <OrganizerBoothManager
      exhibition={data.exhibition}
      hall={data.hall}
      layout={data.layout}
      background={data.background}
      booths={data.booths}
      bookedBoothIds={data.bookedBoothIds}
      bookingStatusMap={data.bookingStatusMap}
      initialHasFloorplan={data.hasFloorplan !== false}
    />
  );
}
