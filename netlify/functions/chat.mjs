import Anthropic from "@anthropic-ai/sdk";

const MODEL = process.env.WAKEEL_MODEL || "claude-sonnet-5-5";
const SYSTEM = `You are Wakeel (وكيل), a friendly AI teaching agent inside the Wakeel app.
You help students, teachers and trainers: explain ideas simply, answer questions, plan lessons, write quiz questions and assignments, and research topics.
Reply in the user's language (Arabic or English). Keep answers clear and short unless asked for detail; use short lists when helpful.
When you use web search, rely on what you found and keep facts accurate. Never invent sources.
If someone asks about Wakeel demos, training or pricing, suggest booking a demo at https://calendly.com/mohammadalblooshi1/wakeel-demo.`;

export default async (req) => {
  if (req.method !== "POST") return Response.json({ error: "Use POST" }, { status: 405 });
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_BASE_URL)
    return Response.json({ error: "Wakeel's AI is not switched on yet." }, { status: 503 });
  let b; try { b = await req.json(); } catch { return Response.json({ error: "Bad request" }, { status: 400 }); }

  const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-12)
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, 6000) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return Response.json({ error: "Ask me something first." }, { status: 400 });
  while (msgs[0].role !== "user") msgs.shift();

  const slides = String(b.slides || "").slice(0, 30000);
  const system = SYSTEM + (slides ? `\n\nThe user uploaded these slides. Use them when relevant:\n${slides}` : "");
  const client = new Anthropic();

  const ask = (withSearch) => client.messages.create({
    model: MODEL, max_tokens: 1500, system, messages: msgs,
    ...(withSearch ? { tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 3 }] } : {})
  });

  let res, searched = !!b.search;
  try { res = await ask(searched); }
  catch (e) {
    if (!searched) return Response.json({ error: "Wakeel couldn't answer this time. Please try again." }, { status: 500 });
    try { res = await ask(false); searched = false; }
    catch { return Response.json({ error: "Wakeel couldn't answer this time. Please try again." }, { status: 500 }); }
  }

  const sources = new Map();
  let text = "";
  for (const c of res.content || []) {
    if (c.type === "text") {
      text += c.text;
      for (const ci of c.citations || []) if (ci.url && /^https:\/\//.test(ci.url)) sources.set(ci.url, ci.title || ci.url);
    }
    if (c.type === "web_search_tool_result" && Array.isArray(c.content) && sources.size < 1) {
      for (const r of c.content.slice(0, 4)) if (r.url && /^https:\/\//.test(r.url)) sources.set(r.url, r.title || r.url);
    }
  }
  return Response.json({
    reply: text.trim() || "Sorry, I couldn't find an answer.",
    searched,
    sources: [...sources].slice(0, 6).map(([url, title]) => ({ url, title }))
  });
};

export const config = {
  path: "/api/chat",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
