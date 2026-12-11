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
  let lastErr;
  for (let a = 0; a <= tries; a++) {
    try {
      const res = await fetch(url, init);
      const text = await res.text();
      let body = null;
      try { body = text ? JSON.parse(text) : null; } catch { body = text; }
      if (res.ok) return { status: res.status, body };
      const msg = (body && (body.message || body.error?.message || body.error)) || text.slice(0, 300);
      lastErr = new Error(`${res.status} ${url.replace(SUPABASE_URL, '')}: ${String(msg).slice(0, 300)}`);
      if (![429, 500, 502, 503, 504].includes(res.status) || a === tries) {
        lastErr.status = res.status; lastErr.body = body; throw lastErr;
      }
    } catch (e) {
      if (e.status && a === tries) throw e;
      if (e.status) { lastErr = e; } else lastErr = e;
      if (a < tries) await sleep(1500 * (a + 1)); else throw lastErr;
    }
    await sleep(1500 * (a + 1));
  }
  throw lastErr;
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
