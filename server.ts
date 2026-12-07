import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { createServer as createViteServer } from 'vite';
import { SEED_SERVER_ANSWERS, type ServerQuizAnswer } from './server/seedAnswers.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ADMIN_EMAIL = 'ej.kh.kim@gmail.com';
const PORT = 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const ANSWERS_FILE = path.resolve(DATA_DIR, 'quiz-answers.json');

// Load Firebase projectId for ID token verification (requires NO IAM!)
let firebaseProjectId = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
    if (typeof parsed.projectId === 'string') {
      firebaseProjectId = parsed.projectId;
    }
  }
} catch (err) {
  console.error('Failed to read firebase-applet-config.json:', err);
}

const adminApp =
  getApps().length > 0
    ? getApp()
    : initializeApp(firebaseProjectId ? { projectId: firebaseProjectId } : {});
const adminAuth = getAuth(adminApp);

// Optional AES-256-GCM sealing for cold-start resilience when QUIZ_ANSWER_SECRET is set
function getSealKey(): Buffer | null {
  const raw = process.env.QUIZ_ANSWER_SECRET;
  if (!raw || raw.trim().length < 16) return null;
  return crypto.createHash('sha256').update(raw.trim()).digest();
}

function sealAnswerPayload(answer: ServerQuizAnswer): string | null {
  const key = getSealKey();
  if (!key) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = JSON.stringify({
    answerIndex: answer.answerIndex,
    answerText: answer.answerText,
    explanation: answer.explanation,
  });
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64');
}

function unsealAnswerPayload(
  sealed: string
): { answerIndex: number; answerText: string; explanation: string } | null {
  const key = getSealKey();
  if (!key || !sealed) return null;
  try {
    const buf = Buffer.from(sealed, 'base64');
    if (buf.length < 29) return null;
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const ciphertext = buf.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(decrypted);
    if (
      typeof parsed.answerIndex === 'number' &&
      typeof parsed.answerText === 'string' &&
      typeof parsed.explanation === 'string'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

// Server-side answer store (never sent to client until answered!)
const answerStore = new Map<string, ServerQuizAnswer>();

function initAnswerStore() {
  for (const item of SEED_SERVER_ANSWERS) {
    answerStore.set(item.quizId, item);
  }
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(ANSWERS_FILE)) {
      const saved = JSON.parse(fs.readFileSync(ANSWERS_FILE, 'utf-8'));
      if (Array.isArray(saved)) {
        for (const item of saved) {
          if (
            item &&
            typeof item.quizId === 'string' &&
            typeof item.answerIndex === 'number' &&
            typeof item.answerText === 'string' &&
            typeof item.explanation === 'string'
          ) {
            answerStore.set(item.quizId, {
              quizId: item.quizId,
              number: typeof item.number === 'number' ? item.number : 0,
              answerIndex: item.answerIndex,
              answerText: item.answerText,
              explanation: item.explanation,
            });
          }
        }
      }
    }
  } catch (err) {
    console.error('Error loading server answer store:', err);
  }
}

function persistAnswerStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const list = Array.from(answerStore.values());
    fs.writeFileSync(ANSWERS_FILE, JSON.stringify(list, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving server answer store:', err);
  }
}

initAnswerStore();

interface AuthenticatedRequest extends express.Request {
  user?: {
    uid: string;
    email?: string;
    emailVerified: boolean;
  };
}

async function requireAuth(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: '로그인이 필요해요.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: '인증 토큰이 비어 있어요.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified: Boolean(decoded.email_verified),
    };
    next();
  } catch {
    res.status(401).json({ error: '로그인 인증이 만료되었어요. 다시 로그인해 주세요.' });
  }
}

