import { strFromU8, unzipSync } from 'fflate';
import type { Checklist, Entry } from '../../src/data/checklists';
import { allOfficesHtml, checklistHtml, checklistXlsx, dailySummary, exportName, tabNames, workbookXlsx } from '../../src/export/sheet';

const entry = (no: number, patch: Partial<Entry> = {}): Entry => ({
  id: no, no, employeeId: no, name: `EMPLOYEE ${no}`, status: 'JOB ORDER',
  mark: null, late: null, timeIn: null, timeOut: null, remarks: '', ...patch,
});

// 10 Entries, like the HRMO tab: last Entry row 17, Daily Summary at rows 21, 23, 24.
const hrmo: Checklist = {
  id: 1, officeName: 'HRMO', date: '2026-12-07', time: '08:10', editedBy: 'Ana Cruz', editedAt: null,
  entries: [
    entry(1, { name: 'JOANNE M. ESTRADA', status: 'PERMANENT', mark: 'P', late: 'LATE', timeIn: '08:15', timeOut: '17:00' }),
    entry(2, { name: 'RELITA M. BARAYA', status: 'PERMANENT', mark: 'LEAVE', remarks: 'A&B <1>' }),
    entry(3, { name: 'JUAN D. PEÑA', mark: 'OFFSET' }),
    ...Array.from({ length: 7 }, (_, i) => entry(i + 4)),
  ],
};

const sheetXml = (c: Checklist) => strFromU8(unzipSync(checklistXlsx(c))['xl/worksheets/sheet1.xml']);
const cell = (xml: string, ref: string) => xml.match(new RegExp(`<c r="${ref}"[^>]*>(.*?)</c>`))?.[1] ?? '';
const text = (xml: string, ref: string) => cell(xml, ref).match(/<t[^>]*>(.*?)<\/t>/)?.[1] ?? cell(xml, ref).match(/<v>(.*?)<\/v>/)?.[1] ?? '';

test('file names are <Office>_<YYYY-MM-DD>_<HHMM> with forbidden characters replaced by "-"', () => {
  expect(exportName('HRMO', '2026-12-07', '08:10', 'xlsx')).toBe('HRMO_2026-12-07_0810.xlsx');
  expect(exportName('A/B: C', '2026-12-07', '13:05', 'pdf')).toBe('A-B- C_2026-12-07_1305.pdf');
});

test('Daily Summary counts every Entry in Total and Late plus UT in Late', () => {
  const entries = [...hrmo.entries, entry(11, { mark: 'P', late: 'UT' }), entry(12, { mark: 'A' }), entry(13, { mark: 'TO' }), entry(14, { mark: 'PLS' })];
  expect(dailySummary(entries)).toEqual({ total: 14, present: 2, absent: 1, late: 2, to: 1, pls: 1, leave: 1, offset: 1 });
  expect(dailySummary(hrmo.entries.map((e) => ({ ...e, mark: null, late: null })))).toEqual({
    total: 10, present: 0, absent: 0, late: 0, to: 0, pls: 0, leave: 0, offset: 0,
  });
});

test('the workbook holds the parts Excel needs', () => {
  expect(Object.keys(unzipSync(checklistXlsx(hrmo))).sort()).toEqual([
    '[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml',
  ]);
});

