'use client';

import { useRef, useState } from 'react';
import { Table } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { DragDropVerticalIcon } from '@hugeicons/core-free-icons';
import type { AssessmentOutcome, ScoringMethod } from '@/lib/assessments';
import Modal from '@/components/ui/Modal';
import FieldSelect from '@/components/ui/FieldSelect';
import { OutcomeEditor } from '../OutcomeEditor';
import { useAssessmentDraft } from '../AssessmentDraftProvider';
import { isBlankOutcome } from '../wizard';
import { PlusIcon, primaryButtonClass, smallButtonClass } from '../fields';
import { ContentDirectory } from '../../shared/ContentDirectory';

const tileClass =
  'flex min-h-36 flex-col justify-between rounded-2xl bg-default/40 p-5 text-left text-sm font-medium text-foreground hover:bg-default/55';

const SCORING_ITEMS: { id: ScoringMethod; name: string }[] = [
  { id: 'sum', name: 'Total' },
  { id: 'mean', name: 'Average' },
  { id: 'top_category', name: 'Category' },
];

const MATCH_LABELS: Record<AssessmentOutcome['match'], string> = {
  score_range: 'Score range',
  top_category: 'Highest category',
  fallback: 'Nothing else matches',
  stop: 'Stop the check',
};

function rowTitle(outcome: AssessmentOutcome): string {
  return outcome.label.trim() || 'Outcome';
}

function rowId(outcome: AssessmentOutcome, index: number): string {
  return outcome.key || `outcome-${index}`;
}

