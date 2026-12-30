require('./env');
const http = require('node:http');
const { URL } = require('node:url');
const fs = require('node:fs/promises');
const path = require('node:path');
const { readCache, refreshIfDue, refreshClassStrength, refreshLiveScanQuotes, marketDataStatus, classStrengthFromCache, classStrengthWeeklyFromCache, classifyAsset, resolveMarketCycle, getStocksDataAsOf } = require('./market-data');
const { marketScansFromCache } = require('./market-scans');
const { PLAN_CATALOG } = require('./subscription-plans');
const { fetchFundamentals } = require('./fundamentals');
const { refreshFundamentusIfDue } = require('./fundamentus');
const database = require('./database');
const auth = require('./auth');
const trades = require('./trades');
const wealth = require('./wealth');
const riskPolicy = require('./risk-policy');
const platformAccess = require('./platform-access');
const profitMonitor = require('./profit-monitor');
const workspaceState = require('./workspace-state');
const materials = require('./materials');
const watchlist = require('./watchlist');
const assetBlacklist = require('./asset-blacklist');
const marketPause = require('./market-pause');
const journalAttachments = require('./journal-attachments');
const zenPractices = require('./zen-practices');
const habits = require('./habits');
const { nasdaqRelativeStrengthEngine } = require('./nasdaq-relative-strength');
const tickerChart = require('./ticker-chart');
const bdrInternational = require('./bdr-international');
const bdrIntelligence = require('./bdr-intelligence');
const futuresIntelligence = require('./futures-intelligence');
const correlationIntelligence = require('./correlation-intelligence');
const priceAction = require('./price-action');
const assetSetupStats = require('./asset-setup-stats');
const PriceActionRubricModel = require('../../frontend/price-action-rubric-model');
const traderTraining = require('./trader-training');
const tradeSimulator = require('./trade-simulator');
const marketNews = require('./market-news');
const marketCentral = require('./market-central');
const eventPlaybook = require('./event-playbook');
const eventPlaybookAttachments = require('./event-playbook-attachments');
const profitCelebration = require('./profit-celebration');
const opportunityRadar = require('./opportunity-radar');
const marketTreemap = require('./market-treemap');
const deservingDiary = require('./deserving-diary');
const marketReading = require('./market-reading');
const marketRegime = require('./market-regime');
const strategyConfigs = require('./strategy-configs');
const volatilityEngine = require('./volatility-engine');
const volatilitySimulator = require('./volatility-simulator');
const sma200StochExperiment = require('./sma200-stoch-experiment');
const goldenMethodSimulator = require('./golden-method-simulator');
const marketCycleSimulator = require('./market-cycle-simulator');
const strategyAnalytics = require('./strategy-analytics');
const capitalIntelligence = require('./capital-intelligence-pipeline');

const port = Number(process.env.PORT || 8787);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-File-Name, X-Journal-Record', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS' };
function send(response, status, body) { response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...cors }); response.end(JSON.stringify(body)); }
function sendFile(response, status, bytes, type, name) {
  const contentType = type || 'application/octet-stream';
  const disposition = /^(image|audio|video)\//.test(contentType) || contentType === 'application/pdf' ? 'inline' : 'attachment';
  response.writeHead(status, { 'Content-Type': contentType, 'Content-Length': bytes.length, 'Content-Disposition': `${disposition}; filename*=UTF-8''${encodeURIComponent(name)}`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=300', ...cors }); response.end(bytes);
}
function page(rows, query) { const page = Math.max(1, Number(query.get('page')) || 1); const limit = Math.min(100, Math.max(1, Number(query.get('limit')) || 50)); const search = (query.get('search') || '').toUpperCase(); const filtered = rows.filter((row) => !search || row.symbol.includes(search)); return { items: filtered.slice((page - 1) * limit, page * limit), page, limit, total: filtered.length }; }

async function listTraderWisdomAssets() {
  const root = path.join(__dirname, '..', '..', 'assets', 'trader-wisdom');
  async function walk(directory) {
    const entries = await fs.readdir(directory, { withFileTypes: true });
    const nested = await Promise.all(entries.map(async (entry) => entry.isDirectory() ? walk(path.join(directory, entry.name)) : [path.join(directory, entry.name)]));
    return nested.flat();
  }
  const files = await walk(root);
  return files.filter((file) => /\.(jpe?g|png|webp)$/i.test(file)).map((file) => path.relative(path.join(__dirname, '..', '..'), file).split(path.sep).join('/')).sort();
}

async function body(request) {
  const chunks = [];
  let size = 0;
  request.on('error', () => {});
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 25_000_000) {
      request.resume();
      const error = new Error('Payload muito grande');
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8').trim();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    const error = new Error('JSON inválido');
    error.status = 400;
    throw error;
  }
}
async function binaryBody(request, maxBytes = journalAttachments.MAX_BYTES) {
  const chunks = []; let size = 0;
  for await (const chunk of request) { size += chunk.length; if (size > maxBytes) { const error = new Error('O arquivo ultrapassa o limite de 20 MB.'); error.status = 413; throw error; } chunks.push(chunk); }
  return Buffer.concat(chunks);
}
function bearer(request) { return request.headers.authorization?.replace(/^Bearer\s+/i, '') || ''; }
function headerText(value) {
  try { return decodeURIComponent(String(value || '')); }
  catch { const error = new Error('Cabeçalho de arquivo inválido.'); error.status = 400; throw error; }
}

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const STATIC_MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8'
};

