import { missingRelation } from '@/lib/apiError';
import { supabaseServer } from '@/lib/supabaseClient';

/** Re-finishing the last chapter within this window counts as the same pass. */
const SAME_PASS_MS = 30 * 60 * 1000;

export async function recordModuleCompletion(userId: string, moduleId: string): Promise<void> {
  const latest = await supabaseServer
    .from('module_completions')
    .select('completed_at')
    .eq('user_id', userId)
    .eq('module_id', moduleId)
    .order('completed_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (latest.error) {
    if (missingRelation(latest.error)) return;
    throw latest.error;
  }
  const last = latest.data?.completed_at ? Date.parse(latest.data.completed_at as string) : 0;
  if (Date.now() - last < SAME_PASS_MS) return;

  const { error } = await supabaseServer.from('module_completions').insert({ user_id: userId, module_id: moduleId });
  if (error && !missingRelation(error)) throw error;
}

export async function listModuleCompletions(userId: string, moduleId: string): Promise<string[] | null> {
  const { data, error } = await supabaseServer
    .from('module_completions')
    .select('completed_at')
    .eq('user_id', userId)
    .eq('module_id', moduleId)
    .order('completed_at', { ascending: false });
  if (error) {
    if (missingRelation(error)) return null;
    throw error;
  }
  return (data ?? []).flatMap((row) => (typeof row.completed_at === 'string' ? [row.completed_at] : []));
}
