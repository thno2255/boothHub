# Platform-managed bookings: deposit, balance, receipts (migration 023) and booked exhibitions (022)
PM=20000000-0000-0000-0000-000000000002      # platform-managed exhibition (R2 is pending there)
LATER=21000000-0000-0000-0000-000000000002
R2="(select id from bookings where booking_reference='R2')"
R1="(select id from bookings where booking_reference='R1')"
# Puts R2 in a payment stage as the system, then switches back to the signed-in user
stage() { echo "reset role; update bookings set payment_stage='$1', deposit_amount=300, amount_paid=${2:-0}, status='${3:-pending}' where booking_reference='R2'; set local role authenticated;"; }
upload() { echo "reset role; insert into storage.objects(bucket_id,name) values ('documents','$1'); set local role authenticated;"; }
receipt() { echo "reset role; insert into booking_payments(booking_id,kind,amount,receipt_file) select id,'$1',$2,'$A/r.pdf' from bookings where booking_reference='R2'; set local role authenticated;"; }

# Payment terms
as_organizer "organizer can't change the deposit percentage" "update exhibitions set deposit_percent=50 where id='$PM' returning 'DONE';" "PAYMENT_TERMS"
as_organizer "organizer can't call the payment-terms function" "select admin_set_payment_terms('$PM', 50, 3, 7);" "not allowed"
as_admin "admin sets the payment terms" "select admin_set_payment_terms('$PM', 40, 2, 10); select deposit_percent||'/'||deposit_due_days||'/'||balance_due_days from exhibitions where id='$PM';" "40.00/2/10"
as_admin "deposit percentage stays between 1 and 100" "select admin_set_payment_terms('$PM', 150, 3, 7);" "ERROR"
as_organizer "a new team-managed exhibition gets the default terms whatever the organizer sends" "insert into exhibitions(organization_id,title,category,city,venue,start_date,end_date,booking_management,deposit_percent) values ('10000000-0000-0000-0000-000000000001','New','c','الرياض','v',current_date+60,current_date+61,'platform',1) returning deposit_percent;" "30"

# Bank account
as_exhibitor "exhibitor can't set the bank account" "select admin_set_bank_account('Bank','Booth Hub','SA0380000000608010167519');" "not allowed"
as_admin "IBAN must be a Saudi IBAN" "select admin_set_bank_account('Bank','Booth Hub','DE89370400440532013000');" "ERROR"
as_admin "admin sets the bank account (spaces in the IBAN are removed)" "select admin_set_bank_account('Bank','Booth Hub','sa03 8000 0000 6080 1016 7519'); select iban from platform_bank_account;" "SA0380000000608010167519"
as_exhibitor "signed-in users can read the bank account" "reset role; insert into platform_bank_account(bank_name,account_name,iban) values ('Bank','Booth Hub','SA0380000000608010167519'); set local role authenticated; select account_name from platform_bank_account;" "Booth Hub"
as_visitor "visitors can't read the bank account" "select account_name from platform_bank_account;" "permission denied"

# Accepting a request
as_exhibitor "exhibitor can't accept a request" "select admin_accept_managed_booking($R2);" "not allowed"
as_admin "admin can't accept a request of an organizer-managed exhibition" "select admin_accept_managed_booking($R1);" "not managed"
as_admin "accepting asks for a 30% deposit and keeps the request pending" "select admin_accept_managed_booking($R2) \\g /dev/null
select status||'/'||payment_stage||'/'||deposit_amount from bookings where booking_reference='R2';" "pending/awaiting_deposit/300.00"
as_admin "the exhibitor is told to transfer the deposit" "select admin_accept_managed_booking($R2) \\g /dev/null
reset role; select title from notifications where user_id='$A';" "قُبل طلبك: حوّل العربون"
as_admin "a request can't be accepted twice" "select admin_accept_managed_booking($R2) \\g /dev/null
select admin_accept_managed_booking($R2);" "already handled"
as_exhibitor "exhibitor can't change the payment stage directly" "update bookings set payment_stage='paid_in_full' where booking_reference='R2';" "permission denied"
as_system "an accepted request waiting for its deposit doesn't expire after 3 days" "update bookings set payment_stage='awaiting_deposit', created_at=now()-interval '5 days' where booking_reference='R2'; select public.run_booking_housekeeping() \\g /dev/null
select status from bookings where booking_reference='R2';" "pending"

