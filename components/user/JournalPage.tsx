'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Button, Input, Label, TextArea, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  BookOpen01Icon,
  Cancel01Icon,
  CheckListIcon,
  Delete02Icon,
  PencilEdit02Icon,
  Search01Icon,
  ReloadIcon,
} from '@hugeicons/core-free-icons';
import Modal from '@/components/ui/Modal';
import UserPageShell from '@/components/layout/UserPageShell';
import { JournalSkeleton } from '@/components/layout/PageSkeleton';
import { formatLongDate, parseDateKey, toDateKey } from '@/lib/dateKey';
import { moodLabel } from '@/lib/diaryStats';
import { DIARY_PROMPTS, promptForDate, type DiaryPrompt } from '@/lib/diaryPrompts';
import { splitThemes, themesIn, wordCount } from '@/lib/diaryThemes';
import { isHomeCheckInDiaryEntry } from '@/lib/homeCheckIn';
import { DIARY_MOODS, type DiaryCompletion, type DiaryEntry, type DiaryMood } from '@/lib/types/diary';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const KIND_LABEL: Record<DiaryCompletion['kind'], string> = {
  assessment: 'Finished a workbook',
  module: 'Finished a chapter',
};

const MOOD_TONE: Record<DiaryMood, string> = {
  1: 'oklch(0.56 0.09 285)',
  2: 'oklch(0.63 0.1 245)',
  3: 'oklch(0.68 0.07 195)',
  4: 'oklch(0.73 0.13 150)',
  5: 'oklch(0.8 0.14 80)',
};

function moodTint(mood: DiaryMood, amount: number): string {
  return `color-mix(in oklch, ${MOOD_TONE[mood]} ${amount}%, transparent)`;
}

const PROMPT_TITLES = new Set(DIARY_PROMPTS.map((prompt) => prompt.text));

const LOOK_BACK = [
  { label: 'A week ago', days: 7, months: 0 },
  { label: 'A month ago', days: 0, months: 1 },
  { label: 'A year ago', days: 0, months: 12 },
] as const;

type TimelineItem =
  | { type: 'note'; at: string; entry: DiaryEntry }
  | { type: 'done'; at: string; item: DiaryCompletion };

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

