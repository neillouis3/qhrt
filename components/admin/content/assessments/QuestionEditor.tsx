import type { AnswerOption, AssessmentQuestion } from '@/lib/assessments';
import { PRACTICE_CATALOG, isPracticeId, practiceById } from '@/lib/practices';
import FieldSelect from '@/components/ui/FieldSelect';
import { Field, inputClass, smallButtonClass } from './fields';

const SCALE_PRESETS: { id: string; label: string; options: AnswerOption[] }[] = [
  {
    id: 'frequency-5',
    label: 'Never → Very often (0–4)',
    options: ['Never', 'Almost never', 'Sometimes', 'Fairly often', 'Very often'].map((label, i) => ({
      value: String(i),
      label,
      score: i,
    })),
  },
  {
    id: 'agree-5',
    label: 'Strongly disagree → Strongly agree (1–5)',
    options: ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'].map((label, i) => ({
      value: String(i + 1),
      label,
      score: i + 1,
    })),
  },
  {
    id: 'frequency-3',
    label: 'Rarely → Frequently (0–2)',
    options: ['Rarely / never', 'Sometimes', 'Frequently'].map((label, i) => ({
      value: String(i),
      label,
      score: i,
    })),
  },
  {
    id: 'yes-no',
    label: 'Yes / No (1 / 0)',
    options: [
      { value: 'yes', label: 'Yes', score: 1 },
      { value: 'no', label: 'No', score: 0 },
    ],
  },
];

function nextOptionValue(options: AnswerOption[]): string {
  let n = options.length + 1;
  while (options.some((o) => o.value === `option_${n}`)) n += 1;
  return `option_${n}`;
}