test('the sheet copies the HRMO tab header, columns, and page setup, plus Offset', () => {
  const x = sheetXml(hrmo);
  expect(text(x, 'A1')).toBe('LGU EMPLOYEES DAILY ATTENDANCE MONITORING SHEET');
  expect(text(x, 'A3')).toBe('LGU/Office: HRMO');
  expect(text(x, 'A4')).toBe('Date: December 7, 2026');
  expect(text(x, 'A5')).toBe('Time : 8:10 AM');
  const headers = 'ABCDEFGHIJKLM'.split('').map((col) => text(x, `${col}7`));
  expect(headers).toEqual(['No.', 'Name of Employee', 'Employment status', 'Time In', 'Time Out', 'Present ✓', 'Absent ✗', 'Late / Undertime', 'TO', 'PLS', 'Leave', 'Offset', 'Remarks']);
  expect(x).toContain('<mergeCell ref="A1:M1"/>');
  expect(x).toContain('<mergeCell ref="A21:H21"/>');
  expect(x).toContain('<pageMargins left="0.25" right="0.25" top="0.25" bottom="0.25" header="0" footer="0"/>');
  expect(x).toContain('<pageSetup paperSize="5" orientation="landscape" fitToWidth="1" fitToHeight="0"/>');
  expect(x).toContain('<pageSetUpPr fitToPage="1"/>');
  for (const [col, w] of [[1, 11.55], [2, 27.55], [3, 16], [4, 15.89], [5, 15.89], [6, 15.11], [7, 15.33], [8, 15.44], [9, 15.55], [10, 13.11], [11, 13], [12, 13], [13, 19]]) {
    expect(x).toContain(`<col min="${col}" max="${col}" width="${w}" customWidth="1"/>`);
  }
  for (const [r, h] of [[1, 31.2], [3, 18], [4, 18], [5, 18], [7, 31.2], [8, 26.25], [17, 26.25], [21, 18], [23, 28.8], [24, 33.75]]) {
    expect(x).toMatch(new RegExp(`<row r="${r}" ht="${h}" customHeight="1"`));
  }
});

test('each Entry row shows its number, name, times, ☑ for its mark and ☐ for the rest', () => {
  const x = sheetXml(hrmo);
  expect(['A8', 'B8', 'C8', 'D8', 'E8', 'F8', 'G8', 'H8', 'I8', 'J8', 'K8', 'L8'].map((r) => text(x, r))).toEqual([
    '1', 'JOANNE M. ESTRADA', 'PERMANENT', '8:15 AM', '5:00 PM', '☑', '☐', 'Late', '☐', '☐', '☐', '☐',
  ]);
  expect(text(x, 'K9')).toBe('☑');
  expect(text(x, 'M9')).toBe('A&amp;B &lt;1&gt;');
  expect(text(x, 'L10')).toBe('☑');
  expect(text(x, 'B10')).toBe('JUAN D. PEÑA');
  expect(text(x, 'A17')).toBe('10');
});

test('the Daily Summary block sits 4 rows below the last Entry with its counts', () => {
  const x = sheetXml(hrmo);
  expect(text(x, 'A21')).toBe('  Daily Summary');
  expect('ABCDEFGH'.split('').map((c) => text(x, `${c}23`))).toEqual(['Total Employees', 'Present', 'Absent', 'Late', 'TO', 'PLS', 'On Leave', 'Offset']);
  expect('ABCDEFGH'.split('').map((c) => text(x, `${c}24`))).toEqual(['10', '1', '0', '1', '0', '0', '1', '1']);
});

test('fonts match the HRMO tab', () => {
  const styles = strFromU8(unzipSync(checklistXlsx(hrmo))['xl/styles.xml']);
  expect(styles).toMatch(/<font><b\/><sz val="24"\/><name val="Calibri"\/><\/font>/);
  expect(styles).toMatch(/<font><sz val="12"\/><name val="Times New Roman"\/><\/font>/);
  expect(styles).toMatch(/<font><sz val="14"\/><name val="Arial"\/><\/font>/);
  expect(styles).toMatch(/<font><b\/><sz val="13.5"\/><name val="Calibri"\/><\/font>/);
});