function MoodScale({
  value,
  onChange,
  disabled,
}: {
  value: DiaryMood | null;
  onChange: (mood: DiaryMood | null) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Mood">
      {DIARY_MOODS.map((item) => {
        const active = value === item.value;
        return (
          <button
            key={item.value}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={() => onChange(active ? null : item.value)}
            style={active ? { backgroundColor: moodTint(item.value, 22) } : undefined}
            className={`flex flex-col items-center gap-2 rounded-xl px-1 py-3 text-xs transition-colors disabled:opacity-50 ${
              active ? 'text-foreground' : 'text-muted hover:bg-default/50 hover:text-foreground'
            }`}
          >
            <span
              className="size-6 rounded-full transition-transform"
              style={{
                backgroundColor: MOOD_TONE[item.value],
                opacity: active || value == null ? 1 : 0.35,
                transform: active ? 'scale(1.1)' : undefined,
              }}
              aria-hidden
            />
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
            className="text-brand hover:opacity-70"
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

function IconButton({
  label,
  icon,
  onClick,
  disabled,
}: {
  label: string;
  icon: typeof ArrowLeft01Icon;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-default/50 hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
    >
      <HugeiconsIcon icon={icon} size={16} strokeWidth={1.5} />
    </button>
  );
}

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-2xl font-medium tracking-tight tabular-nums">{value}</span>
      <span className="text-xs text-muted">{label}</span>
    </div>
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
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function shortDate(key: string): string {
  return parseDateKey(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function weekdayOf(key: string): string {
  return parseDateKey(key).toLocaleDateString(undefined, { weekday: 'long' });
}

function monthDayOf(key: string): string {
  return parseDateKey(key).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
}

function monthPrefix(month: Date): string {
  return `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
}

export default function JournalPage() {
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
          if (!res.ok) throw new Error('Failed to load journal');
          const data = await res.json();
          setError(null);
          setEntries(data.entries ?? []);
          setCompletions(data.completions ?? []);
        })
        .catch((err) => {
          console.error('[Journal] Failed to fetch data:', err);
          setError(err instanceof Error ? err.message : 'Unknown error');
        })
        .finally(() => setLoading(false)),
    []
  );

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const param = new URLSearchParams(window.location.search).get('date');
    if (param && /^\d{4}-\d{2}-\d{2}$/.test(param) && param <= toDateKey(new Date())) {
      setSelectedDate(param);
      setMonth(startOfMonth(parseDateKey(param)));
      setComposer(readDraft(param));
    }
  }, []);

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
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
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

  const monthStats = useMemo(
    () => ({
      daysWritten: new Set(monthNotes.map((entry) => entry.entry_date)).size,
      words: monthNotes.reduce((sum, entry) => sum + wordCount(entry.body), 0),
    }),
    [monthNotes],
  );

  const timeline = useMemo<TimelineItem[]>(() => {
    const dayNotes = notesByDate.get(selectedDate) ?? [];
    const dayDone = completions.filter((item) => toDateKey(item.at) === selectedDate);
    return [
      ...dayNotes.map((entry) => ({ type: 'note' as const, at: entry.created_at, entry })),
      ...dayDone.map((item) => ({ type: 'done' as const, at: item.at, item })),
    ].sort((a, b) => b.at.localeCompare(a.at));
  }, [completions, notesByDate, selectedDate]);

  const lookBack = useMemo(
    () =>
      LOOK_BACK.flatMap((item) => {
        const key = shiftDateKey(selectedDate, -item.days, -item.months);
        const note = notesByDate.get(key)?.[0];
        return note ? [{ label: item.label, key, note }] : [];
      }),
    [notesByDate, selectedDate]
  );

  const promptChoices = [0, 1].map((step) => promptForDate(selectedDate, promptOffset + step));

  const trimmedQuery = query.trim().toLowerCase();
  const themeQuery = trimmedQuery.startsWith('#') ? trimmedQuery.slice(1) : null;
  const searching = trimmedQuery.length >= 2;
  const searchResults = useMemo(() => {
    if (!searching) return [];
    return notes
      .filter((entry) => {
        const text = `${entry.title ?? ''} ${entry.body}`;
        return themeQuery ? themesIn(text).includes(themeQuery) : text.toLowerCase().includes(trimmedQuery);
      })
      .sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.created_at.localeCompare(a.created_at));
  }, [notes, searching, themeQuery, trimmedQuery]);

  const changeDate = (key: string) => {
    if (key > todayKey) return;
    setQuery('');
    if (key === selectedDate) return;
    setSelectedDate(key);
    setComposer(readDraft(key));
    setComposerMood(null);
    setActivePrompt(null);
    setPromptOffset(0);
  };

  const selectDate = (key: string) => {
    changeDate(key);
    setMonth(startOfMonth(parseDateKey(key)));
  };

  const updateComposer = (text: string) => {
    setComposer(text);
    writeDraft(selectedDate, text);
  };

  const answerPrompt = (next: DiaryPrompt) => {
    setActivePrompt(next);
    composerRef.current?.focus();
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
    return <JournalSkeleton />;
  }

  const words = wordCount(composer);
  const noteCount = timeline.filter((item) => item.type === 'note').length;

  return (
    <UserPageShell wide="75">
      <div className="flex flex-col gap-8">
        {error ? (
          <Typography type="body-sm" className="text-danger">
            {error}
          </Typography>
        ) : null}

        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-16">
          <aside className="order-2 flex flex-col gap-10 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1">
            <div className="relative w-full">
              <HugeiconsIcon
                icon={Search01Icon}
                size={16}
                strokeWidth={1.5}
                className="pointer-events-none absolute start-3 top-1/2 z-10 -translate-y-1/2 text-muted"
              />
              <Input
                aria-label="Search journal"
                fullWidth
                placeholder="Search notes or #themes"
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
            <section className="flex flex-col gap-3">
              <p className="text-sm font-medium">{monthName} so far</p>
              <div className="grid grid-cols-3 gap-4">
                <Stat value={streak} label="day streak" />
                <Stat value={monthStats.daysWritten} label={monthStats.daysWritten === 1 ? 'day written' : 'days written'} />
                <Stat value={monthStats.words.toLocaleString()} label="words" />
              </div>
            </section>

            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium">{monthLabel}</p>
                <div className="flex items-center">
                  <IconButton
                    label="Previous month"
                    icon={ArrowLeft01Icon}
                    onClick={() => setMonth((current) => addMonths(current, -1))}
                  />
                  <IconButton
                    label="Next month"
                    icon={ArrowRight01Icon}
                    disabled={monthPrefix(month) >= todayKey.slice(0, 7)}
                    onClick={() => setMonth((current) => addMonths(current, 1))}
                  />
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {WEEKDAYS.map((day) => (
                  <span key={day} className="flex h-6 items-center justify-center text-xs text-muted">
                    {day}
                  </span>
                ))}
                {calendarDays.map((cell, index) => {
                  if (!cell) return <div key={`empty-${index}`} className="aspect-square" />;
                  const isSelected = !searching && cell.key === selectedDate;
                  const isCellToday = cell.key === todayKey;
                  const isFuture = cell.key > todayKey;
                  const hasNote = !isFuture && notesByDate.has(cell.key);
                  const dayMood = hasNote ? moodByDate.get(cell.key) : undefined;
                  const style: CSSProperties | undefined = dayMood
                    ? { backgroundColor: moodTint(dayMood, isSelected ? 45 : 28) }
                    : undefined;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      disabled={isFuture}
                      onClick={() => changeDate(cell.key)}
                      style={style}
                      className={`flex aspect-square items-center justify-center rounded-full text-sm tabular-nums transition-colors ${
                        isFuture
                          ? 'cursor-default text-muted opacity-30'
                          : isSelected
                            ? `font-medium ring-2 ring-foreground ring-inset ${dayMood ? '' : 'bg-default/50'}`
                            : dayMood
                              ? 'hover:opacity-80'
                              : hasNote
                                ? 'bg-default/50 hover:bg-default/70'
                                : 'text-muted hover:bg-default/30 hover:text-foreground'
                      } ${isCellToday && !isSelected ? 'font-medium text-brand' : ''}`}
                      aria-current={isCellToday ? 'date' : undefined}
                      aria-pressed={isSelected}
                      aria-label={[
                        String(cell.day),
                        isCellToday ? 'today' : null,
                        hasNote ? 'has notes' : null,
                        dayMood ? moodLabel(dayMood) : null,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1.5 pt-1">
                {DIARY_MOODS.map((item) => (
                  <span key={item.value} className="flex items-center gap-1.5 text-xs text-muted">
                    <span className="size-2 rounded-full" style={{ backgroundColor: MOOD_TONE[item.value] }} aria-hidden />
                    {item.label}
                  </span>
                ))}
              </div>
            </section>

            {themes.length > 0 ? (
              <section className="flex flex-col gap-2">
                <p className="px-3 text-sm font-medium">Themes</p>
                <div className="flex flex-col">
                  {themes.map(([theme, count]) => {
                    const selected = themeQuery === theme;
                    return (
                      <button
                        key={theme}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setQuery(selected ? '' : `#${theme}`)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-start text-sm transition-colors ${
                          selected ? 'bg-default/50 text-foreground' : 'text-muted hover:bg-default/30 hover:text-foreground'
                        }`}
                      >
                        #{theme}
                        <span className="text-xs tabular-nums opacity-70">{count}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ) : null}

            <section className="flex flex-col gap-3">
              <div
                className="mt-2 flex h-14 items-end gap-[3px]"
                role="img"
                aria-label={`Mood for each day of ${monthLabel}`}
              >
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
                        className={`w-full rounded-full ${dayMood ? '' : 'bg-foreground/10'}`}
                        style={{
                          height: dayMood ? `${dayMood * 20}%` : '3px',
                          backgroundColor: dayMood ? MOOD_TONE[dayMood] : undefined,
                          opacity: dayMood && cell.key !== selectedDate ? 0.75 : 1,
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            </section>
          </aside>

          {searching ? (
            <section className="flex min-w-0 flex-col gap-5 lg:col-start-1 lg:row-start-1">
              <div className="flex items-baseline justify-between gap-4">
                <Typography type="h5" weight="normal">
                  {themeQuery ? `#${themeQuery}` : `Results for “${query.trim()}”`}
                </Typography>
                <span className="text-sm text-muted tabular-nums">
                  {searchResults.length} {searchResults.length === 1 ? 'note' : 'notes'}
                </span>
              </div>
              {searchResults.length > 0 ? (
                <ul className="-mx-3 flex flex-col gap-1">
                  {searchResults.map((entry) => (
                    <li key={entry.id}>
                      <button
                        type="button"
                        onClick={() => selectDate(entry.entry_date)}
                        className="flex w-full gap-4 rounded-xl px-3 py-3 text-start transition-colors hover:bg-default/30"
                      >
                        <span className="w-24 shrink-0 pt-0.5 text-xs text-muted tabular-nums">
                          {shortDate(entry.entry_date)}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          {entry.title ? <span className="text-sm font-medium">{entry.title}</span> : null}
                          <span className="line-clamp-2 text-sm leading-6">{entry.body}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex flex-col items-start gap-3 py-10">
                  <Typography type="body-sm" color="muted">
                    No notes match “{query.trim()}”.
                  </Typography>
                  <button type="button" onClick={() => setQuery('')} className="text-sm text-brand hover:opacity-70">
                    Back to {isToday ? 'today' : shortDate(selectedDate)}
                  </button>
                </div>
              )}
            </section>
          ) : (
            <section className="flex min-w-0 flex-col gap-10 lg:col-start-1 lg:row-start-1">
              <div className="flex items-end justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <Typography type="h3" weight="normal">
                    {isToday ? 'Today' : weekdayOf(selectedDate)}
                  </Typography>
                  <Typography type="body-sm" color="muted">
                    {isToday ? formatLongDate(selectedDate) : monthDayOf(selectedDate)}
                  </Typography>
                </div>
                <div className="flex items-center gap-1">
                  {isToday ? null : (
                    <button
                      type="button"
                      onClick={() => selectDate(todayKey)}
                      className="rounded-full px-3 py-1 text-sm text-brand transition-opacity hover:opacity-70"
                    >
                      Today
                    </button>
                  )}
                  <IconButton
                    label="Previous day"
                    icon={ArrowLeft01Icon}
                    onClick={() => selectDate(shiftDateKey(selectedDate, -1))}
                  />
                  <IconButton
                    label="Next day"
                    icon={ArrowRight01Icon}
                    disabled={isToday}
                    onClick={() => selectDate(shiftDateKey(selectedDate, 1))}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-3">
                <p className="text-sm font-medium">{isToday ? 'How are you feeling?' : 'How did this day feel?'}</p>
                <MoodScale value={composerMood} onChange={setComposerMood} disabled={saving} />
              </div>

              {activePrompt ? (
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium leading-6">{activePrompt.text}</p>
                  <button
                    type="button"
                    onClick={() => setActivePrompt(null)}
                    className="shrink-0 text-sm text-muted transition-colors hover:text-foreground"
                  >
                    Write freely
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <p className="text-sm text-muted">Start with a question</p>
                  <div className="flex items-center gap-2">
                    <div className="flex min-w-0 items-center gap-2 overflow-x-auto">
                      {promptChoices.map((item) => (
                        <button
                          key={item.text}
                          type="button"
                          onClick={() => answerPrompt(item)}
                          className="shrink-0 whitespace-nowrap rounded-full bg-default/40 px-3 py-1.5 text-sm leading-5 transition-colors hover:bg-default/60"
                        >
                          {item.text}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPromptOffset((current) => current + 2)}
                      aria-label="Shuffle questions"
                      title="Shuffle"
                      className="grid size-8 shrink-0 place-items-center rounded-full bg-default/40 text-muted transition-colors hover:bg-default/60 hover:text-foreground"
                    >
                      <HugeiconsIcon icon={ReloadIcon} size={16} strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              )}

              <section
                aria-label="New note"
                className="flex flex-col gap-6 rounded-2xl bg-default/30 p-5 transition-colors focus-within:bg-default/40"
              >
                <div className="flex flex-col gap-2">
                  <textarea
                    ref={composerRef}
                    id="journal-composer"
                    rows={5}
                    aria-label="Note"
                    placeholder={
                      activePrompt ? 'Start writing…' : isToday ? 'What happened today?' : 'What happened on this day?'
                    }
                    value={composer}
                    disabled={saving}
                    onChange={(e) => updateComposer(e.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                        event.preventDefault();
                        void handleComposerSave();
                      }
                    }}
                    className="w-full resize-none bg-transparent text-sm leading-6 outline-none placeholder:text-muted/70"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  {composer.trim() ? (
                    <span className="text-xs text-muted tabular-nums">
                      {`${words} ${words === 1 ? 'word' : 'words'} · Draft saved`}
                    </span>
                  ) : null}
                  <div className="ms-auto flex items-center gap-3">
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
              </section>
              </div>

              <section className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between gap-4">
                  <p className="text-sm font-medium">{isToday ? 'Earlier today' : 'On this day'}</p>
                  {noteCount > 0 ? (
                    <span className="text-sm text-muted tabular-nums">
                      {noteCount} {noteCount === 1 ? 'note' : 'notes'}
                    </span>
                  ) : null}
                </div>

                {timeline.length > 0 ? (
                  <ol className="-mx-3 flex flex-col gap-1">
                    {timeline.map((row) =>
                      row.type === 'note' ? (
                        <NoteRow
                          key={row.entry.id}
                          entry={row.entry}
                          deleting={deletingId === row.entry.id}
                          onEdit={() => openEdit(row.entry)}
                          onDelete={() => handleDelete(row.entry.id)}
                          onTheme={(theme) => setQuery(`#${theme}`)}
                        />
                      ) : (
                        <li key={`${row.item.kind}-${row.item.id}`} className="flex items-center gap-4 px-3 py-2">
                          <span className="w-16 shrink-0 text-xs text-muted tabular-nums">{timeOf(row.at)}</span>
                          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-default/50 text-muted">
                            <HugeiconsIcon
                              icon={row.item.kind === 'module' ? BookOpen01Icon : CheckListIcon}
                              size={14}
                              strokeWidth={1.5}
                            />
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm text-muted">
                            {KIND_LABEL[row.item.kind]} · <span className="text-foreground">{row.item.title}</span>
                          </span>
                        </li>
                      )
                    )}
                  </ol>
                ) : (
                  <Typography type="body-sm" color="muted">
                    {isToday
                      ? 'Notes you save and chapters you finish today will show up here.'
                      : 'Nothing was written or finished on this day.'}
                  </Typography>
                )}
              </section>

              {lookBack.length > 0 ? (
                <section className="flex flex-col gap-3">
                  <p className="text-sm font-medium">Looking back</p>
                  <ul className="-mx-3 grid gap-1 sm:grid-cols-2">
                    {lookBack.map((item) => (
                      <li key={item.label}>
                        <button
                          type="button"
                          onClick={() => selectDate(item.key)}
                          className="flex w-full flex-col gap-1.5 rounded-xl px-3 py-3 text-start transition-colors hover:bg-default/30"
                        >
                          <span className="text-xs text-muted">
                            {item.label}, {shortDate(item.key)}
                          </span>
                          <span className="line-clamp-3 text-sm leading-6">{item.note.body}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </section>
          )}
        </div>
      </div>

      <Modal isOpen={formOpen} onClose={closeForm} title="Edit note" size="md">
        <div className="flex flex-col gap-4">
          <Typography type="body-sm" color="muted">
            {formatLongDate(selectedDate)}
          </Typography>
          <div className="flex flex-col gap-1">
            <Label htmlFor="journal-title">Title</Label>
            <Input
              id="journal-title"
              fullWidth
              placeholder="Optional"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="journal-body">Note</Label>
            <TextArea id="journal-body" fullWidth rows={6} value={body} onChange={(e) => setBody(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Typography type="body-xs" color="muted">
              Mood
            </Typography>
            <MoodScale value={mood} onChange={setMood} disabled={saving} />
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

function NoteRow({
  entry,
  deleting,
  onEdit,
  onDelete,
  onTheme,
}: {
  entry: DiaryEntry;
  deleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onTheme: (theme: string) => void;
}) {
  const fromPrompt = entry.title != null && PROMPT_TITLES.has(entry.title);
  const moodText = moodLabel(entry.mood);
  return (
    <li className="group flex gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-default/30">
      <span className="w-16 shrink-0 pt-0.5 text-xs text-muted tabular-nums">{timeOf(entry.created_at)}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {entry.title ? (
          <p className={fromPrompt ? 'text-sm text-muted italic' : 'text-sm font-medium'}>{entry.title}</p>
        ) : null}
        <NoteBody text={entry.body} onTheme={onTheme} />
        {entry.mood && moodText ? (
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <span className="size-2 rounded-full" style={{ backgroundColor: MOOD_TONE[entry.mood] }} aria-hidden />
            Felt {moodText.toLowerCase()}
          </span>
        ) : null}
      </div>
      <div className="flex shrink-0 items-start gap-0.5 opacity-100 transition-opacity lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
        <IconButton label="Edit note" icon={PencilEdit02Icon} onClick={onEdit} />
        <IconButton label="Delete note" icon={Delete02Icon} disabled={deleting} onClick={onDelete} />
      </div>
    </li>
  );
}