function requireAdmin(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
) {
  if (
    !req.user ||
    !req.user.emailVerified ||
    req.user.email !== ADMIN_EMAIL
  ) {
    res.status(403).json({ error: '관리자만 사용할 수 있는 기능이에요.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, quizCount: answerStore.size });
  });

  // Server-only quiz answer verification (answers & explanations returned ONLY after submission)
  app.post('/api/quiz/check', requireAuth, (req: AuthenticatedRequest, res) => {
    const { quizId, selectedIndex, sealedAnswer } = req.body ?? {};

    if (typeof quizId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(quizId)) {
      res.status(400).json({ error: '올바른 문제 번호가 아니에요.' });
      return;
    }
    if (
      typeof selectedIndex !== 'number' ||
      !Number.isInteger(selectedIndex) ||
      selectedIndex < 0 ||
      selectedIndex > 4
    ) {
      res.status(400).json({ error: '선택한 보기를 확인해 주세요.' });
      return;
    }

    let answerRecord = answerStore.get(quizId);

    if (!answerRecord && typeof sealedAnswer === 'string' && sealedAnswer.length > 0) {
      const unsealed = unsealAnswerPayload(sealedAnswer);
      if (unsealed) {
        answerRecord = {
          quizId,
          number: 0,
          answerIndex: unsealed.answerIndex,
          answerText: unsealed.answerText,
          explanation: unsealed.explanation,
        };
      }
    }

    if (!answerRecord) {
      res.status(404).json({
        error:
          '이 문제의 채점 데이터가 아직 서버에 동기화되지 않았어요. 선생님께 잠시 화면 새로고침을 부탁해 주세요!',
      });
      return;
    }

    const correct = selectedIndex === answerRecord.answerIndex;
    res.json({
      correct,
      correctIndex: answerRecord.answerIndex,
      correctText: answerRecord.answerText,
      explanation: answerRecord.explanation,
      checkedAt: new Date().toISOString(),
    });
  });

  // Admin-only endpoint to register / sync quiz answers with the server (and optionally seal them)
  app.post('/api/admin/sync-answers', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { answers } = req.body ?? {};
    if (!Array.isArray(answers) || answers.length > 500) {
      res.status(400).json({ error: '동기화할 정답 목록 형식이 올바르지 않아요.' });
      return;
    }

    const sealedMap: Record<string, string> = {};
    let syncedCount = 0;

    for (const item of answers) {
      if (
        !item ||
        typeof item.quizId !== 'string' ||
        !/^[a-zA-Z0-9_-]{1,128}$/.test(item.quizId) ||
        typeof item.answerIndex !== 'number' ||
        !Number.isInteger(item.answerIndex) ||
        item.answerIndex < 0 ||
        item.answerIndex > 4 ||
        typeof item.answerText !== 'string' ||
        item.answerText.trim().length === 0 ||
        typeof item.explanation !== 'string' ||
        item.explanation.trim().length === 0
      ) {
        continue;
      }

      const clean: ServerQuizAnswer = {
        quizId: item.quizId,
        number: typeof item.number === 'number' && Number.isInteger(item.number) ? item.number : 0,
        answerIndex: item.answerIndex,
        answerText: item.answerText.trim().slice(0, 400),
        explanation: item.explanation.trim().slice(0, 1500),
      };

      answerStore.set(clean.quizId, clean);
      syncedCount += 1;

      const sealed = sealAnswerPayload(clean);
      if (sealed) {
        sealedMap[clean.quizId] = sealed;
      }
    }

    persistAnswerStore();
    res.json({ ok: true, syncedCount, sealedMap });
  });

  // Admin-only endpoint to delete a quiz answer from server store
  app.delete('/api/admin/quiz-answer/:quizId', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { quizId } = req.params;
    if (typeof quizId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(quizId)) {
      res.status(400).json({ error: '잘못된 문제 ID예요.' });
      return;
    }
    answerStore.delete(quizId);
    persistAnswerStore();
    res.json({ ok: true });
  });

  // Admin-only endpoint to retrieve seed answers for seeding Firestore quiz_answers
  app.get('/api/admin/seed-answers', requireAuth, requireAdmin, (_req, res) => {
    const sealedMap: Record<string, string> = {};
    for (const item of SEED_SERVER_ANSWERS) {
      const sealed = sealAnswerPayload(item);
      if (sealed) {
        sealedMap[item.quizId] = sealed;
      }
    }
    res.json({ answers: SEED_SERVER_ANSWERS, sealedMap });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`편집국 퀴즈 배틀 서버가 포트 ${PORT}에서 실행 중입니다.`);
  });
}

startServer();
