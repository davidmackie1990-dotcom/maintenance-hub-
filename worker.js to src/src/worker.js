const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const STATUSES = ["Reported", "Inspected", "Parts ordered", "Parts arrived", "In progress", "Resolved"];
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
const clean = (v, max = 2000) => String(v ?? "").trim().slice(0, max);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders() });
      try {
        if (url.pathname === "/api/jobs" && request.method === "GET") return await listJobs(env);
        if (url.pathname === "/api/jobs" && request.method === "POST") return await createJob(request, env);
        const match = url.pathname.match(/^\/api\/jobs\/(\d+)(?:\/updates)?$/);
        if (match && url.pathname.endsWith("/updates") && request.method === "POST") return await addUpdate(request, env, Number(match[1]));
        if (match && request.method === "GET") return await getJob(env, Number(match[1]));
        return json({ error: "Not found" }, 404);
      } catch (e) {
        return json({ error: "Something went wrong. Please try again." }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  }
};

function corsHeaders() { return { "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "content-type" }; }

async function listJobs(env) {
  const { results } = await env.DB.prepare(`SELECT j.id,j.reference,j.reported_at,j.staff_name,j.location,j.details,j.status,j.created_at,
    (SELECT COUNT(*) FROM updates u WHERE u.job_id=j.id) AS update_count
    FROM jobs j ORDER BY j.created_at DESC LIMIT 500`).all();
  return json({ jobs: results });
}

async function getJob(env, id) {
  const job = await env.DB.prepare("SELECT * FROM jobs WHERE id=?").bind(id).first();
  if (!job) return json({ error: "Job not found" }, 404);
  const { results: updates } = await env.DB.prepare("SELECT id,initials,status,note,created_at FROM updates WHERE job_id=? ORDER BY created_at ASC").bind(id).all();
  return json({ job, updates });
}

async function createJob(request, env) {
  const body = await request.json();
  const staff = clean(body.staff_name, 100);
  const location = clean(body.location, 160);
  const details = clean(body.details, 3000);
  if (!staff || !location || !details) return json({ error: "Please enter your name, fault location and fault details." }, 400);
  let photo = clean(body.photo_data, 700000);
  if (photo && !/^data:image\/(jpeg|png|webp);base64,/.test(photo)) return json({ error: "Please upload a JPG, PNG or WebP image." }, 400);
  const now = new Date().toISOString();
  const stamp = now.replace(/[-:TZ.]/g, "").slice(2, 12);
  const result = await env.DB.prepare("INSERT INTO jobs(reference,reported_at,staff_name,location,details,photo_data,status,created_at) VALUES(?,?,?,?,?,?,?,?)")
    .bind("MH-" + stamp + "-" + Math.random().toString(36).slice(2, 5).toUpperCase(), now, staff, location, details, photo || null, "Reported", now).run();
  const id = result.meta.last_row_id;
  return json({ ok: true, id }, 201);
}

async function addUpdate(request, env, id) {
  const body = await request.json();
  const pin = clean(body.pin, 100);
  if (!env.MAINTENANCE_PIN) return json({ error: "Maintenance PIN has not been configured by the administrator." }, 503);
  if (pin !== env.MAINTENANCE_PIN) return json({ error: "Incorrect maintenance PIN." }, 403);
  const initials = clean(body.initials, 8).toUpperCase();
  const status = clean(body.status, 40);
  const note = clean(body.note, 2000);
  if (!initials || !/^[A-Z]{2,5}$/.test(initials)) return json({ error: "Enter 2–5 letters for your initials." }, 400);
  if (!STATUSES.includes(status) || !note) return json({ error: "Choose a valid status and enter an update." }, 400);
  const job = await env.DB.prepare("SELECT id FROM jobs WHERE id=?").bind(id).first();
  if (!job) return json({ error: "Job not found" }, 404);
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO updates(job_id,initials,status,note,created_at) VALUES(?,?,?,?,?)").bind(id, initials, status, note, now),
    env.DB.prepare("UPDATE jobs SET status=? WHERE id=?").bind(status, id)
  ]);
  return json({ ok: true });
}
