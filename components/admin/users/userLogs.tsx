'use client';

import type { ReactNode } from 'react';
import { Table } from '@heroui/react';
import { ContentDirectory } from '@/components/admin/content/shared/ContentDirectory';
import { USER_LOGS, type UserLogSlug } from '@/components/admin/users/userLogPaths';
import { moodLabel } from '@/lib/diaryStats';
import type { DiaryMood } from '@/lib/types/diary';

export type UserLogs = {
  journal: { id: string; date: string; title: string; body: string; mood: number | null }[];
  lessons: { id: string; title: string; at: string }[];
  questionnaires: { id: string; title: string; outcome: string | null; at: string }[];
  reflections: { id: string; theme: string; status: string; at: string }[];
  moods: { id: string; score: number | null; at: string }[];
  ratings: { id: string; rating: number | null; at: string }[];
};

export function userLogCount(logs: UserLogs, slug: UserLogSlug): number {
  if (slug === 'journal') return logs.journal.length;
  if (slug === 'lessons') return logs.lessons.length;
  if (slug === 'questionnaires') return logs.questionnaires.length;
  if (slug === 'reflections') return logs.reflections.length;
  if (slug === 'mood') return logs.moods.length;
  return logs.ratings.length;
}

function formatWhen(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatDay(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function excerpt(body: string): string {
  const line = body.replace(/\s+/g, ' ').trim();
  if (line.length <= 140) return line;
  return `${line.slice(0, 137)}…`;
}

export function UserLogTable({ slug, logs }: { slug: UserLogSlug; logs: UserLogs }) {
  if (slug === 'journal') {
    return (
      <LogTable label="Journal logs" empty="No journal entries." columns={['Entry', 'Date', 'Mood']}>
        {logs.journal.map((entry) => (
          <Table.Row key={entry.id} id={entry.id}>
            <Table.Cell>
              <span className="block">{entry.title}</span>
              {entry.body ? <span className="mt-0.5 block text-xs text-muted">{excerpt(entry.body)}</span> : null}
            </Table.Cell>
            <Table.Cell>{formatDay(entry.date)}</Table.Cell>
            <Table.Cell>{entry.mood ? moodLabel(entry.mood as DiaryMood) ?? '—' : '—'}</Table.Cell>
          </Table.Row>
        ))}
      </LogTable>
    );
  }
  if (slug === 'lessons') {
    return (
      <LogTable label="Lesson logs" empty="No lessons finished." columns={['Lesson', 'Finished']}>
        {logs.lessons.map((entry) => (
          <Table.Row key={entry.id} id={entry.id}>
            <Table.Cell>{entry.title}</Table.Cell>
            <Table.Cell>{formatWhen(entry.at)}</Table.Cell>
          </Table.Row>
        ))}
      </LogTable>
    );
  }
  if (slug === 'questionnaires') {
    return (
      <LogTable label="Questionnaire logs" empty="No questionnaires submitted." columns={['Questionnaire', 'Result', 'When']}>
        {logs.questionnaires.map((entry) => (
          <Table.Row key={entry.id} id={entry.id}>
            <Table.Cell>{entry.title}</Table.Cell>
            <Table.Cell>{entry.outcome || '—'}</Table.Cell>
            <Table.Cell>{formatWhen(entry.at)}</Table.Cell>
          </Table.Row>
        ))}
      </LogTable>
    );
  }
  if (slug === 'reflections') {
    return (
      <LogTable label="Reflection logs" empty="No reflections." columns={['Theme', 'Status', 'When']}>
        {logs.reflections.map((entry) => (
          <Table.Row key={entry.id} id={entry.id}>
            <Table.Cell>{entry.theme}</Table.Cell>
            <Table.Cell>{entry.status === 'COMPLETED' ? 'Finished' : 'In progress'}</Table.Cell>
            <Table.Cell>{formatWhen(entry.at)}</Table.Cell>
          </Table.Row>
        ))}
      </LogTable>
    );
  }
  if (slug === 'mood') {
    return (
      <LogTable label="Mood logs" empty="No mood logs." columns={['Score', 'When']}>
        {logs.moods.map((entry) => (
          <Table.Row key={entry.id} id={entry.id}>
            <Table.Cell>{entry.score ?? '—'}</Table.Cell>
            <Table.Cell>{formatWhen(entry.at)}</Table.Cell>
          </Table.Row>
        ))}
      </LogTable>
    );
  }
  return (
    <LogTable label="Rating logs" empty="No session ratings." columns={['Rating', 'When']}>
      {logs.ratings.map((entry) => (
        <Table.Row key={entry.id} id={entry.id}>
          <Table.Cell>{entry.rating ?? '—'}</Table.Cell>
          <Table.Cell>{formatWhen(entry.at)}</Table.Cell>
        </Table.Row>
      ))}
    </LogTable>
  );
}

function LogTable({
  label,
  empty,
  columns,
  children,
}: {
  label: string;
  empty: string;
  columns: string[];
  children: ReactNode;
}) {
  return (
    <ContentDirectory>
      <Table variant="secondary">
        <Table.ScrollContainer>
          <Table.Content aria-label={label}>
            <Table.Header>
              {columns.map((column, index) => (
                <Table.Column key={column} isRowHeader={index === 0}>
                  {column}
                </Table.Column>
              ))}
            </Table.Header>
            <Table.Body renderEmptyState={() => empty}>{children}</Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
    </ContentDirectory>
  );
}
