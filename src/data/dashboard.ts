import type { Late, Mark } from './checklists';
import type { Db } from './db';
import { displayName } from './names';

export type CountKey = 'P' | 'A' | 'LATE' | 'TO' | 'PLS' | 'LEAVE' | 'OFFSET' | 'UNMARKED';
export type Counts = Record<CountKey, number>;
export type DashboardFilter = { officeId?: number; statusId?: number };

// Fixed SQL per count. Late/UT counts only under Present (spec US-13).
const WHEN: Record<CountKey, string> = {
  P: "n.mark = 'P'",
  A: "n.mark = 'A'",
  LATE: "n.mark = 'P' AND n.late IS NOT NULL",
  TO: "n.mark = 'TO'",
  PLS: "n.mark = 'PLS'",
  LEAVE: "n.mark = 'LEAVE'",
  OFFSET: "n.mark = 'OFFSET'",
  UNMARKED: 'n.id IS NOT NULL AND n.mark IS NULL',
};
const KEYS = Object.keys(WHEN) as CountKey[];

// Each Office's latest Checklist on the date: an earlier one the same day is never counted.
const LATEST = `latest AS (
  SELECT c.id, c.office_id, c.time FROM checklists c
  WHERE c.date = ? AND c.time = (SELECT MAX(c2.time) FROM checklists c2 WHERE c2.office_id = c.office_id AND c2.date = c.date))`;

export async function dashboard(
  db: Db,
  date: string,
  filter: DashboardFilter,
): Promise<{ totals: Counts; offices: { id: number; name: string; time: string | null; counts: Counts }[] }> {
  const rows = await db.getAllAsync<any>(
    `WITH ${LATEST}
     SELECT o.id, o.name, l.time, ${KEYS.map((k) => `SUM(CASE WHEN ${WHEN[k]} THEN 1 ELSE 0 END) AS "${k}"`).join(', ')}
     FROM offices o LEFT JOIN latest l ON l.office_id = o.id
     LEFT JOIN entries n ON n.checklist_id = l.id AND (? IS NULL OR n.status_id = ?)
     WHERE o.archived_at IS NULL AND (? IS NULL OR o.id = ?)
     GROUP BY o.id ORDER BY o.sort_order`,
    date, filter.statusId ?? null, filter.statusId ?? null, filter.officeId ?? null, filter.officeId ?? null,
  );
  const totals = Object.fromEntries(KEYS.map((k) => [k, 0])) as Counts;
  const offices = rows.map((r) => {
    const counts = Object.fromEntries(KEYS.map((k) => [k, r[k] ?? 0])) as Counts;
    for (const k of KEYS) totals[k] += counts[k];
    return { id: r.id, name: r.name, time: r.time ?? null, counts };
  });
  return { totals, offices };
}

export async function dashboardNames(
  db: Db,
  date: string,
  key: CountKey | 'ALL',
  filter: DashboardFilter,
): Promise<{ name: string; office: string; status: string; remarks: string; mark: Mark | null; late: Late | null }[]> {
  const rows = await db.getAllAsync<any>(
    `WITH ${LATEST}
     SELECT e.first, e.middle, e.last, e.ext, o.name AS office, s.name AS status, n.remarks, n.mark, n.late
     FROM latest l JOIN offices o ON o.id = l.office_id JOIN entries n ON n.checklist_id = l.id
     JOIN employees e ON e.id = n.employee_id JOIN employment_statuses s ON s.id = n.status_id
     WHERE o.archived_at IS NULL AND ${key === 'ALL' ? '1' : WHEN[key]} AND (? IS NULL OR n.status_id = ?) AND (? IS NULL OR o.id = ?)
     ORDER BY o.sort_order, n.sort_no`,
    date, filter.statusId ?? null, filter.statusId ?? null, filter.officeId ?? null, filter.officeId ?? null,
  );
  return rows.map(({ first, middle, last, ext, office, status, remarks, mark, late }) => ({
    name: displayName({ first, middle, last, ext }), office, status, remarks, mark, late,
  }));
}

export function listStatuses(db: Db): Promise<{ id: number; name: string }[]> {
  return db.getAllAsync('SELECT id, name FROM employment_statuses WHERE archived_at IS NULL ORDER BY sort_order');
}
