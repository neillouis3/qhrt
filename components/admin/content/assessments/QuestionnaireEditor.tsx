'use client';

import { useRouter } from 'next/navigation';
import { HugeiconsIcon } from '@hugeicons/react';
import { PencilEdit02Icon } from '@hugeicons/core-free-icons';
import { AdminEditorSkeleton } from '@/components/admin/AdminLoaders';
import { BuilderShell } from '../BuilderShell';
import { primaryButtonClass } from './fields';
import { useAssessmentDraft } from './AssessmentDraftProvider';
import { QuestionList } from './steps/QuestionsStep';
import { ResultsFields } from './steps/ResultsStep';

export function QuestionnaireEditor() {
  const router = useRouter();
  const { assessmentId, draft, loading, saving, errors, save } = useAssessmentDraft();

  if (loading) {
    return (
      <BuilderShell title="Questionnaire">
        <AdminEditorSkeleton />
      </BuilderShell>
    );
  }

  return (
    <BuilderShell
      title={draft.title || 'Questionnaire'}
      detail={
        <span className="inline-flex items-center gap-2 text-sm text-muted">
          <span className={`size-1.5 rounded-full ${draft.is_active ? 'bg-foreground' : 'bg-foreground/25'}`} />
          {draft.is_active ? 'Published' : 'Draft'}
        </span>
      }
      actions={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            className={primaryButtonClass}
            disabled={saving}
            onClick={() => void save()}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button
            type="button"
            aria-label="Edit questionnaire"
            className="grid size-9 place-items-center rounded-full bg-primary text-white transition-opacity hover:opacity-90"
            onClick={() => router.push(`/content/assessments/${draft.id ?? assessmentId}/details`)}
          >
            <HugeiconsIcon icon={PencilEdit02Icon} size={16} strokeWidth={1.75} />
          </button>
        </div>
      }
    >
      {errors.length > 0 ? (
        <ul className="list-disc space-y-1 rounded-xl border border-red-500/40 bg-red-500/5 p-4 pl-8 text-sm text-red-600">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-col gap-10">
        <QuestionList />
        <ResultsFields />
      </div>
    </BuilderShell>
  );
}
