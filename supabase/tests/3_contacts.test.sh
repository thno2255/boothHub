# Organizer contact after confirmation (migration 020)
as_exhibitor "exhibitor sees the organizer's contact for confirmed bookings" "select string_agg(b.booking_reference||' '||c.phone||' '||c.email, ' | ' order by b.booking_reference) from my_booking_contacts() c join bookings b on b.id=c.booking_id;" "L-CONF 0551234567 owner@t.test | S-CONF 0551234567 owner@t.test"
as_exhibitor "pending requests don't reveal contacts" "select count(*) from my_booking_contacts() c join bookings b on b.id=c.booking_id where b.status<>'confirmed';" "0"
as_other "another exhibitor sees nothing" "select count(*) from my_booking_contacts();" "0"
as_visitor "visitors can't call it" "select count(*) from my_booking_contacts();" "permission denied"
as_exhibitor "exhibitors still can't read organizations" "select count(*) from organizations;" "0"
