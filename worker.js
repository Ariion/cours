// Worker Cloudflare de « cours » : sert l'appli (dossier dist) et fait tourner
// les fonctions /api/* écrites au format Vercel, sans les modifier.
// Les clés (RESEND_API_KEY, GEMINI_API_KEY) se règlent dans le tableau de bord Cloudflare.

import generateCours from './api/generate-cours.js';
import notifyMessage from './api/notify-message.js';

const API = {
  'generate-cours': generateCours,
  'notify-message': notifyMessage,
};

// Adaptateur : transforme une Request Cloudflare en (req, res) façon Vercel.
async function runHandler(handler, request, env, query) {
  const url = new URL(request.url);
  const headers = {};
  request.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
  // Équivalents des en-têtes géo de Vercel
  const cf = request.cf || {};
  if (cf.country) headers['x-vercel-ip-country'] = cf.country;
  if (cf.city) headers['x-vercel-ip-city'] = cf.city;
  if (cf.regionCode) headers['x-vercel-ip-country-region'] = cf.regionCode;
  headers['x-forwarded-proto'] = 'https';
  headers['host'] = url.host;

  let body;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const raw = await request.text();
    const type = headers['content-type'] || '';
    if (type.includes('application/json')) {
      try { body = JSON.parse(raw); } catch { body = {}; }
    } else {
      body = raw;
    }
  }

  const req = { method: request.method, headers, body, query: query || Object.fromEntries(url.searchParams), url: url.pathname + url.search,
  };

  let statusCode = 200;
  const outHeaders = new Headers();
  let payload = null;
  let done;
  const finished = new Promise((r) => { done = r; });
  const finish = (data) => { if (payload === null) payload = data ?? ''; done(); };

  const res = {
    setHeader(k, v) { outHeaders.set(k, String(v)); return res; },
    getHeader(k) { return outHeaders.get(k); },
    status(c) { statusCode = c; return res; },
    json(obj) { outHeaders.set('content-type', 'application/json; charset=utf-8'); finish(JSON.stringify(obj)); return res; },
    send(data) {
      if (data !== null && typeof data === 'object' && !(data instanceof Uint8Array)) {
        outHeaders.set('content-type', 'application/json; charset=utf-8');
        data = JSON.stringify(data);
      }
      finish(data);
      return res;
    },
    end(data) { finish(data); return res; },
    redirect(a, b) {
      const code = typeof a === 'number' ? a : (b ? a : 307);
      const loc = typeof a === 'number' ? b : a;
      statusCode = code; outHeaders.set('location', loc); finish('');
      return res;
    },
  };

  try {
    await handler(req, res);
    if (payload === null) done();
  } catch (e) {
    return new Response(JSON.stringify({ error: 'Erreur serveur' }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
  await finished;
  const noBody = statusCode === 204 || statusCode === 304 || request.method === 'HEAD';
  return new Response(noBody ? null : payload, { status: statusCode, headers: outHeaders });
}

export default {
  async fetch(request, env) {
    // Sur Cloudflare Pages, les clés arrivent dans `env` : on les expose aussi via process.env
    // pour que les fonctions /api (écrites pour Vercel) les trouvent.
    if (!globalThis.process) globalThis.process = { env: {} };
    if (!globalThis.process.env) globalThis.process.env = {};
    for (const [k, v] of Object.entries(env)) if (typeof v === 'string') globalThis.process.env[k] = v;
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (path.startsWith('/api/')) {
      const handler = API[path.slice(5)];
      if (!handler) return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: { 'content-type': 'application/json' } });
      return runHandler(handler, request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
