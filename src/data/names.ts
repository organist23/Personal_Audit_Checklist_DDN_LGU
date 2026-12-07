export type NameParts = { first: string; middle: string; last: string; ext: string };

const EXT: Record<string, string> = { JR: 'JR.', SR: 'SR.', II: 'II', III: 'III', IV: 'IV' };

// Parses the sample sheet's "FIRST M. LAST, EXT" names.
export function splitName(raw: string): NameParts {
  const tokens = raw.toUpperCase().replace(/,/g, ' ').replace(/\b([A-Z])\.(?=[A-Z])/g, '$1. ').split(/\s+/).filter(Boolean);
  let ext = '';
  // The sheet puts JR./SR. at the end or right after the first name.
  const e = tokens.findIndex((t, n) => n > 0 && EXT[t.replace(/\.$/, '')]);
  if (e > 0 && tokens.length > 2) ext = EXT[tokens.splice(e, 1)[0].replace(/\.$/, '')];
  const i = tokens.findIndex((t, n) => n > 0 && /^[A-Z]{1,2}\.$/.test(t));
  if (i > 0) {
    return { first: tokens.slice(0, i).join(' '), middle: tokens[i].replace('.', ''), last: tokens.slice(i + 1).join(' '), ext };
  }
  return { first: tokens.slice(0, -1).join(' '), middle: '', last: tokens[tokens.length - 1] ?? '', ext };
}

export function displayName(e: NameParts): string {
  return [e.first, e.middle && `${e.middle[0]}.`, e.last, e.ext].filter(Boolean).join(' ').toUpperCase();
}
