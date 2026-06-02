import { supabaseAdmin } from './supabase'

export async function logAction(
  tableName: string,
  recordId: string,
  action: 'INSERT' | 'UPDATE' | 'DELETE',
  oldData: object | null,
  newData: object | null,
  userId: string
) {
  const db = supabaseAdmin()
  await db.from('event_logs').insert({
    table_name: tableName,
    record_id: recordId,
    action,
    old_data: oldData,
    new_data: newData,
    changed_by: userId,
  })
}
