import type { Timestamp } from 'firebase/firestore';
import type { ParsedBulkQuizRow } from '../types';

export function getKstDateParts(): { dateKey: string; compactKey: string; koreanLabel: string } {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const year = kst.getUTCFullYear();
  const month = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const day = String(kst.getUTCDate()).padStart(2, '0');
  const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
  const wd = weekdays[kst.getUTCDay()];
  return {
    dateKey: `${year}-${month}-${day}`,
    compactKey: `${year}${month}${day}`,
    koreanLabel: `${year}년 ${Number(month)}월 ${Number(day)}일 (${wd})`,
  };
}

export function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function formatKoreanDate(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return '방금 전';
  const date = ts.toDate();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  return `${month}.${day} ${hours}:${mins}`;
}

export function generateSafeId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36);
  return `${prefix}_${stamp}_${random}`;
}

/**
 * Resize an uploaded image file to max width 800px and compress as JPEG Data URL
 * so it safely fits inside Firestore's 1MB document limit.
 */
export async function resizeImageTo800px(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('이미지 파일(PNG, JPG, WebP 등)만 올릴 수 있어요.');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('이미지를 불러오지 못했어요.'));
      image.src = objectUrl;
    });

    const maxWidth = 800;
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const targetWidth = Math.max(1, Math.round(img.width * scale));
    const targetHeight = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('브라우저에서 이미지 축소를 처리하지 못했어요.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    let quality = 0.8;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length > 780000 && quality > 0.35) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    if (dataUrl.length > 880000) {
      throw new Error('이미지 용량이 너무 커요. 조금 더 작은 화면 캡처를 올려 주세요.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function splitOptionsText(rawOptions: string): string[] {
  const cleaned = rawOptions.trim();
  if (!cleaned) return [];

  if (cleaned.includes('|')) {
    return cleaned.split('|').map((s) => s.trim()).filter(Boolean);
  }
  if (cleaned.includes(';')) {
    return cleaned.split(';').map((s) => s.trim()).filter(Boolean);
  }
  if (/[①②③④⑤]/.test(cleaned)) {
    return cleaned
      .split(/[①②③④⑤]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (/(?:^|\s)[1-5]\)\s*/.test(cleaned)) {
    return cleaned
      .split(/(?:^|\s)[1-5]\)\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return cleaned
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Parse TSV (pasted from Excel/Google Sheets) or CSV rows with columns:
 * 번호, 주제, 문제, 보기, 정답, 힌트, 해설
 */
export function parseBulkQuizzes(rawText: string, defaultNextNumber: number): ParsedBulkQuizRow[] {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const rows: ParsedBulkQuizRow[] = [];
  let autoNum = defaultNextNumber;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    const delimiter = line.includes('\t') ? '\t' : ',';
    const cols = parseDelimitedLine(line, delimiter);

    // Skip header row if detected
    if (
      idx === 0 &&
      cols.length >= 4 &&
      (cols[0].includes('번호') || cols[1].includes('주제') || cols[2].includes('문제'))
    ) {
      continue;
    }

    if (cols.length < 5) {
      rows.push({
        number: autoNum++,
        topic: cols[1] || '',
        question: cols[2] || line.slice(0, 60),
        options: [],
        answerIndex: -1,
        answerText: '',
        hint: '',
        explanation: '',
        error: '열 개수가 부족해요. (번호, 주제, 문제, 보기, 정답, 힌트, 해설 7열 형식)',
      });
      continue;
    }

    const numStr = cols[0].replace(/^Q/i, '').trim();
    const parsedNum = Number.parseInt(numStr, 10);
    const number = Number.isFinite(parsedNum) && parsedNum >= 1 ? parsedNum : autoNum;
    autoNum = Math.max(autoNum + 1, number + 1);

    const topic = (cols[1] || '데이터분석').slice(0, 40);
    const question = (cols[2] || '').slice(0, 1000);
    const options = splitOptionsText(cols[3] || '').slice(0, 5);
    const rawAnswer = (cols[4] || '').trim();
    const hint = (cols[5] || '').slice(0, 500);
    const explanation = (cols[6] || '정답을 확인해 보세요!').slice(0, 1500);

    let answerIndex = -1;
    const numericAns = Number.parseInt(rawAnswer.replace(/[^0-9]/g, ''), 10);
    const circledMap: Record<string, number> = { '①': 0, '②': 1, '③': 2, '④': 3, '⑤': 4 };
    const letterMap: Record<string, number> = { A: 0, B: 1, C: 2, D: 3, E: 4 };

    if (rawAnswer in circledMap) {
      answerIndex = circledMap[rawAnswer];
    } else if (rawAnswer.toUpperCase() in letterMap) {
      answerIndex = letterMap[rawAnswer.toUpperCase()];
    } else if (/^\d+$/.test(rawAnswer) && numericAns >= 1 && numericAns <= options.length) {
      answerIndex = numericAns - 1;
    } else {
      const exactIdx = options.findIndex(
        (opt) => opt.toLowerCase() === rawAnswer.toLowerCase()
      );
      if (exactIdx !== -1) {
        answerIndex = exactIdx;
      }
    }

    let error: string | undefined;
    if (question.length < 2) {
      error = '문제 내용을 입력해 주세요.';
    } else if (options.length < 2) {
      error = '보기를 2개 이상 입력해 주세요. (| 또는 ; 으로 구분)';
    } else if (answerIndex < 0 || answerIndex >= options.length) {
      error = `정답("${rawAnswer}")이 보기(1~${options.length})와 맞지 않아요.`;
    }

    rows.push({
      number,
      topic,
      question,
      options,
      answerIndex,
      answerText: answerIndex >= 0 ? options[answerIndex] : rawAnswer,
      hint,
      explanation,
      error,
    });
  }

  return rows;
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))];
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
