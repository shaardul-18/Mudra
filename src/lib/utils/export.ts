import type { TranscriptMessage } from '@/types';

export function formatConversationAsText(conversationId: string, messages: TranscriptMessage[]): string {
  const lines = [
    'MUDRA CONVERSATION TRANSCRIPT',
    `Conversation ID: ${conversationId}`,
    `Exported: ${new Date().toISOString()}`,
    '----------------------------------------',
  ];

  for (const m of messages) {
    const time = new Date(m.createdAt).toLocaleTimeString();
    const who = m.speaker === 'hearing' ? 'HEARING' : 'DEAF (ISL)';
    lines.push(`[${time}] ${who} (${m.language}, ${Math.round(m.confidence * 100)}%):`);
    lines.push(`  Text:  ${m.normalizedText}`);
    if (m.glossTokens.length > 0) {
      lines.push(`  Gloss: ${m.glossTokens.join(' ')}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

function escapePdfText(str: string): string {
  // Strip non-ASCII for minimal PDF Helvetica encoding fallback while keeping readable ASCII
  const ascii = str.replace(/[^\x20-\x7E]/g, '?');
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/**
 * Builds a minimal valid single-page PDF blob completely offline without external libraries.
 */
export function buildTranscriptPdfBlob(conversationId: string, messages: TranscriptMessage[]): Blob {
  const rawLines = formatConversationAsText(conversationId, messages).split('\n').slice(0, 48);

  const textOps: string[] = ['BT', '/F1 10 Tf', '40 760 Td', '14 TL'];
  for (const line of rawLines) {
    textOps.push(`(${escapePdfText(line.slice(0, 92))}) Tj T*`);
  }
  textOps.push('ET');
  const streamContent = textOps.join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(body.length);
    body += obj;
  }

  const xrefStart = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([body], { type: 'application/pdf' });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
