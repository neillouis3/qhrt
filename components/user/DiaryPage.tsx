'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Button, Input, Label, TextArea, Typography, buttonVariants } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  BookOpen01Icon,
  Cancel01Icon,
  CheckListIcon,
  Download04Icon,
  RefreshIcon,
  Search01Icon,
} from '@hugeicons/core-free-icons';
import Modal from '@/components/ui/Modal';
import UserPageShell from '@/components/layout/UserPageShell';
import { PageHeader } from '@/components/layout/UserPageShell';
import { DiarySkeleton } from '@/components/layout/PageSkeleton';
import { formatLongDate, parseDateKey, toDateKey } from '@/lib/dateKey';
import { moodLabel } from '@/lib/diaryStats';
import { DIARY_PROMPTS, promptForDate, type DiaryPrompt } from '@/lib/diaryPrompts';
import { splitThemes, themesIn, wordCount } from '@/lib/diaryThemes';
import { isHomeCheckInDiaryEntry } from '@/lib/homeCheckIn';
import { DIARY_MOODS, type DiaryCompletion, type DiaryEntry, type DiaryMood } from '@/lib/types/diary';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const KIND_LABEL: Record<DiaryCompletion['kind'], string> = {
  assessment: 'Workbook',
  module: 'Chapter',
};

const PROMPT_TITLES = new Set(DIARY_PROMPTS.map((prompt) => prompt.text));

const LOOK_BACK = [
  { label: 'A week ago', days: 7, months: 0 },
  { label: 'A month ago', days: 0, months: 1 },
  { label: 'A year ago', days: 0, months: 12 },
] as const;

const DAY_TABS = [
  { id: 'write', label: 'Write' },
  { id: 'notes', label: 'Notes' },
  { id: 'completed', label: 'Completed' },
  { id: 'patterns', label: 'Patterns' },
] as const;

type DayTab = (typeof DAY_TABS)[number]['id'];

const DRAFT_PREFIX = 'qhrt.diary.draft.';

function readDraft(dateKey: string): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(DRAFT_PREFIX + dateKey) ?? '';
  } catch {
    return '';
  }
}

function writeDraft(dateKey: string, text: string) {
  try {
    if (text.trim()) window.localStorage.setItem(DRAFT_PREFIX + dateKey, text);
    else window.localStorage.removeItem(DRAFT_PREFIX + dateKey);
  } catch {
    // Storage can be unavailable (private mode, quota); the draft just isn't kept.
  }
}

function Metric({ value, label }: { value: string | number; label: string }) {
  return (
    <span className="text-sm text-muted">
      <span className="font-medium text-foreground tabular-nums">{value}</span> {label}
    </span>
  );
}

function SideHeading({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-7 items-center justify-between gap-2">
      <p className="text-sm font-medium">{children}</p>
      {action}
    </div>
  );
}

function DayBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <Typography type="h5" weight="normal">
        {label}
      </Typography>
      {children}
    </section>
  );
}

