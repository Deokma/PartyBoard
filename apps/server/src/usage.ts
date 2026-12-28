// Private, server-rendered owner dashboard. Never expose analytics credentials.
export interface UsageEnv {
  CF_ANALYTICS_TOKEN?: string;
  CF_ACCOUNT_ID?: string;
  CF_USAGE_PASSWORD?: string;
}
const API = "https://api.cloudflare.com/client/v4/graphql";
const DAILY_WORKER_LIMIT = 100_000;
// https://developers.cloudflare.com/durable-objects/platform/pricing/
const DAILY_SQL_ROWS_READ_LIMIT = 5_000_000;
const DAILY_SQL_ROWS_WRITTEN_LIMIT = 100_000;
const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};
function reply(body: string, status = 200, extra: Record<string, string> = {}) {
  return new Response(body, { status, headers: { ...HEADERS, ...extra } });
}
async function authorized(request: Request, password: string): Promise<boolean> {
  const value = request.headers.get("Authorization");
  if (!value || value.length > 1024 || !value.startsWith("Basic ")) return false;
  let candidate: string;
  try { candidate = new TextDecoder("utf-8", {fatal:true}).decode(Uint8Array.from(atob(value.slice(6)), c => c.charCodeAt(0))); } catch { return false; }
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([candidate, "owner:" + password].map(async value =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)))
  ));
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}
const WORKER_QUERY = "query Usage($account: string!, $start: Time!, $end: Time!, $prev: Time!) { viewer { accounts(filter: {accountTag: $account}) { today: workersInvocationsAdaptive(limit: 1, filter: {datetime_geq: $start, datetime_lt: $end}) { sum { requests errors subrequests } } party: workersInvocationsAdaptive(limit: 1, filter: {scriptName: \"partyboard\", datetime_geq: $start, datetime_lt: $end}) { sum { requests errors subrequests } quantiles { cpuTimeP50 cpuTimeP99 } } yesterday: workersInvocationsAdaptive(limit: 1, filter: {datetime_geq: $prev, datetime_lt: $start}) { sum { requests errors } } } } }";
// Separate the periodic SQLite metrics from the other DO query: a denied or
// unavailable dataset must not hide metrics the account can still retrieve.
// https://developers.cloudflare.com/durable-objects/observability/metrics-and-analytics/
const DO_SQL_QUERY = "query DOSqlUsage($account: string!, $start: Time!, $end: Time!) { viewer { accounts(filter: {accountTag: $account}) { sqlite: durableObjectsPeriodicGroups(limit: 1, filter: {datetime_geq: $start, datetime_lt: $end}) { sum { rowsRead rowsWritten } } } } }";
type Row = { sum?: Record<string, number>; quantiles?: Record<string, number>; max?: Record<string, number> };
type Account = Record<string, Row[]>;
async function query(env: UsageEnv, graphql: string, variables: Record<string, string>): Promise<Account | null> {
  try {
    const response = await fetch(API, {
      method: "POST",
      headers: { Authorization: "Bearer " + env.CF_ANALYTICS_TOKEN!.trim(), "Content-Type": "application/json" },
      body: JSON.stringify({query: graphql, variables}),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const data = await response.json() as { errors?: unknown[] | null; data?: {viewer?: {accounts?: Account[]}} };
    if (data.errors?.length) return null;
    return data.data?.viewer?.accounts?.[0] ?? null;
  } catch { return null; }
}
function number(rows: Row[] | undefined, field: string, group: "sum" | "quantiles" | "max" = "sum"): number | null {
  if (!Array.isArray(rows)) return null;
  if (!rows.length) return group === "sum" ? 0 : null;
  const value = rows[0]?.[group]?.[field];
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}
const fmt = (n: number | null, digits = 0) => n === null ? "—" : n.toLocaleString("ru-RU", {maximumFractionDigits: digits});
const card = (name: string, value: string, note: string) => '<section class="card"><span>' + name + '</span><strong>' + value + '</strong><small>' + note + '</small></section>';
function sqliteNumber(rows: Row[] | undefined, field: string): number | null {
  // A missing series is not evidence that no SQLite operations took place.
  return Array.isArray(rows) && rows.length ? number(rows, field) : null;
}
function sqliteCard(name: string, value: number | null, limit: number): string {
  const ratio = value === null ? null : value / limit * 100;
  const note = ratio === null ? "Данные недоступны" : fmt(ratio,2) + "% от дневного лимита Free";
  return card(name, fmt(value), note + " · " + fmt(limit) + " строк");
}
function render(now: Date, workers: Account | null, objects: Account | null, sql: Account | null): string {
  const total = number(workers?.today, "requests"), party = number(workers?.party, "requests");
  const errors = number(workers?.party, "errors"), sub = number(workers?.party, "subrequests");
  const yesterday = number(workers?.yesterday, "requests");
  const p50 = number(workers?.party, "cpuTimeP50", "quantiles"), p99 = number(workers?.party, "cpuTimeP99", "quantiles");
  const doRequests = number(objects?.invocations, "requests");
  const stored = number(objects?.storage, "storedBytes", "max");
  const rowsRead = sqliteNumber(sql?.sqlite, "rowsRead"), rowsWritten = sqliteNumber(sql?.sqlite, "rowsWritten");
  const pct = total === null ? null : total / DAILY_WORKER_LIMIT * 100;
  const remaining = total === null ? null : Math.max(0, DAILY_WORKER_LIMIT - total);
  const bar = pct === null ? "" : '<progress max="100" value="' + Math.min(pct,100) + '"></progress>';
  const cpu = (n: number | null) => n === null ? "—" : fmt(n / 1000, 3) + " мс";
  const timestamp = now.toISOString().replace("T", " ").slice(0, 16) + " UTC";
  return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>PartyBoard · Cloudflare</title><style>' +
    '*{box-sizing:border-box}body{margin:0;background:#101722;color:#edf1f8;font:16px system-ui,sans-serif;line-height:1.55}main{max-width:1040px;margin:auto;padding:36px 22px 60px}header{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}h1{font-size:clamp(28px,5vw,46px);margin:4px 0}h2{font-size:20px;margin-top:30px}.tag{color:#f6af75;text-transform:uppercase;letter-spacing:2px;font-size:12px;font-weight:800}.hero,.card{border:1px solid #334052;background:#1a2534;border-radius:18px;padding:22px}.hero{background:linear-gradient(125deg,#2c3240,#182432);margin:24px 0}.hero strong{display:block;font-size:clamp(36px,8vw,60px);letter-spacing:-2px}progress{width:100%;height:18px;accent-color:#ffac6a;margin:16px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}.card{display:flex;flex-direction:column;min-height:145px}.card span,small,p{color:#a7b5c8}.card strong{font-size:30px;margin:12px 0 4px;line-height:1.2}.button{background:#ffb579;color:#19212b;text-decoration:none;padding:12px 18px;border-radius:12px;font-weight:700}.warning{color:#ffcb98;border-left:3px solid #ffb579;padding-left:12px}a{color:#a9d8ff}footer{margin-top:30px;font-size:14px}.hero p{margin:4px 0}</style></head><body><main><header><div><div class="tag">PartyBoard / private</div><h1>Потребление Cloudflare</h1><p>Обновлено: ' + timestamp + '</p></div><a class="button" href="/admin/usage">Обновить</a></header>' +
    '<section class="hero"><span>Запросы Workers · весь аккаунт · сегодня UTC</span><strong>' + fmt(total) + ' <small style="font-size:18px">/ 100 000</small></strong>' + bar + '<p>Использовано по отношению к лимиту Free: ' + fmt(pct,2) + '% · остаток: ' + fmt(remaining) + '</p><small>Сброс дневного лимита: 03:00 по Минску (00:00 UTC). Данные могут поступать с задержкой.</small></section>' +
    (workers === null ? '<p class="warning">Статистика Workers недоступна. Проверьте права токена и доступ к Analytics API; нулевые значения не подставляются.</p>' : '') +
    '<h2>PartyBoard · сегодня UTC</h2><div class="grid">' + card("Запросы",fmt(party),"Только Worker partyboard") + card("Ошибки",fmt(errors),"По метрикам Cloudflare") + card("Подзапросы",fmt(sub),"Внутренние и внешние вызовы") + card("CPU p50",cpu(p50),"Медиана времени CPU") + card("CPU p99",cpu(p99),"99-й процентиль CPU") + card("Вчера",fmt(yesterday),"Запросы всего аккаунта") + '</div>' +
    '<h2>Durable Objects · аккаунт</h2><div class="grid">' + card("Вызовы",fmt(doRequests),"События Analytics, не счётчик биллинга") + card("Пиковый объём",stored === null ? "—" : fmt(stored/(1024*1024),2)+" МиБ","Максимум storedBytes за день; не сумма по объектам") + '</div>' +
    (objects === null ? '<p class="warning">Статистика Durable Objects недоступна.</p>' : '') +
    '<h2>Durable Objects · SQLite · сегодня UTC</h2><div class="grid">' +
    sqliteCard("Строк записано (SQLite)",rowsWritten,DAILY_SQL_ROWS_WRITTEN_LIMIT) +
    sqliteCard("Строк прочитано (SQLite)",rowsRead,DAILY_SQL_ROWS_READ_LIMIT) + '</div>' +
    '<p>По всему аккаунту, по данным Analytics. Данные могут поступать с задержкой и не являются точным остатком биллингового лимита. <a href="https://developers.cloudflare.com/durable-objects/platform/pricing/" rel="noreferrer">Лимиты SQLite</a></p>' +
    (rowsRead === null || rowsWritten === null ? '<p class="warning">Статистика строк SQLite полностью или частично недоступна. Проверьте права токена и доступ к Analytics API.</p>' : '') +
    '<footer>Справочно: бесплатный план Workers — 100 000 запросов в сутки. Аналитические оценки не являются счётом за использование; Durable Objects и WebSocket учитываются отдельно. <a href="https://dash.cloudflare.com/" rel="noreferrer">Официальная панель</a> · <a href="https://developers.cloudflare.com/workers/platform/pricing/" rel="noreferrer">Тарифы</a></footer></main></body></html>';
}
export async function usageDashboard(request: Request, env: UsageEnv, now = new Date()): Promise<Response> {
  // Not discoverable through game navigation. Disabled until all secrets are configured.
  const password = env.CF_USAGE_PASSWORD;
  if (!password || [...password].length < 32 || [...password].length > 128 ||
      /[\x00-\x20\x7f]/.test(password)) return reply("Not found",404);
  if (request.method !== "GET") return reply("Method not allowed",405,{"Allow":"GET"});
  const url = new URL(request.url);
  if (url.protocol !== "https:" && !["localhost","127.0.0.1"].includes(url.hostname)) return reply("HTTPS required",403);
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return reply("Forbidden",403);
  if (!await authorized(request,env.CF_USAGE_PASSWORD!)) return reply("Authentication required",401,{"WWW-Authenticate":'Basic realm="PartyBoard private usage", charset="UTF-8"'});
  if (!env.CF_ANALYTICS_TOKEN?.trim()) return reply("CF_ANALYTICS_TOKEN is missing. Configure the Analytics Read token in the Worker secrets.",503);
  if (!/^[0-9a-f]{32}$/i.test(env.CF_ACCOUNT_ID?.trim() ?? "")) return reply("CF_ACCOUNT_ID is invalid. Use the 32 hexadecimal character Account ID from Workers & Pages.",503);
  const start = new Date(now); start.setUTCHours(0,0,0,0);
  const prev = new Date(start.getTime()-86400000);
  const account = env.CF_ACCOUNT_ID!.trim();
  const today = start.toISOString().slice(0,10);
  // Dates are derived on the server, not from user input.
  const doQuery = 'query DOUsage($account: string!) { viewer { accounts(filter: {accountTag: $account}) { invocations: durableObjectsInvocationsAdaptiveGroups(filter: {date: "'+today+'"}, limit: 1) { sum { requests } } storage: durableObjectsStorageGroups(filter: {date: "'+today+'"}, limit: 1) { max { storedBytes } } } } }';
  const [workers, objects, sql] = await Promise.all([
    query(env,WORKER_QUERY,{account,start:start.toISOString(),end:now.toISOString(),prev:prev.toISOString()}),
    query(env,doQuery,{account}),
    query(env,DO_SQL_QUERY,{account,start:start.toISOString(),end:now.toISOString()}),
  ]);
  return reply(render(now, workers, objects, sql), workers === null && objects === null && sql === null ? 503 : 200);
}
