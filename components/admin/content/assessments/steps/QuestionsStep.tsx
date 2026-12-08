'use client';

import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Table } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { DragDropVerticalIcon } from '@hugeicons/core-free-icons';
import type { AssessmentQuestion } from '@/lib/assessments';
import Modal from '@/components/ui/Modal';
import { QuestionEditor } from '../QuestionEditor';
import { useAssessmentDraft } from '../AssessmentDraftProvider';
import { PlusIcon, primaryButtonClass, secondaryButtonClass, smallButtonClass } from '../fields';
import { ContentDirectory } from '../../shared/ContentDirectory';
import { PRACTICE_CATALOG, isPracticeId } from '@/lib/practices';
import { isBlankQuestion } from '../wizard';

const tileClass =
  'flex min-h-36 flex-col justify-between rounded-2xl bg-default/40 p-5 text-left text-sm font-medium text-foreground hover:bg-default/55';

function kindLabel(question: AssessmentQuestion): string {
  if (question.type === 'practice') return 'Practice';
  if (question.type === 'info') return 'Info';
  return 'Question';
}

function rowTitle(question: AssessmentQuestion): string {
  const text = question.text.trim();
  if (text) return text;
  return kindLabel(question);
}

function rowId(question: AssessmentQuestion, index: number): string {
  return question.key || `row-${index}`;
}

