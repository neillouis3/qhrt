'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@heroui/react';
import { scoreBounds, type AssessmentOutcome, type AssessmentQuestion, type Workbook } from '@/lib/assessments';
import { practiceById, type PracticeId } from '@/lib/practices';
import { AdminEditorSkeleton } from '@/components/admin/AdminLoaders';
import { BuilderShell } from '../BuilderShell';
import { Toast } from '../shared/Toast';
import {
  emptyDraft,
  emptyQuestion,
  forgetWizardModule,
  isBlankQuestion,
  readWizardModule,
  uniqueKey,
  type AssessmentDraft,
} from './wizard';

interface AssessmentDraftContextValue {
  assessmentId: string;
  draft: AssessmentDraft;
  workbooks: Workbook[];
  loading: boolean;
  saving: boolean;
  errors: string[];
  set: (patch: Partial<AssessmentDraft>) => void;
  setDraft: (next: AssessmentDraft | ((prev: AssessmentDraft) => AssessmentDraft)) => void;
  updateQuestion: (index: number, next: AssessmentQuestion) => void;
  removeQuestion: (index: number) => void;
  moveQuestion: (index: number, direction: -1 | 1) => void;
  addQuestion: () => void;
  addPractice: (practiceId: PracticeId) => void;
  addOutcome: () => void;
  updateOutcome: (index: number, next: AssessmentOutcome) => void;
  removeOutcome: (index: number) => void;
  scoreHint: string;
  categories: string[];
  save: () => Promise<boolean>;
  saveDetails: () => Promise<boolean>;
  clearQuestionErrors: () => void;
  showToast: (message: string, type: 'success' | 'error') => void;
  hostModuleId: string;
}

const AssessmentDraftContext = createContext<AssessmentDraftContextValue | null>(null);

function storageKey(assessmentId: string) {
  return `qhrt-assessment-draft:${assessmentId}`;
}

function scoreHintFor(draft: AssessmentDraft): string {
  if (draft.scoring_method === 'top_category') return 'Score = the top category’s total';
  if (draft.scoring_method === 'sum') {
    const { min, max } = scoreBounds(draft.questions);
    return `Possible total: ${min}–${max}`;
  }
  const scores = draft.questions.flatMap((q) =>
    q.options.map((o) => o.score).filter((s): s is number => s !== null)
  );
  return scores.length ? `Average range: ${Math.min(...scores)}–${Math.max(...scores)}` : '';
}

