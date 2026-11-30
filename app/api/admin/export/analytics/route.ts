import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { GET as analyticsGET } from '@/app/api/admin/analytics/route';
import type { AnalyticsData } from '@/components/admin/adminAnalytics';
import { logAdminAction, requireOwner } from '@/lib/adminAccess';
import { apiError } from '@/lib/apiError';
import { csvResponse, toCsv } from '@/lib/csv';

/** Daily series plus window totals from Insights. */
export async function GET(request: NextRequest) {
  const actor = await requireOwner(request);
  if (actor instanceof NextResponse) return actor;

  try {
    const res = await analyticsGET(request);
    if (!res.ok) return res;
    const data = (await res.json()) as AnalyticsData;

    const rows: (string | number | null)[][] = [];
    const app = data.app;
    if (app) {
      rows.push(['total', 'members', '', app.members]);
      rows.push(['total', 'intake_done', '', app.intake]);
      rows.push(['total', 'have_access', '', app.accessNow]);
      for (const [label, window] of [
        ['last_7_days', app.days7],
        ['last_30_days', app.days30],
      ] as const) {
        rows.push([label, 'active', '', window.active]);
        rows.push([label, 'signups', '', window.signups]);
        rows.push([label, 'intake', '', window.intake]);
        rows.push([label, 'grants', '', window.grants]);
        rows.push([label, 'reflections_started', '', window.reflections.started]);
        rows.push([label, 'reflections_finished', '', window.reflections.finished]);
        for (const area of window.areas) {
          rows.push([label, `area_${area.key}`, '', area.count]);
          rows.push([label, `area_${area.key}_people`, '', area.people]);
        }
        for (const mod of window.modules) {
          rows.push([label, 'module_lessons', mod.title, mod.lessons]);
          rows.push([label, 'module_people', mod.title, mod.people]);
          rows.push([label, 'module_finishes', mod.title, mod.finishes]);
          rows.push([label, 'module_certificates', mod.title, mod.certificates]);
        }
      }
      for (const [key, series] of Object.entries(app.series)) {
        for (const point of series) rows.push(['daily', key, point.date, point.count]);
      }
    }
    for (const point of data.practice?.moodByDay ?? []) {
      rows.push(['daily', 'avg_mood', point.date, point.avg]);
    }

    void logAdminAction(actor.id, 'export.csv', 'Exported Insights');
    return csvResponse('qhrt-insights', toCsv(['scope', 'metric', 'detail', 'value'], rows));
  } catch (err) {
    return apiError(err, '[api/admin/export/analytics] GET');
  }
}
