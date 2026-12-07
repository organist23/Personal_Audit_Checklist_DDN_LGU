import { File, Paths } from 'expo-file-system';
import { printAsync, printToFileAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';
import type { Checklist } from '../data/checklists';
import { allOfficesHtml, checklistHtml, checklistXlsx, exportName, workbookXlsx } from './sheet';

const MIME = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf' };

async function saveXlsx(name: string, bytes: Uint8Array): Promise<string> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(bytes);
  return file.uri;
}

// Legal landscape in points: 14 in × 8.5 in. The PDF comes back as base64 and is written like the .xlsx,
// because moving the file printToFileAsync makes failed in Expo Go.
async function savePdf(name: string, html: string): Promise<string> {
  const { base64 } = await printToFileAsync({ html, width: 1008, height: 612, base64: true });
  if (!base64) throw new Error('printToFileAsync returned no PDF data');
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(base64, { encoding: 'base64' });
  return file.uri;
}

export const writeXlsx = (c: Checklist) => saveXlsx(exportName(c.officeName, c.date, c.time, 'xlsx'), checklistXlsx(c));
export const writePdf = (c: Checklist) => savePdf(exportName(c.officeName, c.date, c.time, 'pdf'), checklistHtml(c));
export const writeAllXlsx = (date: string, cs: Checklist[]) => saveXlsx(`All-Offices_${date}.xlsx`, workbookXlsx(cs));
export const writeAllPdf = (date: string, cs: Checklist[]) => savePdf(`All-Offices_${date}.pdf`, allOfficesHtml(cs));

export function printFile(uri: string): Promise<void> {
  return printAsync({ uri });
}

export function shareFile(uri: string): Promise<void> {
  const name = uri.slice(uri.lastIndexOf('/') + 1);
  return shareAsync(uri, { mimeType: MIME[uri.endsWith('.pdf') ? 'pdf' : 'xlsx'], dialogTitle: `Share ${name}` });
}
