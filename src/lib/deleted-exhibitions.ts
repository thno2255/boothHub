// Old test and demo exhibitions, cancelled in the database by migration 018.
// Kept as a filter so they never show again, even if one is restored by mistake.
const INITIAL_DELETED_IDS = [
  '7acf3dde-268b-4a0e-91e8-37b7f1b7b2dd', // "ت"
  '7344b7b5-38b1-42fc-94cc-b4c0045df35e', // "o"
  '7a5fa51b-4797-4565-a3ab-dc97f4ff9756', // "h"
  '14ea5a76-abbb-4014-a516-a604cbba0daa', // "معرض التمور"
  // The 6 fake and development test exhibitions:
  'a7569820-9fc0-4bcd-bb0a-ad37f6d39f37', // معرض التقنية السعودي 2026
  'bde40e86-72c3-47f3-b90f-ed4510e4298b', // معرض الكتاب الدولي
  'e06ecf0a-421d-431a-9fb7-72e2405ff77d', // قمة العقار والابتكار المعماري
  'd1823810-9069-43fa-bef8-485c95863d98', // معرض القهوة والشوكولاتة الدولي
  '6581a3d2-28c4-49f4-8661-b143d8b21dcd', // معرض "i"
  '2401aaf6-817b-4b8f-89e6-ff211fdd091c', // معرض "ghg"
  // Legacy hardcoded fallback IDs:
  '11111111-1111-1111-1111-111111111111',
  '22222222-2222-2222-2222-222222222222',
  '33333333-3333-3333-3333-333333333333',
  '44444444-4444-4444-4444-444444444444',
  'db07f0eb-c002-4ac9-8785-85d4b0df5246', // deleted by an organizer during testing
]

const DELETED_SET = new Set<string>(INITIAL_DELETED_IDS)

export async function getDeletedExhibitionIds(): Promise<Set<string>> {
  return new Set(DELETED_SET)
}

export async function isExhibitionDeleted(id: string): Promise<boolean> {
  return Boolean(id) && DELETED_SET.has(id)
}