# Receipts
as_exhibitor "a receipt must be uploaded first" "$(stage awaiting_deposit) select submit_booking_payment($R2, 'deposit', '$A/missing.pdf');" "receipt not uploaded"
as_exhibitor "a receipt must be in the exhibitor's own folder" "$(stage awaiting_deposit) $(upload "$X/r.pdf") select submit_booking_payment($R2, 'deposit', '$X/r.pdf');" "receipt not uploaded"
as_other "another exhibitor can't send a receipt for this booking" "$(stage awaiting_deposit) $(upload "$X/r.pdf") select submit_booking_payment($R2, 'deposit', '$X/r.pdf');" "not allowed"
as_exhibitor "no deposit receipt before the request is accepted" "$(upload "$A/r.pdf") select submit_booking_payment($R2, 'deposit', '$A/r.pdf');" "no deposit is due"
as_exhibitor "exhibitor sends the deposit receipt" "$(stage awaiting_deposit) $(upload "$A/r.pdf") select submit_booking_payment($R2, 'deposit', '$A/r.pdf') \\g /dev/null
select kind||'/'||status||'/'||amount from booking_payments;" "deposit/submitted/300"
as_exhibitor "a second receipt replaces the one waiting for review" "$(stage awaiting_deposit) $(upload "$A/r.pdf") $(upload "$A/r2.pdf") select submit_booking_payment($R2, 'deposit', '$A/r.pdf') \\g /dev/null
select submit_booking_payment($R2, 'deposit', '$A/r2.pdf') \\g /dev/null
select count(*)||'/'||max(receipt_file) from booking_payments;" "1/$A/r2.pdf"
as_exhibitor "admins are told a receipt arrived" "$(stage awaiting_deposit) $(upload "$A/r.pdf") select submit_booking_payment($R2, 'deposit', '$A/r.pdf') \\g /dev/null
reset role; select title from notifications where user_id='$E';" "وصل إيصال دفع"

# Reviewing receipts
as_exhibitor "exhibitor can't approve a receipt" "$(stage awaiting_deposit) $(receipt deposit 300) select admin_review_booking_payment(id, true, null) from booking_payments;" "not allowed"
as_admin "approving the deposit confirms the booking" "$(stage awaiting_deposit) $(receipt deposit 300) select admin_review_booking_payment(id, true, null) from booking_payments \\g /dev/null
select status||'/'||payment_stage||'/'||amount_paid from bookings where booking_reference='R2';" "confirmed/deposit_paid/300"
as_admin "the exhibitor is told the booking is confirmed" "$(stage awaiting_deposit) $(receipt deposit 300) select admin_review_booking_payment(id, true, null) from booking_payments \\g /dev/null
reset role; select title from notifications where user_id='$A';" "تأكّد حجزك"
as_admin "rejecting a receipt needs a reason" "$(stage awaiting_deposit) $(receipt deposit 300) select admin_review_booking_payment(id, false, '') from booking_payments;" "write the reason"
as_admin "a rejected receipt tells the exhibitor why and keeps the request" "$(stage awaiting_deposit) $(receipt deposit 300) select admin_review_booking_payment(id, false, 'المبلغ ناقص') from booking_payments \\g /dev/null
reset role; select (select status||'/'||payment_stage from bookings where booking_reference='R2')||' '||message from notifications where user_id='$A' and title='لم يُقبل إيصال الدفع';" "pending/awaiting_deposit"
as_admin "a receipt can't be reviewed twice" "$(stage awaiting_deposit) $(receipt deposit 300) select admin_review_booking_payment(id, true, null) from booking_payments \\g /dev/null
select admin_review_booking_payment(id, true, null) from booking_payments;" "already reviewed"
as_exhibitor "after the deposit the exhibitor sends the balance receipt for the rest" "$(stage deposit_paid 300 confirmed) $(upload "$A/b.pdf") select submit_booking_payment($R2, 'balance', '$A/b.pdf') \\g /dev/null
select amount from booking_payments where kind='balance';" "700"
as_admin "approving the balance completes the payment" "$(stage deposit_paid 300 confirmed) $(receipt balance 700) select admin_review_booking_payment(id, true, null) from booking_payments \\g /dev/null
select status||'/'||payment_stage||'/'||amount_paid from bookings where booking_reference='R2';" "confirmed/paid_in_full/1000"
as_admin "a 100% deposit completes the payment at once" "reset role; update exhibitions set deposit_percent=100 where id='$PM'; set local role authenticated; select admin_accept_managed_booking($R2) \\g /dev/null
select admin_record_booking_payment($R2, 'deposit', 'تحويل') \\g /dev/null
select status||'/'||payment_stage from bookings where booking_reference='R2';" "confirmed/paid_in_full"
as_admin "admin records a deposit received outside the site" "$(stage awaiting_deposit) select admin_record_booking_payment($R2, 'deposit', 'وصل بالواتساب'); select status from bookings where booking_reference='R2';" "confirmed"
as_admin "nothing to record before the request is accepted" "select admin_record_booking_payment($R2, 'deposit', null);" "nothing of this kind is due"

