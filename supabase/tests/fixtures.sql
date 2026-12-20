-- Test data. Part 1 goes through the normal triggers (profiles are created for new users).
INSERT INTO auth.users VALUES
 ('00000000-0000-0000-0000-00000000000b','other@t.test','{"full_name":"Other","account_type":"exhibitor"}'),
 ('00000000-0000-0000-0000-00000000000a','exhibitor@t.test','{"full_name":"Ex","account_type":"exhibitor"}'),
 ('00000000-0000-0000-0000-00000000000c','owner@t.test','{"full_name":"Own","account_type":"organizer"}'),
 ('00000000-0000-0000-0000-0000000000ad','admin@t.test','{"full_name":"Adm","account_type":"exhibitor"}');
INSERT INTO platform_admins(user_id, role) VALUES ('00000000-0000-0000-0000-0000000000ad', 'owner');
INSERT INTO organizations(id,name,contact_email,approval_status) VALUES ('10000000-0000-0000-0000-000000000001','Org','owner@t.test','approved');
INSERT INTO organization_members(organization_id,user_id,role) VALUES ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000c','owner');
INSERT INTO exhibitions(id,organization_id,title,category,city,venue,start_date,end_date,status,review_status,booking_management) VALUES
 ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Org-managed','c','الرياض','v','2027-03-01','2027-03-03','published','approved','organizer'),
 ('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','Platform-managed','c','الرياض','v','2027-03-01','2027-03-03','published','approved','platform'),
 ('20000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','Draft','c','الرياض','v','2027-03-01','2027-03-03','draft','pending','organizer');
INSERT INTO booths(id,exhibition_id,booth_number,price) VALUES
 ('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','A1',1000),
 ('30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','B1',1000);
INSERT INTO bookings(booking_reference,booth_id,exhibition_id,exhibitor_id,contact_name,contact_phone,total_amount,status) VALUES
 ('R1','30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','n','05',1000,'pending'),
 ('R2','30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000a','n','05',1000,'pending');
INSERT INTO auth.users VALUES ('00000000-0000-0000-0000-0000000000ee','n@t.test','{"full_name":"N","account_type":"organizer"}');
UPDATE organizations SET phone = '0551234567' WHERE id = '10000000-0000-0000-0000-000000000001';
-- Its bank account: organizers need a complete profile before creating an exhibition (migration 028)
UPDATE organizations SET bank_name = 'Bank', bank_account_name = 'Org Co', iban = 'SA0380000000608010167519' WHERE id = '10000000-0000-0000-0000-000000000001';

-- Part 2: dates relative to today, inserted without triggers (some would be refused today).
SET session_replication_role = replica;
-- exhibitions relative to today: soon (3 days), later (30 days), today, ended yesterday
INSERT INTO exhibitions(id,organization_id,title,category,city,venue,start_date,end_date,status,review_status,booking_management) VALUES
 ('21000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Soon','c','الرياض','v',current_date+3,current_date+5,'published','approved','organizer'),
 ('21000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','Later','c','الرياض','v',current_date+30,current_date+32,'published','approved','organizer'),
 ('21000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','Today','c','الرياض','v',current_date,current_date+2,'published','approved','organizer'),
 ('21000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000001','Ended','c','الرياض','v',current_date-5,current_date-1,'published','approved','organizer'),
 ('21000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000001','Gone','c','الرياض','v',current_date+40,current_date+41,'cancelled','approved','organizer');
INSERT INTO booths(id,exhibition_id,booth_number,price) VALUES
 ('31000000-0000-0000-0000-000000000001','21000000-0000-0000-0000-000000000001','S1',1),
 ('31000000-0000-0000-0000-000000000002','21000000-0000-0000-0000-000000000002','L1',1),
 ('31000000-0000-0000-0000-000000000003','21000000-0000-0000-0000-000000000002','L2',1),
 ('31000000-0000-0000-0000-000000000004','21000000-0000-0000-0000-000000000003','T1',1),
 ('31000000-0000-0000-0000-000000000005','21000000-0000-0000-0000-000000000002','L3',1);
INSERT INTO bookings(booking_reference,booth_id,exhibition_id,exhibitor_id,contact_name,contact_phone,total_amount,status,created_at) VALUES
 ('S-CONF','31000000-0000-0000-0000-000000000001','21000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','n','05',1,'confirmed',now()-interval '10 days'),
 ('L-CONF','31000000-0000-0000-0000-000000000002','21000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000a','n','05',1,'confirmed',now()-interval '10 days'),
 ('L-OLD','31000000-0000-0000-0000-000000000003','21000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000a','n','05',1,'pending',now()-interval '4 days'),
 ('L-NEW','31000000-0000-0000-0000-000000000005','21000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000a','n','05',1,'pending',now()-interval '1 day'),
 ('T-PEND','31000000-0000-0000-0000-000000000004','21000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-00000000000a','n','05',1,'pending',now()-interval '1 hour');
DELETE FROM notifications;
SET session_replication_role = origin;
