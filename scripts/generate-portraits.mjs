#!/usr/bin/env node
// Generate noir portraits for ready cases -> Supabase Storage bucket `portraits`,
// write public URLs into cases.suspects/teammates[].image_url. Idempotent:
// items that already have image_url are skipped. Also (--hero/--demo) writes
// public/hero-noir.webp and public/demo/t{1,2,3}.webp.
//
// Usage:
//   node scripts/generate-portraits.mjs [--hero] [--demo] [--force] [--limit N]
//   SUPABASE_SERVICE_ROLE_KEY=... node scripts/generate-portraits.mjs
//
// Keys are read from files (or env overrides) and never printed:
//   OpenAI / xAI: /Users/eduardovelezsantiago/.t3/userdata/secrets/files/...
//   Service role: SUPABASE_SERVICE_ROLE_KEY env, else `supabase projects api-keys`.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://fmxtsvjrmmvtccxfmekt.supabase.co').replace(/\/$/, '');
const PROJECT_REF = process.env.SUPABASE_PROJECT_REF || 'fmxtsvjrmmvtccxfmekt';
const BUCKET = 'portraits';
const CONCURRENCY = 6;
const OPENAI_KEY_FILE = '/Users/eduardovelezsantiago/.t3/userdata/secrets/files/d9b8b66b24e678a78ae3a0fda5a77281';
const XAI_KEY_FILE = '/Users/eduardovelezsantiago/.t3/userdata/secrets/files/741931f83b9a19c88e8f736664ff2691';
const CWEBP = fs.existsSync('/opt/homebrew/bin/cwebp') ? '/opt/homebrew/bin/cwebp' : 'cwebp';

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const optVal = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const OPTS = {
  hero: has('--hero'), demo: has('--demo'), force: has('--force'),
  limit: optVal('--limit') ? parseInt(optVal('--limit'), 10) : Infinity,
};

function readKey(envName, file) {
  if (process.env[envName]?.trim()) return process.env[envName].trim();
  try { return fs.readFileSync(file, 'utf8').trim().split(/\s+/)[0] || ''; }
  catch { return ''; }
}

async function serviceRoleKey() {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return process.env.SUPABASE_SERVICE_ROLE_KEY.trim();
  const { stdout } = await run('supabase',
    ['projects', 'api-keys', `--remote=${PROJECT_REF}`, '--reveal', '-o', 'json'],
    { cwd: REPO, maxBuffer: 4 * 1024 * 1024 });
  const keys = JSON.parse(stdout);
  const svc = (Array.isArray(keys) ? keys : []).find((k) => k.id === 'service_role');
  if (!svc?.api_key) throw new Error('service_role key not found via supabase CLI');
  return svc.api_key;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url, init, tries = 2) {
  for (let a = 0; ; a++) {
    let res;
    try { res = await fetch(url, init); }
    catch (e) {
      if (a >= tries) throw e;
      await sleep(1500 * (a + 1)); continue;
    }
    const text = await res.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = text; }
    if (res.ok) return { status: res.status, body };
    const msg = (body && (body.message || body.error?.message || body.error)) || text.slice(0, 300);
    const err = new Error(`${res.status} ${url.replace(SUPABASE_URL, '')}: ${String(msg).slice(0, 300)}`);
    err.status = res.status; err.body = body;
    if (![429, 500, 502, 503, 504].includes(res.status) || a >= tries) throw err;
    await sleep(1500 * (a + 1));
  }
}

