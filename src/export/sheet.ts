import { strToU8, zipSync } from 'fflate';
import type { Checklist, Entry, Mark } from '../data/checklists';
import { formatDate, formatTime } from '../time';

// Layout copied from the HRMO tab of ATTENDANCE DAILY MONITORING SHEETS.xlsx, plus Offset (spec US-14).
const TITLE = 'LGU EMPLOYEES DAILY ATTENDANCE MONITORING SHEET';
const HEADERS = ['No.', 'Name of Employee', 'Employment status', 'Time In', 'Time Out', 'Present ✓', 'Absent ✗', 'Late / Undertime', 'TO', 'PLS', 'Leave', 'Offset', 'Remarks'];
const WIDTHS = [11.55, 27.55, 16, 15.89, 15.89, 15.11, 15.33, 15.44, 15.55, 13.11, 13, 13, 19];
const COLS = 'ABCDEFGHIJKLM';
// Mark per column F..L, with Late / Undertime (null) in H.
const MARK_COLS: (Mark | null)[] = ['P', 'A', null, 'TO', 'PLS', 'LEAVE', 'OFFSET'];
const SUMMARY = ['Total Employees', 'Present', 'Absent', 'Late', 'TO', 'PLS', 'On Leave', 'Offset'];

export type Summary = { total: number; present: number; absent: number; late: number; to: number; pls: number; leave: number; offset: number };

export function exportName(officeName: string, date: string, time: string, ext: 'xlsx' | 'pdf'): string {
  return `${officeName.replace(/[\\/:*?"<>|#%]/g, '-')}_${date}_${time.replace(':', '')}.${ext}`;
}

export function dailySummary(entries: Entry[]): Summary {
  const n = (m: Mark) => entries.filter((e) => e.mark === m).length;
  return {
    total: entries.length, present: n('P'), absent: n('A'), late: entries.filter((e) => e.late).length,
    to: n('TO'), pls: n('PLS'), leave: n('LEAVE'), offset: n('OFFSET'),
  };
}

// XML 1.0 forbids most control characters, and Excel calls such a file corrupt.
const esc = (s: string) => s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

// One row of cell texts per sheet row, shared by the .xlsx and the PDF.
function rows(c: Checklist) {
  const entries = c.entries.map((e) => [
    String(e.no), e.name, e.status, e.timeIn ? formatTime(e.timeIn) : '', e.timeOut ? formatTime(e.timeOut) : '',
    ...MARK_COLS.map((m) => (m ? (e.mark === m ? '☑' : '☐') : e.late === 'LATE' ? 'Late' : e.late === 'UT' ? 'UT' : '')),
    e.remarks,
  ]);
  const s = dailySummary(c.entries);
  const counts = [s.total, s.present, s.absent, s.late, s.to, s.pls, s.leave, s.offset].map(String);
  return { entries, counts, info: [`LGU/Office: ${c.officeName}`, `Date: ${formatDate(c.date)}`, `Time : ${formatTime(c.time)}`] };
}

// Style ids in styles.xml cellXfs.
const S = { title: 1, info: 2, header: 3, no: 4, name: 5, time: 6, mark: 7, sumTitle: 8, sumHead: 9, sumVal: 10 };
const ENTRY_STYLE = [S.no, S.name, S.name, S.time, S.time, S.mark, S.mark, S.mark, S.mark, S.mark, S.mark, S.mark, S.mark];

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="9"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="24"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><b/><sz val="12"/><name val="Calibri"/></font><font><sz val="12"/><name val="Times New Roman"/></font><font><sz val="14"/><name val="Arial"/></font><font><sz val="14"/><name val="Calibri"/></font><font><b/><sz val="13.5"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="11">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="6" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="7" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="8" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const str = (ref: string, s: number, v: string) => `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
const num = (ref: string, s: number, v: string) => `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
// Empty cells keep an explicit end tag so each cell is one <c>…</c>.
const cellXml = (ref: string, s: number, v: string, numeric = false) =>
  v === '' ? `<c r="${ref}" s="${s}"></c>` : numeric ? num(ref, s, v) : str(ref, s, v);
const rowXml = (r: number, ht: number, cells: string) => `<row r="${r}" ht="${ht}" customHeight="1">${cells}</row>`;