test('the PDF page is Legal landscape with the same table, text escaped', () => {
  const html = checklistHtml(hrmo);
  expect(html).toContain('size: legal landscape');
  expect(html).toContain('margin: 0.25in');
  // Excel's fit-to-one-page-wide shrinks the HRMO widths (206.65 characters) to about 90% on Legal landscape.
  expect(html).toContain('zoom: 0.9');
  for (const h of ['No.', 'Name of Employee', 'Employment status', 'Time In', 'Time Out', 'Present ✓', 'Absent ✗', 'Late / Undertime', 'TO', 'PLS', 'Leave', 'Offset', 'Remarks', 'Total Employees', 'On Leave']) {
    expect(html).toContain(`>${h}<`);
  }
  expect(html).toContain('A&amp;B &lt;1&gt;');
  expect(html).toContain('JUAN D. PEÑA');
  expect(html).toContain('LGU/Office: HRMO');
  expect((html.match(/☑/g) ?? []).length).toBe(3);
});

test('"#" and "%" in an Office name are replaced too, so the file link stays valid', () => {
  expect(exportName('MSWD #1 100%', '2026-12-07', '08:10', 'pdf')).toBe('MSWD -1 100-_2026-12-07_0810.pdf');
});

test('control characters pasted into Remarks are dropped, so Excel can open the file', () => {
  const c = { ...hrmo, entries: [entry(1, { remarks: 'late\u000b bus\u0001' })] };
  expect(text(sheetXml(c), 'M8')).toBe('late bus');
  expect(checklistHtml(c)).toContain('late bus');
});

describe('All-Offices export', () => {
  const mswdo: Checklist = { ...hrmo, id: 2, officeName: 'MSWDO', time: '13:00', entries: hrmo.entries.slice(0, 2) };

  test('a workbook of 2 Checklists has one sheet per Office, in order', () => {
    const files = unzipSync(workbookXlsx([hrmo, mswdo]));
    expect(strFromU8(files['xl/worksheets/sheet1.xml'])).toContain('LGU/Office: HRMO');
    expect(strFromU8(files['xl/worksheets/sheet2.xml'])).toContain('LGU/Office: MSWDO');
    const book = strFromU8(files['xl/workbook.xml']);
    expect([...book.matchAll(/<sheet name="([^"]*)" sheetId="(\d+)" r:id="(rId\d+)"\/>/g)].map((m) => m.slice(1))).toEqual([
      ['HRMO', '1', 'rId1'],
      ['MSWDO', '2', 'rId2'],
    ]);
    const rels = strFromU8(files['xl/_rels/workbook.xml.rels']);
    expect(rels).toContain('Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"');
    expect(strFromU8(files['[Content_Types].xml']).match(/PartName="\/xl\/worksheets\/sheet\d\.xml"/g)).toHaveLength(2);
  });

  test('tab names drop forbidden characters, fit 31 characters, are never empty, and never repeat', () => {
    expect(tabNames(['HRMO', 'A/B:C', '', 'X'.repeat(40), 'HRMO'])).toEqual(['HRMO', 'A-B-C', 'Office', 'X'.repeat(31), 'HRMO (2)']);
    expect(tabNames(['HRMO', 'hrmo', 'HRMO'])).toEqual(['HRMO', 'hrmo (2)', 'HRMO (3)']);
    expect(tabNames(['Y'.repeat(31), 'Y'.repeat(31)])).toEqual(['Y'.repeat(31), `${'Y'.repeat(27)} (2)`]);
    // Excel also refuses an apostrophe at either end, the reserved name History, and half of an emoji.
    expect(tabNames(["'NEW' ANNEX'", 'history', `${'Z'.repeat(30)}😀`])).toEqual(["NEW' ANNEX", 'history (2)', 'Z'.repeat(30)]);
  });

  test('the PDF starts each Office after the first on a new page', () => {
    const html = allOfficesHtml([hrmo, mswdo]);
    expect(html.match(/<h1>LGU EMPLOYEES DAILY ATTENDANCE MONITORING SHEET<\/h1>/g)).toHaveLength(2);
    expect(html.match(/page-break-before: always/g)).toHaveLength(1);
    expect(html.indexOf('LGU/Office: HRMO')).toBeLessThan(html.indexOf('LGU/Office: MSWDO'));
  });
});