export function QuestionEditor({
  question,
  earlierChoiceQuestions,
  outcomes,
  onChange,
}: {
  question: AssessmentQuestion;
  earlierChoiceQuestions: AssessmentQuestion[];
  outcomes: { key: string; label: string }[];
  onChange: (q: AssessmentQuestion) => void;
}) {
  const set = (patch: Partial<AssessmentQuestion>) => onChange({ ...question, ...patch });

  const setOption = (i: number, patch: Partial<AnswerOption>) =>
    set({ options: question.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) });

  const conditionTarget = question.showIf
    ? earlierChoiceQuestions.find((q) => q.key === question.showIf!.questionKey)
    : undefined;

  return (
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          {question.type === 'practice' ? (
            <>
              <FieldSelect
                label="Practice"
                placeholder="Practice"
                selectedKey={question.practiceId ?? ''}
                onChange={(key) => {
                  const practiceId = isPracticeId(key) ? key : null;
                  const catalog = practiceById(practiceId);
                  set({
                    practiceId,
                    text: catalog && (!question.text || PRACTICE_CATALOG.some((item) => item.title === question.text))
                      ? catalog.title
                      : question.text,
                  });
                }}
                items={PRACTICE_CATALOG.map((practice) => ({ id: practice.id, name: practice.title }))}
              />
              <Field label="Prompt">
                <input
                  type="text"
                  value={question.text}
                  onChange={(e) => set({ text: e.target.value })}
                  className={inputClass}
                />
              </Field>
            </>
          ) : (
            <Field label={question.type === 'info' ? 'Text' : 'Question'} required>
              <textarea
                value={question.text}
                onChange={(e) => set({ text: e.target.value })}
                rows={4}
                className={`${inputClass} resize-none`}
              />
            </Field>
          )}

          {question.type === 'choice' ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium">Answers</span>
                <div className="w-72">
                  <FieldSelect
                    placeholder="Choose a scale"
                    selectedKey=""
                    onChange={(key) => {
                      const preset = SCALE_PRESETS.find((p) => p.id === key);
                      if (preset) set({ options: preset.options.map((o) => ({ ...o })) });
                    }}
                    items={SCALE_PRESETS.map((preset) => ({ id: preset.id, name: preset.label }))}
                  />
                </div>
              </div>
              {question.options.map((o, i) => (
                <div key={i} className="grid grid-cols-[minmax(0,1fr)_6rem_auto] gap-2">
                  <input
                    type="text"
                    value={o.label}
                    placeholder="Answer"
                    onChange={(e) => setOption(i, { label: e.target.value })}
                    className={inputClass}
                  />
                  <input
                    type="number"
                    step="any"
                    value={o.score ?? ''}
                    placeholder="Score"
                    aria-label="Score"
                    onChange={(e) =>
                      setOption(i, { score: e.target.value === '' ? null : Number(e.target.value) })
                    }
                    className={inputClass}
                  />
                  <button
                    type="button"
                    className={smallButtonClass}
                    aria-label="Remove answer"
                    onClick={() => set({ options: question.options.filter((_, j) => j !== i) })}
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                type="button"
                className={`${smallButtonClass} w-fit`}
                onClick={() =>
                  set({
                    options: [
                      ...question.options,
                      { value: nextOptionValue(question.options), label: '', score: null },
                    ],
                  })
                }
              >
                Add answer
              </button>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-4">
          {question.type !== 'practice' ? (
            <>
              <FieldSelect
                label="Type"
                placeholder="Type"
                selectedKey={question.type}
                onChange={(key) => {
                  const type = key as AssessmentQuestion['type'];
                  set({
                    type,
                    options: type === 'choice' ? question.options : [],
                    reverse: false,
                    required: type !== 'info',
                  });
                }}
                items={[
                  { id: 'choice', name: 'Multiple choice' },
                  { id: 'text', name: 'Free text' },
                  { id: 'info', name: 'Info' },
                ]}
              />
              <Field label="Heading">
                <input
                  type="text"
                  value={question.heading ?? ''}
                  onChange={(e) => set({ heading: e.target.value.trim() || null })}
                  className={inputClass}
                />
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={question.required}
                  onChange={(e) => set({ required: e.target.checked })}
                />
                Required
              </label>
              {question.type === 'choice' ? (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={question.reverse}
                    onChange={(e) => set({ reverse: e.target.checked })}
                  />
                  Reverse scored
                </label>
              ) : null}
            </>
          ) : null}

          <FieldSelect
            label="Show when"
            placeholder="Always"
            selectedKey={question.showIf?.questionKey || 'always'}
            onChange={(key) =>
              set({ showIf: key === 'always' ? null : { questionKey: key, values: [] } })
            }
            items={[
              { id: 'always', name: 'Always' },
              ...earlierChoiceQuestions.map((item) => ({
                id: item.key,
                name: (item.text || item.key).slice(0, 60),
              })),
            ]}
          />
          {conditionTarget ? (
            <div className="flex flex-wrap gap-3">
              {conditionTarget.options.map((o) => (
                <label key={o.value} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={question.showIf!.values.includes(o.value)}
                    onChange={(e) => {
                      const values = e.target.checked
                        ? [...question.showIf!.values, o.value]
                        : question.showIf!.values.filter((v) => v !== o.value);
                      set({ showIf: { questionKey: conditionTarget.key, values } });
                    }}
                  />
                  {o.label || o.value}
                </label>
              ))}
            </div>
          ) : null}

          {question.type === 'choice' ? (
            <>
              <FieldSelect
                label="Stop when"
                placeholder="Do not stop"
                selectedKey={question.stopIf?.outcomeKey || 'none'}
                onChange={(key) =>
                  set({
                    stopIf: key === 'none' ? null : { outcomeKey: key, values: question.stopIf?.values ?? [] },
                  })
                }
                items={[
                  { id: 'none', name: 'Do not stop' },
                  ...outcomes.map((outcome) => ({
                    id: outcome.key,
                    name: outcome.label || outcome.key,
                  })),
                ]}
              />
              {question.stopIf ? (
                <div className="flex flex-wrap gap-3">
                  {question.options.map((option) => (
                    <label key={option.value} className="flex items-center gap-1.5 text-sm">
                      <input
                        type="checkbox"
                        checked={question.stopIf!.values.includes(option.value)}
                        onChange={(e) => {
                          const values = e.target.checked
                            ? [...question.stopIf!.values, option.value]
                            : question.stopIf!.values.filter((value) => value !== option.value);
                          set({ stopIf: { ...question.stopIf!, values } });
                        }}
                      />
                      {option.label || option.value}
                    </label>
                  ))}
                </div>
              ) : null}
            </>
          ) : null}

          {question.type !== 'practice' ? (
            <>
              <Field label="Key" required>
                <input
                  type="text"
                  value={question.key}
                  onChange={(e) => set({ key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })}
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="Section">
                <input
                  type="text"
                  value={question.section ?? ''}
                  onChange={(e) =>
                    set({ section: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') || null })
                  }
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="Category">
                <input
                  type="text"
                  value={question.category ?? ''}
                  onChange={(e) =>
                    set({ category: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') || null })
                  }
                  className={`${inputClass} font-mono`}
                />
              </Field>
            </>
          ) : null}
        </div>
      </div>
  );
}