// ---------- image model selection ----------
async function pickModel(openaiKey, xaiKey) {
  if (openaiKey) {
    try {
      const r = await fetch('https://api.openai.com/v1/models', { headers: { Authorization: `Bearer ${openaiKey}` } });
      if (r.ok) {
        const j = await r.json();
        const cands = (j.data || []).filter((m) => /^gpt-image/.test(m.id));
        if (cands.length) {
          cands.sort((a, b) => (b.created || 0) - (a.created || 0));
          return { provider: 'openai', model: cands[0].id, key: openaiKey };
        }
      }
    } catch { /* fall through to xAI */ }
  }
  if (xaiKey) {
    const r = await fetch('https://api.x.ai/v1/models', { headers: { Authorization: `Bearer ${xaiKey}` } });
    if (r.ok) {
      const j = await r.json();
      const cands = (j.data || []).map((m) => m.id).filter((id) => /image/i.test(id) && !/video/i.test(id));
      if (cands.length) {
        cands.sort((a, b) => b.localeCompare(a));
        return { provider: 'xai', model: cands[0], key: xaiKey };
      }
    }
  }
  throw new Error('no image model available from OpenAI or xAI');
}

// ---------- image generation ----------
async function generateImage({ provider, model, key }, prompt, { wide = false } = {}) {
  const size = wide ? '1536x1024' : '1024x1024';
  let body;
  if (provider === 'openai') {
    body = { model, prompt, n: 1, size, quality: wide ? 'medium' : 'low' };
  } else {
    body = { model, prompt, n: 1, response_format: 'b64_json', aspect_ratio: wide ? '16:9' : '1:1' };
  }
  const url = provider === 'openai' ? 'https://api.openai.com/v1/images/generations' : 'https://api.x.ai/v1/images/generations';
  let res;
  try {
    res = await fetchJson(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }, 1);
  } catch (e) {
    if (provider === 'xai') { // retry with minimal payload
      const { aspect_ratio, response_format, ...min } = body;
      res = await fetchJson(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(min),
      }, 1);
    } else throw e;
  }
  const d = res.body?.data?.[0];
  if (!d) throw new Error(`no image data from ${provider}: ${JSON.stringify(res.body).slice(0, 300)}`);
  if (d.b64_json) return Buffer.from(d.b64_json, 'base64');
  if (d.url) {
    const r = await fetch(d.url);
    if (!r.ok) throw new Error(`image download ${r.status}`);
    return Buffer.from(await r.arrayBuffer());
  }
  throw new Error('image response had neither b64_json nor url');
}

// ---------- webp conversion ----------
async function toWebp(pngBuf, { width, height, crop, quality = 72, tmp }) {
  const inP = path.join(tmp, `in-${Math.random().toString(36).slice(2)}.png`);
  const outP = path.join(tmp, `out-${Math.random().toString(36).slice(2)}.webp`);
  fs.writeFileSync(inP, pngBuf);
  const a = ['-q', String(quality), '-mt'];
  if (crop) a.push('-crop', ...crop.map(String));
  a.push('-resize', String(width), String(height), inP, '-o', outP);
  await run(CWEBP, a);
  const buf = fs.readFileSync(outP);
  fs.rmSync(inP, { force: true }); fs.rmSync(outP, { force: true });
  return buf;
}
async function toWebpUnder(pngBuf, opts, maxBytes, tmp) {
  let q = opts.quality ?? 72; let buf;
  for (;;) {
    buf = await toWebp(pngBuf, { ...opts, quality: q, tmp });
    if (buf.length <= maxBytes || q <= 35) return buf;
    q -= 10;
  }
}

// ---------- Supabase ----------
const sbHeaders = (svc) => ({ apikey: svc, Authorization: `Bearer ${svc}` });

