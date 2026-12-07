import { File, Paths } from 'expo-file-system';
import { printAsync, printToFileAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';
import type { Checklist } from '../data/checklists';
import { checklistHtml, checklistXlsx, exportName } from './sheet';

const MIME = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf' };

export async function writeXlsx(c: Checklist): Promise<string> {
  const file = new File(Paths.cache, exportName(c.officeName, c.date, c.time, 'xlsx'));
  file.create({ overwrite: true });
  await file.write(checklistXlsx(c));
  return file.uri;
}

// Legal landscape in points: 14 in × 8.5 in.
export async function writePdf(c: Checklist): Promise<string> {
  const { uri } = await printToFileAsync({ html: checklistHtml(c), width: 1008, height: 612 });
  const file = new File(uri);
  await file.move(new File(Paths.cache, exportName(c.officeName, c.date, c.time, 'pdf')), { overwrite: true });
  return file.uri;
}

export function printFile(uri: string): Promise<void> {
  return printAsync({ uri });
}

export function shareFile(uri: string): Promise<void> {
  const name = uri.slice(uri.lastIndexOf('/') + 1);
  return shareAsync(uri, { mimeType: MIME[uri.endsWith('.pdf') ? 'pdf' : 'xlsx'], dialogTitle: `Share ${name}` });
}
