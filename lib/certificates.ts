import { randomInt } from 'crypto';
import { missingRelation } from '@/lib/apiError';
import { supabaseServer } from '@/lib/supabaseClient';

const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function keyChunk() {
  return Array.from({ length: 4 }, () => KEY_ALPHABET[randomInt(KEY_ALPHABET.length)]).join('');
}

function newCertificateKey() {
  return `LDI-${keyChunk()}-${keyChunk()}`;
}

export function moduleEarnedAt(lessons: Array<{ completedAt: string | null }>): string | null {
  if (lessons.length === 0 || lessons.some((lesson) => !lesson.completedAt)) return null;
  return (
    lessons
      .map((lesson) => lesson.completedAt)
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? null
  );
}

async function readCertificateKey(userId: string, moduleId: string) {
  return supabaseServer
    .from('module_certificates')
    .select('certificate_key')
    .eq('user_id', userId)
    .eq('module_id', moduleId)
    .maybeSingle();
}

/** Returns the stored certificate key, creating it once. Members cannot write this row. */
export async function issueCertificateKey(
  userId: string,
  moduleId: string,
  earnedAt: string
): Promise<{ key: string } | { missing: true }> {
  const existing = await readCertificateKey(userId, moduleId);
  if (existing.error) {
    if (missingRelation(existing.error)) return { missing: true };
    throw new Error(existing.error.message);
  }
  if (typeof existing.data?.certificate_key === 'string') return { key: existing.data.certificate_key };

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const inserted = await supabaseServer
      .from('module_certificates')
      .insert({
        user_id: userId,
        module_id: moduleId,
        certificate_key: newCertificateKey(),
        earned_at: earnedAt,
      })
      .select('certificate_key')
      .maybeSingle();

    if (!inserted.error && typeof inserted.data?.certificate_key === 'string') {
      return { key: inserted.data.certificate_key };
    }
    if (inserted.error && missingRelation(inserted.error)) return { missing: true };
    if (inserted.error?.code !== '23505') {
      throw new Error(inserted.error?.message ?? 'Could not store the certificate key.');
    }

    const again = await readCertificateKey(userId, moduleId);
    if (again.error) {
      if (missingRelation(again.error)) return { missing: true };
      throw new Error(again.error.message);
    }
    if (typeof again.data?.certificate_key === 'string') return { key: again.data.certificate_key };
  }

  throw new Error('Could not store the certificate key.');
}