async function ensureBucket(svc) {
  try {
    await fetchJson(`${SUPABASE_URL}/storage/v1/bucket`, {
      method: 'POST',
      headers: { ...sbHeaders(svc), 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
    }, 0);
    console.log('[bucket] created/public portraits');
  } catch (e) {
    if (/already exists|already_existed/i.test(String(e.body?.message || e.message))) {
      console.log('[bucket] portraits already exists');
    } else throw e;
  }
}

async function uploadPortrait(svc, caseId, itemId, webp) {
  const p = `${caseId}/${itemId}.webp`;
  await fetchJson(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${p.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST',
    headers: { ...sbHeaders(svc), 'Content-Type': 'image/webp', 'x-upsert': 'true', 'cache-control': '3600' },
    body: webp,
  }, 1);
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${p}`;
}

// Re-fetch the case, merge urls by item id, PATCH suspects/teammates back.
async function patchCaseUrls(svc, caseId, urlById) {
  const cur = (await fetchJson(
    `${SUPABASE_URL}/rest/v1/cases?id=eq.${caseId}&select=suspects,teammates`,
    { headers: sbHeaders(svc) }, 1)).body[0];
  if (!cur) throw new Error(`case ${caseId} vanished before patch`);
  const merge = (arr) => (arr || []).map((it) => (urlById[it.id] ? { ...it, image_url: urlById[it.id] } : it));
  await fetchJson(`${SUPABASE_URL}/rest/v1/cases?id=eq.${caseId}`, {
    method: 'PATCH',
    headers: { ...sbHeaders(svc), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ suspects: merge(cur.suspects), teammates: merge(cur.teammates) }),
  }, 1);
}

// ---------- prompts ----------
const XMAS = 'subtle Christmas-in-Mexico-City hint in the background (warm string-lights bokeh, a nochebuena plant), still black and white';
const suspectPrompt = (s, c) =>
  `1940s film noir portrait photograph, black and white with deep shadows, subtle sepia, dramatic side lighting, head and shoulders, of ${s.name}, ${s.role}: ${s.description}. Mexican setting: ${c.setting}. ${XMAS}. Cinematic, grainy, no text.`;
const teammatePrompt = (t, c) =>
  `1940s film noir portrait photograph, black and white with deep shadows, subtle sepia, dramatic side lighting, head and shoulders, of ${t.name}, a detective: ${t.persona}. Mexican setting: ${c.setting}. ${XMAS}. Cinematic, grainy, no text.`;

const HERO_PROMPT = '1940s film noir wide cinematic scene, rainy Mexico City street at night during Christmas, wet cobblestones with neon sign reflections, papel picado banners and warm string lights overhead, pots of red nochebuena flowers, glowing neon signs (no readable text), silhouette of a lone detective in a fedora and trench coat in the foreground, cigarette smoke haze, deep shadows, black and white with subtle sepia and faint neon color accents, grainy, no text';
const DEMO = [
  ['t1', '1940s film noir portrait photograph, black and white, dramatic side lighting, head and shoulders, of a sharp woman detective in her 30s wearing a trench coat and fedora, confident stare, subtle sepia, deep shadows, faint Christmas string-lights bokeh in background, grainy, no text'],
  ['t2', '1940s film noir portrait photograph, black and white, dramatic side lighting, head and shoulders, of an old cynical detective man with a thick mustache, weathered face, trench coat, squinting through cigarette smoke, subtle sepia, deep shadows, faint Christmas string-lights bokeh in background, grainy, no text'],
  ['t3', '1940s film noir portrait photograph, black and white, dramatic side lighting, head and shoulders, of a young nervous rookie detective in his 20s, wide eyes, ill-fitting fedora and trench coat, subtle sepia, deep shadows, faint Christmas string-lights bokeh in background, grainy, no text'],
];

// ---------- concurrency pool ----------
async function pool(items, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      try { results[i] = { ok: true, value: await fn(items[i], i) }; }
      catch (e) { results[i] = { ok: false, error: e }; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length || 1) }, worker));
  return results;
}

const kb = (n) => `${(n / 1024).toFixed(1)}KB`;
const short = (id) => String(id).slice(0, 8);

async function main() {
  const t0 = Date.now();
  const svc = await serviceRoleKey();
  const openaiKey = readKey('OPENAI_API_KEY', OPENAI_KEY_FILE);
  const xaiKey = readKey('XAI_API_KEY', XAI_KEY_FILE);
  await ensureBucket(svc);
  const chosen = await pickModel(openaiKey, xaiKey);
  console.log(`[model] ${chosen.provider}/${chosen.model}`);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'portraits-'));
  let generated = 0, failed = 0, skipped = 0;
  try {
    // ---- cases (ready only) ----
    const cases = (await fetchJson(
      `${SUPABASE_URL}/rest/v1/cases?select=*&status=eq.ready&order=created_at.asc`,
      { headers: sbHeaders(svc) }, 1)).body;
    console.log(`[cases] ${cases.length} ready case(s)`);

    const tasks = [];
    for (const c of cases) {
      for (const s of c.suspects || []) {
        if (s.image_url) skipped++;
        else tasks.push({ caseId: c.id, itemId: s.id, kind: 'suspect', prompt: suspectPrompt(s, c), label: `${short(c.id)}/${s.id}` });
      }
      for (const t of c.teammates || []) {
        if (t.image_url) skipped++;
        else tasks.push({ caseId: c.id, itemId: t.id, kind: 'teammate', prompt: teammatePrompt(t, c), label: `${short(c.id)}/${t.id}` });
      }
    }
    const limited = tasks.slice(0, OPTS.limit === Infinity ? undefined : OPTS.limit);
    console.log(`[portraits] ${limited.length} to generate, ${skipped} skipped (already have image_url)`);

    const urlByCase = new Map();
    const results = await pool(limited, async (task) => {
      const png = await generateImage(chosen, task.prompt);
      const webp = await toWebpUnder(png, { width: 384, height: 384, quality: 72 }, 90 * 1024, tmp);
      const url = await uploadPortrait(svc, task.caseId, task.itemId, webp);
      if (!urlByCase.has(task.caseId)) urlByCase.set(task.caseId, {});
      urlByCase.get(task.caseId)[task.itemId] = url;
      console.log(`  ok ${task.label} ${kb(webp.length)}`);
      return { task, webp };
    });
    results.forEach((r, i) => {
      if (r.ok) generated++;
      else { failed++; console.log(`  FAIL ${limited[i].label}: ${String(r.error.message).slice(0, 220)}`); }
    });

    for (const [caseId, byId] of urlByCase) {
      await patchCaseUrls(svc, caseId, byId);
      console.log(`[patch] case ${short(caseId)}: ${Object.keys(byId).length} image_url(s)`);
    }

    // ---- hero ----
    if (OPTS.hero) {
      const out = path.join(REPO, 'public/hero-noir.webp');
      if (fs.existsSync(out) && !OPTS.force) console.log('[hero] exists, skipping (use --force)');
      else {
        const png = await generateImage(chosen, HERO_PROMPT, { wide: true });
        // 1536x1024 -> center-crop to 16:9 (1536x864 @ y=80) -> 1600x900
        const webp = await toWebpUnder(png, { width: 1600, height: 900, crop: [0, 80, 1536, 864], quality: 70 }, 175 * 1024, tmp);
        fs.writeFileSync(out, webp);
        console.log(`[hero] public/hero-noir.webp ${kb(webp.length)}`); generated++;
      }
    }

    // ---- demo avatars ----
    if (OPTS.demo) {
      fs.mkdirSync(path.join(REPO, 'public/demo'), { recursive: true });
      const demoResults = await pool(DEMO, async ([id, prompt]) => {
        const out = path.join(REPO, `public/demo/${id}.webp`);
        if (fs.existsSync(out) && !OPTS.force) return `${id} exists, skipping`;
        const png = await generateImage(chosen, prompt);
        const webp = await toWebpUnder(png, { width: 256, height: 256, quality: 72 }, 38 * 1024, tmp);
        fs.writeFileSync(out, webp);
        generated++;
        return `${id} ${kb(webp.length)}`;
      });
      demoResults.forEach((r, i) => {
        if (r.ok) console.log(`[demo] ${r.value}`);
        else { failed++; console.log(`[demo] FAIL ${DEMO[i][0]}: ${String(r.error.message).slice(0, 220)}`); }
      });
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`[done] generated=${generated} failed=${failed} skipped=${skipped} time=${secs}s bucket=${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/{case_id}/{item_id}.webp`);
  if (failed) process.exitCode = 1;
}

main().catch((e) => { console.error('[fatal]', String(e.message || e).slice(0, 500)); process.exit(1); });

