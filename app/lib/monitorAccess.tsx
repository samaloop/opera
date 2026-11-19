import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from './supabase';

export const monitorAccessKey = 'opera.monitor.access-code';

export function getMonitorProgress(accessCode: string) {
  const client: SupabaseClient | null = getSupabaseClient();
  if (!client) throw new Error('Supabase configuration is missing.');
  return client.rpc(
    'get_internal_program_progress',
    { access_code: accessCode },
  );
}