function sheet(c: Checklist): string {
  const { entries, counts, info } = rows(c);
  const last = 7 + entries.length;
  const out = [
    rowXml(1, 31.2, str('A1', S.title, TITLE)),
    ...info.map((t, i) => rowXml(3 + i, 18, str(`A${3 + i}`, S.info, t))),
    rowXml(7, 31.2, HEADERS.map((h, i) => str(`${COLS[i]}7`, S.header, h)).join('')),
    ...entries.map((cells, i) => rowXml(8 + i, 26.25, cells.map((v, j) => cellXml(`${COLS[j]}${8 + i}`, ENTRY_STYLE[j], v, j === 0)).join(''))),
    rowXml(last + 4, 18, str(`A${last + 4}`, S.sumTitle, '  Daily Summary')),
    rowXml(last + 6, 28.8, SUMMARY.map((h, i) => str(`${COLS[i]}${last + 6}`, S.sumHead, h)).join('')),
    rowXml(last + 7, 33.75, counts.map((v, i) => num(`${COLS[i]}${last + 7}`, S.sumVal, v)).join('')),
  ];
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<cols>${WIDTHS.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>
<sheetData>${out.join('')}</sheetData>
<mergeCells count="2"><mergeCell ref="A1:M1"/><mergeCell ref="A${last + 4}:H${last + 4}"/></mergeCells>
<pageMargins left="0.25" right="0.25" top="0.25" bottom="0.25" header="0" footer="0"/>
<pageSetup paperSize="5" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
}

// Cut to a length without leaving half of an emoji (a lone surrogate is invalid in the file).
const cut = (s: string, max: number) => {
  const t = s.slice(0, max);
  return /[\uD800-\uDBFF]$/.test(t) ? t.slice(0, -1) : t;
};

// Excel sheet names: at most 31 characters, none of \ / ? * [ ] :, no apostrophe at either end,
// not the reserved "History", unique ignoring case.
export function tabNames(names: string[]): string[] {
  const used = new Set<string>(['HISTORY']);
  return names.map((name) => {
    const base = cut(name.replace(/[\\/?*[\]:]/g, '-').replace(/^'+/, ''), 31).replace(/'+$/, '') || 'Office';
    let tab = base;
    for (let n = 2; used.has(tab.toUpperCase()); n++) tab = `${cut(base, 31 - ` (${n})`.length)} (${n})`;
    used.add(tab.toUpperCase());
    return tab;
  });
}

export function checklistXlsx(c: Checklist): Uint8Array {
  return workbookXlsx([c]);
}

// One sheet per Checklist, in the order given.
export function workbookXlsx(cs: Checklist[]): Uint8Array {
  const tabs = tabNames(cs.map((c) => c.officeName));
  const n = cs.map((_, i) => i + 1);
  return zipSync({
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${n.map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${n.map((i) => `<sheet name="${esc(tabs[i - 1])}" sheetId="${i}" r:id="rId${i}"/>`).join('')}</sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${n.map((i) => `<Relationship Id="rId${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i}.xml"/>`).join('')}<Relationship Id="rId${cs.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    'xl/styles.xml': strToU8(STYLES),
    ...Object.fromEntries(cs.map((c, i) => [`xl/worksheets/sheet${i + 1}.xml`, strToU8(sheet(c))])),
  });
}

const PCT = WIDTHS.map((w) => ((w / WIDTHS.reduce((a, b) => a + b, 0)) * 100).toFixed(2));
// Font per column, as in the sheet: No. Calibri 11, names Times New Roman 12, times Arial 14, the rest Calibri 14.
const TD_CLASS = ['no', 'nm', 'nm', 'tm', 'tm', 'mk', 'mk', 'mk', 'mk', 'mk', 'mk', 'mk', 'mk'];

// zoom 0.9: Excel's fit-to-one-page-wide shrinks these widths to about 90% on Legal landscape, so the PDF does the same.
export function checklistHtml(c: Checklist): string {
  return allOfficesHtml([c]);
}

const td = (v: string, cls: string) => `<td class="${cls}">${esc(v)}</td>`;

function officeHtml(c: Checklist, newPage: boolean): string {
  const { entries, counts, info } = rows(c);
  return `<section${newPage ? ' style="page-break-before: always"' : ''}>
<h1>${TITLE}</h1>
${info.map((t) => `<p class="info">${esc(t)}</p>`).join('')}
<br>
<table class="grid"><colgroup>${PCT.map((p) => `<col style="width:${p}%">`).join('')}</colgroup>
<tr>${HEADERS.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>
${entries.map((cells) => `<tr>${cells.map((v, j) => td(v, TD_CLASS[j])).join('')}</tr>`).join('\n')}
</table>
<h2>Daily Summary</h2>
<table class="grid sum"><tr>${SUMMARY.map((h) => `<th>${h}</th>`).join('')}</tr><tr>${counts.map((v) => `<td>${v}</td>`).join('')}</tr></table>
</section>`;
}

// Each Office after the first starts on a new page.
export function allOfficesHtml(cs: Checklist[]): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@page { size: legal landscape; margin: 0.25in; }
body { zoom: 0.9; margin: 0; font-family: Calibri, Carlito, Arial, sans-serif; }
table { border-collapse: collapse; table-layout: fixed; width: 100%; }
.grid td, .grid th { border: 1px solid #000; }
h1 { font-size: 24pt; font-weight: bold; text-align: center; margin: 0 0 12pt; }
.info { font-size: 14pt; font-weight: bold; margin: 0; line-height: 18pt; }
th { font-size: 12pt; font-weight: bold; text-align: center; height: 31pt; }
td { height: 26pt; vertical-align: middle; padding: 0 3pt; }
.no { font-size: 11pt; text-align: center; }
.nm { font-family: 'Times New Roman', serif; font-size: 12pt; }
.tm { font-family: Arial, sans-serif; font-size: 14pt; text-align: center; }
.mk { font-size: 14pt; }
h2 { font-size: 13.5pt; font-weight: bold; margin: 24pt 0 12pt; }
.sum { width: ${PCT.slice(0, 8).reduce((a, b) => a + Number(b), 0).toFixed(2)}%; }
.sum th { font-size: 11pt; height: 29pt; }
.sum td { font-size: 11pt; text-align: center; height: 34pt; }
</style></head><body>
${cs.map((c, i) => officeHtml(c, i > 0)).join('\n')}
</body></html>`;
}
