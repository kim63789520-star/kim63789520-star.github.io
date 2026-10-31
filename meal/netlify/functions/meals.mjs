// 식단 달력 API — 가족 코드별로 기록을 Netlify Blobs에 저장해요.
// GET  /api/meals                         → { meals: { "YYYY-MM-DD": {...} } }
// PUT  /api/meals  { date, entry }        → 하루 기록 저장 (빈 기록이면 삭제)
// POST /api/meals  { entries: {...} }     → 가져오기: 기록이 없는 날만 채워요
// 모든 요청은 x-family-code 헤더가 필요해요. 같은 코드를 쓰는 사람끼리 같은 달력을 봐요.
import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";

const SLOTS = ["lunch", "snack", "dinner"];
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MAX_IMPORT = 2000;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export const clean = (e) => {
  const o = {};
  for (const k of SLOTS) {
    o[k] = String(e?.[k] ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
    o[k + "Out"] = e?.[k + "Out"] === true;
  }
  return o;
};
const isEmpty = (o) => SLOTS.every((k) => !o[k] && !o[k + "Out"]);

export const namespaceFor = (code) =>
  createHash("sha256").update("meal-calendar:v1:" + code).digest("hex").slice(0, 40);

// 한 달 단위(blob 하나)로 읽고-고치고-쓰기. 동시에 저장해도 덮어쓰지 않도록 ETag 조건부 쓰기 + 재시도.
async function updateMonth(store, key, mutate) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const cur = await store.getWithMetadata(key, { type: "json" });
    const data = cur?.data && typeof cur.data === "object" ? cur.data : {};
    const changed = mutate(data);
    if (!changed) return true;
    let res;
    if (Object.keys(data).length === 0) {
      if (!cur) return true;
      await store.delete(key);
      return true;
    }
    res = cur?.etag
      ? await store.setJSON(key, data, { onlyIfMatch: cur.etag })
      : await store.setJSON(key, data, { onlyIfNew: true });
    if (!res || res.modified !== false) return true;
  }
  return false;
}

export async function handle(req, store) {
  // 한글 코드도 쓸 수 있게 브라우저는 encodeURIComponent 해서 보내요
  let code = req.headers.get("x-family-code") || "";
  try { code = decodeURIComponent(code); } catch { return json({ error: "family_code_required" }, 401); }
  code = code.trim();
  if (code.length < 4 || code.length > 100) return json({ error: "family_code_required" }, 401);
  const ns = namespaceFor(code);
  const monthKey = (date) => ns + "/" + date.slice(0, 7);

  if (req.method === "GET") {
    const { blobs } = await store.list({ prefix: ns + "/" });
    const months = await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })));
    const meals = {};
    for (const m of months) if (m && typeof m === "object") Object.assign(meals, m);
    return json({ meals });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }

  if (req.method === "PUT") {
    const date = String(body?.date || "");
    if (!DATE.test(date)) return json({ error: "bad_date" }, 400);
    const entry = clean(body?.entry);
    const empty = isEmpty(entry);
    const ok = await updateMonth(store, monthKey(date), (data) => {
      if (empty) {
        if (!(date in data)) return false;
        delete data[date];
      } else {
        data[date] = { ...entry, date, updatedAt: Date.now() };
      }
      return true;
    });
    return ok ? json({ ok: true }) : json({ error: "busy" }, 409);
  }

  if (req.method === "POST") {
    const src = body?.entries;
    if (!src || typeof src !== "object") return json({ error: "bad_entries" }, 400);
    const byMonth = {};
    let n = 0;
    for (const [date, e] of Object.entries(src)) {
      if (!DATE.test(date) || ++n > MAX_IMPORT) continue;
      const entry = clean(e);
      if (isEmpty(entry)) continue;
      (byMonth[date.slice(0, 7)] ||= {})[date] = { ...entry, date, updatedAt: Date.now() };
    }
    let added = 0;
    for (const [month, entries] of Object.entries(byMonth)) {
      let c = 0; // 재시도 때마다 다시 세요
      await updateMonth(store, ns + "/" + month, (data) => {
        c = 0;
        for (const [d, e] of Object.entries(entries)) if (!(d in data)) { data[d] = e; c++; }
        return c > 0;
      });
      added += c;
    }
    return json({ ok: true, added });
  }

  return json({ error: "method_not_allowed" }, 405);
}

export default async (req) => {
  try {
    return await handle(req, getStore({ name: "meal-calendar", consistency: "strong" }));
  } catch (e) {
    console.error(e);
    return json({ error: "server_error" }, 500);
  }
};

export const config = { path: "/api/meals" };
