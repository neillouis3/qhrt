/**
 * Rewrites member-facing content stored in the database so it no longer mentions QHRT.
 * Uses the same rules as the code rebrand (scripts/rebrand-rules.mjs).
 *
 *   node scripts/rebrand-content.mjs            dry run: lists what would change, writes nothing
 *   node scripts/rebrand-content.mjs --apply    writes the changes
 *
 * Only authored content tables are touched. Member-written text (diary entries,
 * support messages, notes), billing events and the email log are left alone.
 */
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { rebrand } from './rebrand-rules.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const APPLY = process.argv.includes('--apply');

function loadEnv(file) {
  const text = readFileSync(join(root, file), 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

function fetchWithoutOpaqueBearer(apiKey) {
  return async (input, init) => {
    const headers = new Headers(init?.headers);
    if (
      (apiKey.startsWith('sb_publishable_') || apiKey.startsWith('sb_secret_')) &&
      headers.get('Authorization') === `Bearer ${apiKey}`
    ) {
      headers.delete('Authorization');
    }
    return fetch(input, { ...init, headers });
  };
}

loadEnv('.env.local');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.SUPABASE_SECRET_KEY?.trim();
if (!url || !key) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local');
  process.exit(1);
}
const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: fetchWithoutOpaqueBearer(key) },
});

/** Authored-content tables. `pk` is the column used to address a row. */
const TABLES = [
  { table: 'learning_modules', pk: 'id' },
  { table: 'module_lessons', pk: 'id' },
  { table: 'workbooks', pk: 'id' },
  { table: 'assessments', pk: 'id' },
  { table: 'faq_questions', pk: 'id' },
  { table: 'testimonials', pk: 'id' },
  { table: 'reflection_themes', pk: 'id' },
  { table: 'reflection_clarifiers', pk: 'id' },
  { table: 'announcements', pk: 'id' },
  { table: 'notifications', pk: 'id' },
  { table: 'module_achievement_badges', pk: 'id' },
  { table: 'readiness_scoring_rules', pk: 'id' },
  { table: 'support_saved_replies', pk: 'id' },
  { table: 'offer_overrides', pk: 'id' },
  { table: 'app_settings', pk: 'key' },
];

/** Columns that identify a row or a code path. Never rewritten. */
const SKIP_COLUMNS = new Set(['id', 'key', 'slug', 'email', 'user_id', 'created_by', 'updated_by', 'role', 'kind', 'type']);

let changedLeafCount = 0;

function walk(value) {
  if (typeof value === 'string') {
    if (!value.includes('QHRT')) return value;
    // A bare identifier such as a mapping name is code, not copy.
    if (/^[A-Za-z0-9_.:-]+$/.test(value)) return value;
    const next = rebrand(value, 'content');
    if (next !== value) changedLeafCount += 1;
    return next;
  }
  if (Array.isArray(value)) return value.map(walk);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = walk(v);
    return out;
  }
  return value;
}

const PAGE = 500;
let totalRows = 0;
let totalLeaves = 0;
const remaining = [];

for (const { table, pk } of TABLES) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from(table).select('*').range(from, from + PAGE - 1);
    if (error) {
      console.log(`- ${table}: skipped (${error.message})`);
      break;
    }
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  if (!rows.length) continue;

  let tableRows = 0;
  let tableLeaves = 0;
  for (const row of rows) {
    const patch = {};
    const before = changedLeafCount;
    for (const [column, value] of Object.entries(row)) {
      if (SKIP_COLUMNS.has(column) || value == null) continue;
      const next = walk(value);
      if (JSON.stringify(next) !== JSON.stringify(value)) patch[column] = next;
    }
    const leaves = changedLeafCount - before;
    if (!Object.keys(patch).length) continue;
    tableRows += 1;
    tableLeaves += leaves;
    const label = row.title ?? row.name ?? row.label ?? row.question ?? row[pk];
    console.log(`  ${table} · ${String(label).slice(0, 70)} · ${Object.keys(patch).join(', ')}`);
    if (APPLY) {
      const { error } = await supabase.from(table).update(patch).eq(pk, row[pk]);
      if (error) console.log(`    FAILED: ${error.message}`);
    }
    for (const column of Object.keys(patch)) {
      if (JSON.stringify(patch[column]).includes('QHRT')) remaining.push(`${table}.${column} (${row[pk]})`);
    }
  }
  totalRows += tableRows;
  totalLeaves += tableLeaves;
  console.log(`${table}: ${tableRows} of ${rows.length} rows ${APPLY ? 'updated' : 'would change'}`);
}

console.log(
  `\n${APPLY ? 'Updated' : 'Would update'} ${totalRows} rows (${totalLeaves} pieces of text).` +
    (APPLY ? '' : ' Run again with --apply to write the changes.')
);
if (remaining.length) {
  console.log('\nStill mention QHRT after rewrite (review by hand):');
  for (const item of remaining) console.log(`  ${item}`);
}