export function QuestionList() {
  const { draft, setDraft, updateQuestion, removeQuestion, addQuestion, addPractice } = useAssessmentDraft();
  const [pickingPractice, setPickingPractice] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [creatingQuestion, setCreatingQuestion] = useState(false);
  const [questionError, setQuestionError] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragPoint, setDragPoint] = useState<{ x: number; y: number } | null>(null);
  const [drop, setDrop] = useState<{ id: string; edge: 'before' | 'after'; left: number; top: number; width: number } | null>(null);
  const activeDrag = useRef<string | null>(null);
  const dropRef = useRef<{ id: string; edge: 'before' | 'after' } | null>(null);
  const empty = draft.questions.length === 0;
  const editing = editingIndex != null ? draft.questions[editingIndex] : undefined;

  const addAndEdit = () => {
    setCreatingQuestion(true);
    setQuestionError(null);
    setEditingIndex(draft.questions.length);
    addQuestion();
  };

  const closeEditor = () => {
    setCreatingQuestion(false);
    setQuestionError(null);
    setEditingIndex(null);
  };

  const createQuestion = () => {
    if (!editing) return;
    if (editing.type !== 'practice' && !editing.text.trim()) {
      setQuestionError('Write the question before creating it.');
      return;
    }
    if (editing.type === 'choice' && editing.options.filter((option) => option.label.trim()).length < 2) {
      setQuestionError('Add at least two answers.');
      return;
    }
    closeEditor();
  };

  const choosePractice = (id: string) => {
    if (!isPracticeId(id)) return;
    addPractice(id);
    setPickingPractice(false);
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

    const questions = [...draft.questions];
    const from = questions.findIndex((item, index) => rowId(item, index) === sourceId);
    let to = questions.findIndex((item, index) => rowId(item, index) === target.id);
    if (from < 0 || to < 0) return;
    if (target.edge === 'after') to += 1;
    if (from < to) to -= 1;
    if (from === to) return;

    const [moved] = questions.splice(from, 1);
    questions.splice(to, 0, moved!);
    setDraft((current) => ({ ...current, questions }));
    if (editingIndex != null) {
      const key = draft.questions[editingIndex]?.key;
      const nextIndex = questions.findIndex((item) => item.key === key);
      setEditingIndex(nextIndex >= 0 ? nextIndex : null);
    }
  };

  const dragged = draggingId
    ? draft.questions.find((item, index) => rowId(item, index) === draggingId)
    : undefined;

  return (
    <>
      <div className="flex flex-col gap-4">
        {empty ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button type="button" className={tileClass} onClick={addAndEdit}>
              <PlusIcon />
              <span>Question</span>
            </button>
            <button type="button" className={tileClass} onClick={() => setPickingPractice(true)}>
              <PlusIcon />
              <span>Practice</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={addAndEdit} className={`${secondaryButtonClass} inline-flex items-center gap-2`}>
              <PlusIcon /> Question
            </button>
            <button
              type="button"
              onClick={() => setPickingPractice(true)}
              className={`${primaryButtonClass} inline-flex items-center gap-2`}
            >
              <PlusIcon /> Practice
            </button>
          </div>
        )}

        {empty ? null : (
          <ContentDirectory>
            <Table variant="secondary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Questions">
                  <Table.Header>
                    <Table.Column isRowHeader>Question</Table.Column>
                    <Table.Column>Type</Table.Column>
                    <Table.Column>Actions</Table.Column>
                  </Table.Header>
                  <Table.Body>
                    {draft.questions.map((question, index) => {
                      const id = rowId(question, index);
                      return (
                      <Table.Row key={id} id={id} data-question-id={id}>
                        <Table.Cell>
                          <div
                            data-question-id={id}
                            className={`flex items-center gap-2 ${draggingId === id ? 'opacity-40' : ''}`}
                          >
                            <button
                              type="button"
                              aria-label={`Drag ${rowTitle(question)}`}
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
                                const marker = hit?.closest('[data-question-id]');
                                const targetId = marker?.getAttribute('data-question-id');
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
                              onClick={() => {
                                setCreatingQuestion(false);
                                setQuestionError(null);
                                setEditingIndex(index);
                              }}
                            >
                              {index + 1}. {rowTitle(question)}
                            </button>
                          </div>
                        </Table.Cell>
                        <Table.Cell>{kindLabel(question)}</Table.Cell>
                        <Table.Cell>
                          <div className="flex flex-nowrap justify-end gap-1">
                            <button
                              type="button"
                              className={smallButtonClass}
                              onClick={() => {
                                setCreatingQuestion(false);
                                setQuestionError(null);
                                setEditingIndex(index);
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className={smallButtonClass}
                              onClick={() => {
                                if (editingIndex === index) setEditingIndex(null);
                                else if (editingIndex != null && editingIndex > index) setEditingIndex(editingIndex - 1);
                                removeQuestion(index);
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

      {pickingPractice
        ? createPortal(
            <div
              className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-6"
              onClick={() => setPickingPractice(false)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Practice"
                className="w-full max-w-3xl rounded-2xl bg-background p-6 shadow-xl"
                onClick={(event) => event.stopPropagation()}
              >
                <h2 className="text-lg font-medium">Practice</h2>
                <p className="mt-1 text-sm text-muted">Choose a practice to add to this questionnaire.</p>
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {PRACTICE_CATALOG.map((practice) => (
                    <button
                      key={practice.id}
                      type="button"
                      className={tileClass}
                      onClick={() => choosePractice(practice.id)}
                    >
                      <span>{practice.title}</span>
                      <span className="text-sm font-normal text-muted">{practice.cue}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}

      <Modal
        isOpen={editing != null && editingIndex != null}
        onClose={() => {
          if (editingIndex != null && editing && isBlankQuestion(editing)) removeQuestion(editingIndex);
          closeEditor();
        }}
        title={editing ? kindLabel(editing) : 'Question'}
        size="xl"
      >
        {editing && editingIndex != null ? (
          <>
            <QuestionEditor
              question={editing}
              earlierChoiceQuestions={draft.questions.slice(0, editingIndex).filter((item) => item.type === 'choice')}
              outcomes={draft.outcomes.map((outcome) => ({ key: outcome.key, label: outcome.label }))}
              onChange={(next) => updateQuestion(editingIndex, next)}
            />
            <div className="mt-6 flex items-center justify-end gap-3 border-t border-foreground/10 pt-4">
              {questionError ? <p className="mr-auto text-sm text-red-600">{questionError}</p> : null}
              <button type="button" className={primaryButtonClass} onClick={createQuestion}>
                {creatingQuestion ? 'Create' : 'Done'}
              </button>
            </div>
          </>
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

