import { getStore } from "@netlify/blobs";

export default async (req) => {
  const store = getStore("quizzes");
  const url = new URL(req.url);
  if (req.method === "GET") {
    const id = (url.searchParams.get("id") || "").replace(/[^a-z0-9]/gi, "");
    if (!id) return Response.json({ error: "Missing id" }, { status: 400 });
    const q = await store.get(id, { type: "json" });
    return q ? Response.json(q) : Response.json({ error: "Quiz not found" }, { status: 404 });
  }
  if (req.method === "POST") {
    let b; try { b = await req.json(); } catch { return Response.json({ error: "Bad request" }, { status: 400 }); }
    if (!Array.isArray(b.items) || !b.items.length || b.items.length > 30) return Response.json({ error: "Bad quiz" }, { status: 400 });
    const clean = {
      title: String(b.title || "Wakeel quiz").slice(0, 120),
      lang: b.lang === "ar" ? "ar" : "en",
      items: b.items.map(i => ({
        q: String(i.q || "").slice(0, 400),
        options: (i.options || []).slice(0, 4).map(o => String(o).slice(0, 200)),
        answer: Math.max(0, Math.min(3, parseInt(i.answer) || 0)),
        explain: String(i.explain || "").slice(0, 300)
      })),
      created: new Date().toISOString()
    };
    const id = Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
    await store.setJSON(id, clean);
    return Response.json({ id });
  }
  return Response.json({ error: "Method not allowed" }, { status: 405 });
};

export const config = {
  path: "/api/quiz",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
