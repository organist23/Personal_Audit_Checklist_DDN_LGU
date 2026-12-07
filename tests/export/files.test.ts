import { strFromU8, unzipSync } from 'fflate';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { Checklist } from '../../src/data/checklists';
import { printFile, shareFile, writeAllPdf, writeAllXlsx, writePdf, writeXlsx } from '../../src/export/files';

// Native modules are the outer boundary: record what the app asks of them.
const mockFiles: { uri: string; created?: object; written?: Uint8Array | string; writeOptions?: object; movedTo?: string; moveOptions?: object }[] = [];
jest.mock('expo-file-system', () => ({
  Paths: { cache: { uri: 'file:///cache/' } },
  File: class {
    uri: string;
    rec: (typeof mockFiles)[number];
    constructor(...parts: any[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('');
      this.rec = { uri: this.uri };
      mockFiles.push(this.rec);
    }
    create(o: object) { this.rec.created = o; }
    async write(b: Uint8Array | string, o?: object) { this.rec.written = b; this.rec.writeOptions = o; }
    async move(dest: { uri: string }, o: object) { this.rec.movedTo = dest.uri; this.rec.moveOptions = o; this.uri = dest.uri; }
  },
}));
jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(async () => ({ uri: 'file:///cache/Print/abc-123.pdf', base64: 'JVBERi0xLjQ=' })),
  printAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined) }));

const hrmo: Checklist = {
  id: 1, officeName: 'HRMO', date: '2026-12-07', time: '08:10', editedBy: null, editedAt: null,
  entries: [{ id: 1, no: 1, employeeId: 1, name: 'EMPLOYEE 1', status: 'PERMANENT', mark: 'P', late: null, timeIn: null, timeOut: null, remarks: '' }],
};

beforeEach(() => {
  mockFiles.length = 0;
  jest.clearAllMocks();
});

test('Excel export is written to the cache folder under the export name, replacing an earlier export', async () => {
  const uri = await writeXlsx(hrmo);
  expect(uri).toBe('file:///cache/HRMO_2026-12-07_0810.xlsx');
  const f = mockFiles.find((m) => m.uri === uri)!;
  expect(f.created).toEqual({ overwrite: true });
  expect(strFromU8(unzipSync(f.written as Uint8Array)['xl/worksheets/sheet1.xml'])).toContain('EMPLOYEE 1');
});

// Moving the file printToFileAsync makes failed in Expo Go, so the PDF bytes are written like the .xlsx.
test('PDF export prints Legal landscape HTML and writes its bytes under the export name, replacing an earlier export', async () => {
  const uri = await writePdf(hrmo);
  expect(Print.printToFileAsync).toHaveBeenCalledWith({ html: expect.stringContaining('size: legal landscape'), width: 1008, height: 612, base64: true });
  expect(uri).toBe('file:///cache/HRMO_2026-12-07_0810.pdf');
  const f = mockFiles.find((m) => m.uri === uri)!;
  expect(f.created).toEqual({ overwrite: true });
  expect(f.written).toBe('JVBERi0xLjQ=');
  expect(f.writeOptions).toEqual({ encoding: 'base64' });
  expect(mockFiles.some((m) => m.movedTo)).toBe(false);
});

test('sharing passes the file type so Android lists Gmail, Messenger, and Drive', async () => {
  await shareFile('file:///cache/HRMO_2026-12-07_0810.xlsx');
  expect(Sharing.shareAsync).toHaveBeenLastCalledWith('file:///cache/HRMO_2026-12-07_0810.xlsx', {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', dialogTitle: 'Share HRMO_2026-12-07_0810.xlsx',
  });
  await shareFile('file:///cache/HRMO_2026-12-07_0810.pdf');
  expect(Sharing.shareAsync).toHaveBeenLastCalledWith('file:///cache/HRMO_2026-12-07_0810.pdf', {
    mimeType: 'application/pdf', dialogTitle: 'Share HRMO_2026-12-07_0810.pdf',
  });
});

test('printing opens the print dialog with the PDF file', async () => {
  await printFile('file:///cache/HRMO_2026-12-07_0810.pdf');
  expect(Print.printAsync).toHaveBeenCalledWith({ uri: 'file:///cache/HRMO_2026-12-07_0810.pdf' });
});

test('All-Offices exports are named All-Offices_<date>', async () => {
  const xlsx = await writeAllXlsx('2026-12-07', [hrmo, { ...hrmo, id: 2, officeName: 'MSWDO' }]);
  expect(xlsx).toBe('file:///cache/All-Offices_2026-12-07.xlsx');
  const files = unzipSync(mockFiles.find((m) => m.uri === xlsx)!.written as Uint8Array);
  expect(files['xl/worksheets/sheet2.xml']).toBeDefined();
  expect(await writeAllPdf('2026-12-07', [hrmo])).toBe('file:///cache/All-Offices_2026-12-07.pdf');
  expect((Print.printToFileAsync as jest.Mock).mock.calls[0][0]).toMatchObject({ width: 1008, height: 612, base64: true });
});
