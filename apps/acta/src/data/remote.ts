// The account's tasks in Supabase. Row level security limits reads to the
// signed-in user, and every write goes through acta_write_task.
import type { SupabaseClient } from '@supabase/supabase-js'
import type { SyncPort } from './sync'

/** PostgREST's default cap on rows per response; longer lists are read in pages. */
const PAGE = 1000

export function supabasePort(client: SupabaseClient): SyncPort {
  return {
    async read() {
      const rows: unknown[] = []
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await client
          .from('acta_tasks')
          .select('id, version, content, created_at')
          .order('created_at', { ascending: false })
          .order('id')
          .range(from, from + PAGE - 1)
        if (error) throw error
        rows.push(...data)
        if (data.length < PAGE) return rows
      }
    },
    async write(owner, { operationId, taskId, expectedVersion, content }) {
      const send = (sent: typeof content) => client.rpc('acta_write_task', {
        p_owner: owner,
        p_operation_id: operationId,
        p_task_id: taskId,
        p_expected_version: expectedVersion,
        p_content: sent,
      })
      let { data, error } = await send(content)
      // A database without completed.sql refuses the completion day, which would hold back every
      // later write: it goes up without it. The same answers a retry, after the file is run, of a
      // write that went up that way: its ID is bound to the content without the day.
      if (error?.code === '22023' && content?.completedOn) {
        const undated = { ...content }
        delete undated.completedOn
        ;({ data, error } = await send(undated))
      }
      if (error) throw error
      return data
    },
  }
}
