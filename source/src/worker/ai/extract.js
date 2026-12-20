// (c) 2026 Joey Anley. All rights reserved. Review copy for the AIGEN Hackathon judges only, not for reuse. See LICENSE and JUDGING-NOTICE.md in the repository root.
// Reads the text out of the teacher's file. PDF, Word (.docx), PowerPoint (.pptx) and plain text.
// The file itself is checked by its first bytes, not by its name.
import { unzipSync, strFromU8 } from 'fflate';
import { fail } from '../lib/util.js';

export const MAX_FILE = 20 * 1024 * 1024;
const UNZIP_CAP = 25 * 1024 * 1024;       // the most a Word/PowerPoint file may expand to (a "zip bomb" is small to send and huge to open)
const MAX_PAGES = 300;
const MAX_TEXT = 400_000;

export function sniff(bytes, name) {
  const ext = (/\.([a-z0-9]+)$/i.exec(name || '') || [])[1]?.toLowerCase();
  const head = String.fromCharCode(...bytes.slice(0, 5));
  if (head.startsWith('%PDF')) return ext === 'pdf' ? 'pdf' : null;
  if (head.startsWith('PK\x03\x04')) return ext === 'docx' || ext === 'pptx' ? ext : null;
  if (ext === 'txt' && !bytes.slice(0, 4000).includes(0)) return 'txt';
  return null;
}
const unxml = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

export async function extractText(bytes, type) {
  let t = '';
  if (type === 'txt') t = new TextDecoder('utf-8').decode(bytes);
  else if (type === 'docx') {
    const z = unzipSync(bytes, { filter: f => f.name === 'word/document.xml' && f.originalSize <= UNZIP_CAP });
    const x = z['word/document.xml']; if (!x || x.length > UNZIP_CAP) fail(422, 'unreadable');
    t = unxml(strFromU8(x).replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, ' ').replace(/<w:br\/>/g, '\n').replace(/<[^>]+>/g, ''));
  } else if (type === 'pptx') {
    let total = 0;
    const z = unzipSync(bytes, { filter: f => /^ppt\/slides\/slide\d{1,4}\.xml$/.test(f.name) && f.originalSize <= UNZIP_CAP && (total += f.originalSize) <= UNZIP_CAP });
    const names = Object.keys(z).sort((a, b) => parseInt(a.replace(/\D/g, '')) - parseInt(b.replace(/\D/g, '')));
    t = names.map(n => unxml(strFromU8(z[n]).replace(/<\/a:p>/g, '\n').replace(/<[^>]+>/g, ''))).join('\n\n');
  } else if (type === 'pdf') {
    const { extractText: pdfText, getDocumentProxy } = await import('unpdf');
    const doc = await getDocumentProxy(new Uint8Array(bytes));
    if (doc.numPages > MAX_PAGES) fail(422, 'unreadable');
    const r = await pdfText(doc, { mergePages: false });
    t = (Array.isArray(r.text) ? r.text : [r.text]).join('\n\n');
  }
  t = t.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_TEXT);
  return t;
}

// Turns text into lines the job can count and the database can store
export const paragraphs = t => t.split(/\n+/).map(x => x.trim()).filter(Boolean);
export const words = t => (t.match(/\S+/g) || []).length;
export function chunks(t, size = 8000) { const out = []; for (let i = 0; i < t.length; i += size) out.push(t.slice(i, i + size)); return out; }

// "does this sentence appear in the file?"  Case, spacing, quote marks and dashes do not matter.
export const norm = s => String(s).toLowerCase().replace(/[‘’‛`´]/g, "'").replace(/[“”„]/g, '"').replace(/[–—‑]/g, '-').replace(/\s+/g, ' ').replace(/^[\s"'.,;:!?()\[\]-]+|[\s"'.,;:!?()\[\]-]+$/g, '').trim();
export const sourceFound = (quote, text) => { const q = norm(quote); return q.length >= 12 && norm(text).includes(q); };