function MoodPicker({
  value,
  onChange,
  disabled,
}: {
  value: DiaryMood | null;
  onChange: (mood: DiaryMood | null) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mood">
      {DIARY_MOODS.map((item) => {
        const active = value === item.value;
        return (
          <button
            key={item.value}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={() => onChange(active ? null : item.value)}
            className={`rounded-full px-3 py-1 text-xs transition-colors disabled:opacity-50 ${
              active ? 'bg-accent-soft text-accent' : 'bg-default/40 text-muted hover:bg-default/70 hover:text-foreground'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

function NoteBody({ text, onTheme }: { text: string; onTheme: (theme: string) => void }) {
  return (
    <p className="text-sm leading-6 whitespace-pre-line">
      {splitThemes(text).map((part, index) =>
        part.theme ? (
          <button
            key={index}
            type="button"
            onClick={() => onTheme(part.theme as string)}
            className="text-accent hover:underline"
          >
            {part.text}
          </button>
        ) : (
          <span key={index}>{part.text}</span>
        )
      )}
    </p>
  );
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

function shiftDateKey(key: string, days: number, months = 0): string {
  const date = parseDateKey(key);
  date.setMonth(date.getMonth() + months);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

function timeOf(value: string): string {
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function shortDate(key: string): string {
  return parseDateKey(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function monthPrefix(month: Date): string {
  return `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
}

export default function DiaryPage() {
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [completions, setCompletions] = useState<DiaryCompletion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [composer, setComposer] = useState(() => readDraft(toDateKey(new Date())));
  const [composerMood, setComposerMood] = useState<DiaryMood | null>(null);
  const [promptOffset, setPromptOffset] = useState(0);
  const [activePrompt, setActivePrompt] = useState<DiaryPrompt | null>(null);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [tab, setTab] = useState<DayTab>('write');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DiaryEntry | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [mood, setMood] = useState<DiaryMood | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const fetchData = useCallback(
    () =>
      fetch('/api/diary')
        .then(async (res) => {
          if (!res.ok) throw new Error('Failed to load diary');
          const data = await res.json();
          setError(null);
          setEntries(data.entries ?? []);
          setCompletions(data.completions ?? []);
        })
        .catch((err) => {
          console.error('[Diary] Failed to fetch data:', err);
          setError(err instanceof Error ? err.message : 'Unknown error');
        })
        .finally(() => setLoading(false)),
    []
  );

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const todayKey = toDateKey(new Date());
  const isToday = selectedDate === todayKey;

  const notes = useMemo(() => entries.filter((entry) => !isHomeCheckInDiaryEntry(entry)), [entries]);

  const notesByDate = useMemo(() => {
    const map = new Map<string, DiaryEntry[]>();
    for (const entry of notes) {
      const key = toDateKey(entry.entry_date);
      map.set(key, [...(map.get(key) ?? []), entry]);
    }
    for (const list of map.values()) list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return map;
  }, [notes]);

  const moodByDate = useMemo(() => {
    const map = new Map<string, DiaryMood>();
    for (const [key, list] of notesByDate) {
      const withMood = list.find((entry) => entry.mood != null);
      if (withMood?.mood) map.set(key, withMood.mood);
    }
    return map;
  }, [notesByDate]);

  const streak = useMemo(() => {
    let cursor = notesByDate.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
    let count = 0;
    while (notesByDate.has(cursor)) {
      count += 1;
      cursor = shiftDateKey(cursor, -1);
    }
    return count;
  }, [notesByDate, todayKey]);

  const themes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of notes) {
      for (const theme of themesIn(`${entry.title ?? ''} ${entry.body}`)) {
        counts.set(theme, (counts.get(theme) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12);
  }, [notes]);

  const calendarDays = useMemo(() => {
    const first = startOfMonth(month);
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const cells: Array<{ key: string; day: number } | null> = [];
    for (let i = 0; i < first.getDay(); i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({ key: toDateKey(new Date(month.getFullYear(), month.getMonth(), day)), day });
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [month]);

  const monthDays = useMemo(
    () => calendarDays.filter((cell): cell is { key: string; day: number } => cell !== null),
    [calendarDays]
  );

  const monthLabel = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const monthName = month.toLocaleDateString(undefined, { month: 'long' });

  const monthNotes = useMemo(() => {
    const prefix = monthPrefix(month);
    return notes
      .filter((entry) => entry.entry_date.startsWith(prefix))
      .sort((a, b) => a.entry_date.localeCompare(b.entry_date) || a.created_at.localeCompare(b.created_at));
  }, [month, notes]);

  const monthStats = useMemo(() => {
    const prefix = monthPrefix(month);
    const moodCounts = new Map<DiaryMood, number>();
    for (const [key, value] of moodByDate) {
      if (key.startsWith(prefix)) moodCounts.set(value, (moodCounts.get(value) ?? 0) + 1);
    }
    const topMood = [...moodCounts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
    return {
      daysWritten: new Set(monthNotes.map((entry) => entry.entry_date)).size,
      words: monthNotes.reduce((sum, entry) => sum + wordCount(entry.body), 0),
      moodDays: [...moodCounts.values()].reduce((sum, count) => sum + count, 0),
      topMood: topMood ? moodLabel(topMood[0]) : null,
    };
  }, [month, monthNotes, moodByDate]);

  const dayNotes = notesByDate.get(selectedDate) ?? [];

  const dayCompletions = useMemo(
    () =>
      completions
        .filter((item) => toDateKey(item.at) === selectedDate)
        .sort((a, b) => b.at.localeCompare(a.at)),
    [completions, selectedDate]
  );

  const lookBack = useMemo(
    () =>
      LOOK_BACK.flatMap((item) => {
        const key = shiftDateKey(selectedDate, -item.days, -item.months);
        const note = notesByDate.get(key)?.[0];
        return note ? [{ label: item.label, key, note }] : [];
      }),
    [notesByDate, selectedDate]
  );

  const prompt = promptForDate(selectedDate, promptOffset);

  const trimmedQuery = query.trim().toLowerCase();
  const themeQuery = trimmedQuery.startsWith('#') ? trimmedQuery.slice(1) : null;
  const searchResults = useMemo(() => {
    if (trimmedQuery.length < 2) return [];
    return notes
      .filter((entry) => {
        const text = `${entry.title ?? ''} ${entry.body}`;
        return themeQuery ? themesIn(text).includes(themeQuery) : text.toLowerCase().includes(trimmedQuery);
      })
      .slice(0, 10);
  }, [notes, themeQuery, trimmedQuery]);

  const changeDate = (key: string) => {
    if (key === selectedDate) return;
    setSelectedDate(key);
    setTab(key !== todayKey && notesByDate.has(key) ? 'notes' : 'write');
    setComposer(readDraft(key));
    setComposerMood(null);
    setActivePrompt(null);
    setPromptOffset(0);
  };

  const selectDate = (key: string) => {
    changeDate(key);
    setMonth(startOfMonth(parseDateKey(key)));
  };

  const openSearch = (text = '') => {
    setQuery(text);
    setSearchOpen(true);
  };

  const openFromSearch = (key: string) => {
    setSearchOpen(false);
    selectDate(key);
    setTab('notes');
  };

  const updateComposer = (text: string) => {
    setComposer(text);
    writeDraft(selectedDate, text);
  };

  const answerPrompt = () => {
    setActivePrompt(prompt);
    composerRef.current?.focus();
  };

  const exportMonth = () => {
    const lines = [`# QHRT diary, ${monthLabel}`, ''];
    let currentDay = '';
    for (const entry of monthNotes) {
      if (entry.entry_date !== currentDay) {
        currentDay = entry.entry_date;
        lines.push(`## ${formatLongDate(entry.entry_date)}`, '');
      }
      if (entry.title) lines.push(`### ${entry.title}`, '');
      lines.push(entry.body, '');
      const meta = [moodLabel(entry.mood), timeOf(entry.created_at)].filter(Boolean).join(' · ');
      lines.push(`_${meta}_`, '');
    }
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/markdown' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `qhrt-diary-${monthPrefix(month)}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const openEdit = (entry: DiaryEntry) => {
    setEditing(entry);
    setTitle(entry.title ?? '');
    setBody(entry.body);
    setMood(entry.mood);
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setEditing(null);
  };

  const saveEntry = async (
    payload: { title: string; body: string; mood: DiaryMood | null },
    id?: string
  ): Promise<boolean> => {
    const trimmed = payload.body.trim();
    if (!trimmed) {
      setError('Write a note before saving.');
      return false;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(id ? `/api/diary/${id}` : '/api/diary', {
        method: id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entryDate: selectedDate, title: payload.title.trim(), body: trimmed, mood: payload.mood }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(typeof data.error === 'string' ? data.error : 'Could not save note');
      }
      await fetchData();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save note');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleEditSave = async () => {
    if (!editing) return;
    if (await saveEntry({ title, body, mood }, editing.id)) {
      setFormOpen(false);
      setEditing(null);
    }
  };

  const handleComposerSave = async () => {
    if (selectedDate > todayKey) return;
    const saved = await saveEntry({ title: activePrompt?.text ?? '', body: composer, mood: composerMood });
    if (saved) {
      updateComposer('');
      setComposerMood(null);
      setActivePrompt(null);
      setTab('notes');
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/diary/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(typeof data.error === 'string' ? data.error : 'Could not delete note');
      }
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete note');
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return <DiarySkeleton />;
  }

  return (
    <UserPageShell wide="75">
      <div className="flex flex-col gap-12">
        <header className="flex flex-col gap-4">
          <PageHeader
            title="Diary"
            subtitle="How the day felt, what you tried, and what shifted."
            actions={
              <div className="flex flex-wrap items-center justify-end gap-2">
                {isToday ? null : (
                  <Button size="sm" variant="outline" onPress={() => selectDate(todayKey)}>
                    Back to today
                  </Button>
                )}
                <Button size="sm" variant="tertiary" onPress={() => openSearch()}>
                  <HugeiconsIcon icon={Search01Icon} size={16} strokeWidth={1.5} />
                  Search
                </Button>
                <Button size="sm" variant="tertiary" isDisabled={monthNotes.length === 0} onPress={exportMonth}>
                  <HugeiconsIcon icon={Download04Icon} size={16} strokeWidth={1.5} />
                  Export {monthName}
                </Button>
              </div>
            }
          />

          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <Metric value={streak} label={streak === 1 ? 'day in a row' : 'days in a row'} />
            <Metric
              value={monthStats.daysWritten}
              label={`${monthStats.daysWritten === 1 ? 'day' : 'days'} written in ${monthName}`}
            />
            <Metric value={monthStats.words.toLocaleString()} label={`words in ${monthName}`} />
          </div>
        </header>

        {error && (
          <Typography type="body-sm" className="text-danger">
            {error}
          </Typography>
        )}

        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-16">
          <aside className="flex flex-col gap-10 lg:sticky lg:top-6">
            <section className="flex flex-col gap-3">
              <SideHeading
                action={
                  <div className="flex items-center">
                    <button
                      type="button"
                      aria-label="Previous month"
                      className="flex size-7 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted/10"
                      onClick={() => setMonth((current) => addMonths(current, -1))}
                    >
                      <HugeiconsIcon icon={ArrowLeft01Icon} size={16} strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      aria-label="Next month"
                      className="flex size-7 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted/10"
                      onClick={() => setMonth((current) => addMonths(current, 1))}
                    >
                      <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={1.5} />
                    </button>
                  </div>
                }
              >
                {monthLabel}
              </SideHeading>

              <div className="grid grid-cols-7">
                {WEEKDAYS.map((day) => (
                  <span key={day} className="flex h-7 items-center justify-center text-xs text-muted">
                    {day}
                  </span>
                ))}
                {calendarDays.map((cell, index) => {
                  if (!cell) return <div key={`empty-${index}`} className="aspect-square" />;
                  const isSelected = cell.key === selectedDate;
                  const isCellToday = cell.key === todayKey;
                  const isFuture = cell.key > todayKey;
                  const hasNote = !isFuture && notesByDate.has(cell.key);
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      disabled={isFuture}
                      onClick={() => changeDate(cell.key)}
                      className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-xl text-sm leading-none transition-colors ${
                        isFuture
                          ? 'cursor-default text-muted opacity-40'
                          : isSelected
                            ? 'bg-accent-soft text-accent'
                            : isCellToday
                              ? 'font-medium text-foreground ring-1 ring-border ring-inset hover:bg-muted/10'
                              : 'text-foreground hover:bg-muted/10'
                      }`}
                      aria-current={isCellToday ? 'date' : undefined}
                      aria-pressed={isSelected}
                      aria-label={[String(cell.day), isCellToday ? 'today' : null, hasNote ? 'has notes' : null]
                        .filter(Boolean)
                        .join(', ')}
                    >
                      {cell.day}
                      <span
                        className={`size-1.5 rounded-full ${
                          hasNote ? (isSelected ? 'bg-accent' : 'bg-primary') : 'bg-transparent'
                        }`}
                        aria-hidden
                      />
                    </button>
                  );
                })}
              </div>
            </section>
          </aside>

          <section className="flex min-h-[28rem] min-w-0 flex-col gap-12">
            <div className="flex flex-col gap-1">
              <Typography type="h4" weight="normal">
                {isToday ? 'Today' : formatLongDate(selectedDate)}
              </Typography>
              {isToday ? (
                <Typography type="body-sm" color="muted">
                  {formatLongDate(selectedDate)}
                </Typography>
              ) : null}
            </div>

            <div role="tablist" aria-label="Diary" className="flex flex-wrap gap-1">
              {DAY_TABS.map((item) => {
                const selected = tab === item.id;
                const count = item.id === 'notes' ? dayNotes.length : item.id === 'completed' ? dayCompletions.length : 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setTab(item.id)}
                    className={`rounded-full px-4 py-1.5 text-sm transition-colors ${
                      selected ? 'bg-foreground text-background' : 'text-muted hover:bg-default/40 hover:text-foreground'
                    }`}
                  >
                    {item.label}
                    {count > 0 ? <span className="ms-1.5 tabular-nums opacity-60">{count}</span> : null}
                  </button>
                );
              })}
            </div>

            {tab === 'write' ? (
            <section className="flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-muted">{prompt.step}</span>
                    <button
                      type="button"
                      aria-label="Show another prompt"
                      className="flex size-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-muted/10 hover:text-foreground"
                      onClick={() => {
                        setPromptOffset((current) => current + 1);
                        setActivePrompt(null);
                      }}
                    >
                      <HugeiconsIcon icon={RefreshIcon} size={15} strokeWidth={1.5} />
                    </button>
                </div>
                <Typography type="h5" weight="normal" className="leading-snug">
                  {prompt.text}
                </Typography>
                {activePrompt?.text !== prompt.text ? (
                  <button
                    type="button"
                    onClick={answerPrompt}
                    className="inline-flex w-fit items-center gap-1 text-sm text-accent hover:opacity-70"
                  >
                    Write about this
                    <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={1.5} />
                  </button>
                ) : null}
              </div>

              <div className="flex flex-col gap-3">
                {activePrompt ? (
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs text-accent">
                    Answering the prompt
                    <button
                      type="button"
                      aria-label="Stop answering the prompt"
                      onClick={() => setActivePrompt(null)}
                      className="hover:opacity-70"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} size={12} strokeWidth={2} />
                    </button>
                  </span>
                ) : null}
                <TextArea
                  ref={composerRef}
                  id="diary-composer"
                  fullWidth
                  rows={5}
                  placeholder={activePrompt ? activePrompt.text : 'Write a line about how this day felt. Add #themes to group notes.'}
                  value={composer}
                  disabled={saving}
                  onChange={(e) => updateComposer(e.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                      event.preventDefault();
                      void handleComposerSave();
                    }
                  }}
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <MoodPicker value={composerMood} onChange={setComposerMood} disabled={saving} />
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted tabular-nums">
                      {composer.trim()
                        ? `${wordCount(composer)} ${wordCount(composer) === 1 ? 'word' : 'words'} · draft kept`
                        : 'Ctrl + Enter to save'}
                    </span>
                    <Button
                      size="sm"
                      variant="primary"
                      isPending={saving && !formOpen}
                      isDisabled={saving || !composer.trim()}
                      onPress={handleComposerSave}
                    >
                      Save note
                    </Button>
                  </div>
                </div>
              </div>
            </section>
            ) : null}

            {tab === 'notes' ? (
              <div className="flex flex-col gap-12">
            <DayBlock label="Notes">
              {dayNotes.length > 0 ? (
                <div className="flex flex-col gap-8">
                  {dayNotes.map((entry) => {
                    const moodText = moodLabel(entry.mood);
                    const fromPrompt = entry.title != null && PROMPT_TITLES.has(entry.title);
                    return (
                      <article key={entry.id} className="group flex flex-col gap-2">
                        {entry.title ? (
                          <Typography
                            type={fromPrompt ? 'body-sm' : 'body'}
                            color={fromPrompt ? 'muted' : undefined}
                            className={fromPrompt ? 'italic' : undefined}
                          >
                            {entry.title}
                          </Typography>
                        ) : null}
                        <NoteBody text={entry.body} onTheme={(theme) => openSearch(`#${theme}`)} />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs text-muted">
                            <span className="tabular-nums">{timeOf(entry.created_at)}</span>
                            {moodText ? (
                              <span className="rounded-full bg-default/40 px-2 py-0.5">{moodText}</span>
                            ) : null}
                          </div>
                          <div className="flex items-center gap-1 opacity-100 transition-opacity lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
                            <Button size="sm" variant="ghost" onPress={() => openEdit(entry)}>
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              isPending={deletingId === entry.id}
                              isDisabled={deletingId === entry.id}
                              onPress={() => handleDelete(entry.id)}
                            >
                              Delete
                            </Button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <Typography type="body-sm" color="muted">
                  {isToday ? 'Nothing written yet today.' : 'No notes on this day.'}
                </Typography>
              )}
            </DayBlock>
            {lookBack.length > 0 ? (
              <DayBlock label="Looking back">
                <ul className="-mx-3 grid gap-2 sm:grid-cols-2">
                  {lookBack.map((item) => (
                    <li key={item.label}>
                      <button
                        type="button"
                        onClick={() => selectDate(item.key)}
                        className="flex w-full flex-col gap-1.5 rounded-2xl px-3 py-3 text-start transition-colors hover:bg-default/30"
                      >
                        <span className="text-xs text-muted">
                          {item.label}, {shortDate(item.key)}
                        </span>
                        <span className="line-clamp-3 text-sm leading-6">{item.note.body}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </DayBlock>
            ) : null}
              </div>
            ) : null}

            {tab === 'completed' ? (
            <DayBlock label="Completed">
                {dayCompletions.length > 0 ? (
                  <ul className="flex flex-col gap-4">
                    {dayCompletions.map((item) => (
                      <li key={`${item.kind}-${item.id}`} className="flex items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-default/40">
                          <HugeiconsIcon
                            icon={item.kind === 'module' ? BookOpen01Icon : CheckListIcon}
                            size={16}
                            strokeWidth={1.5}
                          />
                        </span>
                        <div className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm">{item.title}</span>
                          <span className="text-xs text-muted">{KIND_LABEL[item.kind]}</span>
                        </div>
                        <span className="shrink-0 text-xs text-muted tabular-nums">{timeOf(item.at)}</span>
                      </li>
                    ))}
                  </ul>
                ) : isToday ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Typography type="body-sm" color="muted">
                      Finished chapters and workbooks land here.
                    </Typography>
                    <Link href="/lessons" className={buttonVariants({ size: 'sm', variant: 'outline' })}>
                      Open modules
                    </Link>
                  </div>
                ) : (
                  <Typography type="body-sm" color="muted">
                    Nothing completed on this day.
                  </Typography>
                )}
            </DayBlock>
            ) : null}

            {tab === 'patterns' ? (
              <div className="flex flex-col gap-12">
                <DayBlock label={`Mood in ${monthName}`}>
              <div className="flex h-28 items-end gap-1" role="img" aria-label={`Mood for each day of ${monthLabel}`}>
                {monthDays.map((cell) => {
                  const dayMood = cell.key > todayKey ? undefined : moodByDate.get(cell.key);
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      tabIndex={-1}
                      disabled={cell.key > todayKey}
                      title={dayMood ? `${shortDate(cell.key)}: ${moodLabel(dayMood)}` : shortDate(cell.key)}
                      onClick={() => changeDate(cell.key)}
                      className="flex h-full flex-1 items-end"
                    >
                      <span
                        className={`w-full rounded-sm ${
                          dayMood ? (cell.key === selectedDate ? 'bg-accent' : 'bg-accent/45') : 'bg-foreground/10'
                        }`}
                        style={{ height: dayMood ? `${dayMood * 20}%` : '2px' }}
                      />
                    </button>
                  );
                })}
              </div>
              <Typography type="body-xs" color="muted">
                {monthStats.topMood
                  ? `Mostly ${monthStats.topMood.toLowerCase()} across ${monthStats.moodDays} ${
                      monthStats.moodDays === 1 ? 'day' : 'days'
                    } with a mood.`
                  : 'Pick a mood when you write and it will chart here.'}
              </Typography>
                </DayBlock>
                <DayBlock label="Themes">
              {themes.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {themes.map(([theme, count]) => (
                    <button
                      key={theme}
                      type="button"
                      onClick={() => openSearch(`#${theme}`)}
                      className="rounded-full bg-default/40 px-3 py-1 text-sm transition-colors hover:bg-default/70"
                    >
                      #{theme} <span className="text-muted tabular-nums">{count}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <Typography type="body-xs" color="muted">
                  Add a #word to a note, like #sleep or #work, to follow a theme over time.
                </Typography>
              )}
                </DayBlock>
              </div>
            ) : null}
          </section>
        </div>
      </div>

      <Modal isOpen={searchOpen} onClose={() => setSearchOpen(false)} title="Search notes" size="md">
        <div className="flex flex-col gap-4">
          <div className="relative">
            <HugeiconsIcon
              icon={Search01Icon}
              size={16}
              strokeWidth={1.5}
              className="pointer-events-none absolute start-3 top-1/2 z-10 -translate-y-1/2 text-muted"
            />
            <Input
              aria-label="Search notes"
              autoFocus
              fullWidth
              placeholder="A word, feeling, or #theme"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="ps-9 pe-9"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="absolute end-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-muted/10"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={12} strokeWidth={2} />
              </button>
            ) : null}
          </div>
          {themes.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {themes.map(([theme]) => {
                const active = themeQuery === theme;
                return (
                  <button
                    key={theme}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setQuery(active ? '' : `#${theme}`)}
                    className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
                      active ? 'bg-accent-soft text-accent' : 'bg-default/40 hover:bg-default/70'
                    }`}
                  >
                    #{theme}
                  </button>
                );
              })}
            </div>
          ) : null}
          {trimmedQuery.length >= 2 ? (
            searchResults.length > 0 ? (
              <ul className="-mx-2 flex max-h-80 flex-col overflow-y-auto">
                {searchResults.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => openFromSearch(entry.entry_date)}
                      className="flex w-full flex-col gap-0.5 rounded-xl px-2 py-2 text-start transition-colors hover:bg-default/30"
                    >
                      <span className="text-xs text-muted tabular-nums">{shortDate(entry.entry_date)}</span>
                      <span className="line-clamp-2 text-sm">{entry.body}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <Typography type="body-sm" color="muted">
                No notes match “{query.trim()}”.
              </Typography>
            )
          ) : (
            <Typography type="body-sm" color="muted">
              Type at least two letters, or pick a theme.
            </Typography>
          )}
        </div>
      </Modal>

      <Modal isOpen={formOpen} onClose={closeForm} title="Edit note" size="md">
        <div className="flex flex-col gap-4">
          <Typography type="body-sm" color="muted">
            {formatLongDate(selectedDate)}
          </Typography>
          <div className="flex flex-col gap-1">
            <Label htmlFor="diary-title">Title</Label>
            <Input
              id="diary-title"
              fullWidth
              placeholder="Optional"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="diary-body">Note</Label>
            <TextArea id="diary-body" fullWidth rows={6} value={body} onChange={(e) => setBody(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Typography type="body-xs" color="muted">
              Mood
            </Typography>
            <MoodPicker value={mood} onChange={setMood} disabled={saving} />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button size="sm" variant="tertiary" isDisabled={saving} onPress={closeForm}>
              Cancel
            </Button>
            <Button size="sm" variant="primary" isPending={saving} isDisabled={saving} onPress={handleEditSave}>
              Save
            </Button>
          </div>
        </div>
      </Modal>
    </UserPageShell>
  );
}
