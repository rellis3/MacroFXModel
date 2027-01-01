/**
 * Vol & Range Walk-Forward Backtester — M1 intraday simulation engine.
 *
 * Eliminates the D1 H/L ordering ambiguity by walking 1-minute bars
 * chronologically to resolve entry/TP/SL sequencing exactly.
 *
 * Vol (HV20/EWMA λ=0.90/HV30 per asset class) and regime (EMA-20 slope) are still
 * computed from D1 close-to-close returns — no lookahead bias.
 *
 * M1 data source priority: R2 (set R2_ACCESS_KEY + R2_SECRET_KEY env vars) → local BT_M1_DIR → Google Drive.
 * Naming: {pair_lowercase}_m1.parquet  e.g. eurusd_m1.parquet
 * Parquet schema: [open, high, low, close, volume, datetime] (UTC ISO timestamps)
 */

import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'fs';
import path                         from 'path';
import { fileURLToPath }            from 'url';
import { parquetRead, parquetMetadataAsync } from 'hyparquet';
import { S3Client, GetObjectCommand, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { noteBytes, noteR2Get } from './egressMeter.js';
import {
  ewmaVarSeries, hvVarSeries, yzVolSeries, garchSigmas, classifyRegime, ASSET_PARAMS,
  BM_P50, BM_P75, HN_P50, HN_P75, fetchD1, INSTRUMENTS,
} from './volBacktestEngine.js';
import { getJSON as _r2GetTailJSON } from './r2Store.js';
import { mergeBarsIntoPacked as _mergeM1Tail } from './m1GapFill.js';

// The R2 parquet archive this whole file reads is a manually re-backfilled
// snapshot with NO scheduled refresh (found 2026-09-12 while chasing a
// candle-chart bug — the archive was over 3 weeks stale). `M1_TAIL_PREFIX`
// is where a nightly job (server.js's own nightly-append job, added the same
// day) appends each day's new candles as a small, growing JSON bars array —
// NOT a parquet rewrite (hyparquet, the reader used here, has no write
// support; adding a parquet-write dependency was a bigger, riskier change
// than this). See loadM1ForPair's own tail-merge step below for the read
// side of this.
export const M1_TAIL_PREFIX = 'm1-tail';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const BT_M1_DIR = path.join(__dirname, '..', 'VolRangeForecaster', 'data', 'm1');

const R2_ENDPOINT   = process.env.R2_ENDPOINT || 'https://3e867110ae519cd24afc877c72e5026e.r2.cloudflarestorage.com';
const R2_BUCKET     = process.env.R2_BUCKET   || 'r2-storage';
const R2_KEY_PREFIX = process.env.R2_KEY_PREFIX || 'm1';

function makeR2Client() {
  const accessKeyId     = process.env.R2_ACCESS_KEY;
  const secretAccessKey = process.env.R2_SECRET_KEY;
  if (!accessKeyId || !secretAccessKey) return null;
  return new S3Client({
    endpoint: R2_ENDPOINT,
    region: 'auto',
    credentials: { accessKeyId, secretAccessKey },
    // connectionTimeout alone only bounds handshake time -- a stalled/slow
    // response body stream (e.g. a large parquet mid-transfer) had NO bound
    // at all, so transformToByteArray() could hang indefinitely with no
    // timeout ever catching it. Found investigating a fib_atlas_bot cold-start
    // permanently stuck at "warming" (2026-09-01) -- a hung R2 fetch inside
    // coldStartLiveCache would leave that pair's liveWarming flag set forever
    // (the finally block that clears it never runs if the promise never
    // settles), silently occupying one of the 3 concurrent cold-start slots
    // for good. 120s matches the Google Drive fallback's own timeout below.
    requestHandler: { connectionTimeout: 10_000, requestTimeout: 120_000 },
  });
}

// Returns ArrayBuffer on success, throws on R2 error (caller decides whether to fall through).
// Uses transformToByteArray() (SDK built-in) rather than manual chunk iteration — more reliable
// for large files. Retries once on transient failures.
async function fetchFromR2(pairKey) {
  const client = makeR2Client();
  if (!client) return null; // credentials not set — skip silently
  const key = `${R2_KEY_PREFIX}/${pairKey}_m1.parquet`;
  const cmd  = new GetObjectCommand({ Bucket: R2_BUCKET, Key: key });

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      console.log(`[M1] R2 fetch ${pairKey} (attempt ${attempt}) bucket=${R2_BUCKET} key=${key}`);
      const resp  = await client.send(cmd);
      const bytes = await resp.Body.transformToByteArray();
      const buf   = Buffer.from(bytes);
      noteR2Get(key, buf.length);
      console.log(`[M1] R2 OK: ${pairKey} (${(buf.length / 1e6).toFixed(1)} MB)`);
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    } catch (err) {
      if (attempt === 2) throw err; // re-throw after second failure
      console.warn(`[M1] R2 attempt ${attempt} failed for ${pairKey}: ${err?.message} — retrying`);
    }
  }
}

// ── Decoded-parquet snapshot cache (2026-09-16) ──────────────────────────────
// The raw-parquet decode above (`fetchFromR2` + `pack(readM1Parquet(...))`) is
// the genuinely expensive step — profiled ~40-160s for one real ~3.8M-row FX
// pair in isolation (levelAtlasRoutes.js's own profiling comment), far worse
// under concurrent load (confirmed live tonight: a manual refresh sat on
// EURUSD's decode for 20+ minutes competing with every other bot's own 45s
// loop on the same box). All 5 nightly reference engines (Level Atlas,
// Session Path, Session Handoff, Asia Fib Atlas, Monday Fib Atlas) call
// `loadM1ForPair` independently and each pays this cost separately, once per
// pair, every single run — even though this file's own header comment says
// the R2 parquet is "a manually re-backfilled snapshot with NO scheduled
// refresh": it essentially never changes between runs.
//
// Cache the DECODED array (not the raw bytes) and key its validity off TWO
// things: the raw object's own R2 ETag (so a genuine manual re-backfill is
// never missed — this is checked via a cheap HEAD, not a time-based guess)
// AND `M1_DECODE_VERSION` below (so a future fix to `pack()`'s own row
// interpretation — exactly the class of bug fixed tonight — can't be masked
// by an old cached decode that silently outlives the code that produced it;
// bump this constant whenever `pack()`'s logic changes and every existing
// cache entry invalidates itself on next read). Either mismatch falls
// straight through to the original full-decode path unchanged and refreshes
// the cache — this can only make a correct load faster, never a wrong load
// look right.
const M1_DECODED_PREFIX = 'm1-decoded';
const M1_DECODE_VERSION = 1;   // bump when pack()'s row-interpretation logic changes

async function headR2Etag(client, key) {
  try {
    const resp = await client.send(new HeadObjectCommand({ Bucket: R2_BUCKET, Key: key }));
    return resp.ETag || null;
  } catch {
    return null;   // HEAD failing just means "no cache info" — falls through to a full decode
  }
}

// Binary layout (no JSON — these arrays run into the millions of rows, and
// JSON.stringify/parse of that many numbers is itself a real cost this cache
// exists to avoid): [u32 n][u32 decodeVersion][u32 etagLen][etag utf8 bytes,
// padded to a 4-byte boundary][n×i32 times][n×f32 opens/highs/lows/closes/volumes].
function packToBinary(packed, sourceEtag) {
  const etagBytes = Buffer.from(sourceEtag, 'utf8');
  const etagPadded = Math.ceil(etagBytes.length / 4) * 4;
  const n = packed.n;
  const headerLen = 12 + etagPadded;   // always a multiple of 4
  const buf = Buffer.alloc(headerLen + n * 4 * 6);   // zero-filled — covers the etag pad bytes
  buf.writeUInt32LE(n, 0);
  buf.writeUInt32LE(M1_DECODE_VERSION, 4);
  buf.writeUInt32LE(etagBytes.length, 8);
  etagBytes.copy(buf, 12);
  let off = headerLen;
  // Buffer.alloc for a size this large is never pool-allocated, so
  // buf.byteOffset is 0 and every `off` below (always a multiple of 4) is a
  // valid typed-array view boundary.
  const writeArr = (arr, Ctor) => { new Ctor(buf.buffer, buf.byteOffset + off, n).set(arr); off += n * 4; };
  writeArr(packed.times, Int32Array);
  writeArr(packed.opens, Float32Array);
  writeArr(packed.highs, Float32Array);
  writeArr(packed.lows, Float32Array);
  writeArr(packed.closes, Float32Array);
  writeArr(packed.volumes, Float32Array);
  return buf;
}

function packFromBinary(rawBytes) {
  if (!rawBytes || rawBytes.length < 12) return null;
  // Copy onto a fresh Buffer so byteOffset is guaranteed 0 — the caller's
  // bytes (from transformToByteArray()) aren't guaranteed aligned for
  // constructing typed-array views directly.
  const buf = Buffer.from(rawBytes);
  const n = buf.readUInt32LE(0);
  const decodeVersion = buf.readUInt32LE(4);
  const etagLen = buf.readUInt32LE(8);
  const sourceEtag = buf.toString('utf8', 12, 12 + etagLen);
  let off = 12 + Math.ceil(etagLen / 4) * 4;
  const readArr = (Ctor) => { const view = new Ctor(buf.buffer, buf.byteOffset + off, n); off += n * 4; return view; };
  const times = readArr(Int32Array), opens = readArr(Float32Array), highs = readArr(Float32Array),
        lows = readArr(Float32Array), closes = readArr(Float32Array), volumes = readArr(Float32Array);
  return { packed: { n, times, opens, highs, lows, closes, volumes }, sourceEtag, decodeVersion };
}

async function loadDecodedSnapshot(client, pairKey) {
  try {
    const key = `${M1_DECODED_PREFIX}/${pairKey}.bin`;
    const resp = await client.send(new GetObjectCommand({ Bucket: R2_BUCKET, Key: key }));
    const bytes = await resp.Body.transformToByteArray();
    noteR2Get(key, bytes.byteLength);      // ~24 bytes/bar: a full snapshot is ~90 MB, MORE than the parquet it caches
    return packFromBinary(bytes);
  } catch {
    return null;   // no snapshot yet, or unreadable — fall through to a full decode
  }
}

// Only the deployed server writes the shared decoded-snapshot cache. A local research run that happens
// to have R2 keys in its environment must never write to production R2 (data-rules "Never"; flagged by
// the 2026-10-24 level-touch audit). Railway sets RAILWAY_* in its containers; M1_SNAPSHOT_WRITE=1 is the
// explicit opt-in for a deliberate local rebuild.
const _r2SnapshotWritesAllowed = () =>
  process.env.M1_SNAPSHOT_WRITE === '1' ||
  !!(process.env.RAILWAY_ENVIRONMENT_NAME || process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID || process.env.RAILWAY_SERVICE_ID);

async function saveDecodedSnapshot(client, pairKey, packed, sourceEtag) {
  if (!_r2SnapshotWritesAllowed()) return;            // local/sandbox: read the cache, never write it
  const key = `${M1_DECODED_PREFIX}/${pairKey}.bin`;
  const body = packToBinary(packed, sourceEtag);
  noteBytes('r2', `${M1_DECODED_PREFIX}/*`, body.length ?? body.byteLength ?? 0);
  await client.send(new PutObjectCommand({
    Bucket: R2_BUCKET, Key: key, Body: body, ContentType: 'application/octet-stream',
  }));
}

// ── Drive file IDs for all 25 M1 parquets ────────────────────────────────────

export const M1_DRIVE_IDS = {
  eurusd: '1ifk4hr5qOtDoREn8GqwmoO-L1r_cTYug',
  gbpusd: '1JbfcM6rM8gAOHYA1AAmucA4qyEcSpQO7',
  usdjpy: '1WYPHM9jOFOFIBd_688LQPB_I6L1cmB_4',
  audusd: '1dfemdaD1yfaTQUemzJWWt1kpzLyumebw',
  nzdusd: '1XDqS3sJN-89k-C63UQe4MAsWfAu3yZLb',
  usdcad: '1OzxAFB-H0ftdpZnGii_iGQsewqxTUHgh',
  usdchf: '1R8-llmn8gFdYnNEeDlLkOWu9q-TRD6dr',
  gbpjpy: '1lyb0suhTDc8-_KYEOUz0Nxyxz2fE-o-3',
  eurjpy: '1W1VbRu4SNM8rheMWODC0lpngOv34FFCt',
  eurgbp: '1JjIUUgL9_9v_fX7fKGi7Es4Ze8Ap1aol',
  euraud: '1NvQvPWMCX3iTgsGvjFJUwYdHbQa29zKy',
  eurcad: '1O4gfO-hoVlHk7ykFlrOizsz5-KVSkTUW',
  eurchf: '1os4a5a_zjYRlNbkysuMpKar-uu_6ZyXZ',
  eurnzd: '1DuNP1RxaMfO_3wZt1j75qaTnMpgg4Tiv',
  audjpy: '13f6Eq9WFTJ_p3ByY74He8ATOzj5Ikrgx',
  audnzd: '1UFoJPw1NsiTKQJFFTzkD18HqNjKLjNq7',
  audcad: '1OvE2p1tTGci4bEDqtjwJDz3NXG4XtXe1',
  audchf: '1uvO4eMVMhKV0KfeFHX_TC0FDyFql_hx8',
  gbpaud: '13DFKMNuUEHRJTiB9mzr_MyhgZbBrt2ZY',
  gbpcad: '1-_u_Gj5HVadZy69pdt5Sx6xTBiY0Cd2S',
  gbpchf: '1iqcUOaEGQauM3QYpFPYVASpbe_pCtvH6',
  gbpnzd: '17oqQKqwj2Kg7ShGXkQWDkvsu295UN5s2',
  cadjpy: '1P76U9kNYP51vmcIpq7aL-IEyjRdtc0OT',
  chfjpy: '10PBymXfhO4PdaxxZahreX5gdqOYQISCG',
  nzdjpy: '13DjEKFjT9vOwg7eBf6JTNz5G_CTM8zUG',
};

