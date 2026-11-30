const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const MAX_BODY_BYTES = 256 * 1024; // 256 KB for trip sync
const LLM_TIMEOUT_MS = 8000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon'
};

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// --- User store (data/users.json) ---
function readUsers() {
  try {
    return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
  } catch (_err) {
    return {};
  }
}

function writeUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

function hashPassword(password, salt) {
  return crypto.createHmac('sha256', salt).update(password).digest('hex');
}

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

// --- Session store (in-memory) ---
const sessions = new Map(); // token -> { username, expiresAt }

function createSession(username) {
  const token = generateToken();
  sessions.set(token, { username, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function getSession(token) {
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return session;
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach((part) => {
    const [k, ...v] = part.trim().split('=');
    if (k) cookies[k.trim()] = decodeURIComponent(v.join('='));
  });
  return cookies;
}

function getSessionFromRequest(req) {
  const cookies = parseCookies(req.headers['cookie']);
  return getSession(cookies['ah_session']);
}

// --- Per-user data files ---
function safeUsername(username) {
  return String(username || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32);
}

function userDataFile(username) {
  return path.join(DATA_DIR, safeUsername(username) + '.json');
}

function readUserData(username) {
  try {
    return JSON.parse(fs.readFileSync(userDataFile(username), 'utf8'));
  } catch (_err) {
    return { trips: null, pending: null, lang: null, setupDone: false };
  }
}

function writeUserData(username, data) {
  fs.writeFileSync(userDataFile(username), JSON.stringify(data), 'utf8');
}

// --- LLM ---
const LLM_SYSTEM_PROMPT = `You extract accounting data from a commercial driver's spoken sentence.
The text may be in any Indian language or script, mixed with English.
Convert spoken numbers to digits. Reply with JSON only, no other text:
{ "intent": "add_trip|add_expense|query|correct|delete",
  "route": { "from": "", "to": "" } or null,
  "income": number or null,
  "expenses": [ { "category": "diesel|toll|parking|repair|food|challan|other", "amount": number } ],
  "pending": number or null,
  "date": "YYYY-MM-DD" or null,
  "query": "month|today|best_route|pending" or null,
  "reply_language": "hi|mr|kn|en|..." }`;

function isLlmConfigured() {
  const key = process.env.LLM_API_KEY;
  return Boolean(key && key.trim().length > 0);
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (_err) {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

function stripCodeFences(text) {
  return String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

async function callLLM(text, lang) {
  const apiKey = (process.env.LLM_API_KEY || '').trim();
  const apiUrl = (process.env.LLM_API_URL || '').trim();
  const model = (process.env.LLM_MODEL || '').trim();
  if (!apiKey || !apiUrl) throw new Error('LLM_NOT_CONFIGURED');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);
  const userMessage = `Language hint: ${lang || 'hi'}\nToday's date: ${new Date().toISOString().slice(0, 10)}\nSentence: ${text}`;

  try {
    const isAnthropic = apiUrl.includes('/messages');
    const headers = { 'Content-Type': 'application/json' };
    let body;

    if (isAnthropic) {
      headers['x-api-key'] = apiKey;
      headers['anthropic-version'] = '2023-06-01';
      body = JSON.stringify({
        model: model || 'claude-3-5-haiku-latest',
        max_tokens: 400,
        system: LLM_SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userMessage }]
      });
    } else {
      headers['Authorization'] = `Bearer ${apiKey}`;
      body = JSON.stringify({
        model: model || 'gpt-4o-mini',
        temperature: 0,
        messages: [
          { role: 'system', content: LLM_SYSTEM_PROMPT },
          { role: 'user', content: userMessage }
        ]
      });
    }

    const response = await fetch(apiUrl, { method: 'POST', headers, body, signal: controller.signal });
    if (!response.ok) throw new Error(`LLM_HTTP_${response.status}`);

    const data = await response.json();
    const rawContent = isAnthropic
      ? (data.content && data.content[0] && data.content[0].text) || ''
      : (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';

    const parsed = JSON.parse(stripCodeFences(rawContent));
    if (!parsed || typeof parsed.intent !== 'string') throw new Error('INVALID_LLM_JSON');
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}

// --- Static file serving ---
function serveStaticFile(reqPath, res) {
  let cleanPath = reqPath.split('?')[0];
  if (cleanPath === '/') cleanPath = '/index.html';

  let decoded;
  try {
    decoded = decodeURIComponent(cleanPath);
  } catch (_err) {
    sendJson(res, 400, { error: 'bad request' });
    return;
  }

  const filePath = path.resolve(PUBLIC_DIR, '.' + decoded);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    sendJson(res, 403, { error: 'forbidden' });
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      sendJson(res, err.code === 'ENOENT' ? 404 : 500, { error: err.code === 'ENOENT' ? 'not found' : 'server error' });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

// --- Request handler ---
async function handleRequest(req, res) {
  try {
    const urlPath = (req.url || '/').split('?')[0];

    // --- Health ---
    if (req.method === 'GET' && urlPath === '/api/health') {
      return sendJson(res, 200, { ok: true });
    }

    // --- Config ---
    if (req.method === 'GET' && urlPath === '/api/config') {
      return sendJson(res, 200, { llm: isLlmConfigured() });
    }

    // --- Register ---
    if (req.method === 'POST' && urlPath === '/api/register') {
      let body;
      try { body = await readJsonBody(req); } catch (_e) { return sendJson(res, 400, { error: 'invalid body' }); }

      const username = safeUsername(body.username || '');
      const password = String(body.password || '').trim();

      if (!username || username.length < 3) return sendJson(res, 400, { error: 'Username must be at least 3 characters (letters, numbers, _ -)' });
      if (!password || password.length < 4) return sendJson(res, 400, { error: 'Password must be at least 4 characters' });

      const users = readUsers();
      if (users[username]) return sendJson(res, 409, { error: 'Username already taken' });

      const salt = crypto.randomBytes(16).toString('hex');
      users[username] = { salt, hash: hashPassword(password, salt), createdAt: Date.now() };
      writeUsers(users);

      const token = createSession(username);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': `ah_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
      });
      return res.end(JSON.stringify({ ok: true, username }));
    }

    // --- Login ---
    if (req.method === 'POST' && urlPath === '/api/login') {
      let body;
      try { body = await readJsonBody(req); } catch (_e) { return sendJson(res, 400, { error: 'invalid body' }); }

      const username = safeUsername(body.username || '');
      const password = String(body.password || '').trim();

      const users = readUsers();
      const user = users[username];
      if (!user || hashPassword(password, user.salt) !== user.hash) {
        return sendJson(res, 401, { error: 'Invalid username or password' });
      }

      const token = createSession(username);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': `ah_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
      });
      return res.end(JSON.stringify({ ok: true, username }));
    }

    // --- Logout ---
    if (req.method === 'POST' && urlPath === '/api/logout') {
      const cookies = parseCookies(req.headers['cookie']);
      if (cookies['ah_session']) sessions.delete(cookies['ah_session']);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': 'ah_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'
      });
      return res.end(JSON.stringify({ ok: true }));
    }

    // --- Me ---
    if (req.method === 'GET' && urlPath === '/api/me') {
      const session = getSessionFromRequest(req);
      if (!session) return sendJson(res, 401, { error: 'not logged in' });
      return sendJson(res, 200, { username: session.username });
    }

    // --- User data sync (GET) ---
    if (req.method === 'GET' && urlPath === '/api/data') {
      const session = getSessionFromRequest(req);
      if (!session) return sendJson(res, 401, { error: 'not logged in' });
      return sendJson(res, 200, readUserData(session.username));
    }

    // --- User data sync (POST) ---
    if (req.method === 'POST' && urlPath === '/api/data') {
      const session = getSessionFromRequest(req);
      if (!session) return sendJson(res, 401, { error: 'not logged in' });

      let body;
      try { body = await readJsonBody(req); } catch (_e) { return sendJson(res, 400, { error: 'invalid body' }); }

      const existing = readUserData(session.username);
      const merged = Object.assign({}, existing, body);
      writeUserData(session.username, merged);
      return sendJson(res, 200, { ok: true });
    }

    // --- LLM parse ---
    if (req.method === 'POST' && urlPath === '/api/parse') {
      const session = getSessionFromRequest(req);
      if (!session) return sendJson(res, 401, { error: 'not logged in' });
      if (!isLlmConfigured()) return sendJson(res, 503, { error: 'key not set' });

      let body;
      try { body = await readJsonBody(req); } catch (err) {
        return sendJson(res, err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400, { error: 'invalid body' });
      }

      const text = typeof body.text === 'string' ? body.text.trim() : '';
      const lang = typeof body.lang === 'string' ? body.lang.trim() : 'hi';
      if (!text) return sendJson(res, 400, { error: 'text required' });

      try {
        return sendJson(res, 200, await callLLM(text, lang));
      } catch (_err) {
        return sendJson(res, 502, { error: 'bad llm response' });
      }
    }

    // --- Static ---
    if (req.method === 'GET' || req.method === 'HEAD') {
      return serveStaticFile(req.url || '/', res);
    }

    sendJson(res, 405, { error: 'method not allowed' });
  } catch (_err) {
    if (!res.headersSent) sendJson(res, 500, { error: 'internal error' });
  }
}

const server = http.createServer((req, res) => handleRequest(req, res));

server.listen(PORT, HOST, () => {
  console.log(`Apna Hisaab running at http://localhost:${PORT}`);
});