async function handleStaticOrSpa(request, response, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return send(response, 405, { error: 'Method not allowed' });
  }

  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/' || pathname === '/index.html' || pathname === '/reset-password') {
    pathname = '/index.html';
  }

  const resolved = path.normalize(path.join(ROOT_DIR, pathname));
  if (!resolved.startsWith(ROOT_DIR)) {
    return send(response, 403, { error: 'Forbidden' });
  }

  try {
    const stat = await fs.stat(resolved);
    let filePath = resolved;
    if (stat.isDirectory()) {
      filePath = path.join(resolved, 'index.html');
      await fs.stat(filePath);
    }
    const ext = path.extname(filePath).toLowerCase();
    const contentType = STATIC_MIME_TYPES[ext] || 'application/octet-stream';
    const content = await fs.readFile(filePath);
    response.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': content.length,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      ...cors
    });
    if (request.method === 'HEAD') {
      response.end();
    } else {
      response.end(content);
    }
  } catch (err) {
    if (err.code === 'ENOENT') {
      if (!path.extname(pathname)) {
        try {
          const indexHtml = await fs.readFile(path.join(ROOT_DIR, 'index.html'));
          response.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Length': indexHtml.length,
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'no-cache',
            ...cors
          });
          response.end(indexHtml);
          return;
        } catch (_) {}
      }
      return send(response, 404, { error: 'Not found' });
    }
    return send(response, 500, { error: 'Failed to serve static file' });
  }
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (request.method === 'OPTIONS') { response.writeHead(204, cors); return response.end(); }
  if (!url.pathname.startsWith('/api/')) {
    return handleStaticOrSpa(request, response, url);
  }
  try {
    if (request.method === 'POST' && url.pathname === '/api/auth/login') {
      if (!database.configured()) return send(response, 503, { error: 'Autenticação ainda não configurada no servidor.' });
      const credentials = await body(request);
      const session = await auth.login(credentials.email, credentials.password);
      return session ? send(response, 200, session) : send(response, 401, { error: 'E-mail ou senha inválidos.' });
    }
    if (request.method === 'POST' && url.pathname === '/api/auth/register') {
      if (!database.configured()) return send(response, 503, { error: 'Cadastro ainda não configurado no servidor.' });
      return send(response, 201, await auth.register(await body(request)));
    }
    if (request.method === 'GET' && url.pathname === '/api/auth/me') {
      if (!database.configured()) return send(response, 503, { error: 'Autenticação ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      return user ? send(response, 200, { user }) : send(response, 401, { error: 'Sessão inválida ou expirada.' });
    }
    if (request.method === 'POST' && url.pathname === '/api/auth/logout') {
      if (database.configured()) await auth.logout(bearer(request));
      return send(response, 200, { ok: true });
    }
    if (request.method === 'POST' && url.pathname === '/api/auth/forgot-password') {
      const payload = await body(request);
      const appUrl = payload.appUrl || request.headers.origin || request.headers.referer || null;
      const result = await auth.requestPasswordReset(payload.email, appUrl);
      return send(response, 200, result);
    }
    if (request.method === 'GET' && url.pathname === '/api/auth/verify-reset-token') {
      const token = url.searchParams.get('token') || url.searchParams.get('reset_token');
      const result = await auth.verifyPasswordResetToken(token);
      return send(response, 200, result);
    }
    if (request.method === 'POST' && url.pathname === '/api/auth/reset-password') {
      const payload = await body(request);
      const result = await auth.resetPassword(payload.token, payload.newPassword);
      return send(response, 200, result);
    }
    if (request.method === 'GET' && url.pathname === '/api/workspace-state') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { state: await workspaceState.get(user.id) });
    }
    const workspaceStateMatch = url.pathname.match(/^\/api\/workspace-state\/([^/]+)$/);
    if (workspaceStateMatch && request.method === 'PUT') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      await workspaceState.save(user.id, workspaceStateMatch[1], (await body(request)).value);
      return send(response, 200, { ok: true, key: workspaceStateMatch[1] });
    }
    if (workspaceStateMatch && request.method === 'DELETE') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      await workspaceState.remove(user.id, workspaceStateMatch[1]);
      return send(response, 200, { ok: true, key: workspaceStateMatch[1] });
    }
    if (request.method === 'GET' && url.pathname === '/api/habits') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const token = bearer(request) || url.searchParams.get('token') || '';
      const user = await auth.session(token); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await habits.list(user.id));
    }
    if (request.method === 'POST' && url.pathname === '/api/habits') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 201, { habit: await habits.save(user.id, await body(request)) });
    }
    if (request.method === 'POST' && url.pathname === '/api/habits/migrate') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await habits.migrate(user.id, (await body(request)).state));
    }
    const habitMatch = url.pathname.match(/^\/api\/habits\/([^/]+)$/);
    const decodeHabitId = raw => { try { return decodeURIComponent(raw); } catch { const err = new Error('Hábito inválido.'); err.status = 400; throw err; } };
    if (habitMatch && request.method === 'PUT') { if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' }); const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' }); return send(response, 200, { habit: await habits.save(user.id, { ...(await body(request)), id: decodeHabitId(habitMatch[1]) }) }); }
    if (habitMatch && request.method === 'DELETE') { if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' }); const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' }); return send(response, 200, { habit: await habits.remove(user.id, decodeHabitId(habitMatch[1])) }); }
    const habitArchiveMatch = url.pathname.match(/^\/api\/habits\/([^/]+)\/archive$/);
    if (habitArchiveMatch && request.method === 'PUT') { if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' }); const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' }); return send(response, 200, { habit: await habits.archive(user.id, decodeHabitId(habitArchiveMatch[1]), await body(request)) }); }
    const habitCheckinMatch = url.pathname.match(/^\/api\/habits\/([^/]+)\/checkins$/);
    if (habitCheckinMatch && request.method === 'PUT') { if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' }); const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' }); return send(response, 200, { checkin: await habits.checkin(user.id, decodeHabitId(habitCheckinMatch[1]), await body(request)) }); }
    if (request.method === 'PUT' && url.pathname === '/api/habits/ignored-days') { if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' }); const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' }); return send(response, 200, { ignoredDay: await habits.ignoredDay(user.id, await body(request)) }); }
    if (request.method === 'GET' && url.pathname === '/api/zen-practices/summary') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { summary: await zenPractices.summary(user.id) });
    }
    if (request.method === 'POST' && url.pathname === '/api/zen-practices/sessions') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 201, { session: await zenPractices.start(user.id, await body(request)) });
    }
    const zenSessionMatch = url.pathname.match(/^\/api\/zen-practices\/sessions\/([^/]+)\/complete$/);
    if (zenSessionMatch && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { session: await zenPractices.complete(user.id, zenSessionMatch[1]) });
    }
    const attachmentContentMatch = url.pathname.match(/^\/api\/journal-attachments\/([^/]+)\/content$/);
    if (attachmentContentMatch && request.method === 'GET') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const file = await journalAttachments.content(user.id, attachmentContentMatch[1]);
      return sendFile(response, 200, file.bytes, file.content_type, file.original_name);
    }
    if (request.method === 'POST' && url.pathname === '/api/journal-attachments') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const attachment = await journalAttachments.create(user.id, { recordId: request.headers['x-journal-record'], name: headerText(request.headers['x-file-name']), contentType: request.headers['content-type'], bytes: await binaryBody(request) });
      return send(response, 201, { attachment });
    }
    const attachmentMatch = url.pathname.match(/^\/api\/journal-attachments\/([^/]+)$/);
    if (attachmentMatch && request.method === 'DELETE') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { attachment: await journalAttachments.remove(user.id, attachmentMatch[1]) });
    }
    if (request.method === 'GET' && url.pathname === '/api/materials') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { entitlements: await materials.list(user.id) });
    }
    if (request.method === 'POST' && url.pathname === '/api/materials/entitlements') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 201, { entitlement: await materials.grant(user.id, await body(request)) });
    }
    if (url.pathname === '/api/asset-blacklist' && request.method === 'GET') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { items: await assetBlacklist.list(user.id), markets: assetBlacklist.MARKETS, categories: assetBlacklist.CATEGORIES });
    }
    if (url.pathname === '/api/asset-blacklist' && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 201, { item: await assetBlacklist.save(user.id, await body(request)) });
    }
    const blacklistMatch = url.pathname.match(/^\/api\/asset-blacklist\/([^/]+)$/);
    if (blacklistMatch && request.method === 'PUT') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { item: await assetBlacklist.save(user.id, await body(request), blacklistMatch[1]) });
    }
    if (blacklistMatch && request.method === 'DELETE') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { item: await assetBlacklist.remove(user.id, blacklistMatch[1]) });
    }
    if (url.pathname === '/api/market-pause' && request.method === 'GET') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, {
        active: await marketPause.getActive(user.id),
        history: await marketPause.getHistory(user.id),
        reasons: marketPause.REASONS
      });
    }
    if (url.pathname === '/api/market-pause' && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { active: await marketPause.start(user.id, await body(request)) });
    }
    if (url.pathname === '/api/market-pause/end' && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { ended: await marketPause.end(user.id, await body(request)) });
    }
    if (url.pathname === '/api/trader-training' && request.method === 'GET') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await traderTraining.getState(user.id));
    }
    if (url.pathname === '/api/trader-training/goals' && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 201, { goal: await traderTraining.startGoal(user.id, await body(request)) });
    }
    if (url.pathname === '/api/trader-training/goals/active/extend' && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { goal: await traderTraining.extendActiveGoal(user.id, await body(request)) });
    }
    if (url.pathname === '/api/trader-training/goals/active/switch' && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { goal: await traderTraining.switchOrConcludeActiveGoal(user.id, await body(request)) });
    }
    if (url.pathname === '/api/trader-training/records' && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await traderTraining.saveRecord(user.id, await body(request)));
    }
    const trainingRecordMatch = url.pathname.match(/^\/api\/trader-training\/records\/([^/]+)$/);
    if (trainingRecordMatch && request.method === 'DELETE') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await traderTraining.deleteRecord(user.id, trainingRecordMatch[1]));
    }
    // Profit Celebration & Minhas Conquistas
    if (url.pathname === '/api/profit-celebration/conquests' && request.method === 'GET') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await profitCelebration.listConquests(user.id));
    }
    if (url.pathname === '/api/profit-celebration/conquests' && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 201, await profitCelebration.createConquest(user.id, await body(request)));
    }
    const conquestStatusMatch = url.pathname.match(/^\/api\/profit-celebration\/conquests\/([^/]+)\/status$/);
    if (conquestStatusMatch && request.method === 'PUT') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const b = await body(request);
      return send(response, 200, await profitCelebration.updateConquestStatus(user.id, conquestStatusMatch[1], b.status));
    }
    if (url.pathname === '/api/profit-celebration/rewards' && request.method === 'GET') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { rewards: await profitCelebration.listRewards(user.id) });
    }
    if (url.pathname === '/api/profit-celebration/rewards' && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 201, await profitCelebration.createReward(user.id, await body(request)));
    }
    const rewardItemMatch = url.pathname.match(/^\/api\/profit-celebration\/rewards\/([^/]+)$/);
    if (rewardItemMatch && request.method === 'PUT') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await profitCelebration.updateReward(user.id, rewardItemMatch[1], await body(request)));
    }
    if (rewardItemMatch && request.method === 'DELETE') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await profitCelebration.deleteReward(user.id, rewardItemMatch[1]));
    }
    if (url.pathname === '/api/profit-celebration/special-reward' && request.method === 'GET') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await profitCelebration.getSpecialReward(user.id));
    }
    if (url.pathname === '/api/profit-celebration/special-reward' && request.method === 'PUT') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await profitCelebration.saveSpecialReward(user.id, await body(request)));
    }
    if (url.pathname === '/api/deserving-diary' && request.method === 'GET') {
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const query = Object.fromEntries(url.searchParams.entries());
      return send(response, 200, await deservingDiary.listEntries(user.id, query));
    }
    if (url.pathname === '/api/deserving-diary' && request.method === 'POST') {
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 201, await deservingDiary.createEntry(user.id, await body(request)));
    }
    if (url.pathname === '/api/deserving-diary/attachments' && request.method === 'POST') {
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const attachment = await deservingDiary.saveAttachment(user.id, {
        name: headerText(request.headers['x-file-name']),
        contentType: request.headers['content-type'],
        bytes: await binaryBody(request)
      });
      return send(response, 201, { attachment });
    }
    const deservingAttachMatch = url.pathname.match(/^\/api\/deserving-diary\/attachments\/([^/]+)\/([^/]+)$/);
    if (deservingAttachMatch && request.method === 'GET') {
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const attachUserId = deservingAttachMatch[1];
      const attachFileName = deservingAttachMatch[2];
      if (attachUserId !== user.id) return send(response, 403, { error: 'Acesso negado ao anexo.' });
      const filePath = path.resolve(__dirname, '..', 'data', 'deserving-diary-attachments', attachUserId, attachFileName);
      try {
        const bytes = await fs.readFile(filePath);
        const ext = path.extname(attachFileName).toLowerCase();
        const contentType = ext === '.png' ? 'image/png' : (ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : (ext === '.webp' ? 'image/webp' : 'application/octet-stream'));
        return sendFile(response, 200, bytes, contentType, attachFileName);
      } catch (err) {
        return send(response, 404, { error: 'Anexo não encontrado.' });
      }
    }
    const deservingDiaryMatch = url.pathname.match(/^\/api\/deserving-diary\/([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i);
    if (deservingDiaryMatch && request.method === 'GET') {
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await deservingDiary.getEntry(user.id, deservingDiaryMatch[1]));
    }
    if (deservingDiaryMatch && request.method === 'PUT') {
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await deservingDiary.updateEntry(user.id, deservingDiaryMatch[1], await body(request)));
    }
    if (deservingDiaryMatch && request.method === 'DELETE') {
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await deservingDiary.deleteEntry(user.id, deservingDiaryMatch[1]));
    }
    if (url.pathname === '/api/market-readings' && request.method === 'GET') {
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { readings: await marketReading.list(user.id) });
    }
    if (url.pathname === '/api/market-readings' && request.method === 'POST') {
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 201, { reading: await marketReading.save(user.id, await body(request)) });
    }
    const marketReadingMatch = url.pathname.match(/^\/api\/market-readings\/([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i);
    if (marketReadingMatch && request.method === 'GET') {
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const item = await marketReading.get(user.id, marketReadingMatch[1]);
      if (!item) return send(response, 404, { error: 'Leitura não encontrada.' });
      return send(response, 200, { reading: item });
    }
    if (marketReadingMatch && request.method === 'PUT') {
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const payload = await body(request);
      payload.id = marketReadingMatch[1];
      return send(response, 200, { reading: await marketReading.save(user.id, payload) });
    }
    if (marketReadingMatch && request.method === 'DELETE') {
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await marketReading.remove(user.id, marketReadingMatch[1]));
    }
    if (url.pathname === '/api/trade-simulations' && request.method === 'GET') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const envParam = (url.searchParams.get('env') || url.searchParams.get('mode') || 'OFFICIAL').toUpperCase();
      return send(response, 200, await tradeSimulator.list(user.id, database, { environment: envParam, strictHistoricalAudit: true }));
    }
    if (url.pathname === '/api/trade-simulations' && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 201, { simulation: await tradeSimulator.create(user.id, await body(request)) });
    }
    if (url.pathname === '/api/trade-simulations/evaluate' && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await tradeSimulator.evaluate(user.id));
    }
    if (url.pathname === '/api/trade-simulations/compare' && request.method === 'GET') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await tradeSimulator.compare(user.id));
    }
    if (url.pathname === '/api/trade-simulations/hypothesis-comparison' && request.method === 'GET') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await tradeSimulator.compareHypothesis(user.id));
    }
    if (url.pathname === '/api/trade-simulations/reset' && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await tradeSimulator.reset(user.id, await body(request)));
    }
    if (url.pathname === '/api/trade-simulations/generate-mass' && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const massBody = await body(request);
      if (massBody && (massBody.strategy === 'VOLATILITY_TRADING' || massBody.strategyType === 'VOLATILITY_TRADING')) {
        const res = await volatilitySimulator.runUniverseSimulation({
          userId: user.id,
          universe: massBody.universe,
          market: massBody.market,
          period: massBody.period,
          startDate: massBody.startDate,
          endDate: massBody.endDate,
          profileId: massBody.profileId,
          customParameters: massBody.parameters
        });
        return send(response, 200, {
          simulations: res.trades,
          stats: res.metrics,
          equityCurve: res.equityCurve,
          meta: res.metadata
        });
      }
      return send(response, 200, await tradeSimulator.generateMass(user.id, massBody));
    }
    if (url.pathname === '/api/trade-simulations/clear' && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await tradeSimulator.clearAll(user.id));
    }
    if (url.pathname === '/api/trade-simulations/snapshot' && request.method === 'POST') {
      const user = auth ? await auth.session(bearer(request)).catch(() => null) : null;
      return send(response, 200, await tradeSimulator.buildSnapshot(user ? user.id : 'guest', await body(request)));
    }
    const tradeSimMatch = url.pathname.match(/^\/api\/trade-simulations\/([^/]+)$/);
    if (tradeSimMatch && request.method === 'PATCH') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { simulation: await tradeSimulator.update(user.id, tradeSimMatch[1], await body(request)) });
    }
    if (tradeSimMatch && request.method === 'DELETE') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request)); if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await tradeSimulator.remove(user.id, tradeSimMatch[1]));
    }
    if (url.pathname === '/api/storm-alert/notify-email' && request.method === 'POST') {
      const payload = await body(request).catch(() => ({}));
      const user = auth ? await auth.session(bearer(request)).catch(() => null) : null;
      const targetEmail = payload.email || (user ? user.email : null);
      if (!targetEmail) {
        return send(response, 400, { error: 'E-mail do destinatário não informado.' });
      }
      const targetName = payload.displayName || (user ? (user.displayName || user.name) : 'Trader');
      const appUrl = payload.appUrl || request.headers.origin || request.headers.referer || null;
      const emailService = require('./email-service');
      const result = await emailService.sendStormAlertEmail({
        email: targetEmail,
        displayName: targetName,
        event: payload.event || {},
        openPositionsCount: payload.openPositionsCount != null ? payload.openPositionsCount : 0,
        appUrl
      });
      return send(response, 200, { success: true, email: targetEmail, ...result });
    }
    if (request.method === 'GET' && url.pathname === '/api/watchlist') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { items: await watchlist.list(user.id) });
    }
    const watchlistArchiveMatch = url.pathname.match(/^\/api\/watchlist\/([^/]+)\/archive$/);
    if (watchlistArchiveMatch && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const payload = await body(request);
      return send(response, 200, { item: await watchlist.archive(user.id, watchlistArchiveMatch[1], payload) });
    }
    if (request.method === 'POST' && url.pathname === '/api/watchlist') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const payload = await body(request).catch(() => ({}));
      const tickerSymbol = payload.ticker || payload.symbol;
      if (!tickerSymbol) return send(response, 400, { error: 'Ticker é obrigatório.' });
      return send(response, 200, { item: await watchlist.add(user.id, tickerSymbol, payload) });
    }
    const watchlistMatch = url.pathname.match(/^\/api\/watchlist\/([^/]+)$/);
    if (watchlistMatch && (request.method === 'PUT' || request.method === 'POST')) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const payload = await body(request).catch(() => ({}));
      return send(response, 200, { item: await watchlist.add(user.id, watchlistMatch[1], payload) });
    }
    if (watchlistMatch && request.method === 'PATCH') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const payload = await body(request);
      return send(response, 200, { item: await watchlist.update(user.id, watchlistMatch[1], payload) });
    }
    if (watchlistMatch && request.method === 'DELETE') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { item: await watchlist.remove(user.id, watchlistMatch[1]) });
    }
    if (request.method === 'POST' && url.pathname === '/api/platform-access/sessions') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 201, await platformAccess.start(user.id, await body(request)));
    }
    const platformAccessSessionMatch = url.pathname.match(/^\/api\/platform-access\/sessions\/([^/]+)\/(heartbeat|close)$/);
    if (request.method === 'POST' && platformAccessSessionMatch) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const [, sessionId, action] = platformAccessSessionMatch;
      const session = action === 'heartbeat' ? await platformAccess.heartbeat(user.id, sessionId) : await platformAccess.close(user.id, sessionId);
      return send(response, 200, { session });
    }
    if (request.method === 'GET' && url.pathname === '/api/platform-access/sessions') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { sessions: await platformAccess.list(user.id, url.searchParams.get('days')) });
    }
    if (request.method === 'GET' && url.pathname === '/api/platform-access/preferences') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { preferences: await platformAccess.preferences(user.id) });
    }
    if (request.method === 'PUT' && url.pathname === '/api/platform-access/preferences') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { preferences: await platformAccess.savePreferences(user.id, await body(request)) });
    }
    if (request.method === 'POST' && url.pathname === '/api/platform-access/monitor/start') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const preferences = await platformAccess.preferences(user.id);
      await platformAccess.savePreferences(user.id, { ...preferences, monitorEnabled: true });
      return send(response, 200, { monitor: await profitMonitor.start(user.id) });
    }
    if (request.method === 'POST' && url.pathname === '/api/platform-access/monitor/stop') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const preferences = await platformAccess.preferences(user.id);
      await platformAccess.savePreferences(user.id, { ...preferences, monitorEnabled: false });
      profitMonitor.stop(user.id);
      return send(response, 200, { monitor: profitMonitor.status(user.id) });
    }
    if (request.method === 'GET' && url.pathname === '/api/platform-access/monitor') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { monitor: profitMonitor.status(user.id) });
    }
    if (request.method === 'POST' && url.pathname === '/api/trades') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const trade = await trades.createPlan(user.id, await body(request));
      return send(response, 201, { trade });
    }
    if (request.method === 'POST' && url.pathname === '/api/trades/pending') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const trade = await trades.createPendingOrder(user.id, await body(request));
      return send(response, 201, { trade });
    }
    if (request.method === 'POST' && url.pathname === '/api/trades/verify-pending') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const verification = await trades.verifyPendingOrders(user.id);
      return send(response, 200, verification);
    }
    if (request.method === 'GET' && url.pathname === '/api/trades') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      await trades.verifyPendingOrders(user.id).catch(() => null);
      const strategy = url.searchParams.get('strategy') || url.searchParams.get('strategy_type') || null;
      return send(response, 200, { trades: await trades.listPlans(user.id, { strategy }) });
    }
    // Strategy Configuration Center (PASSO 3)
    if (request.method === 'GET' && url.pathname === '/api/strategy-configs') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const strategy = url.searchParams.get('strategy') || url.searchParams.get('strategy_type') || null;
      const configs = await strategyConfigs.list(user.id, strategy);
      return send(response, 200, { configs });
    }
    if (request.method === 'GET' && url.pathname === '/api/strategy-configs/active') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const strategy = url.searchParams.get('strategy') || url.searchParams.get('strategy_type') || null;
      const profile = await strategyConfigs.getActiveProfile(user.id, strategy);
      return send(response, 200, { profile });
    }
    if (request.method === 'POST' && url.pathname === '/api/strategy-configs') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const config = await strategyConfigs.create(user.id, await body(request));
      return send(response, 201, { config });
    }
    const stratConfigActiveMatch = url.pathname.match(/^\/api\/strategy-configs\/([^/]+)\/set-active$/);
    if (request.method === 'POST' && stratConfigActiveMatch) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const result = await strategyConfigs.setActive(user.id, stratConfigActiveMatch[1]);
      return send(response, 200, { result });
    }
    const stratConfigDuplicateMatch = url.pathname.match(/^\/api\/strategy-configs\/([^/]+)\/duplicate$/);
    if (request.method === 'POST' && stratConfigDuplicateMatch) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const config = await strategyConfigs.duplicate(user.id, stratConfigDuplicateMatch[1], await body(request));
      return send(response, 201, { config });
    }
    const stratConfigStatusMatch = url.pathname.match(/^\/api\/strategy-configs\/([^/]+)\/toggle-status$/);
    if (request.method === 'POST' && stratConfigStatusMatch) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const payload = await body(request);
      const result = await strategyConfigs.toggleStatus(user.id, stratConfigStatusMatch[1], payload.status);
      return send(response, 200, { result });
    }
    const stratConfigMatch = url.pathname.match(/^\/api\/strategy-configs\/([^/]+)$/);
    if (request.method === 'GET' && stratConfigMatch) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const config = await strategyConfigs.get(user.id, stratConfigMatch[1]);
      return send(response, 200, { config });
    }
    if ((request.method === 'PUT' || request.method === 'PATCH') && stratConfigMatch) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const config = await strategyConfigs.update(user.id, stratConfigMatch[1], await body(request));
      return send(response, 200, { config });
    }
    if (request.method === 'DELETE' && stratConfigMatch) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const result = await strategyConfigs.deleteProfile(user.id, stratConfigMatch[1]);
      return send(response, 200, result);
    }

    // Volatility Trading Engine (PASSO 4)
    if (request.method === 'GET' && url.pathname === '/api/volatility/scan') {
      const user = await auth.session(bearer(request)).catch(() => null);
      const userId = user ? user.id : 'demo-user';
      const asOfDate = url.searchParams.get('as_of_date') || url.searchParams.get('asOfDate') || null;
      const profileId = url.searchParams.get('profile_id') || url.searchParams.get('profileId') || null;
      const market = url.searchParams.get('market') || 'B3';
      const limit = parseInt(url.searchParams.get('limit') || '50', 10);

      const result = await volatilityEngine.scanOpportunities({ userId, asOfDate, profileId, market, limit });
      return send(response, 200, result);
    }
    if (request.method === 'POST' && url.pathname === '/api/volatility/simulate') {
      const user = await auth.session(bearer(request)).catch(() => null);
      const userId = user ? user.id : 'demo-user';
      const payload = await body(request);
      const result = await volatilityEngine.simulateAsset({
        userId,
        symbol: payload.symbol,
        profileId: payload.profileId || payload.profile_id,
        customParameters: payload.parameters,
        market: payload.market || 'B3',
        startDate: payload.startDate || payload.start_date,
        endDate: payload.endDate || payload.end_date
      });
      return send(response, 200, result);
    }
    // Experimento isolado: SMA 200 + SMA 20 + Estocástico Lento (8)
    if (request.method === 'POST' && url.pathname === '/api/trade-simulator/experiments/sma200-stoch/run') {
      const user = await auth.session(bearer(request)).catch(() => null);
      const userId = user ? user.id : 'demo-user';
      const payload = await body(request);
      const result = await sma200StochExperiment.runExperiment({
        userId,
        name: payload.name,
        universe: payload.universe || 'IBOV',
        market: payload.market || 'B3',
        assetClasses: payload.assetClasses,
        symbols: payload.symbols,
        period: payload.period || '365',
        startDate: payload.startDate || payload.start_date,
        endDate: payload.endDate || payload.end_date,
        initialCapital: payload.initialCapital || 100000,
        parameters: payload.parameters || {}
      });
      return send(response, 200, result);
    }
    if (request.method === 'POST' && url.pathname === '/api/trade-simulator/experiments/sma200-stoch/compare') {
      const user = await auth.session(bearer(request)).catch(() => null);
      const userId = user ? user.id : 'demo-user';
      const payload = await body(request);
      const result = await sma200StochExperiment.compareWithCurrentSimulator({
        userId,
        runId: payload.runId || null,
        experimentOptions: {
          universe: payload.universe || 'IBOV',
          market: payload.market || 'B3',
          assetClasses: payload.assetClasses,
          symbols: payload.symbols,
          period: payload.period || '365',
          startDate: payload.startDate || payload.start_date,
          endDate: payload.endDate || payload.end_date,
          initialCapital: payload.initialCapital || 100000,
          parameters: payload.parameters || {}
        },
        baselineMetrics: payload.baselineMetrics || null
      });
      return send(response, 200, result);
    }
    if (request.method === 'GET' && url.pathname === '/api/trade-simulator/experiments/sma200-stoch/history') {
      const user = await auth.session(bearer(request)).catch(() => null);
      const userId = user ? user.id : 'demo-user';
      return send(response, 200, { items: sma200StochExperiment.listHistory(userId) });
    }
    // Motor Oficial do Simulador — Método Ouro (SMA 200 · SMA 20 · Keltner · Cenários 01 & 02)
    if (request.method === 'POST' && url.pathname === '/api/trade-simulator/golden-method/run') {
      const user = await auth.session(bearer(request)).catch(() => null);
      const userId = user ? user.id : 'demo-user';
      const payload = await body(request);
      const result = await goldenMethodSimulator.runSimulation({
        userId,
        name: payload.name,
        scenarioId: payload.scenarioId || payload.scenario || 'CENARIO_01_CONTRACAO_RETOMADA',
        positionPolicy: payload.positionPolicy || payload.managementPolicy || '2R',
        framework: payload.framework || payload.frameworkSnapshot || null,
        universe: payload.universe || 'IBOV',
        market: payload.market || 'B3',
        assetClasses: payload.assetClasses,
        symbols: payload.symbols,
        period: payload.period || '730',
        startDate: payload.startDate || payload.start_date,
        endDate: payload.endDate || payload.end_date,
        initialCapital: payload.initialCapital || 500000,
        riskPerTradePct: payload.riskPerTradePct || 1.0,
        maxPositionPct: payload.maxPositionPct || 20.0,
        maxConcurrentPositions: payload.maxConcurrentPositions || 10,
        extremeEventProtectionEnabled: payload.extremeEventProtectionEnabled !== false,
        costsPerTrade: payload.costsPerTrade || 0,
        slippagePct: payload.slippagePct ?? 0.05,
        triggers: payload.triggers || 'ALL',
        targetVolume: payload.targetVolume || 'MAX'
      });
      return send(response, 200, result);
    }
    if (request.method === 'POST' && url.pathname === '/api/trade-simulator/golden-method/compare') {
      const user = await auth.session(bearer(request)).catch(() => null);
      const userId = user ? user.id : 'demo-user';
      const payload = await body(request);
      const result = await goldenMethodSimulator.compareScenarios({
        userId,
        positionPolicy: payload.positionPolicy || payload.managementPolicy || '2R',
        framework: payload.framework || payload.frameworkSnapshot || null,
        universe: payload.universe || 'IBOV',
        market: payload.market || 'B3',
        assetClasses: payload.assetClasses,
        symbols: payload.symbols,
        period: payload.period || '730',
        startDate: payload.startDate || payload.start_date,
        endDate: payload.endDate || payload.end_date,
        initialCapital: payload.initialCapital || 500000,
        riskPerTradePct: payload.riskPerTradePct || 1.0,
        maxPositionPct: payload.maxPositionPct || 20.0,
        maxConcurrentPositions: payload.maxConcurrentPositions || 10,
        extremeEventProtectionEnabled: payload.extremeEventProtectionEnabled !== false,
        costsPerTrade: payload.costsPerTrade || 0,
        slippagePct: payload.slippagePct ?? 0.05
      });
      return send(response, 200, result);
    }
    if (request.method === 'GET' && url.pathname === '/api/trade-simulator/golden-method/history') {
      const user = await auth.session(bearer(request)).catch(() => null);
      const userId = user ? user.id : 'demo-user';
      return send(response, 200, { items: goldenMethodSimulator.listHistory(userId) });
    }
    // Simulador de Ciclo de Mercado (Sem filtro vs. Com filtro de ciclo — dados reais em cache local)
    if (request.method === 'GET' && url.pathname === '/api/market-cycle-simulator/overview') {
      const year = url.searchParams.get('year');
      const confirmDays = url.searchParams.get('confirmDays');
      const regimeMode = url.searchParams.get('regimeMode');
      const result = await marketCycleSimulator.getOverview({
        year: year ? Number(year) : null,
        confirmDays: confirmDays ? Number(confirmDays) : undefined,
        regimeMode: regimeMode || undefined
      });
      return send(response, 200, result);
    }
    if (request.method === 'POST' && url.pathname === '/api/market-cycle-simulator/simulate') {
      const payload = await body(request);
      const result = await marketCycleSimulator.runComparison(payload || {});
      return send(response, 200, result);
    }
    // Volatility Trading Simulator & Experiments (PASSO 7)
    if (request.method === 'POST' && (url.pathname === '/api/volatility/simulator/run' || url.pathname === '/api/volatility-simulator/run')) {
      const user = await auth.session(bearer(request)).catch(() => null);
      const userId = user ? user.id : 'demo-user';
      const payload = await body(request);
      const result = await volatilitySimulator.runUniverseSimulation({
        userId,
        name: payload.name,
        universe: payload.universe || 'IBOV',
        market: payload.market || 'B3',
        profileId: payload.profileId || payload.profile_id,
        customParameters: payload.parameters,
        period: payload.period || '120',
        startDate: payload.startDate || payload.start_date,
        endDate: payload.endDate || payload.end_date,
        initialCapital: payload.initialCapital,
        fixedCapitalPerTrade: payload.fixedCapitalPerTrade,
        positionSizingModel: payload.positionSizingModel,
        equityPercentPerTrade: payload.equityPercentPerTrade,
        exitExecutionTiming: payload.exitExecutionTiming,
        rsFilterMode: payload.rsFilterMode,
        financialRiskUnitMode: payload.financialRiskUnitMode,
        financialRiskUnitValue: payload.financialRiskUnitValue,
        extremeEventProtectionEnabled: payload.extremeEventProtectionEnabled,
        maxConcurrentPositions: payload.maxConcurrentPositions,
        minDailyLiquidity: payload.minDailyLiquidity,
        liquidityWindowSessions: payload.liquidityWindowSessions,
        minDailyTrades: payload.minDailyTrades,
        costsPerTrade: payload.costsPerTrade,
        slippagePct: payload.slippagePct
      });
      return send(response, 200, result);
    }
    if (request.method === 'POST' && (url.pathname === '/api/volatility/simulator/compare' || url.pathname === '/api/volatility-simulator/compare')) {
      const user = await auth.session(bearer(request)).catch(() => null);
      const userId = user ? user.id : 'demo-user';
      const payload = await body(request);
      const result = await volatilitySimulator.runComparativeExperiment({
        userId,
        universe: payload.universe || 'IBOV',
        market: payload.market || 'B3',
        variants: payload.variants,
        period: payload.period || '120',
        startDate: payload.startDate || payload.start_date,
        endDate: payload.endDate || payload.end_date,
        initialCapital: payload.initialCapital,
        fixedCapitalPerTrade: payload.fixedCapitalPerTrade,
        positionSizingModel: payload.positionSizingModel,
        equityPercentPerTrade: payload.equityPercentPerTrade,
        exitExecutionTiming: payload.exitExecutionTiming,
        rsFilterMode: payload.rsFilterMode,
        financialRiskUnitMode: payload.financialRiskUnitMode,
        financialRiskUnitValue: payload.financialRiskUnitValue,
        extremeEventProtectionEnabled: payload.extremeEventProtectionEnabled,
        maxConcurrentPositions: payload.maxConcurrentPositions,
        minDailyLiquidity: payload.minDailyLiquidity,
        liquidityWindowSessions: payload.liquidityWindowSessions,
        minDailyTrades: payload.minDailyTrades,
        costsPerTrade: payload.costsPerTrade,
        slippagePct: payload.slippagePct
      });
      return send(response, 200, result);
    }
    if (request.method === 'GET' && url.pathname === '/api/volatility/simulator/experiments') {
      const user = await auth.session(bearer(request)).catch(() => null);
      const userId = user ? user.id : 'demo-user';
      const list = await volatilitySimulator.listExperiments(userId);
      return send(response, 200, { experiments: list });
    }
    const volExpMatch = url.pathname.match(/^\/api\/volatility\/simulator\/experiments\/([^/]+)$/);
    if (volExpMatch && request.method === 'GET') {
      const user = await auth.session(bearer(request)).catch(() => null);
      const userId = user ? user.id : 'demo-user';
      const exp = await volatilitySimulator.getExperiment(userId, volExpMatch[1]);
      return send(response, 200, { experiment: exp });
    }
    if (volExpMatch && request.method === 'DELETE') {
      const user = await auth.session(bearer(request)).catch(() => null);
      const userId = user ? user.id : 'demo-user';
      const res = await volatilitySimulator.deleteExperiment(userId, volExpMatch[1]);
      return send(response, 200, res);
    }
    // Strategy Analytics: Métricas Individuais e Consolidado de Carteira (PASSO 8)
    if (request.method === 'GET' && url.pathname === '/api/strategy-analytics') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const strategy = url.searchParams.get('strategy') || 'ALL';
      const period = url.searchParams.get('period') || 'ALL';
      const startDate = url.searchParams.get('startDate') || url.searchParams.get('start_date') || null;
      const endDate = url.searchParams.get('endDate') || url.searchParams.get('end_date') || null;
      const market = url.searchParams.get('market') || 'ALL';
      const symbol = url.searchParams.get('symbol') || 'ALL';
      const profileId = url.searchParams.get('profileId') || url.searchParams.get('profile_id') || null;
      const initialCapital = Number(url.searchParams.get('initialCapital') || 100000);

      const result = await strategyAnalytics.getAnalytics({
        userId: user.id,
        strategy,
        period,
        startDate,
        endDate,
        market,
        symbol,
        profileId,
        initialCapital
      });
      return send(response, 200, result);
    }

    if (request.method === 'GET' && url.pathname === '/api/wealth') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await wealth.list(user.id));
    }
    if (request.method === 'GET' && url.pathname === '/api/risk-policy') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await riskPolicy.get(user.id));
    }
    if (request.method === 'PUT' && url.pathname === '/api/risk-policy') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await riskPolicy.save(user.id, await body(request)));
    }
    if (request.method === 'POST' && url.pathname === '/api/wealth/movements') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 201, { movement: await wealth.createMovement(user.id, await body(request)) });
    }
    if (request.method === 'POST' && url.pathname === '/api/wealth/allocations') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 201, { allocation: await wealth.createAllocation(user.id, await body(request)) });
    }
    if (request.method === 'POST' && url.pathname === '/api/wealth/adjustments') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, await wealth.adjustEquity(user.id, await body(request)));
    }
    const allocationMatch = url.pathname.match(/^\/api\/wealth\/allocations\/([^/]+)$/);
    if (request.method === 'PUT' && allocationMatch) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      return send(response, 200, { allocation: await wealth.updateAllocation(user.id, allocationMatch[1], await body(request)) });
    }
    const eventMatch = url.pathname.match(/^\/api\/trades\/([^/]+)\/events$/);
    if (request.method === 'POST' && eventMatch) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const payload = await body(request);
      const event = await trades.recordPositionEvent(user.id, eventMatch[1], payload.type, payload);
      return send(response, 201, { event });
    }
        const scaleInMatch = url.pathname.match(/^\/api\/trades\/([^/]+)\/scale-ins$/);
    if (request.method === 'POST' && scaleInMatch) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const result = await trades.addScaleIn(user.id, scaleInMatch[1], await body(request));
      return send(response, 201, result);
    }
    if (request.method === 'GET' && scaleInMatch) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const scaleIns = await trades.listScaleIns(user.id, scaleInMatch[1]);
      return send(response, 200, { scaleIns });
    }
    const scaleInValidationMatch = url.pathname.match(/^\/api\/trades\/([^/]+)\/scale-in-validation$/);
    if (request.method === 'GET' && scaleInValidationMatch) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const price = Number(url.searchParams.get('price')) || undefined;
      const quantity = Number(url.searchParams.get('quantity')) || undefined;
      const stop = Number(url.searchParams.get('stop')) || undefined;
      const validation = await trades.canExecuteScaleIn(user.id, scaleInValidationMatch[1], { price, quantity, stop });
      return send(response, 200, validation);
    }
    const executionMatch = url.pathname.match(/^\/api\/trades\/([^/]+)\/execute$/);
    if (request.method === 'POST' && executionMatch) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const trade = await trades.executePlan(user.id, executionMatch[1], await body(request));
      return send(response, 200, { trade });
    }
    const tradeStrategyMatch = url.pathname.match(/^\/api\/trades\/([^/]+)\/strategy$/);
    if (tradeStrategyMatch && (request.method === 'PATCH' || request.method === 'PUT')) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const result = await trades.updateTradeStrategy(user.id, tradeStrategyMatch[1], await body(request));
      return send(response, 200, result);
    }
    const tradeUpdateMatch = url.pathname.match(/^\/api\/trades\/([^/]+)$/);
    if (tradeUpdateMatch && (request.method === 'PATCH' || request.method === 'PUT')) {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const trade = await trades.updateTrade(user.id, tradeUpdateMatch[1], await body(request));
      return send(response, 200, { trade });
    }
    const tradeDuplicateMatch = url.pathname.match(/^\/api\/trades\/([^/]+)\/duplicate$/);
    if (tradeDuplicateMatch && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const result = await trades.duplicateTrade(user.id, tradeDuplicateMatch[1], await body(request));
      return send(response, 201, result);
    }
    const tradeSnapshotsMatch = url.pathname.match(/^\/api\/trades\/([^/]+)\/visual-snapshots$/);
    if (tradeSnapshotsMatch && request.method === 'POST') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const result = await trades.attachVisualSnapshots(user.id, tradeSnapshotsMatch[1], await body(request));
      return send(response, 201, result);
    }
    const tradeDeleteMatch = url.pathname.match(/^\/api\/trades\/([^/]+)$/);
    if (tradeDeleteMatch && request.method === 'DELETE') {
      if (!database.configured()) return send(response, 503, { error: 'Persistência ainda não configurada no servidor.' });
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const result = await trades.deleteTrade(user.id, tradeDeleteMatch[1]);
      return send(response, 200, result);
    }

    if ((url.pathname === '/api/nasdaq/refresh' || url.pathname === '/api/nasdaq/sync' || url.pathname === '/api/market-data/nasdaq-refresh') && request.method === 'POST') {
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const payload = await body(request).catch(() => ({}));
      const result = await nasdaqRelativeStrengthEngine.runEodJob(payload);
      return send(response, result.success ? 200 : 429, result);
    }
    if (url.pathname === '/api/asset-setup-stats' && request.method === 'GET') {
      const payload = await assetSetupStats.listStatistics({
        symbol: url.searchParams.get('symbol') || undefined,
        market: url.searchParams.get('market') || 'ALL',
        setupKey: url.searchParams.get('setupKey') || 'ALL',
        marketRegime: url.searchParams.get('marketRegime') || 'POSITIVE',
        status: url.searchParams.get('status') || 'ALL',
        minTrades: url.searchParams.get('minTrades') ? Number(url.searchParams.get('minTrades')) : 15,
        search: url.searchParams.get('search') || '',
        sortBy: url.searchParams.get('sortBy') || 'WIN_RATE_DESC',
        page: url.searchParams.get('page') ? Number(url.searchParams.get('page')) : 1,
        pageSize: url.searchParams.get('pageSize') ? Number(url.searchParams.get('pageSize')) : 25
      });
      return send(response, 200, payload);
    }

    if (url.pathname === '/api/asset-setup-stats/asset' && request.method === 'GET') {
      const symbolParam = url.searchParams.get('symbol') || url.searchParams.get('ticker');
      if (!symbolParam) return send(response, 400, { error: 'Parâmetro symbol é obrigatório.' });
      const detail = await assetSetupStats.getAssetStatisticsDetail(symbolParam);
      return send(response, 200, detail);
    }

    if (url.pathname === '/api/asset-setup-stats/trades' && request.method === 'GET') {
      const symbolParam = url.searchParams.get('symbol') || url.searchParams.get('ticker');
      const setupParam = url.searchParams.get('setupKey') || url.searchParams.get('setup');
      const regimeParam = url.searchParams.get('marketRegime') || url.searchParams.get('regime') || 'POSITIVE';
      const payload = await assetSetupStats.getAssetSetupTrades(symbolParam, setupParam, regimeParam);
      return send(response, 200, payload);
    }

    if (url.pathname === '/api/asset-setup-stats/job-status' && request.method === 'GET') {
      return send(response, 200, assetSetupStats.getJobStatus());
    }

    if (url.pathname === '/api/asset-setup-stats/refresh' && request.method === 'POST') {
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const payload = await body(request).catch(() => ({}));
      const receipt = assetSetupStats.triggerRefresh({
        mode: payload?.mode || 'INCREMENTAL',
        batchSize: payload?.batchSize || 20,
        resume: payload?.resume === true,
        symbols: Array.isArray(payload?.symbols) ? payload.symbols : undefined
      });
      return send(response, 202, receipt);
    }

    if (url.pathname === '/api/futures-intelligence' && request.method === 'GET') {
      const contractParam = url.searchParams.get('contract') || url.searchParams.get('ticker');
      if (contractParam) {
        const payload = await futuresIntelligence.getContractAnalysis(contractParam);
        return send(response, 200, payload);
      }
      const payload = await futuresIntelligence.listContractsSummary();
      return send(response, 200, payload);
    }

    if (url.pathname === '/api/futures-intelligence/evaluate' && request.method === 'POST') {
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const reqBody = await body(request);
      const contractParam = reqBody?.contractPrefix || reqBody?.ticker || url.searchParams.get('contract');
      const payload = await futuresIntelligence.recordContractUpdate(contractParam, reqBody || {});
      return send(response, 200, payload);
    }

    if (url.pathname === '/api/futures-intelligence/policy' && request.method === 'PUT') {
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const reqBody = await body(request);
      const policy = await futuresIntelligence.savePolicy(reqBody?.policy || reqBody);
      return send(response, 200, { policy });
    }

    if (url.pathname === '/api/correlation/evaluate' && (request.method === 'GET' || request.method === 'POST')) {
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const reqBody = request.method === 'POST' ? (await body(request)) : {};
      const payload = {
        symbol: reqBody?.symbol || url.searchParams.get('symbol') || url.searchParams.get('ticker'),
        market: reqBody?.market || url.searchParams.get('market') || '',
        windowDays: reqBody?.windowDays ?? (url.searchParams.get('window') ? Number(url.searchParams.get('window')) : undefined),
        thresholds: reqBody?.thresholds,
        openPositions: Array.isArray(reqBody?.openPositions) ? reqBody.openPositions : undefined
      };
      const result = await correlationIntelligence.evaluateForUser(user.id, payload);
      return send(response, 200, result);
    }

    if (request.method !== 'GET') return send(response, 405, { error: 'Method not allowed' });
    if (url.pathname === '/api/market-news') {
      try {
        const payload = await marketNews.get();
        return send(response, 200, payload);
      } catch (_) {
        const fallback = await marketNews.readCache();
        return send(response, 200, fallback || { provider: 'GDELT / Cache', updatedAt: new Date().toISOString(), stories: [] });
      }
    }
    if (url.pathname === '/api/trader-wisdom/assets') {
      const items = await listTraderWisdomAssets();
      const pageNumber = Math.max(1, Number(url.searchParams.get('page')) || 1);
      const limit = Math.min(48, Math.max(1, Number(url.searchParams.get('limit')) || 24));
      return send(response, 200, { items: items.slice((pageNumber - 1) * limit, pageNumber * limit), page: pageNumber, limit, total: items.length });
    }
    if (url.pathname === '/api/market-data/ticker-universe') {
      return send(response, 200, await tickerChart.getSearchUniverse());
    }
    if (url.pathname === '/api/market-data/ticker-chart') {
      const tickerParam = url.searchParams.get('ticker');
      if (!tickerParam) return send(response, 400, { error: 'Parâmetro ticker é obrigatório.' });
      return send(response, 200, await tickerChart.getTickerChartData(tickerParam));
    }
    if (url.pathname === '/api/market-data/bdr-international') {
      const symParam = url.searchParams.get('symbol') || url.searchParams.get('ticker');
      if (!symParam) return send(response, 400, { error: 'Parâmetro symbol é obrigatório.' });
      const bdrData = await bdrInternational.getBdrIntegrationData(symParam);
      return send(response, 200, bdrData || { isBdr: false });
    }
    if (url.pathname === '/api/fundamentals') return send(response, 200, await fetchFundamentals(url.searchParams.get('ticker')));
    if (url.pathname === '/api/health') {
      const cached = await readCache();
      return send(response, 200, { status: 'ok', cachedAt: cached?.updatedAt || null, brapiTokenConfigured: Boolean(process.env.BRAPI_TOKEN), databaseConfigured: database.configured(), provider: await marketDataStatus() });
    }
    if (url.pathname === '/api/relative-strength/nasdaq' || url.pathname === '/api/market-data/nasdaq-relative-strength') {
      return send(response, 200, nasdaqRelativeStrengthEngine.getNasdaqRelativeStrength(url.searchParams.get('timeframe') || 'daily'));
    }
    if (url.pathname === '/api/nasdaq/status' || url.pathname === '/api/market-data/nasdaq-status') {
      return send(response, 200, await nasdaqRelativeStrengthEngine.provider.getStatus());
    }
    if (url.pathname === '/api/nasdaq/validation') {
      return send(response, 200, await nasdaqRelativeStrengthEngine.validateDataset());
    }
    // Event Playbook - Attachment Content (GET)
    const epAttContentMatch = url.pathname.match(/^\/api\/event-playbook\/attachments\/([^/]+)\/content$/);
    if (epAttContentMatch && request.method === 'GET') {
      const user = await auth.session(bearer(request)).catch(() => null);
      const file = await eventPlaybookAttachments.content(user ? user.id : 'anonymous', epAttContentMatch[1]);
      return sendFile(response, 200, file.bytes, file.content_type, file.original_name);
    }

    // Event Playbook - Attachment Upload (POST)
    if (url.pathname === '/api/event-playbook/attachments' && request.method === 'POST') {
      const user = await auth.session(bearer(request)).catch(() => null);
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const attachment = await eventPlaybookAttachments.create(user.id, {
        name: headerText(request.headers['x-file-name']),
        contentType: request.headers['content-type'],
        bytes: await binaryBody(request)
      });
      return send(response, 201, { attachment });
    }

    // Event Playbook - List (GET)
    if (url.pathname === '/api/event-playbook' && request.method === 'GET') {
      const user = await auth.session(bearer(request)).catch(() => null);
      const userId = user ? user.id : null;
      const query = {
        category: url.searchParams.get('category'),
        impact: url.searchParams.get('impact'),
        period: url.searchParams.get('period'),
        asset: url.searchParams.get('asset'),
        search: url.searchParams.get('search')
      };
      const items = await eventPlaybook.list(userId, query);
      return send(response, 200, { items, categories: eventPlaybook.CATEGORIES });
    }

    // Event Playbook - Create (POST)
    if (url.pathname === '/api/event-playbook' && request.method === 'POST') {
      const user = await auth.session(bearer(request)).catch(() => null);
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const payload = await body(request);
      const item = await eventPlaybook.create(user.id, payload);
      return send(response, 201, { item });
    }

    // Event Playbook - Save Reaction (POST /api/event-playbook/reaction)
    if (url.pathname === '/api/event-playbook/reaction' && request.method === 'POST') {
      const user = await auth.session(bearer(request)).catch(() => null);
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const payload = await body(request);
      const item = await eventPlaybook.saveReaction(user.id, payload);
      return send(response, 200, { item });
    }

    // Event Playbook - Single item operations (GET, PUT, DELETE)
    const epMatch = url.pathname.match(/^\/api\/event-playbook\/([^/]+)$/);
    if (epMatch) {
      const eventId = epMatch[1];
      if (request.method === 'GET') {
        const user = await auth.session(bearer(request)).catch(() => null);
        const userId = user ? user.id : null;
        const item = await eventPlaybook.get(userId, eventId);
        return send(response, 200, { item });
      }
      if (request.method === 'PUT') {
        const user = await auth.session(bearer(request)).catch(() => null);
        if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
        const payload = await body(request);
        const item = await eventPlaybook.update(user.id, eventId, payload);
        return send(response, 200, { item });
      }
      if (request.method === 'DELETE') {
        const user = await auth.session(bearer(request)).catch(() => null);
        if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
        const res = await eventPlaybook.remove(user.id, eventId);
        return send(response, 200, res);
      }
    }

    if (url.pathname === '/api/market-treemap') {
      const query = {
        universe: url.searchParams.get('universe') || 'ALL',
        sector: url.searchParams.get('sector') || 'ALL',
        period: url.searchParams.get('period') || '1d',
        search: url.searchParams.get('search') || ''
      };
      const payload = await marketTreemap.getMarketTreemapData(query);
      return send(response, 200, payload);
    }

    // Capital Intelligence — API interna (cache/armazenamento, zero chamadas externas por acesso)
    if (url.pathname === '/api/capital-intelligence/snapshot' && request.method === 'GET') {
      const user = await auth.session(bearer(request)).catch(() => null);
      const dateParam = url.searchParams.get('date') || null;
      const payload = await capitalIntelligence.pipeline.getSnapshotForUser(user ? user.id : null, { date: dateParam });
      return send(response, 200, payload);
    }
    if (url.pathname === '/api/capital-intelligence/series' && request.method === 'GET') {
      const indicatorId = url.searchParams.get('indicator') || '';
      const limit = Number(url.searchParams.get('limit')) || 120;
      const from = url.searchParams.get('from') || null;
      const to = url.searchParams.get('to') || null;
      const payload = await capitalIntelligence.pipeline.getSeries(indicatorId, { limit, from, to });
      return send(response, 200, payload);
    }
    if (url.pathname === '/api/capital-intelligence/status' && request.method === 'GET') {
      const payload = await capitalIntelligence.pipeline.getStatus();
      return send(response, 200, payload);
    }
    if (url.pathname === '/api/capital-intelligence/refresh' && request.method === 'POST') {
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const reqBody = await body(request).catch(() => ({}));
      const jobKey = reqBody?.jobKey || url.searchParams.get('jobKey') || 'all';
      const payload = await capitalIntelligence.pipeline.triggerManualRefresh({ jobKey });
      return send(response, 200, payload);
    }

    if (url.pathname === '/api/bdr-intelligence' && request.method === 'GET') {
      const tickerParam = url.searchParams.get('ticker') || url.searchParams.get('symbol') || 'AAPL34';
      const forceParam = ['1', 'true'].includes(String(url.searchParams.get('force') || '').toLowerCase());
      const cache = await readCache().catch(() => null);
      const payload = await bdrIntelligence.getBdrIntelligenceData(cache, { ticker: tickerParam, force: forceParam });
      return send(response, 200, payload);
    }



    if (url.pathname === '/api/price-action/diagnose' && request.method === 'GET') {
      const symbolParam = url.searchParams.get('symbol') || url.searchParams.get('ticker');
      if (!symbolParam) return send(response, 400, { error: 'Parâmetro symbol é obrigatório.' });
      const dateParam = url.searchParams.get('date') || undefined;
      const lookbackParam = url.searchParams.get('lookback') ? Number(url.searchParams.get('lookback')) : undefined;
      const persistParam = url.searchParams.get('persist') === 'false' ? false : true;
      const result = priceAction.diagnoseAsset(symbolParam, {
        date: dateParam,
        lookback: lookbackParam,
        persistSnapshot: persistParam
      });
      return send(response, 200, result);
    }

    if (url.pathname === '/api/price-action/history' && request.method === 'GET') {
      const symbolParam = url.searchParams.get('symbol') || url.searchParams.get('ticker');
      if (!symbolParam) return send(response, 400, { error: 'Parâmetro symbol é obrigatório.' });
      const limitParam = url.searchParams.get('limit') ? Number(url.searchParams.get('limit')) : undefined;
      const fromDate = url.searchParams.get('fromDate') || undefined;
      const toDate = url.searchParams.get('toDate') || undefined;
      const result = priceAction.getAuditHistory(symbolParam, {
        limit: limitParam,
        fromDate,
        toDate
      });
      return send(response, 200, result);
    }

    if (url.pathname === '/api/price-action/rubric-stats' && request.method === 'GET') {
      const user = await auth.session(bearer(request));
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const strategyParam = url.searchParams.get('strategy') || 'all';
      const userTrades = await trades.listPlans(user.id, { strategy: strategyParam });
      const stats = PriceActionRubricModel.computePriceActionTradeStats(userTrades);
      return send(response, 200, stats);
    }



    if (!['/api/opportunity-radar','/api/market-central','/api/market-cycle','/api/market-scans','/api/relative-strength/classes','/api/relative-strength/classify','/api/relative-strength','/api/trading-analytics/performance-by-regime','/api/market-regime/current','/api/market-regime/history','/api/market-regime/periods','/api/market-regime/configuration'].includes(url.pathname)) return send(response, 404, { error: 'Not found' });
    let cache = await refreshIfDue();
    if (!cache) return send(response, 503, { error: 'Dados ainda não disponíveis. Execute a primeira atualização após configurar BRAPI_TOKEN.' });
    if (url.pathname === '/api/opportunity-radar') {
      const payload = await opportunityRadar.getOpportunityRadarData(cache, { strategy: url.searchParams.get('strategy') || 'ALL' });
      return send(response, 200, payload);
    }
    if (url.pathname === '/api/market-central') {
      const marketParam = url.searchParams.get('market') || 'stock_b3';
      const universeParam = url.searchParams.get('universe') || 'stock_b3';
      const user = await auth.session(bearer(request)).catch(() => null);
      const payload = await marketCentral.getMarketCentralData({ market: marketParam, universe: universeParam, cache, userId: user ? user.id : null });
      return send(response, 200, payload);
    }
    // Market Regime Engine Routes
    if (url.pathname === '/api/market-regime/current' && request.method === 'GET') {
      const benchmark = url.searchParams.get('benchmark') || 'IBOV';
      const current = await marketRegime.getCurrentRegime(benchmark);
      return send(response, 200, { benchmark, current, metadata: marketRegime.REGIME_METADATA });
    }

    if (url.pathname === '/api/market-regime/history' && request.method === 'GET') {
      const benchmark = url.searchParams.get('benchmark') || 'IBOV';
      const from = url.searchParams.get('from') || null;
      const to = url.searchParams.get('to') || null;
      const payload = await marketRegime.getRegimeHistory(benchmark, { from, to });
      return send(response, 200, payload);
    }

    if (url.pathname === '/api/market-regime/periods' && request.method === 'GET') {
      const benchmark = url.searchParams.get('benchmark') || 'IBOV';
      const history = await marketRegime.getRegimeHistory(benchmark);
      return send(response, 200, { benchmarkId: benchmark, periods: history.periods, distribution: history.distribution });
    }

    if (url.pathname === '/api/market-regime/configuration' && request.method === 'GET') {
      let benchmarks = marketRegime.DEFAULT_BENCHMARKS;
      if (database.configured()) {
        try {
          const res = await database.query('SELECT * FROM app.market_benchmarks WHERE active = true ORDER BY is_default DESC, id ASC');
          if (res.rowCount) benchmarks = res.rows;
        } catch (_) {}
      }
      return send(response, 200, { benchmarks, regimes: marketRegime.REGIME_METADATA });
    }

    if (url.pathname === '/api/market-regime/configuration' && request.method === 'POST') {
      const user = await auth.session(bearer(request)).catch(() => null);
      if (!user) return send(response, 401, { error: 'Sessão inválida ou expirada.' });
      const payload = await body(request);
      return send(response, 200, { success: true, updated: payload });
    }

    if (url.pathname === '/api/trading-analytics/performance-by-regime' && request.method === 'GET') {
      const user = await auth.session(bearer(request)).catch(() => null);
      const benchmark = url.searchParams.get('benchmark') || 'IBOV';
      const payload = await marketRegime.getPerformanceByRegime({ userId: user?.id, benchmarkId: benchmark });
      return send(response, 200, payload);
    }

    if (url.pathname === '/api/market-cycle') {
      const benchmarkQuery = (url.searchParams.get('benchmark') || '').toUpperCase();
      const forceRefresh = ['1', 'true'].includes(String(url.searchParams.get('force') || url.searchParams.get('refresh') || '').toLowerCase());
      let marketParam = url.searchParams.get('market') || 'stock_b3';
      if (benchmarkQuery === 'BDRX' || marketParam === 'bdr') marketParam = 'bdr';
      else if (benchmarkQuery === 'IFIX' || marketParam === 'fii') marketParam = 'fii';
      else if (['SP500', 'SPX', 'SPY'].includes(benchmarkQuery) || ['sp500', 'spx', 'spy'].includes(marketParam.toLowerCase())) marketParam = 'sp500';
      else if (['NASDAQ', 'NDX', 'QQQ'].includes(benchmarkQuery) || ['nasdaq', 'ndx', 'qqq'].includes(marketParam.toLowerCase())) marketParam = 'nasdaq';
      else if (benchmarkQuery === 'IBOV' || marketParam === 'stock_b3') marketParam = 'stock_b3';

      const payload = await resolveMarketCycle(cache, marketParam, { force: forceRefresh });
      try {
        let benchmarkId = 'IBOV';
        if (marketParam === 'fii') benchmarkId = 'IFIX';
        else if (marketParam === 'bdr') benchmarkId = 'BDRX';
        else if (marketParam === 'sp500') benchmarkId = 'SP500';
        else if (marketParam === 'nasdaq') benchmarkId = 'NASDAQ';

        const latestCandleDate = payload?.cycle?.date || payload?.benchmark?.history?.at(-1)?.date || null;
        const regimeData = await marketRegime.getRegimeHistory(benchmarkId, {
          force: forceRefresh,
          latestCandleDate
        });

        // Garantir sincronia absoluta entre a série do gráfico/ciclo e a série do Regime Atual
        const historyLastIso = marketRegime.formatDateIso(payload?.benchmark?.history?.at(-1)?.date);
        const regimeLastIso = marketRegime.formatDateIso(regimeData?.current?.reference_date);
        if (Array.isArray(regimeData?.candles) && regimeData.candles.length >= 30 && (!historyLastIso || (regimeLastIso && historyLastIso !== regimeLastIso))) {
          const { scoreCycle, marketCycleSeries, returns } = require('./market-data');
          payload.cycle = scoreCycle(regimeData.candles);
          if (payload.benchmark) {
            payload.benchmark.returns = returns(regimeData.candles);
            payload.benchmark.history = marketCycleSeries(regimeData.candles);
          }
        }

        payload.freshness = regimeData.freshness || null;
        payload.marketRegime = {
          benchmarkId,
          current: regimeData.current,
          periods: regimeData.periods,
          distribution: regimeData.distribution,
          regimes: regimeData.regimes,
          freshness: regimeData.freshness || null,
          metadata: marketRegime.REGIME_METADATA
        };
        if (Array.isArray(payload?.benchmark?.history) && Array.isArray(regimeData?.regimes)) {
          const rMap = new Map();
          for (const r of regimeData.regimes) {
            if (r.reference_date) {
              const isoDate = String(r.reference_date).trim();
              rMap.set(isoDate, r);
              rMap.set(isoDate.replace(/-/g, ''), r);
            }
          }
          for (const c of payload.benchmark.history) {
            const rawDate = String(c.date || '').trim();
            const reg = rMap.get(rawDate) || rMap.get(rawDate.replace(/-/g, ''));
            if (reg) {
              c.regime = reg.regime;
              c.direction = reg.direction;
              c.volatility = reg.volatility;
              if (Number.isFinite(Number(reg.sma_7))) {
                c.sma7 = Number(reg.sma_7);
                c.ema10 = Number(reg.sma_7);
              }
              if (Number.isFinite(Number(reg.sma_200))) {
                c.sma200 = Number(reg.sma_200);
                c.ema30 = Number(reg.sma_200);
                c.ema72 = Number(reg.sma_200);
                c.ema200 = Number(reg.sma_200);
              }
            }
          }
        }
      } catch (err) {
        console.warn(`[server] Falha ao sincronizar marketRegime para ${marketParam}:`, err.message);
        payload.freshness = {
          market: ['sp500', 'nasdaq'].includes(marketParam) ? 'US' : 'BR',
          status: 'stale',
          isStale: true,
          isUpToDate: false,
          lastError: err.message
        };
      }
      return send(response, 200, payload);
    }
    if (url.pathname === '/api/market-scans') {
      cache = await refreshClassStrength(cache);
      cache = await refreshLiveScanQuotes(cache);
      const strategy = url.searchParams.get('strategy');
      return send(response, 200, marketScansFromCache(cache, { strategy }));
    }
    if (url.pathname === '/api/relative-strength/classes') {
      const isWeekly = url.searchParams.get('timeframe') === 'weekly';
      cache = await refreshClassStrength(cache);
      const classes = isWeekly ? classStrengthWeeklyFromCache(cache) : classStrengthFromCache(cache);
      const dataAsOf = isWeekly
        ? (cache.relativeStrengthByClassWeekly?.dataAsOf || cache.dataAsOf || cache.b3CotahistDate || cache.overview?.benchmarkHistory?.at(-1)?.date || null)
        : (cache.dataAsOf || cache.b3CotahistDate || cache.relativeStrengthByClass?.dataAsOf || (typeof getStocksDataAsOf === 'function' ? getStocksDataAsOf(cache) : null) || null);
      return send(response, 200, { updatedAt: cache.updatedAt, dataAsOf, timeframe: isWeekly ? 'weekly' : 'daily', source: cache.source, classes });
    }
    if (url.pathname === '/api/relative-strength/classify') return send(response, 200, classifyAsset(url.searchParams.get('ticker'), cache));
    if (url.pathname === '/api/relative-strength') {
      const isWeekly = url.searchParams.get('timeframe') === 'weekly';
      const assetClass = url.searchParams.get('assetClass') || 'stock';
      const classes = isWeekly ? classStrengthWeeklyFromCache(cache) : classStrengthFromCache(cache);
      const selected = classes[assetClass] || classes.stock;
      const dataAsOf = isWeekly
        ? (cache.relativeStrengthByClassWeekly?.dataAsOf || cache.dataAsOf || cache.b3CotahistDate || cache.overview?.benchmarkHistory?.at(-1)?.date || null)
        : (cache.dataAsOf || cache.b3CotahistDate || cache.relativeStrengthByClass?.dataAsOf || (typeof getStocksDataAsOf === 'function' ? getStocksDataAsOf(cache) : null) || null);
      return send(response, 200, { updatedAt: cache.updatedAt, dataAsOf, timeframe: isWeekly ? 'weekly' : 'daily', source: cache.source, assetClass: selected.key, benchmark: selected.benchmark, universe: { requested: selected.requested, available: selected.available }, ...page(selected.items || [], url.searchParams) });
    }
    return send(response, 404, { error: 'Not found' });
  } catch (error) {
    if (!error.status || error.status >= 500) console.error(error);
    return send(response, error.status || 502, { error: error.status ? error.message : 'Falha ao consultar os dados solicitados', detail: error.message });
  }
});
server.on('clientError', (err, socket) => {
  if (err.code === 'ECONNRESET' || !socket.writable) return;
  socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});
server.on('error', (err) => {
  console.error('[server error]', err.message);
});
process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason);
});
server.listen(port, async () => {
  try { await database.migrate(); await auth.ensureAdmin(); } catch (error) { console.error(`[database] ${error.message}`); }
  console.log(`Market data API em http://localhost:${port}`);
  tickerChart.warmup().catch((error) => console.error('[ticker-chart warmup]', error.message));
  capitalIntelligence.pipeline.startScheduler();
});
setInterval(() => refreshIfDue().catch((error) => console.error('[scheduler]', error.message)), 15 * 60 * 1000);
refreshIfDue().catch((error) => console.error('[startup]', error.message));
setInterval(() => refreshFundamentusIfDue().catch((error) => console.error('[fundamentus scheduler]', error.message)), 24 * 60 * 60 * 1000);
refreshFundamentusIfDue().catch((error) => console.error('[fundamentus startup]', error.message));
