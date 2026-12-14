# Booking lifecycle (migration 019)
LATER=21000000-0000-0000-0000-000000000002
as_exhibitor "exhibitor can't run housekeeping" "select public.run_booking_housekeeping();" "permission denied"
as_system "housekeeping expires old and started requests, closes ended exhibitions" "select public.run_booking_housekeeping();" '"expired_bookings": 2'
as_system "expired requests: older than 3 days, and the one whose exhibition started" "select public.run_booking_housekeeping(); select string_agg(booking_reference||'='||status, ' ' order by booking_reference) from bookings where booking_reference like '%-%';" "L-CONF=confirmed L-NEW=pending L-OLD=expired S-CONF=confirmed T-PEND=expired"
as_system "ended exhibition becomes completed" "select public.run_booking_housekeeping(); select status from exhibitions where title='Ended';" "completed"
as_system "exhibitor is told the request expired" "select public.run_booking_housekeeping(); select count(*) from notifications where user_id='$A' and title='انتهى طلب الحجز';" "2"
as_system "a second run changes nothing" "select public.run_booking_housekeeping(); select public.run_booking_housekeeping();" '"expired_bookings": 0'
as_exhibitor "exhibitor can't cancel a confirmed booking 3 days before" "update bookings set status='cancelled' where booking_reference='S-CONF' returning status;" "CANCEL_CUTOFF"
as_exhibitor "exhibitor cancels a confirmed booking 30 days before" "update bookings set status='cancelled' where booking_reference='L-CONF' returning status;" "cancelled"
as_organizer "organizer cancels a confirmed booking with a reason" "update bookings set status='cancelled', decision_note='تغيّر توزيع القاعة' where booking_reference='S-CONF'; reset role; select message from notifications where user_id='$A' and title='أُلغي الحجز';" "تغيّر توزيع القاعة"
as_exhibitor "exhibitor can't mark a request expired" "update bookings set status='expired' where booking_reference='L-NEW' returning status;" "ERROR"
as_organizer "venue change notifies the exhibitor" "update exhibitions set venue='قاعة جديدة' where id='$LATER'; reset role; select title from notifications where user_id='$A';" "تغيّرت تفاصيل المعرض"
as_admin "hiding an exhibition notifies the exhibitor" "select admin_set_exhibition_hidden('$LATER', true, 'مراجعة'); select title from notifications where user_id='$A';" "أُخفي المعرض مؤقتاً"
as_admin "suspending the organizer notifies the exhibitor" "select admin_set_organization_status('10000000-0000-0000-0000-000000000001','suspended','x'); select string_agg(title, '|') from notifications where user_id='$A';" "أُوقفت الجهة المنظمة"
as_organizer "a cancelled exhibition can't be published again" "update exhibitions set status='published' where title='Gone' returning 'DONE';" "ERROR"
as_organizer "an ended exhibition can't be published again" "reset role; select public.run_booking_housekeeping() \\g /dev/null
set local role authenticated; update exhibitions set status='published' where title='Ended' returning 'DONE';" "ERROR"
as_organizer "start date can't move into the past" "update exhibitions set start_date=current_date-1 where title='Draft' returning 'DONE';" "ERROR"
as_organizer "an ongoing exhibition can still be edited" "update exhibitions set description='x' where title='Today' returning 'OK';" "OK"
