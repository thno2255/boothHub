# Booths readable by exhibition status, newsletter sign-ups only from the server (migration 027)
EX1=20000000-0000-0000-0000-000000000001     # published; exhibitor A has R1 on booth A1
DRAFT=20000000-0000-0000-0000-000000000003   # draft, no booths in the fixtures
draft_booth() { echo "reset role; insert into booths(id,exhibition_id,booth_number,price) values ('32000000-0000-0000-0000-000000000001','$DRAFT','D1',777); set local role $1;"; }
cancel_ex1() { echo "reset role; set local session_replication_role = replica; update exhibitions set status='cancelled' where id='$EX1'; set local session_replication_role = origin; set local role authenticated;"; }

as_visitor "visitors read booths of a published exhibition" "select string_agg(booth_number, ',') from booths where exhibition_id='$EX1';" "A1"
as_visitor "visitors can't read booths of a draft exhibition" "$(draft_booth anon) select count(*) from booths where exhibition_id='$DRAFT';" "0"
as_other "nor can other signed-in users" "$(draft_booth authenticated) select count(*) from booths where exhibition_id='$DRAFT';" "0"
as_organizer "the organizer reads booths of their own draft" "$(draft_booth authenticated) select booth_number||':'||price from booths where exhibition_id='$DRAFT';" "D1:777"
as_admin "the platform team reads them" "$(draft_booth authenticated) select booth_number from booths where exhibition_id='$DRAFT';" "D1"
as_exhibitor "an exhibitor still sees booths where they booked after the exhibition is cancelled" "$(cancel_ex1) select string_agg(booth_number, ',') from booths where exhibition_id='$EX1';" "A1"
as_other "another user doesn't" "$(cancel_ex1) select count(*) from booths where exhibition_id='$EX1';" "0"
as_exhibitor "the booking list still shows the booth number" "$(cancel_ex1) select bk.booking_reference||':'||b.booth_number from bookings bk join booths b on b.id = bk.booth_id where bk.booking_reference='R1';" "R1:A1"
as_organizer "the organizer still edits booths of their draft" "$(draft_booth authenticated) update booths set price=900 where id='32000000-0000-0000-0000-000000000001' returning price;" "900"

as_visitor "visitors can't add to the newsletter directly" "insert into newsletter_subscribers(email) values ('a@b.co');" "permission denied"
as_other "nor can signed-in users" "insert into newsletter_subscribers(email) values ('a@b.co');" "permission denied"
as_system "the server still adds subscribers" "set local role service_role; insert into newsletter_subscribers(email) values ('a@b.co') returning email;" "a@b.co"
as_system "an overlong email is refused" "set local role service_role; insert into newsletter_subscribers(email) values (repeat('a', 250) || '@b.co');" "newsletter_email_length"
as_other "subscriber emails stay hidden from users" "reset role; insert into newsletter_subscribers(email) values ('a@b.co'); set local role authenticated; select count(*) from newsletter_subscribers;" "0"
as_admin "the platform team reads them" "reset role; insert into newsletter_subscribers(email) values ('a@b.co'); set local role authenticated; select count(*) from newsletter_subscribers;" "1"