export function ResultsFields() {
  const {
    draft,
    set,
    setDraft,
    workbooks,
    categories,
    scoreHint,
    addOutcome,
    updateOutcome,
    removeOutcome,
  } = useAssessmentDraft();
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragPoint, setDragPoint] = useState<{ x: number; y: number } | null>(null);
  const [drop, setDrop] = useState<{
    id: string;
    edge: 'before' | 'after';
    left: number;
    top: number;
    width: number;
  } | null>(null);
  const activeDrag = useRef<string | null>(null);
  const dropRef = useRef<{ id: string; edge: 'before' | 'after' } | null>(null);
  const empty = draft.outcomes.length === 0;
  const editing = editingIndex != null ? draft.outcomes[editingIndex] : undefined;

  const addAndEdit = () => {
    setEditingIndex(draft.outcomes.length);
    addOutcome();
  };

  const finishDrag = () => {
    const sourceId = activeDrag.current;
    const target = dropRef.current;
    activeDrag.current = null;
    dropRef.current = null;
    setDraggingId(null);
    setDragPoint(null);
    setDrop(null);
    if (!sourceId || !target || sourceId === target.id) return;

    const outcomes = [...draft.outcomes];
    const from = outcomes.findIndex((item, index) => rowId(item, index) === sourceId);
    let to = outcomes.findIndex((item, index) => rowId(item, index) === target.id);
    if (from < 0 || to < 0) return;
    if (target.edge === 'after') to += 1;
    if (from < to) to -= 1;
    if (from === to) return;

    const [moved] = outcomes.splice(from, 1);
    outcomes.splice(to, 0, moved!);
    setDraft((current) => ({ ...current, outcomes }));
    if (editingIndex != null) {
      const key = draft.outcomes[editingIndex]?.key;
      const nextIndex = outcomes.findIndex((item) => item.key === key);
      setEditingIndex(nextIndex >= 0 ? nextIndex : null);
    }
  };

  const dragged = draggingId
    ? draft.outcomes.find((item, index) => rowId(item, index) === draggingId)
    : undefined;

  return (
    <>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="w-72">
            <FieldSelect
              label="Scoring"
              placeholder="Scoring"
              selectedKey={draft.scoring_method}
              onChange={(key) => set({ scoring_method: key as ScoringMethod })}
              items={SCORING_ITEMS}
            />
          </div>
          {empty ? null : (
            <button
              type="button"
              onClick={addAndEdit}
              className={`${primaryButtonClass} inline-flex items-center gap-2`}
            >
              <PlusIcon /> Outcome
            </button>
          )}
        </div>

        {empty ? (
          <button type="button" className={tileClass} onClick={addAndEdit}>
            <PlusIcon />
            <span>Outcome</span>
          </button>
        ) : (
          <ContentDirectory>
            <Table variant="secondary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Outcomes">
                  <Table.Header>
                    <Table.Column isRowHeader>Outcome</Table.Column>
                    <Table.Column>When</Table.Column>
                    <Table.Column>Workbooks</Table.Column>
                    <Table.Column>Actions</Table.Column>
                  </Table.Header>
                  <Table.Body>
                    {draft.outcomes.map((outcome, index) => {
                      const id = rowId(outcome, index);
                      return (
                        <Table.Row key={id} id={id} data-outcome-id={id}>
                          <Table.Cell>
                            <div
                              data-outcome-id={id}
                              className={`flex items-center gap-2 ${draggingId === id ? 'opacity-40' : ''}`}
                            >
                              <button
                                type="button"
                                aria-label={`Drag ${rowTitle(outcome)}`}
                                className={`grid size-8 shrink-0 cursor-grab place-items-center rounded-full text-muted touch-none hover:bg-default/60 ${
                                  draggingId === id ? 'cursor-grabbing' : ''
                                }`}
                                onPointerDown={(event) => {
                                  if (event.button !== 0) return;
                                  event.preventDefault();
                                  event.currentTarget.setPointerCapture(event.pointerId);
                                  const host =
                                    event.currentTarget.closest('[role="row"]') ??
                                    event.currentTarget.closest('tr') ??
                                    event.currentTarget;
                                  const rect = host.getBoundingClientRect();
                                  activeDrag.current = id;
                                  dropRef.current = { id, edge: 'before' };
                                  setDraggingId(id);
                                  setDragPoint({ x: event.clientX, y: event.clientY });
                                  setDrop({
                                    id,
                                    edge: 'before',
                                    left: rect.left,
                                    top: rect.top,
                                    width: rect.width,
                                  });
                                }}
                                onPointerMove={(event) => {
                                  if (activeDrag.current !== id) return;
                                  setDragPoint({ x: event.clientX, y: event.clientY });
                                  const hit = document.elementFromPoint(event.clientX, event.clientY);
                                  const marker = hit?.closest('[data-outcome-id]');
                                  const targetId = marker?.getAttribute('data-outcome-id');
                                  if (!targetId || !(marker instanceof HTMLElement)) return;
                                  const host = marker.closest('[role="row"]') ?? marker.closest('tr') ?? marker;
                                  const rect = host.getBoundingClientRect();
                                  const edge = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                                  dropRef.current = { id: targetId, edge };
                                  setDrop({
                                    id: targetId,
                                    edge,
                                    left: rect.left,
                                    top: edge === 'before' ? rect.top : rect.bottom,
                                    width: rect.width,
                                  });
                                }}
                                onPointerUp={() => {
                                  if (activeDrag.current !== id) return;
                                  finishDrag();
                                }}
                                onPointerCancel={() => {
                                  if (activeDrag.current !== id) return;
                                  finishDrag();
                                }}
                              >
                                <HugeiconsIcon icon={DragDropVerticalIcon} size={16} strokeWidth={1.75} />
                              </button>
                              <button
                                type="button"
                                className="max-w-md text-left hover:opacity-70"
                                onClick={() => setEditingIndex(index)}
                              >
                                {index + 1}. {rowTitle(outcome)}
                              </button>
                            </div>
                          </Table.Cell>
                          <Table.Cell>{MATCH_LABELS[outcome.match]}</Table.Cell>
                          <Table.Cell>
                            {outcome.workbookIds.length === 0 ? 'None' : outcome.workbookIds.length}
                          </Table.Cell>
                          <Table.Cell>
                            <div className="flex flex-nowrap justify-end gap-1">
                              <button
                                type="button"
                                className={smallButtonClass}
                                onClick={() => setEditingIndex(index)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className={smallButtonClass}
                                onClick={() => {
                                  if (editingIndex === index) setEditingIndex(null);
                                  else if (editingIndex != null && editingIndex > index) {
                                    setEditingIndex(editingIndex - 1);
                                  }
                                  removeOutcome(index);
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </Table.Cell>
                        </Table.Row>
                      );
                    })}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          </ContentDirectory>
        )}
      </div>

      <Modal
        isOpen={editing != null && editingIndex != null}
        onClose={() => {
          if (editingIndex != null && editing && isBlankOutcome(editing)) removeOutcome(editingIndex);
          setEditingIndex(null);
        }}
        title="Outcome"
        size="xl"
      >
        {editing && editingIndex != null ? (
          <OutcomeEditor
            outcome={editing}
            categories={categories}
            choiceQuestions={draft.questions.filter((question) => question.type === 'choice')}
            workbooks={workbooks}
            scoreHint={scoreHint}
            onChange={(next) => updateOutcome(editingIndex, next)}
          />
        ) : null}
      </Modal>
      {draggingId && drop && drop.id !== draggingId ? (
        <div
          className="pointer-events-none fixed z-40 h-0.5 rounded-full bg-primary shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-primary)_30%,transparent)]"
          style={{ left: drop.left, top: drop.top - 1, width: drop.width }}
        />
      ) : null}
      {dragged && dragPoint ? (
        <div
          className="pointer-events-none fixed z-50 flex max-w-xs items-center gap-2 rounded-lg bg-foreground px-3 py-2 text-sm text-background shadow-lg"
          style={{ left: dragPoint.x + 14, top: dragPoint.y + 14 }}
        >
          <HugeiconsIcon icon={DragDropVerticalIcon} size={14} strokeWidth={1.75} />
          <span className="truncate">{rowTitle(dragged)}</span>
        </div>
      ) : null}
    </>
  );
}