// Google Drive fallback — for Railway environments without R2 credentials.
// Downloads the public parquet file, saves it to m1Dir so re-fetches within
// the same session hit disk instead of Drive again.
async function fetchFromDrive(pairKey, saveDir = BT_M1_DIR) {
  const id = M1_DRIVE_IDS[pairKey];
  if (!id) return null;
  try {
    const url = `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;
    console.log(`[M1] Downloading ${pairKey} from Google Drive (${id})…`);
    const resp = await fetch(url, { signal: AbortSignal.timeout(180_000) });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const ct = resp.headers.get('content-type') || '';
    if (ct.includes('text/html')) throw new Error('Got HTML — file may not be publicly shared');
    const buf = Buffer.from(await resp.arrayBuffer());
    console.log(`[M1] Drive download OK: ${pairKey} (${(buf.length / 1e6).toFixed(1)} MB)`);
    try {
      mkdirSync(saveDir, { recursive: true });
      writeFileSync(path.join(saveDir, `${pairKey}_m1.parquet`), buf);
    } catch {}
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  } catch (err) {
    console.warn(`[M1] Drive download failed for ${pairKey}: ${err?.message ?? err}`);
    return null;
  }
}

// ── Parquet loader ────────────────────────────────────────────────────────────

async function readM1Parquet(source) {
  let ab;
  if (source instanceof ArrayBuffer) {
    ab = source;
  } else {
    const nodeBuf = readFileSync(source);
    ab = nodeBuf.buffer.slice(nodeBuf.byteOffset, nodeBuf.byteOffset + nodeBuf.byteLength);
  }
  const file = {
    byteLength: ab.byteLength,
    slice: (start, end) => Promise.resolve(ab.slice(start, end)),
  };
  const meta = await parquetMetadataAsync(file);
  let rows;
  await parquetRead({ file, metadata: meta, onComplete: d => (rows = d) });
  return rows;
}

// Fold array-format M1 rows ([open,high,low,close,vol,time]) into an N-minute
// bucket accumulator (Map<bucketStartSec, {time,open,high,low,close}>). Pure and
// SAFE ACROSS CHUNKS — a bucket that straddles a chunk boundary keeps its open
// (first row seen) and gets the last row's close, because `acc` persists between
// calls. Rows are assumed time-ordered (M1 parquets are).
export function _foldM1Buckets(acc, rows, bucketSec) {
  for (const row of rows) {
    const tv = row[5];
    const ms = tv instanceof Date ? tv.getTime()
      : Date.parse(String(tv).replace(' ', 'T').replace(/Z?$/, 'Z'));
    if (!Number.isFinite(ms)) continue;
    const b = Math.floor(ms / 1000 / bucketSec) * bucketSec;
    const cur = acc.get(b);
    if (!cur) acc.set(b, { time: b, open: row[0], high: row[1], low: row[2], close: row[3] });
    else { if (row[1] > cur.high) cur.high = row[1]; if (row[2] < cur.low) cur.low = row[2]; cur.close = row[3]; }
  }
  return acc;
}

// Memory-frugal M1 → N-minute loader: reads the parquet in row-range CHUNKS and
// resamples each chunk into a shared bucket accumulator, so the full decoded M1 is
// never in memory at once (the intraday-research OOM cause — the old path held ~3
// full copies). Keeps 5-min precision. `source` = file path | ArrayBuffer.
// Returns [{time:epochSec, open, high, low, close}] sorted, or null.
export async function readM1Resampled(source, minutes = 5, chunkRows = 400_000) {
  let ab;
  if (source instanceof ArrayBuffer) ab = source;
  else { const b = readFileSync(source); ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }
  const file = { byteLength: ab.byteLength, slice: (s, e) => Promise.resolve(ab.slice(s, e)) };
  const meta = await parquetMetadataAsync(file);
  const total = Number(meta.num_rows ?? 0);
  if (!total) return null;
  const bucketSec = minutes * 60;
  const acc = new Map();
  for (let start = 0; start < total; start += chunkRows) {
    const end = Math.min(start + chunkRows, total);
    let chunk;
    await parquetRead({ file, metadata: meta, rowStart: start, rowEnd: end, onComplete: d => (chunk = d) });
    _foldM1Buckets(acc, chunk, bucketSec);
    chunk = null;                              // free the decoded chunk before the next
    await new Promise(r => setImmediate(r));   // yield so the server stays responsive
  }
  return [...acc.values()].sort((a, b) => a.time - b.time);
}

// Groups raw parquet rows into Map<'YYYY-MM-DD', [{open,high,low,close}]>
// row[5] is a Date object from hyparquet; use .toISOString() to get a stable
// ISO string instead of the locale-dependent Date.toString() output.
function groupByDate(rows) {
  const byDate = new Map();
  for (const row of rows) {
    const dt   = row[5] instanceof Date
      ? row[5].toISOString().substring(0, 19)
      : String(row[5]).substring(0, 19).replace(' ', 'T');
    const date = dt.substring(0, 10);
    if (!byDate.has(date)) byDate.set(date, []);
    byDate.get(date).push({ time: dt, open: row[0], high: row[1], low: row[2], close: row[3] });
  }
  return byDate;
}

// ── M1 intraday simulation ────────────────────────────────────────────────────

/**
 * Walk M1 bars to simulate a single-sided limit order.
 * Returns { outcome, pnlPct } or null (limit never hit).
 * P&L expressed as % of the day's open price.
 *
 * dynHlCorr (0–1): when set, TP is scaled to the fill-bar's actual extreme
 * rather than the pre-computed OC_med level.  Empirically ~0.65 for FX.
 * Formula: tp = open ± |actualExtreme − open| × (1 − dynHlCorr)
 * At forecast extreme this ≈ OC_med; overshoots push TP proportionally further.
 */
function walkM1(bars, entryLevel, tpLevel, slLevel, isBuy, open, dynHlCorr = 0) {
  let filled = false, fillTime = null;
  let effectiveTp = tpLevel;
  for (const bar of bars) {
    if (!filled) {
      if (isBuy ? bar.low <= entryLevel : bar.high >= entryLevel) {
        filled = true;
        fillTime = bar.time ?? null;
        // Dynamic TP: scale based on actual fill-bar extreme vs open
        if (dynHlCorr > 0) {
          const actualFromOpen = isBuy
            ? Math.abs(bar.low  - open)
            : Math.abs(bar.high - open);
          effectiveTp = isBuy
            ? open + actualFromOpen * (1 - dynHlCorr)
            : open - actualFromOpen * (1 - dynHlCorr);
        }
        if (isBuy) {
          if (bar.low  <= slLevel)      return { outcome: 'loss', pnlPct: -((entryLevel - slLevel) / open * 100), fillTime, exitTime: bar.time };
          if (bar.high >= effectiveTp)  return { outcome: 'win',  pnlPct:   (effectiveTp - entryLevel) / open * 100,  fillTime, exitTime: bar.time };
        } else {
          if (bar.high >= slLevel)      return { outcome: 'loss', pnlPct: -((slLevel - entryLevel) / open * 100), fillTime, exitTime: bar.time };
          if (bar.low  <= effectiveTp)  return { outcome: 'win',  pnlPct:   (entryLevel - effectiveTp) / open * 100,  fillTime, exitTime: bar.time };
        }
      }
    } else {
      if (isBuy) {
        if (bar.low  <= slLevel)      return { outcome: 'loss', pnlPct: -((entryLevel - slLevel) / open * 100), fillTime, exitTime: bar.time };
        if (bar.high >= effectiveTp)  return { outcome: 'win',  pnlPct:   (effectiveTp - entryLevel) / open * 100,  fillTime, exitTime: bar.time };
      } else {
        if (bar.high >= slLevel)      return { outcome: 'loss', pnlPct: -((slLevel - entryLevel) / open * 100), fillTime, exitTime: bar.time };
        if (bar.low  <= effectiveTp)  return { outcome: 'win',  pnlPct:   (entryLevel - effectiveTp) / open * 100,  fillTime, exitTime: bar.time };
      }
    }
  }
  if (!filled) return null;
  const eodClose  = bars[bars.length - 1]?.close ?? entryLevel;
  const eodPnl    = isBuy
    ? (eodClose - entryLevel) / open * 100
    : (entryLevel - eodClose) / open * 100;
  const eodTime   = bars[bars.length - 1]?.time ?? null;
  return { outcome: 'open', pnlPct: eodPnl, fillTime, exitTime: eodTime };
}

function classifySession(isoTime) {
  if (!isoTime) return 'N/A';
  const h = parseInt(String(isoTime).substring(11, 13));
  if (h >= 22 || h < 7)  return 'Asia';
  if (h >= 7  && h < 13) return 'London';
  if (h >= 13 && h < 16) return 'Overlap';
  return 'NY';
}

// ── Reversal leg (current strategy: fade from HL75 back toward OC_med) ────────

function simulateDayM1(m1Bars, open, hl75pct, ocMedPct, regime, slMult = 1.5, dynHlCorr = 0, rangeMode = 'fade_both') {
  const hl  = open * hl75pct  / 100;
  const oc  = open * ocMedPct / 100;
  const slD = hl * slMult;

  let side = '', result = null;

  if (regime === 'BULL') {
    side   = 'SELL';
    result = walkM1(m1Bars, open + hl, open + oc, open + slD, false, open, dynHlCorr);
  } else if (regime === 'BEAR') {
    side   = 'BUY';
    result = walkM1(m1Bars, open - hl, open - oc, open - slD, true, open, dynHlCorr);
  } else {
    // RANGE
    if (rangeMode === 'skip') return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'reversal', fillTime: null };
    // fade_both: walk bars to find which limit fills first
    const sellEntry = open + hl, buyEntry = open - hl;
    for (let i = 0; i < m1Bars.length; i++) {
      const bar = m1Bars[i];
      if (bar.high >= sellEntry) {
        side   = 'SELL';
        result = walkM1(m1Bars.slice(i), sellEntry, open, open + slD, false, open, dynHlCorr);
        if (!result) {
          const eod = m1Bars[m1Bars.length - 1]?.close ?? open;
          result = { outcome: 'open', pnlPct: (sellEntry - eod) / open * 100, fillTime: null, exitTime: m1Bars[m1Bars.length - 1]?.time ?? null };
        }
        break;
      } else if (bar.low <= buyEntry) {
        side   = 'BUY';
        result = walkM1(m1Bars.slice(i), buyEntry, open, open - slD, true, open, dynHlCorr);
        if (!result) {
          const eod = m1Bars[m1Bars.length - 1]?.close ?? open;
          result = { outcome: 'open', pnlPct: (eod - buyEntry) / open * 100, fillTime: null, exitTime: m1Bars[m1Bars.length - 1]?.time ?? null };
        }
        break;
      }
    }
  }

  if (!result) return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'reversal', fillTime: null };
  return { filled: true, side, ...result, pnlPct: +result.pnlPct.toFixed(5), leg: 'reversal', fillTime: result.fillTime ?? null };
}

// ── Momentum leg (optional): trade WITH regime toward HL75 ────────────────────
//
// BULL: BUY on pullback to open − pullback×OC, TP = open + HL75, SL = open − slMult×OC
// BEAR: SELL on bounce to open + pullback×OC, TP = open − HL75, SL = open + slMult×OC
// RANGE: no trade (regime direction is unclear)
//
// With pullback=0 the entry equals open — fills immediately on the first bar.
// Risk:reward ≈ HL75 / OC_med ≈ 2.5–3:1, so break-even win rate is ~25–30%.

function simulateMomentumM1(m1Bars, open, hl75pct, ocMedPct, regime, opts = {}) {
  const { momentumPullback = 0, momentumSlMult = 1.0 } = opts;
  const hl = open * hl75pct  / 100;
  const oc = open * ocMedPct / 100;

  if (regime === 'RANGE') return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'momentum' };

  const isBull     = regime === 'BULL';
  const side       = isBull ? 'BUY' : 'SELL';
  const entryLevel = isBull ? open - momentumPullback * oc : open + momentumPullback * oc;
  const tpLevel    = isBull ? open + hl                    : open - hl;
  const slLevel    = isBull ? open - momentumSlMult * oc   : open + momentumSlMult * oc;

  const result = walkM1(m1Bars, entryLevel, tpLevel, slLevel, isBull, open);
  if (!result) return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'momentum', fillTime: null };
  return { filled: true, side, ...result, pnlPct: +result.pnlPct.toFixed(5), leg: 'momentum', fillTime: result.fillTime ?? null };
}

// ── Momentum50 leg: enter at HL50 in regime direction, TP = HL75, SL = 1:1 ────
//
// BULL: stop-BUY when price rises to open+HL50, TP = open+HL75, SL = open+HL50−gap
// BEAR: stop-SELL when price drops to open−HL50, TP = open−HL75, SL = open−HL50+gap
// RANGE: skipped — no directional conviction, would be a coin flip at 1:1
//
// Gap = HL75 − HL50 ≈ 0.3σ. Risk:reward = 1:1, so needs >50% win rate.

function simulateMomentum50M1(m1Bars, open, hl50pct, hl75pct, regime) {
  if (regime === 'RANGE') return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'momentum50', fillTime: null, exitTime: null };
  const hl50 = open * hl50pct / 100;
  const hl75 = open * hl75pct / 100;
  const gap  = hl75 - hl50;                    // profit distance = SL distance

  let side = '', entryL, tpL, slL, isBull = null;

  if (regime === 'BULL') {
    isBull = true;  side = 'BUY';
    entryL = open + hl50;
    tpL    = open + hl75;
    slL    = open + hl50 - gap;                 // = open + 2×hl50 − hl75
  } else if (regime === 'BEAR') {
    isBull = false; side = 'SELL';
    entryL = open - hl50;
    tpL    = open - hl75;
    slL    = open - hl50 + gap;                 // = open − 2×hl50 + hl75
  }

  let filled = false, fillTime = null;
  for (const bar of m1Bars) {
    if (!filled) {
      if (isBull ? bar.high < entryL : bar.low > entryL) continue;
      filled = true; fillTime = bar.time;
    }
    if (isBull) {
      if (bar.low  <= slL) return { filled: true, side, outcome: 'loss', pnlPct: +(-(entryL - slL) / open * 100).toFixed(5), leg: 'momentum50', fillTime, exitTime: bar.time };
      if (bar.high >= tpL) return { filled: true, side, outcome: 'win',  pnlPct: +( (tpL - entryL) / open * 100).toFixed(5),  leg: 'momentum50', fillTime, exitTime: bar.time };
    } else {
      if (bar.high >= slL) return { filled: true, side, outcome: 'loss', pnlPct: +(-(slL - entryL) / open * 100).toFixed(5), leg: 'momentum50', fillTime, exitTime: bar.time };
      if (bar.low  <= tpL) return { filled: true, side, outcome: 'win',  pnlPct: +( (entryL - tpL) / open * 100).toFixed(5),  leg: 'momentum50', fillTime, exitTime: bar.time };
    }
  }
  if (!filled) return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'momentum50', fillTime: null, exitTime: null };
  const eod     = m1Bars[m1Bars.length - 1]?.close ?? entryL;
  const eodPnl  = isBull ? (eod - entryL) / open * 100 : (entryL - eod) / open * 100;
  const eodTime = m1Bars[m1Bars.length - 1]?.time ?? null;
  return { filled: true, side, outcome: 'open', pnlPct: +eodPnl.toFixed(5), leg: 'momentum50', fillTime, exitTime: eodTime };
}

// ── Reversal50 leg: dynamic anchor from developing intraday extreme ────────────
//
// Teacher's methodology: track running_high and running_low bar-by-bar.
// Once an extreme is established (≥30% of HL50 from open), fade a HL50
// retracement from it — expecting mean reversion back to that extreme.
//
// BUY: runHigh established → price drops HL50 from it → entry at runHigh−HL50
//      TP = runHigh (full HL50 recovery), SL = runHigh−HL75 (range extension)
// SELL: runLow established → price rallies HL50 from it → entry at runLow+HL50
//      TP = runLow, SL = runLow+HL75
//
// No regime filter. One fill per day (first signal wins).
// R:R ≈ 3.8:1 (TP = HL50, SL = HL75−HL50). Dynamic anchor should give better
// win rate than open-anchored version because entry is at a real intraday pivot.

function simulateReversal50M1(m1Bars, open, hl50pct, hl75pct) {
  const hl50    = open * hl50pct / 100;
  const hl75    = open * hl75pct / 100;
  const minMove = hl50 * 0.3;  // extreme must be ≥30% of HL50 from open before triggering

  let runHigh = open, runLow = open;
  let filled = false, side = '', entryL = 0, tpL = 0, slL = 0, isBull = null;
  let fillTime = null;

  for (const bar of m1Bars) {
    if (!filled) {
      // Check signals using extremes from PREVIOUS bars (update after check)
      if (runHigh >= open + minMove && bar.low <= runHigh - hl50) {
        filled = true; side = 'BUY'; isBull = true;
        entryL = runHigh - hl50; tpL = runHigh; slL = runHigh - hl75;
        fillTime = bar.time;
        // Check TP/SL on the fill bar itself
        if (bar.low  <= slL) return { filled: true, side, outcome: 'loss', pnlPct: +(-((entryL - slL) / open * 100)).toFixed(5), leg: 'reversal50', fillTime, exitTime: bar.time };
        if (bar.high >= tpL) return { filled: true, side, outcome: 'win',  pnlPct: +((tpL - entryL)   / open * 100).toFixed(5),  leg: 'reversal50', fillTime, exitTime: bar.time };
      } else if (runLow <= open - minMove && bar.high >= runLow + hl50) {
        filled = true; side = 'SELL'; isBull = false;
        entryL = runLow + hl50; tpL = runLow; slL = runLow + hl75;
        fillTime = bar.time;
        if (bar.high >= slL) return { filled: true, side, outcome: 'loss', pnlPct: +(-((slL - entryL) / open * 100)).toFixed(5),  leg: 'reversal50', fillTime, exitTime: bar.time };
        if (bar.low  <= tpL) return { filled: true, side, outcome: 'win',  pnlPct: +((entryL - tpL)   / open * 100).toFixed(5),   leg: 'reversal50', fillTime, exitTime: bar.time };
      }
      if (bar.high > runHigh) runHigh = bar.high;
      if (bar.low  < runLow)  runLow  = bar.low;
    } else {
      if (isBull) {
        if (bar.low  <= slL) return { filled: true, side, outcome: 'loss', pnlPct: +(-((entryL - slL) / open * 100)).toFixed(5), leg: 'reversal50', fillTime, exitTime: bar.time };
        if (bar.high >= tpL) return { filled: true, side, outcome: 'win',  pnlPct: +((tpL - entryL)   / open * 100).toFixed(5),  leg: 'reversal50', fillTime, exitTime: bar.time };
      } else {
        if (bar.high >= slL) return { filled: true, side, outcome: 'loss', pnlPct: +(-((slL - entryL) / open * 100)).toFixed(5),  leg: 'reversal50', fillTime, exitTime: bar.time };
        if (bar.low  <= tpL) return { filled: true, side, outcome: 'win',  pnlPct: +((entryL - tpL)   / open * 100).toFixed(5),   leg: 'reversal50', fillTime, exitTime: bar.time };
      }
    }
  }

  if (!filled) return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'reversal50', fillTime: null, exitTime: null };
  const eod     = m1Bars[m1Bars.length - 1]?.close ?? entryL;
  const eodPnl  = isBull ? (eod - entryL) / open * 100 : (entryL - eod) / open * 100;
  const eodTime = m1Bars[m1Bars.length - 1]?.time ?? null;
  return { filled: true, side, outcome: 'open', pnlPct: +eodPnl.toFixed(5), leg: 'reversal50', fillTime, exitTime: eodTime };
}

// ── RevHL50 leg: open-anchored fade at HL50 back to open ─────────────────────
//
// When price reaches open±HL50, fade it back to open.
// Entry: first HL50 hit from open (either direction).
// TP:    open (full mean reversion — HL50 profit distance).
// SL:    open±HL75 (HL75−HL50 ≈ 0.38σ risk distance).
//
// revMode='all':     take the first HL50 hit in either direction.
// revMode='counter': skip with-trend hits — on BULL only take BUY from low;
//                    on BEAR only take SELL from high; RANGE takes either.
//                    Filters out days where momentum is most likely to push
//                    HL50 through to HL75, reducing SL hits.
//
// No regime filter in 'all' mode. R:R ≈ 3.8:1. Break-even ≈ 21%.

function simulateRevHL50M1(m1Bars, open, hl50pct, hl75pct, regime = 'RANGE', revMode = 'all') {
  const hl50 = open * hl50pct / 100;
  const hl75 = open * hl75pct / 100;

  // Determine which sides are allowed based on revMode
  const allowHigh = revMode === 'all' || regime !== 'BULL';   // skip SELL on BULL days in counter mode
  const allowLow  = revMode === 'all' || regime !== 'BEAR';   // skip BUY  on BEAR days in counter mode

  if (!allowHigh && !allowLow) return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'revHL50', fillTime: null, exitTime: null };

  let filled = false, side = '', isBull = null;
  let entryL, tpL, slL, fillTime;

  for (const bar of m1Bars) {
    if (!filled) {
      if (allowHigh && bar.high >= open + hl50) {
        filled = true; side = 'SELL'; isBull = false;
        entryL = open + hl50; tpL = open; slL = open + hl75;
        fillTime = bar.time;
        if (bar.high >= slL) return { filled: true, side, outcome: 'loss', pnlPct: +(-((slL - entryL) / open * 100)).toFixed(5), leg: 'revHL50', fillTime, exitTime: bar.time };
        if (bar.low  <= tpL) return { filled: true, side, outcome: 'win',  pnlPct: +((entryL - tpL)   / open * 100).toFixed(5),  leg: 'revHL50', fillTime, exitTime: bar.time };
      } else if (allowLow && bar.low <= open - hl50) {
        filled = true; side = 'BUY'; isBull = true;
        entryL = open - hl50; tpL = open; slL = open - hl75;
        fillTime = bar.time;
        if (bar.low  <= slL) return { filled: true, side, outcome: 'loss', pnlPct: +(-((entryL - slL) / open * 100)).toFixed(5), leg: 'revHL50', fillTime, exitTime: bar.time };
        if (bar.high >= tpL) return { filled: true, side, outcome: 'win',  pnlPct: +((tpL - entryL)   / open * 100).toFixed(5),  leg: 'revHL50', fillTime, exitTime: bar.time };
      }
    } else {
      if (isBull) {
        if (bar.low  <= slL) return { filled: true, side, outcome: 'loss', pnlPct: +(-((entryL - slL) / open * 100)).toFixed(5), leg: 'revHL50', fillTime, exitTime: bar.time };
        if (bar.high >= tpL) return { filled: true, side, outcome: 'win',  pnlPct: +((tpL - entryL)   / open * 100).toFixed(5),  leg: 'revHL50', fillTime, exitTime: bar.time };
      } else {
        if (bar.high >= slL) return { filled: true, side, outcome: 'loss', pnlPct: +(-((slL - entryL) / open * 100)).toFixed(5), leg: 'revHL50', fillTime, exitTime: bar.time };
        if (bar.low  <= tpL) return { filled: true, side, outcome: 'win',  pnlPct: +((entryL - tpL)   / open * 100).toFixed(5),  leg: 'revHL50', fillTime, exitTime: bar.time };
      }
    }
  }

  if (!filled) return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'revHL50', fillTime: null, exitTime: null };
  const eod     = m1Bars[m1Bars.length - 1]?.close ?? entryL;
  const eodPnl  = isBull ? (eod - entryL) / open * 100 : (entryL - eod) / open * 100;
  const eodTime = m1Bars[m1Bars.length - 1]?.time ?? null;
  return { filled: true, side, outcome: 'open', pnlPct: +eodPnl.toFixed(5), leg: 'revHL50', fillTime, exitTime: eodTime };
}

// ── Dynamic-anchor strategy ───────────────────────────────────────────────────
//
// Lesson methodology: track running_high and running_low bar-by-bar.
// SELL: from running LOW, project UP by hl50 → forecasted HIGH.
//       Entry when price hits it (guard: must be above open). TP=open. SL=LL×(1+hl75).
// BUY:  from running HIGH, project DOWN by hl50 → forecasted LOW.
//       Entry when price hits it (guard: must be below open). TP=open. SL=HH×(1-hl75).
// Re-anchors automatically: each new HH slides the BUY level down;
// each new LL slides the SELL level up.
// One fill per day, SELL checked before BUY.

// ── ATR from D1 bars (Wilder) ─────────────────────────────────────────────────

function _d1Atr(d1Bars, idx, period = 14) {
  if (idx < 2 || period < 1) return 0;
  const end   = Math.min(idx, d1Bars.length);
  const start = Math.max(1, end - period * 3);
  const bars  = d1Bars.slice(start, end);
  if (bars.length < 2) return bars[0] ? bars[0].high - bars[0].low : 0;
  const trs = [];
  for (let i = 1; i < bars.length; i++) {
    trs.push(Math.max(
      bars[i].high - bars[i].low,
      Math.abs(bars[i].high - bars[i - 1].close),
      Math.abs(bars[i].low  - bars[i - 1].close),
    ));
  }
  if (trs.length < period) return trs.reduce((s, v) => s + v, 0) / trs.length;
  let atr = trs.slice(0, period).reduce((s, v) => s + v, 0) / period;
  for (let i = period; i < trs.length; i++) atr = (atr * (period - 1) + trs[i]) / period;
  return atr;
}


// ── Exhaustion Fade — entries at vol-forecast levels, ATR stop, flexible TP ───
//
// Fades extensions from the day open at any combination of:
//   HL50  (BM 50th pct range)  · HL75  (BM 75th pct range)
//   OC_med (HN 50th pct O-C)   · OC_75 (HN 75th pct O-C)
//
// Stop-loss:  D1 ATR(N) × atrMult  (volatility-calibrated, not a vol level)
// Take-profit modes:
//   fixedRR    — TP = SL_dist × rrRatio in trade direction
//   chandelier — exit when price retraces mfeRetracePct of max-favourable move
//                (needs MFE > 0.5 × SL before activating, avoids premature exit)
//   hybrid     — take the earlier of: maxRR hard cap OR chandelier activation
//
// blowThrough — when SL is hit, advance to the next extension level in the same
//               direction and watch for entry there (models "trade the next level")
//
// Returns an array of trade records (can be >1 per day when blowThrough fires).

// Simulate a single exhaustion entry level for one side independently.
// Each (level × side) is run separately so every level can trade once per day
// without blocking other levels.  Returns one record (filled or no_fill).
function _simExhaustionLevel(m1Bars, side, entry, sl, sessionOpen, open, tpOpts) {
  const { tpMode, rrRatio, mfeRetracePct, maxRR } = tpOpts;
  const slDist = Math.abs(entry - sl);

  function calcPnl(exitPrice) {
    return side === 'SELL'
      ? (entry - exitPrice) / open * 100
      : (exitPrice - entry) / open * 100;
  }

  function tpHit(barHigh, barLow, mfePts) {
    if (tpMode === 'tpOpen') {
      return side === 'SELL'
        ? (barLow  <= sessionOpen ? sessionOpen : null)
        : (barHigh >= sessionOpen ? sessionOpen : null);
    }
    if (side === 'SELL') {
      const tpFixed = entry - slDist * rrRatio;
      const tpMax   = entry - slDist * maxRR;
      const chan     = mfePts > slDist * 0.5 ? (entry - mfePts) + mfePts * mfeRetracePct : null;
      if (tpMode === 'fixedRR')    return barLow <= tpFixed ? tpFixed : null;
      if (tpMode === 'chandelier') return chan !== null && barHigh >= chan ? chan : null;
      if (barLow <= tpMax) return tpMax;
      if (chan !== null && barHigh >= chan) return chan;
    } else {
      const tpFixed = entry + slDist * rrRatio;
      const tpMax   = entry + slDist * maxRR;
      const chan     = mfePts > slDist * 0.5 ? (entry + mfePts) - mfePts * mfeRetracePct : null;
      if (tpMode === 'fixedRR')    return barHigh >= tpFixed ? tpFixed : null;
      if (tpMode === 'chandelier') return chan !== null && barLow <= chan ? chan : null;
      if (barHigh >= tpMax) return tpMax;
      if (chan !== null && barLow <= chan) return chan;
    }
    return null;
  }

  const mk = (outcome, exitPrice, fillTime, exitTime) => ({
    side, filled: true, outcome,
    pnlPct: +calcPnl(exitPrice).toFixed(5),
    leg: 'exhaustion', fillTime, exitTime,
  });

  let fillTime = null;
  let mfePts   = 0;

  for (const bar of m1Bars) {
    if (fillTime === null) {
      // Waiting for entry level to be touched
      const hit = side === 'SELL' ? bar.high >= entry : bar.low <= entry;
      if (!hit) continue;
      fillTime = bar.time;
      // Immediate SL on the same bar as entry (price blew straight through)
      const immSl = side === 'SELL' ? bar.high >= sl : bar.low <= sl;
      if (immSl) return mk('loss', sl, bar.time, bar.time);
      continue;
    }

    // In trade — update MFE, then check SL, then check TP
    if (side === 'SELL') mfePts = Math.max(mfePts, entry - bar.low);
    else                 mfePts = Math.max(mfePts, bar.high - entry);

    const slHit = side === 'SELL' ? bar.high >= sl : bar.low <= sl;
    if (slHit) return mk('loss', sl, fillTime, bar.time);

    const tp = tpHit(bar.high, bar.low, mfePts);
    if (tp !== null) return mk('win', tp, fillTime, bar.time);
  }

  // EOD — close at last bar's price
  if (fillTime !== null) {
    const eodClose = m1Bars.at(-1)?.close ?? entry;
    return mk('open', eodClose, fillTime, m1Bars.at(-1)?.time ?? null);
  }

  return { side, filled: false, outcome: 'no_fill', pnlPct: 0, leg: 'exhaustion', fillTime: null, exitTime: null };
}

// Each (level × side) fires independently — one trade per level per direction per day.
// blowThrough is no longer needed: each level is already independent.
function simulateExhaustionM1(m1Bars, open, atr, hl50pct, hl75pct, ocMedPct, oc75pct, opts = {}) {
  const {
    atrMult       = 1.5,
    tpMode        = 'hybrid',
    rrRatio       = 3.0,
    mfeRetracePct = 0.40,
    maxRR         = 4.0,
    useHL50       = true,
    useHL75       = true,
    useOCmed      = false,
    useOC75       = false,
  } = opts;

  const slDist = atr * atrMult;
  if (slDist <= 0) return [{ side: '', filled: false, outcome: 'no_fill', pnlPct: 0, leg: 'exhaustion', fillTime: null, exitTime: null }];

  // D1 open is at 22:00 UTC; M1 bars start at 00:00 UTC (2 h later). Anchor
  // entry levels and tpOpen target to the first M1 bar's open so the backtest
  // references the same price the trader sees as "open" on their chart.
  const sessionOpen = m1Bars.length > 0 ? m1Bars[0].open : open;

  // Build levels (ascending % from session open); dedup by rounding to 4dp
  const raw = [];
  if (useOCmed && ocMedPct > 0) raw.push(ocMedPct);
  if (useHL50  && hl50pct  > 0) raw.push(hl50pct);
  if (useOC75  && oc75pct  > 0) raw.push(oc75pct);
  if (useHL75  && hl75pct  > 0) raw.push(hl75pct);
  const sortedPcts = [...new Set(raw.map(v => +v.toFixed(4)))].sort((a, b) => a - b);

  if (sortedPcts.length === 0) return [{ side: '', filled: false, outcome: 'no_fill', pnlPct: 0, leg: 'exhaustion', fillTime: null, exitTime: null }];

  const tpOpts = { tpMode, rrRatio, mfeRetracePct, maxRR };
  const records = [];

  for (const pct of sortedPcts) {
    const sellEntry = sessionOpen * (1 + pct / 100);
    const buyEntry  = sessionOpen * (1 - pct / 100);

    const sellR = _simExhaustionLevel(m1Bars, 'SELL', sellEntry, sellEntry + slDist, sessionOpen, open, tpOpts);
    if (sellR.filled) records.push(sellR);

    const buyR  = _simExhaustionLevel(m1Bars, 'BUY',  buyEntry,  buyEntry  - slDist, sessionOpen, open, tpOpts);
    if (buyR.filled)  records.push(buyR);
  }

  if (records.length === 0) return [{ side: '', filled: false, outcome: 'no_fill', pnlPct: 0, leg: 'exhaustion', fillTime: null, exitTime: null }];
  return records;
}


function simulateDynamicAnchorM1(m1Bars, open, hl50pct, hl75pct, regime = 'RANGE', daDir = 'both') {
  // counter-regime: SELL only on BULL days, BUY only on BEAR days
  const allowSell = daDir === 'both' || regime !== 'BEAR';
  const allowBuy  = daDir === 'both' || regime !== 'BULL';

  let runHigh = open, runLow = open;
  let filled = false, side = '', isBuy = null;
  let entryL, tpL = open, slL, fillTime = null, exitTime = null;

  for (const bar of m1Bars) {
    if (!filled) {
      const sellEntry = runLow  * (1 + hl50pct / 100);
      const sellSl    = runLow  * (1 + hl75pct / 100);
      const buyEntry  = runHigh * (1 - hl50pct / 100);
      const buySl     = runHigh * (1 - hl75pct / 100);

      // SELL: forecasted HIGH from LL, must be above open
      if (allowSell && sellEntry > open && bar.high >= sellEntry) {
        filled = true; side = 'SELL'; isBuy = false;
        entryL = sellEntry; slL = sellSl; fillTime = bar.time;
        if (bar.high >= slL)  return { filled: true, side, outcome: 'loss', pnlPct: +(-((slL - entryL) / open * 100)).toFixed(5), leg: 'dynamicAnchor', fillTime, exitTime: bar.time };
        if (bar.low  <= tpL) return { filled: true, side, outcome: 'win',  pnlPct: +((entryL - tpL)   / open * 100).toFixed(5),  leg: 'dynamicAnchor', fillTime, exitTime: bar.time };
        // Update extremes before moving on (needed if bar also extends HH/LL)
        if (bar.high > runHigh) runHigh = bar.high;
        if (bar.low  < runLow)  runLow  = bar.low;
        continue;
      }
      // BUY: forecasted LOW from HH, must be below open
      if (allowBuy && buyEntry < open && bar.low <= buyEntry) {
        filled = true; side = 'BUY'; isBuy = true;
        entryL = buyEntry; slL = buySl; fillTime = bar.time;
        if (bar.low  <= slL)  return { filled: true, side, outcome: 'loss', pnlPct: +(-((entryL - slL) / open * 100)).toFixed(5), leg: 'dynamicAnchor', fillTime, exitTime: bar.time };
        if (bar.high >= tpL) return { filled: true, side, outcome: 'win',  pnlPct: +((tpL - entryL)   / open * 100).toFixed(5),  leg: 'dynamicAnchor', fillTime, exitTime: bar.time };
        if (bar.high > runHigh) runHigh = bar.high;
        if (bar.low  < runLow)  runLow  = bar.low;
        continue;
      }
      // No fill yet — update running extremes
      if (bar.high > runHigh) runHigh = bar.high;
      if (bar.low  < runLow)  runLow  = bar.low;
    } else {
      // Position open — walk TP/SL
      if (isBuy) {
        if (bar.low  <= slL)  return { filled: true, side, outcome: 'loss', pnlPct: +(-((entryL - slL) / open * 100)).toFixed(5), leg: 'dynamicAnchor', fillTime, exitTime: bar.time };
        if (bar.high >= tpL) return { filled: true, side, outcome: 'win',  pnlPct: +((tpL - entryL)   / open * 100).toFixed(5),  leg: 'dynamicAnchor', fillTime, exitTime: bar.time };
      } else {
        if (bar.high >= slL)  return { filled: true, side, outcome: 'loss', pnlPct: +(-((slL - entryL) / open * 100)).toFixed(5), leg: 'dynamicAnchor', fillTime, exitTime: bar.time };
        if (bar.low  <= tpL) return { filled: true, side, outcome: 'win',  pnlPct: +((entryL - tpL)   / open * 100).toFixed(5),  leg: 'dynamicAnchor', fillTime, exitTime: bar.time };
      }
    }
  }

  if (!filled) return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'dynamicAnchor', fillTime: null, exitTime: null };
  const eod    = m1Bars[m1Bars.length - 1]?.close ?? entryL;
  const eodPnl = isBuy ? (eod - entryL) / open * 100 : (entryL - eod) / open * 100;
  return { filled: true, side, outcome: 'open', pnlPct: +eodPnl.toFixed(5), leg: 'dynamicAnchor', fillTime, exitTime: m1Bars[m1Bars.length - 1]?.time ?? null, _entry: entryL, _sl: slL, _tp: tpL };
}

function _simulateRevHL50D1(open, high, low, close, hl50pct, hl75pct, regime = 'RANGE', revMode = 'all') {
  const hl50 = open * hl50pct / 100;
  const hl75 = open * hl75pct / 100;
  const allowHigh = revMode === 'all' || regime !== 'BULL';
  const allowLow  = revMode === 'all' || regime !== 'BEAR';

  if (allowHigh && high >= open + hl50) {
    const entry = open + hl50, tp = open, sl = open + hl75;
    if (high >= sl) return { filled: true, side: 'SELL', outcome: 'loss', pnlPct: +(-(sl - entry) / open * 100).toFixed(5), leg: 'revHL50', fillTime: null, exitTime: null };
    if (low  <= tp) return { filled: true, side: 'SELL', outcome: 'win',  pnlPct: +((entry - tp) / open * 100).toFixed(5),  leg: 'revHL50', fillTime: null, exitTime: null };
    return { filled: true, side: 'SELL', outcome: 'open', pnlPct: +((entry - close) / open * 100).toFixed(5), leg: 'revHL50', fillTime: null, exitTime: null };
  }
  if (allowLow && low <= open - hl50) {
    const entry = open - hl50, tp = open, sl = open - hl75;
    if (low  <= sl) return { filled: true, side: 'BUY', outcome: 'loss', pnlPct: +(-(entry - sl) / open * 100).toFixed(5), leg: 'revHL50', fillTime: null, exitTime: null };
    if (high >= tp) return { filled: true, side: 'BUY', outcome: 'win',  pnlPct: +((tp - entry) / open * 100).toFixed(5),  leg: 'revHL50', fillTime: null, exitTime: null };
    return { filled: true, side: 'BUY', outcome: 'open', pnlPct: +((close - entry) / open * 100).toFixed(5), leg: 'revHL50', fillTime: null, exitTime: null };
  }
  return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'revHL50', fillTime: null, exitTime: null };
}

function _simulateDynamicAnchorD1(open, high, low, close, hl50pct, hl75pct, regime = 'RANGE', daDir = 'both') {
  // D1 approximation: use actual day extremes as final anchors.
  // SELL: anchor from actual low. BUY: anchor from actual high.
  const allowSell = daDir === 'both' || regime !== 'BEAR';
  const allowBuy  = daDir === 'both' || regime !== 'BULL';

  const sellEntry = low  * (1 + hl50pct / 100);
  const sellSl    = low  * (1 + hl75pct / 100);
  const buyEntry  = high * (1 - hl50pct / 100);
  const buySl     = high * (1 - hl75pct / 100);

  if (allowSell && sellEntry > open && high >= sellEntry) {
    if (high >= sellSl) return { filled: true, side: 'SELL', outcome: 'loss', pnlPct: +(-((sellSl - sellEntry) / open * 100)).toFixed(5), leg: 'dynamicAnchor', fillTime: null, exitTime: null };
    if (low <= open)    return { filled: true, side: 'SELL', outcome: 'win',  pnlPct: +((sellEntry - open)     / open * 100).toFixed(5),  leg: 'dynamicAnchor', fillTime: null, exitTime: null };
    return { filled: true, side: 'SELL', outcome: 'open', pnlPct: +((sellEntry - close) / open * 100).toFixed(5), leg: 'dynamicAnchor', fillTime: null, exitTime: null, _entry: sellEntry, _sl: sellSl, _tp: open };
  }
  if (allowBuy && buyEntry < open && low <= buyEntry) {
    if (low <= buySl)   return { filled: true, side: 'BUY', outcome: 'loss', pnlPct: +(-((buyEntry - buySl) / open * 100)).toFixed(5), leg: 'dynamicAnchor', fillTime: null, exitTime: null };
    if (high >= open)   return { filled: true, side: 'BUY', outcome: 'win',  pnlPct: +((open - buyEntry)    / open * 100).toFixed(5),  leg: 'dynamicAnchor', fillTime: null, exitTime: null };
    return { filled: true, side: 'BUY', outcome: 'open', pnlPct: +((close - buyEntry) / open * 100).toFixed(5), leg: 'dynamicAnchor', fillTime: null, exitTime: null, _entry: buyEntry, _sl: buySl, _tp: open };
  }
  return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'dynamicAnchor', fillTime: null, exitTime: null };
}

// ── Carry-forward helpers (for EOD-run mode) ─────────────────────────────────

function _checkCarryM1(m1Bars, carry) {
  for (const bar of m1Bars) {
    if (carry.side === 'SELL') {
      if (bar.high >= carry.sl) return { resolved: true, outcome: 'loss', pnlPct: +(-((carry.sl - carry.entry) / carry.origOpen * 100)).toFixed(5), exitTime: bar.time };
      if (bar.low  <= carry.tp) return { resolved: true, outcome: 'win',  pnlPct: +((carry.entry - carry.tp)   / carry.origOpen * 100).toFixed(5),  exitTime: bar.time };
    } else {
      if (bar.low  <= carry.sl) return { resolved: true, outcome: 'loss', pnlPct: +(-((carry.entry - carry.sl) / carry.origOpen * 100)).toFixed(5), exitTime: bar.time };
      if (bar.high >= carry.tp) return { resolved: true, outcome: 'win',  pnlPct: +((carry.tp - carry.entry)   / carry.origOpen * 100).toFixed(5),  exitTime: bar.time };
    }
  }
  return { resolved: false };
}

function _checkCarryD1(high, low, carry) {
  if (carry.side === 'SELL') {
    if (high >= carry.sl) return { resolved: true, outcome: 'loss', pnlPct: +(-((carry.sl - carry.entry) / carry.origOpen * 100)).toFixed(5) };
    if (low  <= carry.tp) return { resolved: true, outcome: 'win',  pnlPct: +((carry.entry - carry.tp)   / carry.origOpen * 100).toFixed(5) };
  } else {
    if (low  <= carry.sl) return { resolved: true, outcome: 'loss', pnlPct: +(-((carry.entry - carry.sl) / carry.origOpen * 100)).toFixed(5) };
    if (high >= carry.tp) return { resolved: true, outcome: 'win',  pnlPct: +((carry.tp - carry.entry)   / carry.origOpen * 100).toFixed(5) };
  }
  return { resolved: false };
}

// ── Walk-forward engine (M1 sim + D1 vol/regime) ──────────────────────────────

function runM1Backtest(d1Bars, m1ByDate, assetClass, opts = {}) {
  const {
    dateFrom = '', dateTo = '', minLookback = 50,
    slMult = 1.5, slopeThresh = 0.002,
    bearMult = 1.0, rangeMode = 'fade_both',
    strategy = 'reversal',
    momentumPullback = 0, momentumSlMult = 1.0,
    spreadPct = 0,
    dynHlCorr = 0,
    // exhaustion fade opts
    exAtrPeriod   = 14,
    exAtrMult     = 1.5,
    exTpMode      = 'hybrid',
    exRrRatio     = 3.0,
    exMfeRetrace  = 0.40,
    exMaxRr       = 4.0,
    exBlowThrough = true,
    exUseHL50     = true,
    exUseHL75     = true,
    exUseOCmed    = false,
    exUseOC75     = false,
  } = opts;
  const p      = ASSET_PARAMS[assetClass] ?? ASSET_PARAMS.fx;
  const closes = d1Bars.map(b => b.close);
  const records = [];
  const daCarried = [];  // carry-forward state for dynamicAnchor EOD-run mode

  // Pre-compute vol sigma series O(n) — out[i] = sigma for predicting bar i.
  // commodity→HV20, index→GARCH(1,1), fx→YZ(30) — mirrors computeForecast().
  let allVolSigma;
  if (assetClass === 'commodity') {
    const allLogRet = [];
    for (let j = 1; j < closes.length; j++) allLogRet.push(Math.log(closes[j] / closes[j - 1]));
    const hvVars = hvVarSeries(allLogRet, 20);
    allVolSigma = new Float64Array(d1Bars.length);
    for (let i = 2; i < d1Bars.length; i++) allVolSigma[i] = Math.sqrt(Math.max(hvVars[i - 2], 1e-12));
  } else if (assetClass === 'index') {
    allVolSigma = garchSigmas(d1Bars, (ASSET_PARAMS[assetClass] ?? ASSET_PARAMS.fx).garch_omega ?? 4.76e-6);
  } else {
    const yzFull = yzVolSeries(d1Bars, 30);
    allVolSigma = new Float64Array(d1Bars.length);
    for (let i = 1; i < d1Bars.length; i++) allVolSigma[i] = yzFull[i - 1] || 1e-6;
  }

  for (let i = minLookback; i < d1Bars.length; i++) {
    const { date, open, high, low, close } = d1Bars[i];
    if (dateFrom && date < dateFrom) continue;
    if (dateTo   && date > dateTo)   continue;

    const sigmaD = allVolSigma[i];
    if (!sigmaD || sigmaD < 1e-8) continue;
    const hl50pct  = BM_P50 * p.hl_50_corr  * sigmaD * 100;
    const hl75pct  = BM_P75 * p.hl_75_corr  * sigmaD * 100;
    const ocMedPct = HN_P50 * p.oc_corr     * sigmaD * 100;
    const oc75pct  = HN_P75 * p.oc_75_corr  * sigmaD * 100;
    const regime   = classifyRegime(closes, i, 20, 5, slopeThresh, bearMult);

    const m1Bars = m1ByDate?.get(date) ?? null;
    const useM1  = !!(m1Bars && m1Bars.length >= 10);
    const moOpts = { momentumPullback, momentumSlMult };

    const base = {
      date, regime,
      hl_50_pct:  +hl50pct.toFixed(4),
      hl_75_pct:  +hl75pct.toFixed(4),
      oc_med_pct: +ocMedPct.toFixed(4),
      oc_75_pct:  +oc75pct.toFixed(4),
      m1_sim:     useM1,
      open: +open.toFixed(6), high: +high.toFixed(6),
      low:  +low.toFixed(6),  close: +close.toFixed(6),
    };

    const legResults = [];
    if (strategy !== 'momentum' && strategy !== 'momentum50' && strategy !== 'reversal50' && strategy !== 'revHL50' && strategy !== 'dynamicAnchor' && strategy !== 'exhaustion') {
      const r = useM1
        ? simulateDayM1(m1Bars, open, hl75pct, ocMedPct, regime, slMult, dynHlCorr, rangeMode)
        : _simulateDayD1(open, high, low, close, hl75pct, ocMedPct, regime, slMult, rangeMode);
      legResults.push(r);
    }
    if (strategy !== 'reversal' && strategy !== 'momentum50' && strategy !== 'reversal50' && strategy !== 'revHL50' && strategy !== 'dynamicAnchor' && strategy !== 'exhaustion') {
      const r = useM1
        ? simulateMomentumM1(m1Bars, open, hl75pct, ocMedPct, regime, moOpts)
        : _simulateMomentumD1(open, high, low, close, hl75pct, ocMedPct, regime, moOpts);
      legResults.push(r);
    }
    if (strategy === 'momentum50' && useM1) {
      legResults.push(simulateMomentum50M1(m1Bars, open, hl50pct, hl75pct, regime));
    }
    if (strategy === 'reversal50') {
      const r = useM1
        ? simulateReversal50M1(m1Bars, open, hl50pct, hl75pct)
        : _simulateReversal50D1(open, high, low, close, hl50pct, hl75pct);
      legResults.push(r);
    }
    if (strategy === 'revHL50') {
      const revMode = opts.revHL50Mode ?? 'all';
      const r = useM1
        ? simulateRevHL50M1(m1Bars, open, hl50pct, hl75pct, regime, revMode)
        : _simulateRevHL50D1(open, high, low, close, hl50pct, hl75pct, regime, revMode);
      legResults.push(r);
    }
    if (strategy === 'exhaustion' && useM1) {
      const atr    = _d1Atr(d1Bars, i, exAtrPeriod);
      const exOpts = {
        atrMult: exAtrMult, tpMode: exTpMode, rrRatio: exRrRatio,
        mfeRetracePct: exMfeRetrace, maxRR: exMaxRr, blowThrough: exBlowThrough,
        useHL50: exUseHL50, useHL75: exUseHL75, useOCmed: exUseOCmed, useOC75: exUseOC75,
      };
      const exResults = simulateExhaustionM1(m1Bars, open, atr, hl50pct, hl75pct, ocMedPct, oc75pct, exOpts);
      legResults.push(...exResults);
    }

    if (strategy === 'dynamicAnchor') {
      const daRegime  = opts.daRegime  ?? 'all';
      const daDir     = opts.daDir     ?? 'both';
      const daEodMode = opts.daEodMode ?? 'close';
      const dow = new Date(date + 'T00:00:00Z').getUTCDay();

      // Resolve any carry positions against today's bars first
      if (daEodMode === 'run' && daCarried.length > 0) {
        const stillCarried = [];
        for (const carry of daCarried) {
          const cr = useM1 ? _checkCarryM1(m1Bars, carry) : _checkCarryD1(high, low, carry);
          if (cr.resolved) {
            records.push({
              ...base,
              side: carry.side, filled: true, outcome: cr.outcome,
              pnl_pct: +(cr.pnlPct - spreadPct).toFixed(5),
              leg: 'dynamicAnchor',
              fill_time: carry.openFillTime ?? null,
              exit_time: cr.exitTime ?? null,
              session: classifySession(carry.openFillTime),
              dow,
              carry_days: carry.carryDays,
              open_date:  carry.openDate,
            });
          } else {
            stillCarried.push({ ...carry, carryDays: carry.carryDays + 1 });
          }
        }
        daCarried.length = 0;
        daCarried.push(...stillCarried);
      }

      // New trade attempt for today
      const regimeOk = daRegime === 'all' ||
        (daRegime === 'bullbear' && (regime === 'BULL' || regime === 'BEAR')) ||
        (daRegime === 'bull'     && regime === 'BULL') ||
        (daRegime === 'bear'     && regime === 'BEAR');
      if (regimeOk) {
        const r = useM1
          ? simulateDynamicAnchorM1(m1Bars, open, hl50pct, hl75pct, regime, daDir)
          : _simulateDynamicAnchorD1(open, high, low, close, hl50pct, hl75pct, regime, daDir);
        if (daEodMode === 'run' && r.outcome === 'open' && r._entry != null) {
          daCarried.push({
            side: r.side, entry: r._entry, sl: r._sl, tp: r._tp,
            origOpen: open, openDate: date,
            openFillTime: r.fillTime, carryDays: 0,
          });
        } else {
          legResults.push(r);
        }
      }
    }

    for (const r of legResults) {
      const costAdj = r.filled ? r.pnlPct - spreadPct : 0;
      const dow = new Date(date + 'T00:00:00Z').getUTCDay(); // 0=Sun…6=Sat
      records.push({
        ...base,
        side: r.side, filled: r.filled, outcome: r.outcome,
        pnl_pct: r.filled ? +costAdj.toFixed(5) : 0,
        leg: r.leg,
        fill_time:  r.fillTime  ?? null,
        exit_time:  r.exitTime  ?? null,
        session: classifySession(r.fillTime),
        dow,
      });
    }
  }

  // Flush any remaining carry positions at end of available data
  if (strategy === 'dynamicAnchor' && daCarried.length > 0) {
    const lastBar   = d1Bars[d1Bars.length - 1];
    const lastClose = lastBar?.close ?? 0;
    for (const carry of daCarried) {
      const pnl = carry.side === 'SELL'
        ? (carry.entry - lastClose) / carry.origOpen * 100
        : (lastClose - carry.entry) / carry.origOpen * 100;
      records.push({
        date: lastBar?.date ?? '', regime: 'RANGE',
        hl_50_pct: 0, hl_75_pct: 0, oc_med_pct: 0, m1_sim: false,
        open: 0, high: 0, low: 0, close: +lastClose.toFixed(6),
        side: carry.side, filled: true, outcome: 'open',
        pnl_pct: +(pnl - spreadPct).toFixed(5),
        leg: 'dynamicAnchor',
        fill_time: carry.openFillTime ?? null,
        exit_time: null,
        session: classifySession(carry.openFillTime),
        dow: 0,
        carry_days: carry.carryDays,
        open_date:  carry.openDate,
      });
    }
  }

  return records;
}

// ── D1 fallback: reversal ─────────────────────────────────────────────────────

function _simulateDayD1(open, high, low, close, hl75pct, ocMedPct, regime, slMult, rangeMode = 'fade_both') {
  const hl  = open * hl75pct  / 100;
  const oc  = open * ocMedPct / 100;
  const slD = hl * slMult;

  function sell(entry, tp, sl) {
    if (high < entry) return null;
    if (high >= sl)   return { outcome: 'loss', pnlPct: -((sl - entry) / open * 100) };
    const markPnl = (entry - close) / open * 100;
    const tpPnl   = (entry - tp)   / open * 100;
    if (markPnl >= tpPnl) return { outcome: 'win',  pnlPct: tpPnl   };
    if (markPnl  > 0)     return { outcome: 'win',  pnlPct: markPnl };
    return                       { outcome: 'open', pnlPct: markPnl };
  }
  function buy(entry, tp, sl) {
    if (low > entry)  return null;
    if (low  <= sl)   return { outcome: 'loss', pnlPct: -((entry - sl) / open * 100) };
    const markPnl = (close - entry) / open * 100;
    const tpPnl   = (tp - entry)   / open * 100;
    if (markPnl >= tpPnl) return { outcome: 'win',  pnlPct: tpPnl   };
    if (markPnl  > 0)     return { outcome: 'win',  pnlPct: markPnl };
    return                       { outcome: 'open', pnlPct: markPnl };
  }

  let r = null, side = '';
  if (regime === 'BULL') {
    side = 'SELL'; r = sell(open + hl, open + oc, open + slD);
  } else if (regime === 'BEAR') {
    side = 'BUY';  r = buy(open - hl, open - oc, open - slD);
  } else {
    if (rangeMode === 'skip') return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'reversal' };
    r = sell(open + hl, open, open + slD);
    if (r) { side = 'SELL'; }
    else   { r = buy(open - hl, open, open - slD); if (r) side = 'BUY'; }
  }

  return r
    ? { filled: true,  side, ...r, pnlPct: +r.pnlPct.toFixed(5), leg: 'reversal' }
    : { filled: false, side: '',   outcome: 'no_fill', pnlPct: 0,  leg: 'reversal' };
}

// ── D1 fallback: momentum ─────────────────────────────────────────────────────

function _simulateMomentumD1(open, high, low, close, hl75pct, ocMedPct, regime, opts = {}) {
  const { momentumPullback = 0, momentumSlMult = 1.0 } = opts;
  const hl = open * hl75pct  / 100;
  const oc = open * ocMedPct / 100;

  if (regime === 'RANGE') return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'momentum' };

  const isBull     = regime === 'BULL';
  const side       = isBull ? 'BUY' : 'SELL';
  const entryLevel = isBull ? open - momentumPullback * oc : open + momentumPullback * oc;
  const tpLevel    = isBull ? open + hl                    : open - hl;
  const slLevel    = isBull ? open - momentumSlMult * oc   : open + momentumSlMult * oc;

  let r;
  if (isBull) {
    if (low > entryLevel) return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'momentum' };
    if (low  <= slLevel)  r = { outcome: 'loss', pnlPct: -((entryLevel - slLevel) / open * 100) };
    else if (high >= tpLevel) r = { outcome: 'win',  pnlPct:  (tpLevel - entryLevel) / open * 100 };
    else                  r = { outcome: 'open', pnlPct:  (close - entryLevel) / open * 100 };
  } else {
    if (high < entryLevel) return { filled: false, side: '', outcome: 'no_fill', pnlPct: 0, leg: 'momentum' };
    if (high >= slLevel)  r = { outcome: 'loss', pnlPct: -((slLevel - entryLevel) / open * 100) };
    else if (low <= tpLevel)  r = { outcome: 'win',  pnlPct:  (entryLevel - tpLevel) / open * 100 };
    else                  r = { outcome: 'open', pnlPct:  (entryLevel - close) / open * 100 };
  }

  return { filled: true, side, ...r, pnlPct: +r.pnlPct.toFixed(5), leg: 'momentum' };
}

// ── D1 fallback: reversal50 ───────────────────────────────────────────────────

function _simulateReversal50D1(open, high, low, close, hl50pct, hl75pct) {
  const hl50 = open * hl50pct / 100;
  const hl75 = open * hl75pct / 100;

  function sell(entry, tp, sl) {
    if (high < entry) return null;
    if (high >= sl)   return { outcome: 'loss', pnlPct: -((sl - entry) / open * 100) };
    const markPnl = (entry - close) / open * 100;
    const tpPnl   = (entry - tp)   / open * 100;
    if (markPnl >= tpPnl) return { outcome: 'win',  pnlPct: tpPnl   };
    if (markPnl  > 0)     return { outcome: 'win',  pnlPct: markPnl };
    return                       { outcome: 'open', pnlPct: markPnl };
  }
  function buy(entry, tp, sl) {
    if (low > entry)  return null;
    if (low  <= sl)   return { outcome: 'loss', pnlPct: -((entry - sl) / open * 100) };
    const markPnl = (close - entry) / open * 100;
    const tpPnl   = (tp - entry)   / open * 100;
    if (markPnl >= tpPnl) return { outcome: 'win',  pnlPct: tpPnl   };
    if (markPnl  > 0)     return { outcome: 'win',  pnlPct: markPnl };
    return                       { outcome: 'open', pnlPct: markPnl };
  }

  // No regime filter: fade whichever extreme hits first (D1 can't distinguish order,
  // so check high side first — consistent with the chronological M1 simulation)
  let r = null, side = '';
  r = sell(open + hl50, open, open + hl75);
  if (r) { side = 'SELL'; }
  else   { r = buy(open - hl50, open, open - hl75); if (r) side = 'BUY'; }

  return r
    ? { filled: true,  side, ...r, pnlPct: +r.pnlPct.toFixed(5), leg: 'reversal50' }
    : { filled: false, side: '',   outcome: 'no_fill', pnlPct: 0,  leg: 'reversal50' };
}

// ── Level Hit Analysis ────────────────────────────────────────────────────────
//
// Walk M1 bars per day and record which of the 4 forecast levels are touched,
// then — after the first HL75 extreme is hit — how far price retraces.
//
// Levels (relative to day open):
//   HL50_H/L  = open ± hl50  (median range boundary)
//   HL75_H/L  = open ± hl75  (75th-pct range boundary — entry trigger)
//   OC50_H/L  = open ± oc50  (median OC — current reversal TP)
//   OC75_H/L  = open ± oc75  (75th-pct OC — larger TP target)
//
// After the first HL75 extreme is hit, the retracement waterfall records
// whether price subsequently touched each level back towards (and through) open.
// For HL75_H first: hret_oc75H → hret_oc50H → hret_open → hret_oc50L → hret_oc75L → hret_hl50L → hret_hl75L
// For HL75_L first: lret_oc75L → lret_oc50L → lret_open → lret_oc50H → lret_oc75H → lret_hl50H → lret_hl75H

function _analyzeDayLevels(m1Bars, open, hl50pct, hl75pct, oc50pct, oc75pct) {
  const hl50 = open * hl50pct / 100;
  const hl75 = open * hl75pct / 100;
  const oc50 = open * oc50pct / 100;
  const oc75 = open * oc75pct / 100;

  let hl50H_t=null, hl75H_t=null, oc50H_t=null, oc75H_t=null;
  let hl50L_t=null, hl75L_t=null, oc50L_t=null, oc75L_t=null;
  let hl75H_idx=-1, hl75L_idx=-1;

  for (let i = 0; i < m1Bars.length; i++) {
    const bar = m1Bars[i];
    if (!hl50H_t && bar.high >= open + hl50) hl50H_t = bar.time;
    if (!hl75H_t && bar.high >= open + hl75) { hl75H_t = bar.time; hl75H_idx = i; }
    if (!oc50H_t && bar.high >= open + oc50) oc50H_t = bar.time;
    if (!oc75H_t && bar.high >= open + oc75) oc75H_t = bar.time;
    if (!hl50L_t && bar.low  <= open - hl50) hl50L_t = bar.time;
    if (!hl75L_t && bar.low  <= open - hl75) { hl75L_t = bar.time; hl75L_idx = i; }
    if (!oc50L_t && bar.low  <= open - oc50) oc50L_t = bar.time;
    if (!oc75L_t && bar.low  <= open - oc75) oc75L_t = bar.time;
  }

  let firstHit = null;
  if      (hl75H_t && (!hl75L_t || hl75H_t <= hl75L_t)) firstHit = 'HL75_H';
  else if (hl75L_t)                                       firstHit = 'HL75_L';
  const firstHitTime = firstHit === 'HL75_H' ? hl75H_t : hl75L_t;

  // Retracement from first HL75 extreme — bars after the hit index
  const ret = {};
  if (firstHit === 'HL75_H' && hl75H_idx >= 0) {
    const after = m1Bars.slice(hl75H_idx + 1);
    ret.hret_oc75H = after.some(b => b.low <= open + oc75);
    ret.hret_oc50H = after.some(b => b.low <= open + oc50);
    ret.hret_open  = after.some(b => b.low <= open);
    ret.hret_oc50L = after.some(b => b.low <= open - oc50);
    ret.hret_oc75L = after.some(b => b.low <= open - oc75);
    ret.hret_hl50L = after.some(b => b.low <= open - hl50);
    ret.hret_hl75L = after.some(b => b.low <= open - hl75);
  } else if (firstHit === 'HL75_L' && hl75L_idx >= 0) {
    const after = m1Bars.slice(hl75L_idx + 1);
    ret.lret_oc75L = after.some(b => b.high >= open - oc75);
    ret.lret_oc50L = after.some(b => b.high >= open - oc50);
    ret.lret_open  = after.some(b => b.high >= open);
    ret.lret_oc50H = after.some(b => b.high >= open + oc50);
    ret.lret_oc75H = after.some(b => b.high >= open + oc75);
    ret.lret_hl50H = after.some(b => b.high >= open + hl50);
    ret.lret_hl75H = after.some(b => b.high >= open + hl75);
  }

  return {
    hl50H_hit: !!hl50H_t, hl75H_hit: !!hl75H_t, oc50H_hit: !!oc50H_t, oc75H_hit: !!oc75H_t,
    hl50L_hit: !!hl50L_t, hl75L_hit: !!hl75L_t, oc50L_hit: !!oc50L_t, oc75L_hit: !!oc75L_t,
    firstHit,
    firstHitTime,
    firstHitSession: classifySession(firstHitTime),
    ...ret,
  };
}

function runLevelHitAnalysis(d1Bars, m1ByDate, assetClass, opts = {}) {
  const { dateFrom = '', dateTo = '', minLookback = 50, slopeThresh = 0.002 } = opts;
  const p      = ASSET_PARAMS[assetClass] ?? ASSET_PARAMS.fx;
  const closes = d1Bars.map(b => b.close);
  const records = [];

  // Pre-compute vol sigma series O(n) — out[i] = sigma for predicting bar i.
  // commodity→HV20, index→GARCH(1,1), fx→YZ(30) — mirrors computeForecast().
  let allVolSigma;
  if (assetClass === 'commodity') {
    const allLogRet = [];
    for (let j = 1; j < closes.length; j++) allLogRet.push(Math.log(closes[j] / closes[j - 1]));
    const hvVars = hvVarSeries(allLogRet, 20);
    allVolSigma = new Float64Array(d1Bars.length);
    for (let i = 2; i < d1Bars.length; i++) allVolSigma[i] = Math.sqrt(Math.max(hvVars[i - 2], 1e-12));
  } else if (assetClass === 'index') {
    allVolSigma = garchSigmas(d1Bars, (ASSET_PARAMS[assetClass] ?? ASSET_PARAMS.fx).garch_omega ?? 4.76e-6);
  } else {
    const yzFull = yzVolSeries(d1Bars, 30);
    allVolSigma = new Float64Array(d1Bars.length);
    for (let i = 1; i < d1Bars.length; i++) allVolSigma[i] = yzFull[i - 1] || 1e-6;
  }

  for (let i = minLookback; i < d1Bars.length; i++) {
    const { date, open } = d1Bars[i];
    if (dateFrom && date < dateFrom) continue;
    if (dateTo   && date > dateTo)   continue;

    const m1Bars = m1ByDate?.get(date) ?? null;
    if (!m1Bars || m1Bars.length < 10) continue;

    const sigmaD = allVolSigma[i];
    if (!sigmaD || sigmaD < 1e-8) continue;
    const hl50pct = BM_P50 * p.hl_50_corr * sigmaD * 100;
    const hl75pct = BM_P75 * p.hl_75_corr * sigmaD * 100;
    const oc50pct = HN_P50 * p.oc_corr    * sigmaD * 100;
    const oc75pct = HN_P75 * p.oc_75_corr * sigmaD * 100;
    const regime  = classifyRegime(closes, i, 20, 5, slopeThresh);

    records.push({
      date, regime,
      hl_50_pct:  +hl50pct.toFixed(4),
      hl_75_pct:  +hl75pct.toFixed(4),
      oc_50_pct:  +oc50pct.toFixed(4),
      oc_75_pct:  +oc75pct.toFixed(4),
      ..._analyzeDayLevels(m1Bars, open, hl50pct, hl75pct, oc50pct, oc75pct),
    });
  }
  return records;
}

function _pct(num, den) {
  return den > 0 ? +(num / den * 100).toFixed(1) : null;
}

function _sliceStats(rs) {
  const hFirst = rs.filter(r => r.firstHit === 'HL75_H');
  const lFirst = rs.filter(r => r.firstHit === 'HL75_L');
  const rH = key => _pct(hFirst.filter(r => r[key]).length, hFirst.length);
  const rL = key => _pct(lFirst.filter(r => r[key]).length, lFirst.length);
  return {
    n:             rs.length,
    hl75H_pct:     _pct(rs.filter(r => r.hl75H_hit).length, rs.length),
    hl75L_pct:     _pct(rs.filter(r => r.hl75L_hit).length, rs.length),
    hl50H_pct:     _pct(rs.filter(r => r.hl50H_hit).length, rs.length),
    hl50L_pct:     _pct(rs.filter(r => r.hl50L_hit).length, rs.length),
    both_hl75_pct: _pct(rs.filter(r => r.hl75H_hit && r.hl75L_hit).length, rs.length),
    hFirst_n:  hFirst.length,
    lFirst_n:  lFirst.length,
    // After HL75↑ hit first: retracement waterfall (bars AFTER the extreme)
    hFirst_oc75H: rH('hret_oc75H'),  // came back below OC75↑ (large-TP same side)
    hFirst_oc50H: rH('hret_oc50H'),  // came back below OC50↑ ← BULL strategy TP
    hFirst_open:  rH('hret_open'),   // came back to open
    hFirst_oc50L: rH('hret_oc50L'),  // went through open to OC50↓ ← RANGE/BEAR TP
    hFirst_oc75L: rH('hret_oc75L'),  // OC75↓
    hFirst_hl50L: rH('hret_hl50L'),  // HL50↓
    hFirst_sweep: rH('hret_hl75L'),  // full sweep to HL75↓
    // After HL75↓ hit first: symmetric waterfall
    lFirst_oc75L: rL('lret_oc75L'),  // came back above OC75↓ (large-TP same side)
    lFirst_oc50L: rL('lret_oc50L'),  // came back above OC50↓ ← BEAR strategy TP
    lFirst_open:  rL('lret_open'),   // came back to open
    lFirst_oc50H: rL('lret_oc50H'),  // went through open to OC50↑ ← BULL/RANGE TP
    lFirst_oc75H: rL('lret_oc75H'),  // OC75↑
    lFirst_hl50H: rL('lret_hl50H'),  // HL50↑
    lFirst_sweep: rL('lret_hl75H'),  // full sweep to HL75↑
    // HL50 → HL75 continuation: P(HL75 hit | HL50 already hit) — momentum50 edge
    hl50H_n:           rs.filter(r => r.hl50H_hit).length,
    hl50L_n:           rs.filter(r => r.hl50L_hit).length,
    hl75H_given_hl50H: _pct(rs.filter(r => r.hl50H_hit && r.hl75H_hit).length, rs.filter(r => r.hl50H_hit).length),
    hl75L_given_hl50L: _pct(rs.filter(r => r.hl50L_hit && r.hl75L_hit).length, rs.filter(r => r.hl50L_hit).length),
  };
}

export function aggregateLevelHits(records) {
  if (!records.length) return null;

  const byRegime = {};
  for (const rg of ['BULL', 'BEAR', 'RANGE']) {
    const rs = records.filter(r => r.regime === rg);
    if (rs.length) byRegime[rg] = _sliceStats(rs);
  }

  const bySession = {};
  for (const sess of ['Asia', 'London', 'Overlap', 'NY']) {
    const rs = records.filter(r => r.firstHitSession === sess);
    if (rs.length) bySession[sess] = _sliceStats(rs);
  }

  return {
    n: records.length,
    overall:   _sliceStats(records),
    byRegime,
    bySession,
  };
}

// ── Public: run all instruments with M1 data where available ─────────────────

export async function runFullM1Backtest(opts = {}, instruments = INSTRUMENTS, m1Dir = BT_M1_DIR) {
  if (!process.env.OANDA_KEY) throw new Error('OANDA_KEY not set — cannot fetch D1 data');

  // Process instruments in parallel batches of 5 to stay within Railway's request timeout
  const CONCURRENCY = 5;
  const allResults  = [];
  for (let i = 0; i < instruments.length; i += CONCURRENCY) {
    const batch = instruments.slice(i, i + CONCURRENCY);
    const batchResults = await Promise.all(batch.map(async cfg => {
      const pairLog = [];
      try {
        pairLog.push(`Fetching D1 ${cfg.name}…`);
        const d1Bars = await fetchD1(cfg.oanda, 5000);
        pairLog.push(`  ${d1Bars.length} D1 bars (${d1Bars[0]?.date} → ${d1Bars.at(-1)?.date})`);

        const pairKey  = cfg.name.toLowerCase().replace('/', '');
        const m1File   = path.join(m1Dir, `${pairKey}_m1.parquet`);
        let   m1ByDate = null;

        let r2ab = null;
        try { r2ab = await fetchFromR2(pairKey); }
        catch (e) { pairLog.push(`  R2 error: ${e?.message} — trying local/Drive`); }

        if (r2ab) {
          pairLog.push(`  Loading M1 parquet from R2 (${(r2ab.byteLength / 1e6).toFixed(1)} MB)…`);
          const rows = await readM1Parquet(r2ab);
          m1ByDate   = groupByDate(rows);
          pairLog.push(`  ${rows.length.toLocaleString()} M1 bars across ${m1ByDate.size} dates`);
        } else if (existsSync(m1File)) {
          pairLog.push(`  Loading M1 parquet from disk (${(readFileSync(m1File).length / 1e6).toFixed(1)} MB)…`);
          const rows = await readM1Parquet(m1File);
          m1ByDate   = groupByDate(rows);
          pairLog.push(`  ${rows.length.toLocaleString()} M1 bars across ${m1ByDate.size} dates`);
        } else {
          pairLog.push(`  No M1 parquet — falling back to D1 simulation`);
        }

        const trades = runM1Backtest(d1Bars, m1ByDate, cfg.assetClass, opts)
          .map(r => ({ instrument: cfg.name, ...r }));

        const nM1   = trades.filter(t => t.filled && t.m1_sim).length;
        const nFill = trades.filter(t => t.filled).length;
        pairLog.push(`  ${nFill} filled trades (${nM1} via M1, ${nFill - nM1} via D1 fallback)`);
        return { trades, log: pairLog };
      } catch (e) {
        pairLog.push(`  Error: ${e.message}`);
        return { trades: [], log: pairLog };
      }
    }));
    allResults.push(...batchResults);
  }

  return {
    trades: allResults.flatMap(r => r.trades),
    log:    allResults.flatMap(r => r.log),
  };
}

/**
 * Load M1 bars for a pair and return a memory-efficient packed structure.
 * Storing 1.4M rows as TypedArrays uses ~28 MB vs ~350 MB for plain objects.
 *
 * Returns: { n, times: Int32Array (epoch seconds), opens/highs/lows/closes: Float32Array }
 * or null if no data source available.
 */
// ── Startup memory test (2026-11-22): at most M1_LOAD_CONCURRENCY (default 2) full-history M1 loads at once. The atlases, session routes and research jobs each call loadM1ForPair per pair, and at boot
// they all start together: each load briefly holds the whole parquet file plus its decoded chunk, so a dozen at once peaked the server near 6 GB and left about 3.4 GB of freed memory that the allocator
// never returned. Queueing them keeps the peak low; each caller just waits its turn (a cold start takes longer, the result is identical). Set M1_LOAD_CONCURRENCY=99 to switch the limit off. ──
const M1_LOAD_LIMIT = Math.max(1, parseInt(process.env.M1_LOAD_CONCURRENCY ?? '2', 10) || 2);
let _m1Active = 0; const _m1Queue = [];
export const m1LoadStats = { active: () => _m1Active, waiting: () => _m1Queue.length, peakWaiting: 0, total: 0 };
async function _m1Gate(fn) {
  if (_m1Active >= M1_LOAD_LIMIT) await new Promise(res => { _m1Queue.push(res); m1LoadStats.peakWaiting = Math.max(m1LoadStats.peakWaiting, _m1Queue.length); });   // the releaser hands its slot over
  else _m1Active++;
  m1LoadStats.total++;
  try { return await fn(); }
  finally { const next = _m1Queue.shift(); if (next) next(); else _m1Active--; }
}
export function loadM1ForPair(pairKey, m1Dir = BT_M1_DIR) { return _m1Gate(() => _loadM1ForPair(pairKey, m1Dir)); }

// ── Window loader (2026-11-23): the three live atlases keep only the last 180 days of each pair, but loaded the WHOLE decoded history (3-4M bars, ~95 MB, copied 3-4 times on the way) for ~45 pairs each, 14 minutes
// after every boot. That churn is what put the server at 4-5 GB (external buffers 5.8 GB, never returned by the allocator). The decoded snapshot is columnar (times, then each price column), so the last N rows of
// every column are a few small range reads (~20 MB total, no whole-file copy). Same checks as the full path (source etag + decode version) and the same nightly tail merge; returns null on any mismatch so the
// caller falls back to loadM1ForPair. ──
export function loadM1WindowForPair(pairKey, days) { return _m1Gate(() => _loadM1WindowForPair(pairKey, days)); }
export async function _loadM1WindowForPair(pairKey, days, client = makeR2Client()) {   // client is injectable for js/m1Window.test.mjs
  try {
    if (!client) return null;
    const currentEtag = await headR2Etag(client, `${R2_KEY_PREFIX}/${pairKey}_m1.parquet`); if (!currentEtag) return null;
    const key = `${M1_DECODED_PREFIX}/${pairKey}.bin`;
    const range = async (a, b) => {
      const r = await client.send(new GetObjectCommand({ Bucket: R2_BUCKET, Key: key, Range: `bytes=${a}-${b}` }));
      const u8 = await r.Body.transformToByteArray();
      noteR2Get(key, u8.byteLength);       // range read: the cheap path, and now visibly so next to the full load
      const ab = new ArrayBuffer(u8.byteLength); new Uint8Array(ab).set(u8); return ab;
    };
    const head = Buffer.from(await range(0, 255));
    const n = head.readUInt32LE(0), ver = head.readUInt32LE(4), etagLen = head.readUInt32LE(8);
    if (!n || ver !== M1_DECODE_VERSION || head.toString('utf8', 12, 12 + etagLen) !== currentEtag) return null;
    const base = 12 + Math.ceil(etagLen / 4) * 4;
    const rows = Math.min(n, days * 1440 + 5000), from = n - rows;                       // an M1 day never holds more than 1440 bars
    const col = async (c, Ctor) => new Ctor(await range(base + (c * n + from) * 4, base + (c * n + n) * 4 - 1));
    const times = await col(0, Int32Array);
    if (rows < n && times[0] > times[rows - 1] - days * 86400) return null;               // denser than 1440/day: not safe, use the full load
    let packed = { n: rows, times, opens: await col(1, Float32Array), highs: await col(2, Float32Array), lows: await col(3, Float32Array), closes: await col(4, Float32Array), volumes: await col(5, Float32Array) };
    console.log(`[M1] decoded-snapshot WINDOW for ${pairKey} (${rows.toLocaleString()} of ${n.toLocaleString()} bars) — range read, source unchanged`);
    try { const tail = await _r2GetTailJSON(`${M1_TAIL_PREFIX}/${pairKey}.json`); if (tail?.bars?.length) packed = _mergeM1Tail(packed, tail.bars); }
    catch (e) { console.warn(`[M1] tail merge failed for ${pairKey}: ${e.message} — using base archive only`); }
    return packed;
  } catch { return null; }
}
async function _loadM1ForPair(pairKey, m1Dir = BT_M1_DIR) {
  // Real incident, 2026-09-16: this only ever handled a Date instance or a
  // date/datetime STRING -- assumed every parquet's timestamp column is one
  // of those. EURUSD's and GBPUSD's R2 files store it as a raw epoch
  // number/BigInt instead (the same schema-drift this function's own OHLC/
  // volume handling right below already works around via Number() instead
  // of unary + -- just never extended to the timestamp column). String(v)
  // on a bare number produces something like "1757980800", which
  // `new Date("1757980800Z")` fails to parse (NaN) -- and assigning NaN
  // into the Int32Array `times` column silently coerces to 0, no error, no
  // warning. Every row for that pair got timestamp 0 (1970-01-01), so the
  // entire multi-year archive collapsed into ONE session bucket and
  // atlasWalk correctly (if silently) bailed out with zero touches. Now
  // branches on the real JS type instead of assuming it's date-like.
  const toEpoch = v => {
    if (v instanceof Date) return Math.floor(v.getTime() / 1000);
    if (typeof v === 'bigint') return Number(v) < 1e12 ? Number(v) : Math.floor(Number(v) / 1000);
    if (typeof v === 'number') return v < 1e12 ? Math.floor(v) : Math.floor(v / 1000);
    const s = String(v).substring(0, 19).replace(' ', 'T');
    return Math.floor(new Date(s + 'Z').getTime() / 1000);
  };

  const pack = rows => {
    const n       = rows.length;
    const times   = new Int32Array(n);
    const opens   = new Float32Array(n);
    const highs   = new Float32Array(n);
    const lows    = new Float32Array(n);
    const closes  = new Float32Array(n);
    const volumes = new Float32Array(n);   // parquet col[4] = tick volume (FX activity proxy)
    for (let i = 0; i < n; i++) {
      const r = rows[i];
      // Real root cause, found via a targeted diagnostic 2026-09-16: NOT a
      // type-parsing issue (the toEpoch(number/BigInt) handling above this
      // loop is still a genuine improvement, just wasn't the actual fix).
      // EURUSD's/GBPUSD's/AUDUSD's parquet rows have EIGHT columns, not
      // six — two extra columns (small decimals, ~0.0002, likely a
      // spread/ATR-adjacent pair — never identified further, not needed to
      // fix this) inserted before the date, pushing the real ISO timestamp
      // string from index 5 to index 7. `r[5]` for these files was reading
      // one of those tiny decimals, and toEpoch() correctly (if
      // uselessly) parsed ~0.0002 as epoch second 0 — every row for these
      // pairs collapsed to 1970-01-01, the entire multi-year archive
      // bucketed into ONE session, atlasWalk correctly (if silently)
      // returned zero touches. O/H/L/C/volume stayed at the same indices
      // 0-4 in both schemas — confirmed sane in the diagnosed row. Reading
      // the LAST column instead of a hardcoded index 5 is correct for
      // both the 6-column and 8-column files: the timestamp is always
      // the final field regardless of how many extra columns precede it.
      times[i] = toEpoch(r[r.length - 1]);
      // Number() (not unary +) so an int64/BigInt column converts instead of
      // throwing "Cannot convert a BigInt value to a number" (some index parquets
      // store volume — and occasionally OHLC — as BigInt).
      opens[i] = Number(r[0]); highs[i] = Number(r[1]); lows[i] = Number(r[2]); closes[i] = Number(r[3]);
      volumes[i] = Number(r[4]) || 0;
    }
    return { n, times, opens, highs, lows, closes, volumes };
  };
  // Same output as pack(await readM1Parquet(source)), but decoded in row chunks straight into typed arrays. The full-file decode held every row as
  // a JS array (EURUSD: 3.8M rows, ~1.3 GB of heap for a 100 MB result), and the atlases/session routes each do it per pair at startup, which is
  // what pushed the server to several GB within a minute of a restart. Peak here is the file buffer plus one chunk.
  const packChunked = async (source, chunkRows = 250_000) => {
    let ab;
    if (source instanceof ArrayBuffer) ab = source;
    else { const b = readFileSync(source); ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }
    const file = { byteLength: ab.byteLength, slice: (a, b) => Promise.resolve(ab.slice(a, b)) };
    const meta = await parquetMetadataAsync(file);
    const total = Number(meta.num_rows ?? 0);
    if (!total) return pack([]);
    const times = new Int32Array(total), opens = new Float32Array(total), highs = new Float32Array(total), lows = new Float32Array(total), closes = new Float32Array(total), volumes = new Float32Array(total);
    let at = 0;
    for (let start = 0; start < total; start += chunkRows) {
      let chunk;
      await parquetRead({ file, metadata: meta, rowStart: start, rowEnd: Math.min(start + chunkRows, total), onComplete: d => (chunk = d) });
      for (const r of chunk) {
        times[at] = toEpoch(r[r.length - 1]);          // the timestamp is always the LAST column (6- and 8-column files)
        opens[at] = Number(r[0]); highs[at] = Number(r[1]); lows[at] = Number(r[2]); closes[at] = Number(r[3]); volumes[at] = Number(r[4]) || 0; at++;
      }
      chunk = null; await new Promise(r => setImmediate(r));   // free the chunk, let the server breathe
    }
    return { n: at, times, opens, highs, lows, closes, volumes };
  };

  // 1. R2 — decoded-snapshot cache first (see M1_DECODED_PREFIX's own doc
  // above): the raw parquet almost never changes, so most calls should skip
  // the expensive decode entirely once a cheap HEAD confirms the source
  // object (and the decoder's own version) still match what's cached.
  let packed = null;
  let r2Error = null;
  try {
    const client = makeR2Client();
    if (client) {
      const rawKey = `${R2_KEY_PREFIX}/${pairKey}_m1.parquet`;
      const currentEtag = await headR2Etag(client, rawKey);
      if (currentEtag) {
        const cached = await loadDecodedSnapshot(client, pairKey);
        if (cached && cached.sourceEtag === currentEtag && cached.decodeVersion === M1_DECODE_VERSION) {
          packed = cached.packed;
          console.log(`[M1] decoded-snapshot HIT for ${pairKey} (${packed.n.toLocaleString()} bars) — skipped full parquet decode, source unchanged`);
        }
      }
      if (!packed) {
        const r2ab = await fetchFromR2(pairKey);
        if (r2ab) {
          packed = await packChunked(r2ab);
          if (currentEtag) {
            saveDecodedSnapshot(client, pairKey, packed, currentEtag)
              .catch(e => console.warn(`[M1] decoded-snapshot save failed for ${pairKey}: ${e.message}`));
          }
        }
      }
    }
  } catch (err) {
    r2Error = err?.message ?? String(err);
    console.warn(`[M1] R2 failed for ${pairKey}: ${r2Error}`);
  }

  // 2. Local disk
  if (!packed) {
    const m1File = path.join(m1Dir, `${pairKey}_m1.parquet`);
    if (existsSync(m1File)) packed = await packChunked(m1File);
  }

  // 3. Google Drive (slow on first load, then saved to disk)
  if (!packed) {
    const driveAb = await fetchFromDrive(pairKey, m1Dir);
    if (driveAb) packed = await packChunked(driveAb);
  }

  if (!packed) {
    if (r2Error) throw new Error(`R2 error: ${r2Error}`);
    return null;
  }

  // Nightly tail top-up (2026-09-12) -- see M1_TAIL_PREFIX's own doc above.
  // Deliberately fault-tolerant: ANY failure here (missing tail, R2 down,
  // malformed data) silently falls back to the base archive UNCHANGED --
  // every existing caller of this function gets EXACTLY what it always got
  // if the tail doesn't exist or can't be read, which is the common case
  // until the nightly job has run at least once for a given pair.
  try {
    const tail = await _r2GetTailJSON(`${M1_TAIL_PREFIX}/${pairKey}.json`);
    if (tail?.bars?.length) packed = _mergeM1Tail(packed, tail.bars);
  } catch (e) {
    console.warn(`[M1] tail merge failed for ${pairKey}: ${e.message} — using base archive only`);
  }

  return packed;
}

export async function runFullLevelAnalysis(opts = {}, instruments = INSTRUMENTS, m1Dir = BT_M1_DIR, onProgress = null) {
  if (!process.env.OANDA_KEY) throw new Error('OANDA_KEY not set — cannot fetch D1 data');

  const allRecords = [];
  const log        = [];
  const total      = instruments.length;

  for (let pi = 0; pi < instruments.length; pi++) {
    const cfg = instruments[pi];
    onProgress?.(`${cfg.name} (${pi + 1}/${total})`);
    try {
      log.push(`Fetching D1 ${cfg.name}…`);
      const d1Bars  = await fetchD1(cfg.oanda, 5000);
      log.push(`  ${d1Bars.length} D1 bars`);

      const pairKey = cfg.name.toLowerCase().replace('/', '');
      const m1File  = path.join(m1Dir, `${pairKey}_m1.parquet`);
      let   m1ByDate = null;

      const r2ab = await fetchFromR2(pairKey);
      if (r2ab) {
        log.push(`  M1 from R2 (${(r2ab.byteLength / 1e6).toFixed(1)} MB)…`);
        m1ByDate = groupByDate(await readM1Parquet(r2ab));
      } else if (existsSync(m1File)) {
        log.push(`  M1 from disk…`);
        m1ByDate = groupByDate(await readM1Parquet(m1File));
      } else {
        log.push(`  No M1 data — skipping ${cfg.name}`);
        continue;
      }

      log.push(`  ${m1ByDate.size} dates with M1 data`);
      const records = runLevelHitAnalysis(d1Bars, m1ByDate, cfg.assetClass, opts)
        .map(r => ({ instrument: cfg.name, ...r }));
      allRecords.push(...records);
      log.push(`  ${records.length} days analysed`);
    } catch (e) {
      log.push(`  Error: ${e.message}`);
    }
  }

  return { records: allRecords, agg: aggregateLevelHits(allRecords), log };
}

export { INSTRUMENTS };

// ── M1 loading utilities (re-exported for use in weekly backtester) ───────────
export { readM1Parquet, groupByDate, fetchFromR2, fetchFromDrive };
export { packToBinary, packFromBinary, M1_DECODE_VERSION };

// ── R2 regime-history helpers (used by server.js) ────────────────────────────

export { makeR2Client };
export { R2_BUCKET, R2_KEY_PREFIX };

export async function loadRegimeHistoryFromR2(bot, pair) {
  const client = makeR2Client();
  if (!client) return null;
  const key = `regime_history/${bot}/${pair}.json`;
  try {
    const resp  = await client.send(new GetObjectCommand({ Bucket: R2_BUCKET, Key: key }));
    const bytes = await resp.Body.transformToByteArray();
    noteR2Get(key, bytes.byteLength);
    return JSON.parse(Buffer.from(bytes).toString('utf8'));
  } catch {
    return null;
  }
}

export async function saveRegimeHistoryToR2(bot, pair, data) {
  const client = makeR2Client();
  if (!client) return false;
  const key  = `regime_history/${bot}/${pair}.json`;
  const body = Buffer.from(JSON.stringify(data));
  noteBytes('r2', `regime_history/${bot}/*`, body.length);
  await client.send(new PutObjectCommand({ Bucket: R2_BUCKET, Key: key, Body: body, ContentType: 'application/json' }));
  return true;
}