# Who sees payments
as_organizer "organizer sees payments of own exhibition" "$(stage awaiting_deposit) $(receipt deposit 300) select count(*) from booking_payments;" "1"
as_other "another exhibitor sees no payments" "$(stage awaiting_deposit) $(receipt deposit 300) select count(*) from booking_payments;" "0"
as_exhibitor "exhibitor can't add a payment directly" "insert into booking_payments(booking_id,kind,amount) select id,'deposit',1 from bookings where booking_reference='R2';" "permission denied"

# Reminders
as_system "deposit reminder a day before, once" "update bookings set payment_stage='awaiting_deposit', deposit_amount=300, deposit_due_at=now()+interval '12 hours' where booking_reference='R2'; select public.run_booking_housekeeping() \\g /dev/null
select public.run_booking_housekeeping() \\g /dev/null
select count(*) from notifications where user_id='$A' and title='تذكير: موعد العربون';" "1"
as_system "no deposit reminder when a receipt is waiting" "update bookings set payment_stage='awaiting_deposit', deposit_amount=300, deposit_due_at=now()+interval '12 hours' where booking_reference='R2'; insert into booking_payments(booking_id,kind,amount) select id,'deposit',300 from bookings where booking_reference='R2'; select public.run_booking_housekeeping()->>'deposit_reminders';" "0"
as_system "balance reminder 3 days before the due date" "update bookings set payment_stage='deposit_paid', status='confirmed', amount_paid=300, balance_due_date=current_date+2 where booking_reference='R2'; select public.run_booking_housekeeping() \\g /dev/null
select message from notifications where user_id='$A' and title='تذكير: باقي مبلغ الحجز';" "700"

# Exhibitions the exhibitor booked in stay readable through 022
as_exhibitor "an ended exhibition is hidden from the exhibitor's table reads" "reset role; set local session_replication_role = replica; update exhibitions set status='completed' where id='$LATER'; set local session_replication_role = origin; set local role authenticated; select count(*) from exhibitions where id='$LATER';" "0"
as_exhibitor "but the exhibitor still gets its title and dates" "reset role; set local session_replication_role = replica; update exhibitions set status='completed' where id='$LATER'; set local session_replication_role = origin; set local role authenticated; select title||'/'||status from my_booking_exhibitions() where exhibition_id='$LATER';" "Later/completed"
as_other "another user gets nothing for exhibitions they didn't book" "select count(*) from my_booking_exhibitions();" "0"
as_visitor "visitors can't call it" "select count(*) from my_booking_exhibitions();" "permission denied"

