import { supabaseServer } from '@/lib/supabaseClient';
import { missingColumn } from '@/lib/apiError';
import { speechFromSlide, type ModuleLesson } from '@/lib/modules';

export const PODCAST_MIGRATION = 'supabase/047_module_podcast.sql';

/** Module ids with podcast support. Missing means 047 has not run yet. */
export async function loadPodcastModuleIds(): Promise<Set<string> | { missing: true }> {
  const { data, error } = await supabaseServer
    .from('learning_modules')
    .select('id')
    .eq('podcast_enabled', true);
  if (error) {
    if (missingColumn(error)) return { missing: true };
    throw error;
  }
  return new Set((data ?? []).map((row) => String(row.id)));
}

export async function setModulePodcast(id: string, enabled: boolean): Promise<{ missing: true } | { ok: true }> {
  const { error } = await supabaseServer
    .from('learning_modules')
    .update({ podcast_enabled: enabled })
    .eq('id', id);
  if (error) {
    if (missingColumn(error)) return { missing: true };
    throw error;
  }
  return { ok: true };
}

/** Spoken parts of a chapter, one per slide or step. Questionnaires have none. */
export function listenSegments(lesson: ModuleLesson): string[] {
  if (lesson.kind === 'assessment') return [];
  return lesson.steps.map((step) => speechFromSlide(step)).filter((text) => text.trim().length > 0);
}
