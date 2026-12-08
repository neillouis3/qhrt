import type { AssessmentOutcome, Workbook } from '@/lib/assessments';
import FieldSelect from '@/components/ui/FieldSelect';
import { Field, inputClass } from './fields';

function numberOrNull(value: string): number | null {
  return value === '' ? null : Number(value);
}

const MATCH_ITEMS = [
  { id: 'score_range', name: 'Score is in a range' },
  { id: 'top_category', name: 'A category scores highest' },
  { id: 'fallback', name: 'Nothing else matches' },
  { id: 'stop', name: 'Stop the check' },
];

export function OutcomeEditor({
  outcome,
  categories,
  choiceQuestions,
  workbooks,
  scoreHint,
  onChange,
}: {
  outcome: AssessmentOutcome;
  categories: string[];
  choiceQuestions: { key: string; text: string; options: { value: string; label: string }[] }[];
  workbooks: Workbook[];
  scoreHint: string;
  onChange: (o: AssessmentOutcome) => void;
}) {
  const set = (patch: Partial<AssessmentOutcome>) => onChange({ ...outcome, ...patch });
  const skipTarget = outcome.excludeIf
    ? choiceQuestions.find((question) => question.key === outcome.excludeIf!.questionKey)
    : undefined;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <Field label="Label" required>
          <input
            type="text"
            value={outcome.label}
            onChange={(e) => set({ label: e.target.value })}
            className={inputClass}
          />
        </Field>
        <Field label="Message">
          <textarea
            value={outcome.summary}
            onChange={(e) => set({ summary: e.target.value })}
            rows={4}
            className={`${inputClass} resize-none`}
          />
        </Field>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Workbooks</span>
          {workbooks.length === 0 ? (
            <p className="text-sm text-muted">No workbooks yet.</p>
          ) : (
            <div className="flex max-h-64 flex-col gap-1.5 overflow-y-auto">
              {workbooks.map((workbook) => (
                <label key={workbook.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={outcome.workbookIds.includes(workbook.id)}
                    onChange={(e) =>
                      set({
                        workbookIds: e.target.checked
                          ? [...outcome.workbookIds, workbook.id]
                          : outcome.workbookIds.filter((id) => id !== workbook.id),
                      })
                    }
                  />
                  <span className={workbook.is_active ? '' : 'text-muted line-through'}>{workbook.title}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <FieldSelect
          label="Show when"
          placeholder="Show when"
          selectedKey={outcome.match}
          onChange={(key) => set({ match: key as AssessmentOutcome['match'] })}
          items={MATCH_ITEMS}
        />
        {outcome.match === 'top_category' ? (
          <FieldSelect
            label="Category"
            placeholder="Category"
            selectedKey={outcome.category ?? ''}
            onChange={(key) => set({ category: key || null })}
            items={categories.map((category) => ({ id: category, name: category }))}
          />
        ) : null}
        {outcome.match !== 'fallback' && outcome.match !== 'stop' ? (
          <>
            <Field
              label={outcome.match === 'top_category' ? 'Min category score' : 'Min score'}
              hint={outcome.match === 'score_range' ? scoreHint : undefined}
            >
              <input
                type="number"
                step="any"
                value={outcome.min ?? ''}
                onChange={(e) => set({ min: numberOrNull(e.target.value) })}
                className={inputClass}
              />
            </Field>
            <Field label={outcome.match === 'top_category' ? 'Max category score' : 'Max score'}>
              <input
                type="number"
                step="any"
                value={outcome.max ?? ''}
                onChange={(e) => set({ max: numberOrNull(e.target.value) })}
                className={inputClass}
              />
            </Field>
          </>
        ) : null}
        <FieldSelect
          label="Skip when"
          placeholder="Never skip"
          selectedKey={outcome.excludeIf?.questionKey || 'never'}
          onChange={(key) =>
            set({ excludeIf: key === 'never' ? null : { questionKey: key, values: [] } })
          }
          items={[
            { id: 'never', name: 'Never skip' },
            ...choiceQuestions.map((question) => ({
              id: question.key,
              name: (question.text || question.key).slice(0, 60),
            })),
          ]}
        />
        {skipTarget ? (
          <div className="flex flex-wrap gap-3">
            {skipTarget.options.map((option) => (
              <label key={option.value} className="flex items-center gap-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={outcome.excludeIf!.values.includes(option.value)}
                  onChange={(e) => {
                    const values = e.target.checked
                      ? [...outcome.excludeIf!.values, option.value]
                      : outcome.excludeIf!.values.filter((value) => value !== option.value);
                    set({ excludeIf: { questionKey: skipTarget.key, values } });
                  }}
                />
                {option.label || option.value}
              </label>
            ))}
          </div>
        ) : null}
        <Field label="Key" required>
          <input
            type="text"
            value={outcome.key}
            onChange={(e) => set({ key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })}
            className={`${inputClass} font-mono`}
          />
        </Field>
      </div>
    </div>
  );
}
