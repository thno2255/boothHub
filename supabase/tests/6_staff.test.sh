# Booth Hub team: titles and permissions (migration 024)
ORG=10000000-0000-0000-0000-000000000001
PM=20000000-0000-0000-0000-000000000002
R2="(select id from bookings where booking_reference='R2')"
# Makes X (the "other" exhibitor) a staff member for one check
staff() { local perms="${2:-}"; [ -z "$perms" ] && perms='{}'; echo "reset role; insert into platform_admins(user_id, role, permissions) values ('$X', '$1', '$perms'); set local role authenticated;"; }

# Reading
as_other "a staff member reads every booking" "$(staff support '{messages}') select count(*) > 2 from bookings;" "t"
as_other "a staff member reads every user" "$(staff support '{messages}') select count(*) >= 5 from profiles;" "t"
as_other "a staff member sees the team" "$(staff support '{messages}') select count(*) from platform_admins;" "2"
as_exhibitor "an exhibitor doesn't see the team" "select count(*) from platform_admins;" "0"
as_other "access says the title and permissions" "$(staff bookings '{bookings,payments}') select my_admin_access()->>'role' || ' ' || (my_admin_access()->'permissions')::text;" 'bookings ["bookings", "payments"]'
as_admin "the owner has every permission" "select jsonb_array_length(my_admin_access()->'permissions');" "6"

# Acting needs the permission
as_other "support can't approve an organization" "$(staff support '{messages}') select admin_set_organization_status('$ORG', 'suspended', 'x');" "not allowed"
as_other "a reviewer can suspend an organization" "$(staff reviewer '{organizations,exhibitions}') select admin_set_organization_status('$ORG', 'suspended', 'x') \\g /dev/null
select approval_status from organizations where id='$ORG';" "suspended"
as_other "a reviewer can't accept a booking" "$(staff reviewer '{organizations,exhibitions}') select admin_accept_managed_booking($R2);" "not allowed"
as_other "bookings staff accept a request" "$(staff bookings '{bookings,payments}') select admin_accept_managed_booking($R2) \\g /dev/null
select payment_stage from bookings where booking_reference='R2';" "awaiting_deposit"
as_other "bookings staff can't suspend users" "$(staff bookings '{bookings,payments}') select admin_set_user_suspended('$A', true, 'x');" "not allowed"
as_other "support can't reject a managed booking directly" "$(staff support '{messages}') with u as (update bookings set status='rejected' where booking_reference='R2' returning 1) select count(*) from u;" "0"
as_other "bookings staff reject a managed booking directly" "$(staff bookings '{bookings}') update bookings set status='rejected' where booking_reference='R2' returning 'CHANGED';" "CHANGED"
as_other "support can't change payment terms" "$(staff support '{messages}') select admin_set_payment_terms('$PM', 50, 3, 7);" "not allowed"
as_other "support can't delete an exhibition" "$(staff support '{messages}') select cancel_exhibition('$PM');" "ليس لديك صلاحية"
as_admin "the owner still does everything" "select admin_set_payment_terms('$PM', 50, 3, 7) \\g /dev/null
select deposit_percent from exhibitions where id='$PM';" "50.00"

# Managing the team
as_other "only the owner adds staff" "$(staff manager) select admin_add_staff('$A', 'support', null);" "not allowed"
as_admin "the owner adds staff with the title's permissions" "select admin_add_staff('$A', 'bookings', null) \\g /dev/null
select role || ' ' || permissions::text from platform_admins where user_id='$A';" "bookings {bookings,payments}"
as_admin "a manager gets everything except the team" "select admin_add_staff('$A', 'manager', null) \\g /dev/null
select cardinality(permissions) from platform_admins where user_id='$A';" "6"
as_admin "the owner can change one person's permissions" "select admin_add_staff('$A', 'support', array['messages','users']) \\g /dev/null
select permissions::text from platform_admins where user_id='$A';" "{messages,users}"
as_admin "unknown permissions are refused" "select admin_add_staff('$A', 'support', array['everything']);" "platform_admins_permissions_check"
as_admin "unknown titles are refused" "select admin_add_staff('$A', 'boss', null);" "platform_admins_role_check"
as_admin "the new staff member is told" "select admin_add_staff('$A', 'support', null) \\g /dev/null
reset role; select title from notifications where user_id='$A' order by created_at desc limit 1;" "انضممت إلى فريق بوث هب"
as_admin "adding is in the audit log" "select admin_add_staff('$A', 'support', null) \\g /dev/null
select action from audit_logs order by created_at desc limit 1;" "team.added"
as_admin "someone already on the team isn't added twice" "$(staff support) select admin_add_staff('$X', 'support', null);" "already on the team"
as_admin "the owner changes a title" "$(staff support) select admin_update_staff('$X', 'reviewer', null) \\g /dev/null
select role from platform_admins where user_id='$X';" "reviewer"
as_admin "the owner can't change their own access" "select admin_update_staff('$E', 'support', null);" "cannot change your own access"
as_admin "the owner can't remove themselves" "select admin_remove_staff('$E');" "cannot remove yourself"
as_admin "the owner removes a staff member" "$(staff support) select admin_remove_staff('$X') \\g /dev/null
select count(*) from platform_admins where user_id='$X';" "0"
as_other "a staff member can't change their own row directly" "$(staff support '{messages}') update platform_admins set role='owner' where user_id='$X' returning 'CHANGED';" "permission denied"
as_other "a removed staff member can't act" "$(staff reviewer '{organizations}') reset role; delete from platform_admins where user_id='$X'; set local role authenticated; select admin_set_organization_status('$ORG', 'suspended', 'x');" "not allowed"
as_system "a second owner keeps the platform owned when one is demoted" "insert into platform_admins(user_id, role) values ('$X', 'owner'); set local role authenticated; select set_config('request.jwt.claims', '{\"sub\":\"$E\"}', true) \\g /dev/null
select admin_update_staff('$X', 'support', null) \\g /dev/null
select count(*) from platform_admins where role='owner';" "1"