# Team-only decisions, pay in full, no confirmation before payment (migration 025)
as_admin "no confirming a managed booking that's waiting for its deposit" "$(stage awaiting_deposit) update bookings set status='confirmed' where booking_reference='R2';" "confirm after the deposit"
as_system "not even a background job confirms it without payment" "update bookings set status='confirmed' where booking_reference='R2';" "confirm after the deposit"
as_organizer "organizer still confirms own-managed bookings directly" "update bookings set status='confirmed' where booking_reference='R1' returning status;" "confirmed"
as_admin "the deposit request offers paying in full and says when the booth is handed over" "select admin_accept_managed_booking($R2) \\g /dev/null
reset role; select message from notifications where user_id='$A' and title='قُبل طلبك: حوّل العربون';" "أو ادفع المبلغ كاملاً 1000 ريال"
as_exhibitor "exhibitor can send a full-payment receipt instead of the deposit" "$(stage awaiting_deposit) $(upload "$A/f.pdf") select submit_booking_payment($R2, 'full', '$A/f.pdf') \\g /dev/null
select kind||'/'||amount from booking_payments;" "full/1000"
as_exhibitor "a full-payment receipt replaces a deposit receipt waiting for review" "$(stage awaiting_deposit) $(upload "$A/r.pdf") $(upload "$A/f.pdf") select submit_booking_payment($R2, 'deposit', '$A/r.pdf') \\g /dev/null
select submit_booking_payment($R2, 'full', '$A/f.pdf') \\g /dev/null
select count(*)||'/'||max(kind) from booking_payments;" "1/full"
as_exhibitor "no full-payment receipt before the request is accepted" "$(upload "$A/f.pdf") select submit_booking_payment($R2, 'full', '$A/f.pdf');" "no deposit is due"
as_admin "approving a full payment confirms and completes the booking" "$(stage awaiting_deposit) $(receipt full 1000) select admin_review_booking_payment(id, true, null) from booking_payments \\g /dev/null
select status||'/'||payment_stage||'/'||amount_paid from bookings where booking_reference='R2';" "confirmed/paid_in_full/1000"
as_admin "after a full payment the exhibitor is told it's all paid" "$(stage awaiting_deposit) $(receipt full 1000) select admin_review_booking_payment(id, true, null) from booking_payments \\g /dev/null
reset role; select message from notifications where user_id='$A' and title='تأكّد حجزك';" "استلمنا كامل المبلغ"
as_admin "after the deposit the exhibitor is told the booth comes after full payment" "reset role; update bookings set balance_due_date=current_date+20 where booking_reference='R2'; set local role authenticated; $(stage awaiting_deposit) $(receipt deposit 300) select admin_review_booking_payment(id, true, null) from booking_payments \\g /dev/null
reset role; select message from notifications where user_id='$A' and title='تأكّد حجزك';" "لن يتم تسليمك البوث إلا بعد دفع المبلغ كاملاً: الباقي 700 ريال"
as_admin "a deposit receipt can't be approved once the deposit stage is over" "$(stage awaiting_deposit) $(receipt deposit 300) reset role; update bookings set payment_stage='deposit_paid', status='confirmed', amount_paid=300 where booking_reference='R2'; set local role authenticated; select admin_review_booking_payment(id, true, null) from booking_payments;" "nothing of this kind is due"
as_admin "admin records a full payment received outside the site" "$(stage awaiting_deposit) select admin_record_booking_payment($R2, 'full', 'تحويل') \\g /dev/null
select status||'/'||payment_stage||'/'||amount_paid from bookings where booking_reference='R2';" "confirmed/paid_in_full/1000"
as_exhibitor "a managed request tells the exhibitor the team reviews their documents" "$(upload "$A/d.pdf") reset role; delete from bookings where booking_reference='R2'; set local role authenticated; select create_booth_booking(booth_id, '$PM', 'Co', 'Name', '0500000000', 'freelance', '$A/d.pdf') from (select id as booth_id from booths where exhibition_id='$PM' limit 1) s \\g /dev/null
reset role; select message from notifications where user_id='$A' order by created_at desc limit 1;" "يراجع فريق بوث هب وثائقك"
as_exhibitor "a managed request reaches the team" "$(upload "$A/d.pdf") reset role; delete from bookings where booking_reference='R2'; set local role authenticated; select create_booth_booking(booth_id, '$PM', 'Co', 'Name', '0500000000', 'freelance', '$A/d.pdf') from (select id as booth_id from booths where exhibition_id='$PM' limit 1) s \\g /dev/null
reset role; select message from notifications where user_id='$E' and title='طلب حجز جديد';" "راجع وثائق العارض"

# Housekeeping after the pay-in-full option (migration 026)
as_system "no deposit reminder when a full-amount receipt is waiting" "update bookings set payment_stage='awaiting_deposit', deposit_amount=300, deposit_due_at=now()+interval '12 hours' where booking_reference='R2'; insert into booking_payments(booking_id,kind,amount) select id,'full',1000 from bookings where booking_reference='R2'; select public.run_booking_housekeeping()->>'deposit_reminders';" "0"
as_system "a request with a receipt awaiting review doesn't expire when the exhibition starts" "update bookings set payment_stage='awaiting_deposit', deposit_amount=300 where booking_reference='R2'; insert into booking_payments(booking_id,kind,amount) select id,'deposit',300 from bookings where booking_reference='R2'; set local session_replication_role = replica; update exhibitions set start_date=public.today_riyadh() where id=(select exhibition_id from bookings where booking_reference='R2'); set local session_replication_role = origin; select public.run_booking_housekeeping() \\g /dev/null
select status from bookings where booking_reference='R2';" "pending"
as_system "without a receipt it still expires when the exhibition starts" "update bookings set payment_stage='awaiting_deposit', deposit_amount=300 where booking_reference='R2'; set local session_replication_role = replica; update exhibitions set start_date=public.today_riyadh() where id=(select exhibition_id from bookings where booking_reference='R2'); set local session_replication_role = origin; select public.run_booking_housekeeping() \\g /dev/null
select status from bookings where booking_reference='R2';" "expired"
