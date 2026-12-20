# Organizer-managed exhibitions: complete profile before exhibitions, deposit receipt with the request,
# the organizer verifies receipts (migration 028)
ORG=10000000-0000-0000-0000-000000000001
EX1=20000000-0000-0000-0000-000000000001     # published, organizer-managed; R1 is an old request there (no deposit)
PM=20000000-0000-0000-0000-000000000002      # platform-managed
DRAFT=20000000-0000-0000-0000-000000000003
B9=33000000-0000-0000-0000-000000000009
NEWEX="insert into exhibitions(organization_id,title,category,city,venue,start_date,end_date,deposit_percent) values ('$ORG','New','c','الرياض','v',current_date+60,current_date+61"
# A free 1000 SAR booth in EX1, and the exhibitor's document and receipt in storage
setup() { echo "reset role; insert into booths(id,exhibition_id,booth_number,price) values ('$B9','$EX1','A9',1000); insert into storage.objects(bucket_id,name) values ('documents','$A/d.pdf'),('documents','$A/r.pdf'); set local role authenticated;"; }
book() { echo "select create_booth_booking('$B9', '$EX1', 'Co', 'Name', '0500000000', 'freelance', '$A/d.pdf', null, ${1:-'$A/r.pdf'}) \\g /dev/null"; }
# Books A9 as the exhibitor, then signs in as user $1 (the organizer by default)
booked() { echo "$(setup) select set_config('request.jwt.claims', '{\"sub\":\"$A\",\"email\":\"exhibitor@t.test\"}', true) \\g /dev/null
$(book) 
select set_config('request.jwt.claims', '{\"sub\":\"${1:-$C}\",\"email\":\"${2:-owner@t.test}\"}', true);"; }
B="(select id from bookings where booth_id='$B9')"
P="(select id from booking_payments where booking_id=(select id from bookings where booth_id='$B9') and status='submitted')"

# Profile and bank account
as_organizer "the test organization's profile is complete" "select organization_profile_complete('$ORG');" "t"
as_organizer "no exhibition before the bank account is added" "reset role; update organizations set iban=null where id='$ORG'; set local role authenticated; $NEWEX,30) returning 'DONE';" "PROFILE_INCOMPLETE"
as_organizer "nor before the phone number" "reset role; update organizations set phone=null where id='$ORG'; set local role authenticated; $NEWEX,30) returning 'DONE';" "PROFILE_INCOMPLETE"
as_organizer "a wrong IBAN is refused (check digits)" "update organizations set iban='SA0480000000608010167519' where id='$ORG';" "organizations_bank_check"
as_organizer "the organizer updates the bank account and it is logged" "update organizations set iban='SA0380000000608010167519', bank_name='Other Bank' where id='$ORG'; reset role; select details->>'iban_last4' from audit_logs where action='organization.bank_account' order by created_at desc limit 1;" "7519"
as_other "other users can't read the organization's IBAN" "select count(*) from organizations where id='$ORG';" "0"

# Deposit percentage
as_organizer "the organizer sets the deposit for a new exhibition" "$NEWEX,50) returning deposit_percent;" "50.00"
as_organizer "at least 10%" "$NEWEX,5) returning 'DONE';" "DEPOSIT_PERCENT"
as_organizer "the organizer changes the deposit of their exhibition" "update exhibitions set deposit_percent=40 where id='$EX1' returning deposit_percent;" "40.00"
as_organizer "but not the other payment terms" "update exhibitions set balance_due_days=1 where id='$EX1' returning 'DONE';" "PAYMENT_TERMS"

as_organizer "moving a draft to team management resets the deposit to the default" "$NEWEX,60) returning id \\gset
update exhibitions set booking_management='platform' where id=:'id' returning deposit_percent;" "30.00"

# What the exhibitor sees before booking
as_exhibitor "the exhibitor reads the organizer's account and deposit" "select exhibition_payment_details('$EX1')->>'iban' || ' ' || (exhibition_payment_details('$EX1')->>'deposit_percent');" "SA0380000000608010167519 30.00"
as_exhibitor "a team-managed exhibition points to the Booth Hub account" "select exhibition_payment_details('$PM')->>'managed_by';" "platform"
as_other "nothing for a draft exhibition" "select coalesce(exhibition_payment_details('$DRAFT')::text, 'none');" "none"
as_visitor "visitors can't call it" "select exhibition_payment_details('$EX1');" "permission denied"

# The request carries the deposit receipt
as_exhibitor "a request without the receipt is refused" "$(setup) $(book null)" "receipt not uploaded"
as_exhibitor "nor someone else's receipt" "$(setup) $(book "'$X/r.pdf'")" "receipt not uploaded"
as_exhibitor "without the organizer's bank account the request goes the old way (no deposit)" "$(setup) reset role; update organizations set iban=null where id='$ORG'; set local role authenticated; $(book null)
select status||'/'||payment_stage||'/'||(select count(*) from booking_payments p where p.booking_id=b.id) from bookings b where b.booth_id='$B9';" "pending/none/0"
as_exhibitor "the request waits for the organizer with a 30% deposit" "$(setup) $(book)
select b.status||'/'||b.payment_stage||'/'||b.deposit_amount||'/'||p.kind||':'||p.status from bookings b join booking_payments p on p.booking_id=b.id where b.booth_id='$B9';" "pending/awaiting_deposit/300.00/deposit:submitted"
as_exhibitor "a 100% deposit is the full amount" "$(setup) reset role; update exhibitions set deposit_percent=100 where id='$EX1'; set local role authenticated; $(book)
select p.kind||':'||p.amount from booking_payments p where p.booking_id=$B;" "full:1000.00"
as_exhibitor "the exhibitor is told the organizer reviews the receipt" "$(setup) $(book)
select message from notifications where user_id='$A' order by created_at desc limit 1;" "مع إيصال العربون (300 ريال)"
as_organizer "the organizer is told a deposit came with the request" "$(booked) select title from notifications where user_id='$C' order by created_at desc limit 1;" "طلب حجز جديد مع عربون"
as_organizer "the organizer opens the receipt" "$(booked) select count(*) from storage.objects where name='$A/r.pdf';" "1"
as_other "other users can't" "$(booked "$X" other@t.test) select count(*) from storage.objects where name='$A/r.pdf';" "0"

# The organizer decides
as_organizer "confirming directly is refused while the receipt is unchecked" "$(booked) update bookings set status='confirmed' where id=$B returning 'DONE';" "confirm after the deposit"
as_organizer "accepting the receipt confirms the booking" "$(booked) select organizer_review_booking_payment($P, true) \\g /dev/null
select status||'/'||payment_stage||'/'||amount_paid from bookings where id=$B;" "confirmed/deposit_paid/300.00"
as_organizer "the exhibitor is told what remains and when" "$(booked) select organizer_review_booking_payment($P, true) \\g /dev/null
reset role; select message from notifications where user_id='$A' and title='تأكّد حجزك';" "الباقي 700 ريال"
as_organizer "a rejected receipt needs a reason" "$(booked) select organizer_review_booking_payment($P, false, '');" "write the reason"
as_organizer "a rejected receipt keeps the request open for a new one" "$(booked) select organizer_review_booking_payment($P, false, 'المبلغ ناقص') \\g /dev/null
select b.status||'/'||b.payment_stage||'/'||(b.deposit_due_at > now() + interval '2 days') from bookings b where b.id=$B;" "pending/awaiting_deposit/true"
as_organizer "the exhibitor sends a new receipt and the organizer is told" "$(booked) select organizer_review_booking_payment($P, false, 'المبلغ ناقص') \\g /dev/null
select set_config('request.jwt.claims', '{\"sub\":\"$A\"}', true) \\g /dev/null
select submit_booking_payment($B, 'deposit', '$A/r.pdf') \\g /dev/null
reset role; select count(*) from notifications where user_id='$C' and title='وصل إيصال دفع';" "1"
as_organizer "accepting fails if the receipt changed since the organizer looked" "$(booked) select organizer_review_booking_payment($P, true, null, 999);" "receipt changed"
as_admin "the Booth Hub team doesn't review organizer receipts" "$(booked "$E" admin@t.test) select admin_review_booking_payment($P, true, null);" "not managed"
as_organizer "organizers can't open receipts of team-managed bookings" "reset role; insert into storage.objects(bucket_id,name) values ('documents','$A/team.pdf'); insert into booking_payments(booking_id,kind,amount,receipt_file) select id,'deposit',300,'$A/team.pdf' from bookings where booking_reference='R2'; set local role authenticated; select count(*) from storage.objects where name='$A/team.pdf';" "0"
as_other "only the organizer reviews it" "$(booked "$X" other@t.test) select organizer_review_booking_payment($P, true);" "not allowed"
as_organizer "the organizer can't review team-managed receipts" "reset role; insert into booking_payments(booking_id,kind,amount,receipt_file) select id,'deposit',300,'$A/r.pdf' from bookings where booking_reference='R2'; set local role authenticated; select organizer_review_booking_payment((select id from booking_payments where booking_id=(select id from bookings where booking_reference='R2')), true);" "not allowed"
as_organizer "rejecting the request tells the exhibitor the deposit comes back" "$(booked) update bookings set status='rejected' where id=$B \\g /dev/null
reset role; select message from notifications where user_id='$A' and title='لم يُقبل طلب الحجز';" "يرجّعه لك المنظم"
as_organizer "old requests without a deposit are confirmed as before" "update bookings set status='confirmed' where booking_reference='R1' returning status;" "confirmed"

# The rest of the amount
as_organizer "the balance receipt goes to the organizer, who completes the payment" "$(booked) select organizer_review_booking_payment($P, true) \\g /dev/null
select set_config('request.jwt.claims', '{\"sub\":\"$A\"}', true) \\g /dev/null
select submit_booking_payment($B, 'balance', '$A/r.pdf') \\g /dev/null
select set_config('request.jwt.claims', '{\"sub\":\"$C\",\"email\":\"owner@t.test\"}', true) \\g /dev/null
select organizer_review_booking_payment($P, true) \\g /dev/null
select status||'/'||payment_stage||'/'||amount_paid from bookings where id=$B;" "confirmed/paid_in_full/1000.00"

# Housekeeping
as_organizer "a request whose receipt was rejected and not replaced in time expires" "$(booked) select organizer_review_booking_payment($P, false, 'المبلغ ناقص') \\g /dev/null
reset role; select set_config('request.jwt.claims', '{}', true) \\g /dev/null
update bookings set deposit_due_at = now() - interval '1 hour' where id=$B; select run_booking_housekeeping() \\g /dev/null
select status||'/'||decision_note from bookings where id=$B;" "expired/لم يصل إيصال عربون صحيح في المهلة"
as_organizer "a request with an unchecked receipt is left for the organizer" "$(booked) reset role; select set_config('request.jwt.claims', '{}', true) \\g /dev/null
update bookings set deposit_due_at = now() - interval '1 hour' where id=$B; select run_booking_housekeeping() \\g /dev/null
select status from bookings where id=$B;" "pending"
