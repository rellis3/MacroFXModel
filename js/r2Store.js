/**
 * Generic R2 (S3-compatible) JSON store — shared lego piece.
 *
 * Same endpoint / bucket / credentials env as the M1 loader
 * (volBacktestM1Engine.js): R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY,
 * R2_SECRET_KEY. Provides put/get JSON + key listing so any tool can persist
 * computed artifacts to the same bucket the M1 parquet files live in.
 *
 * Returns null (never throws on missing creds) so callers degrade gracefully
 * when R2 isn't configured (e.g. local sandbox).
 */

import { S3Client, GetObjectCommand, HeadObjectCommand, PutObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { noteBytes, noteR2Get } from './egressMeter.js';

export const R2_ENDPOINT = process.env.R2_ENDPOINT || 'https://3e867110ae519cd24afc877c72e5026e.r2.cloudflarestorage.com';
export const R2_BUCKET   = process.env.R2_BUCKET   || 'r2-storage';

// One shared client per credential pair (2026-11-23). This used to build a NEW S3Client (own HTTP agent, socket pool and middleware stack) on every putJSON/getJSON/getBuffer/listKeys and never close it;
// with ~50 pairs polling and snapshotting that is thousands of abandoned clients holding native socket state. The SDK client is safe to share across concurrent requests.
let _sharedClient = null, _sharedClientKey = '';
export function makeR2Client() {
  const accessKeyId     = process.env.R2_ACCESS_KEY;
  const secretAccessKey = process.env.R2_SECRET_KEY;
  if (!accessKeyId || !secretAccessKey) return null;
  const k = `${R2_ENDPOINT}|${accessKeyId}|${secretAccessKey}`;
  if (_sharedClient && _sharedClientKey === k) return _sharedClient;
  _sharedClientKey = k;
  return _sharedClient = new S3Client({
    endpoint: R2_ENDPOINT,
    region: 'auto',
    credentials: { accessKeyId, secretAccessKey },
    // connectionTimeout alone only bounds handshake time -- a stalled/slow
    // response body stream has NO bound at all without requestTimeout too,
    // so a hung GetObject/PutObject can sit forever with zero CPU usage and
    // no error, silently occupying whatever await is holding it (e.g. this
    // module's own getJSON/putJSON, called mid-book-rebuild by every one of
    // the 5 reference engines' guardAgainstRegression + M1_TAIL merge +
    // final persist). volBacktestM1Engine.js's OWN separate R2 client
    // already carries this exact fix (found investigating a fib_atlas_bot
    // cold-start stuck at "warming" forever, 2026-09-01) -- this client uses
    // a different S3Client instance and was never given the same fix.
    // 2026-09-17: matches a real overnight reference-engine-rebuild stall
    // (NQ stuck 45+ min with 0% CPU, ruling out slow computation) that this
    // gap is the leading explanation for.
    requestHandler: { connectionTimeout: 10_000, requestTimeout: 120_000 },
  });
}

export function r2Configured() { return !!(process.env.R2_ACCESS_KEY && process.env.R2_SECRET_KEY); }

// Write a JSON-serialisable object. Throws on real R2 errors; returns false if
// credentials are absent.
export async function putJSON(key, obj) {
  const client = makeR2Client();
  if (!client) return false;
  const body = JSON.stringify(obj);
  noteBytes('r2', key.replace(/\/[^/]+$/, '/*'), Buffer.byteLength(body));
  await client.send(new PutObjectCommand({
    Bucket: R2_BUCKET, Key: key,
    Body: body, ContentType: 'application/json',
  }));
  return true;
}

// Write raw bytes (e.g. a gzipped file). Returns false if credentials are absent.
export async function putBuffer(key, buf, contentType = 'application/octet-stream') {
  const client = makeR2Client();
  if (!client) return false;
  noteBytes('r2', key.replace(/\/[^/]+$/, '/*'), buf.byteLength);
  await client.send(new PutObjectCommand({ Bucket: R2_BUCKET, Key: key, Body: buf, ContentType: contentType }));
  return true;
}

// Read + parse a JSON object. Returns null if missing or creds absent.
export async function getJSON(key) {
  const client = makeR2Client();
  if (!client) return null;
  try {
    const resp = await client.send(new GetObjectCommand({ Bucket: R2_BUCKET, Key: key }));
    noteR2Get(key, resp.ContentLength);
    const text = await resp.Body.transformToString();
    return JSON.parse(text);
  } catch (e) {
    if (e?.name === 'NoSuchKey' || e?.$metadata?.httpStatusCode === 404) return null;
    throw e;
  }
}

// Read an object's raw bytes (e.g. a .gz the caller inflates). Returns null if missing or creds absent.
export async function getBuffer(key) {
  const client = makeR2Client();
  if (!client) return null;
  try {
    const resp = await client.send(new GetObjectCommand({ Bucket: R2_BUCKET, Key: key }));
    noteR2Get(key, resp.ContentLength);
    return Buffer.from(await resp.Body.transformToByteArray());
  } catch (e) {
    if (e?.name === 'NoSuchKey' || e?.$metadata?.httpStatusCode === 404) return null;
    throw e;
  }
}

// Stream an object (or one byte range of it) without buffering it: returns the SDK's GetObject response, whose Body is a
// Node Readable the caller pipes and must consume or destroy. opts: range ('bytes=a-b'), ifNoneMatch, ifMatch.
// Returns null if missing or creds absent; a 304 (ifNoneMatch hit), 412 (ifMatch miss) or 416 (bad range) comes back
// as { status } so the caller can answer it. Other R2 errors throw.
export async function getObjectStream(key, opts = {}) {
  const client = makeR2Client();
  if (!client) return null;
  try {
    const resp = await client.send(new GetObjectCommand({
      Bucket: R2_BUCKET, Key: key,
      ...(opts.range ? { Range: opts.range } : {}),
      ...(opts.ifNoneMatch ? { IfNoneMatch: opts.ifNoneMatch } : {}),
      ...(opts.ifMatch ? { IfMatch: opts.ifMatch } : {}),
    }));
    noteR2Get(key, resp?.ContentLength);   // the caller streams the Body; this is what R2 will send
    return resp;
  } catch (e) {
    const st = e?.$metadata?.httpStatusCode;
    if (e?.name === 'NoSuchKey' || st === 404) return null;
    if (st === 304 || st === 412 || st === 416) return { status: st };
    throw e;
  }
}

// Object metadata (ContentLength, ETag, ContentType, LastModified) without the body. Null if missing or creds absent.
export async function headObject(key) {
  const client = makeR2Client();
  if (!client) return null;
  try {
    return await client.send(new HeadObjectCommand({ Bucket: R2_BUCKET, Key: key }));
  } catch (e) {
    if (e?.name === 'NotFound' || e?.name === 'NoSuchKey' || e?.$metadata?.httpStatusCode === 404) return null;
    throw e;
  }
}

// List object keys under a prefix (paginated). Returns [] if creds absent.
export async function listKeys(prefix) {
  const client = makeR2Client();
  if (!client) return [];
  const keys = [];
  let token;
  do {
    const resp = await client.send(new ListObjectsV2Command({
      Bucket: R2_BUCKET, Prefix: prefix, ContinuationToken: token,
    }));
    for (const o of resp.Contents ?? []) keys.push(o.Key);
    token = resp.IsTruncated ? resp.NextContinuationToken : undefined;
  } while (token);
  return keys;
}