export function AssessmentDraftProvider({
  assessmentId,
  children,
}: {
  assessmentId: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const isNew = assessmentId === 'new';
  const [draft, setDraft] = useState<AssessmentDraft>(emptyDraft(1));
  const [workbooks, setWorkbooks] = useState<Workbook[]>([]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [ready, setReady] = useState(false);
  const [hostModuleId, setHostModuleId] = useState(() => (assessmentId === 'new' ? readWizardModule() : ''));

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
  }, []);

  const clearQuestionErrors = useCallback(() => {
    setErrors((current) => {
      const next = current.filter((error) => !/^(Question|Practice|Info) \d+:/.test(error));
      return next.length === current.length ? current : next;
    });
  }, []);

  useEffect(() => {
    if (!isNew) {
      setHostModuleId('');
      return;
    }
    setHostModuleId(readWizardModule());
  }, [isNew, assessmentId]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [aRes, wRes] = await Promise.all([
          fetch('/api/admin/assessments'),
          fetch('/api/admin/workbooks'),
        ]);
        const [aJson, wJson] = await Promise.all([aRes.json(), wRes.json()]);
        if (cancelled) return;
        setWorkbooks(wJson.workbooks ?? []);
        const cached = sessionStorage.getItem(storageKey(assessmentId));
        if (cached) {
          setDraft(JSON.parse(cached) as AssessmentDraft);
        } else if (isNew) {
          setDraft(emptyDraft((aJson.assessments?.length ?? 0) + 1));
        } else {
          const found = (aJson.assessments as AssessmentDraft[] | undefined)?.find(
            (item) => item.id === assessmentId
          );
          if (!found) {
            showToast('Questionnaire not found', 'error');
            router.replace('/content?tab=assessment-builder');
            return;
          }
          setDraft(found);
        }
      } catch {
        if (!cancelled) showToast('Failed to load the questionnaire', 'error');
      } finally {
        if (!cancelled) {
          setLoading(false);
          setReady(true);
        }
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [assessmentId, isNew, router, showToast]);

  useEffect(() => {
    if (!ready) return;
    sessionStorage.setItem(storageKey(assessmentId), JSON.stringify(draft));
  }, [assessmentId, draft, ready]);

  const set = (patch: Partial<AssessmentDraft>) => setDraft((current) => ({ ...current, ...patch }));

  const updateQuestion = (index: number, next: AssessmentQuestion) => {
    setDraft((current) => {
      const prevKey = current.questions[index]!.key;
      const questions = current.questions.map((question, i) => {
        if (i === index) return next;
        if (prevKey !== next.key && question.showIf?.questionKey === prevKey) {
          return { ...question, showIf: { ...question.showIf, questionKey: next.key } };
        }
        return question;
      });
      return { ...current, questions };
    });
  };

  const removeQuestion = (index: number) => {
    setDraft((current) => {
      const removedKey = current.questions[index]!.key;
      const questions = current.questions
        .filter((_, i) => i !== index)
        .map((question) =>
          question.showIf?.questionKey === removedKey ? { ...question, showIf: null } : question
        );
      return { ...current, questions };
    });
  };

  const moveQuestion = (index: number, direction: -1 | 1) => {
    setDraft((current) => {
      const questions = [...current.questions];
      const target = index + direction;
      [questions[index], questions[target]] = [questions[target]!, questions[index]!];
      return { ...current, questions };
    });
  };

  const addQuestion = () => {
    setDraft((current) => ({
      ...current,
      questions: [
        ...current.questions,
        {
          ...emptyQuestion(
            uniqueKey(
              'q',
              current.questions.map((question) => question.key)
            )
          ),
        },
      ],
    }));
  };

  const addPractice = (practiceId: PracticeId) => {
    const practice = practiceById(practiceId);
    if (!practice) return;
    setDraft((current) => ({
      ...current,
      questions: [
        ...current.questions,
        {
          key: uniqueKey(
            'p',
            current.questions.map((question) => question.key)
          ),
          text: practice.title,
          type: 'practice',
          options: [],
          reverse: false,
          category: null,
          required: true,
          showIf: null,
          practiceId,
          heading: null,
          section: null,
          stopIf: null,
        },
      ],
    }));
  };

  const addOutcome = () => {
    setDraft((current) => ({
      ...current,
      outcomes: [
        ...current.outcomes,
        {
          key: uniqueKey(
            'outcome_',
            current.outcomes.map((outcome) => outcome.key)
          ),
          label: '',
          summary: '',
          match: current.scoring_method === 'top_category' ? 'top_category' : 'score_range',
          min: null,
          max: null,
          category: null,
          workbookIds: [],
          excludeIf: null,
        },
      ],
    }));
  };

  const updateOutcome = (index: number, next: AssessmentOutcome) =>
    setDraft((current) => ({
      ...current,
      outcomes: current.outcomes.map((outcome, i) => (i === index ? next : outcome)),
    }));

  const removeOutcome = (index: number) =>
    setDraft((current) => ({
      ...current,
      outcomes: current.outcomes.filter((_, i) => i !== index),
    }));

  const persist = async (source: AssessmentDraft = draft): Promise<{ id: string } | null> => {
    const res = await fetch('/api/admin/assessments', {
      method: source.id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(source),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrors(json.errors ?? [json.error ?? 'Save failed']);
      showToast('Fix the highlighted problems and save again', 'error');
      return null;
    }
    const saved = json.assessment as { id: string } | undefined;
    if (!saved?.id) {
      showToast('Save failed', 'error');
      return null;
    }
    sessionStorage.removeItem(storageKey(assessmentId));
    if (!source.id) {
      const moduleId = hostModuleId || readWizardModule();
      if (moduleId) {
        sessionStorage.setItem(`qhrt-assessment-module:${saved.id}`, moduleId);
        const lessonRes = await fetch('/api/admin/modules/lessons', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            moduleId,
            title: source.title,
            description: source.description ?? '',
            kind: 'assessment',
            assessmentId: saved.id,
            isActive: true,
            steps: [],
          }),
        });
        if (!lessonRes.ok) {
          showToast('Questionnaire saved, but it could not be added to the module.', 'error');
        }
      }
      forgetWizardModule();
    }
    return saved;
  };

  const save = async () => {
    setSaving(true);
    setErrors([]);
    try {
      const saved = await persist();
      if (!saved) return false;
      if (!draft.id) setDraft((current) => ({ ...current, id: saved.id }));
      showToast('Questionnaire saved', 'success');
      return true;
    } catch {
      showToast('Save failed', 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const saveDetails = async () => {
    setSaving(true);
    setErrors([]);
    const questions = draft.questions.filter((question) => !isBlankQuestion(question));
    const next = questions.length === draft.questions.length ? draft : { ...draft, questions };
    if (next !== draft) setDraft(next);
    try {
      const saved = await persist(next);
      if (!saved) return false;
      showToast(draft.id ? 'Questionnaire saved' : 'Questionnaire created', 'success');
      const moduleId = hostModuleId || readWizardModule();
      router.replace(
        moduleId
          ? `/content/assessments/${saved.id}?module=${encodeURIComponent(moduleId)}`
          : `/content/assessments/${saved.id}`
      );
      return true;
    } catch {
      showToast('Save failed', 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const categories = useMemo(
    () => [...new Set(draft.questions.map((question) => question.category).filter((c): c is string => !!c))],
    [draft.questions]
  );

  const value: AssessmentDraftContextValue = {
    assessmentId,
    draft,
    workbooks,
    loading,
    saving,
    errors,
    set,
    setDraft,
    updateQuestion,
    removeQuestion,
    moveQuestion,
    addQuestion,
    addPractice,
    addOutcome,
    updateOutcome,
    removeOutcome,
    scoreHint: scoreHintFor(draft),
    categories,
    save,
    saveDetails,
    clearQuestionErrors,
    showToast,
    hostModuleId,
  };

  return (
    <AssessmentDraftContext.Provider value={value}>
      {children}
      {toast ? (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      ) : null}
    </AssessmentDraftContext.Provider>
  );
}

export function useAssessmentDraft() {
  const context = useContext(AssessmentDraftContext);
  if (!context) throw new Error('useAssessmentDraft must be used inside AssessmentDraftProvider');
  return context;
}

export function AssessmentWizardFrame({
  children,
  onContinue,
}: {
  children: ReactNode;
  onContinue?: () => string | null;
}) {
  const { draft, loading, errors, saving, saveDetails, showToast } = useAssessmentDraft();
  const [stepError, setStepError] = useState<string | null>(null);
  const hasRealQuestion = draft.questions.some((question) => !isBlankQuestion(question));
  const visibleErrors = errors.filter(
    (error) => hasRealQuestion || !/^(Question|Practice|Info) \d+:/.test(error)
  );

  if (loading) {
    return (
      <BuilderShell title="Questionnaire">
        <AdminEditorSkeleton />
      </BuilderShell>
    );
  }

  return (
    <BuilderShell title={draft.id ? draft.title || 'Questionnaire' : 'New questionnaire'}>
      {visibleErrors.length > 0 ? (
        <ul className="list-disc space-y-1 rounded-xl border border-red-500/40 bg-red-500/5 p-4 pl-8 text-sm text-red-600">
          {visibleErrors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      ) : null}
      {stepError ? <p className="text-sm text-red-600">{stepError}</p> : null}
      {children}
      <div className="flex justify-end gap-2 pt-2">
        <Button
          size="sm"
          variant="primary"
          isPending={saving}
          isDisabled={saving}
          onPress={() => {
            const problem = onContinue?.() ?? null;
            setStepError(problem);
            if (problem) {
              showToast(problem, 'error');
              return;
            }
            void saveDetails();
          }}
        >
          {draft.id ? 'Done' : 'Continue'}
        </Button>
      </div>
    </BuilderShell>
  );
}
