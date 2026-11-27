import Anthropic from "@anthropic-ai/sdk";

const MODEL = process.env.WAKEEL_MODEL || "claude-sonnet-5-5";

const SHAPES = {
  quiz: `{"title": string, "items": [{"q": string, "options": [4 strings], "answer": index 0-3, "explain": one short sentence}]}`,
  exam: `{"title": string, "instructions": string, "items": [{"kind": "mcq"|"truefalse"|"short", "q": string, "options": [strings] (mcq: 4, truefalse: ["True","False"], short: []), "answer": string (the correct option text or a model answer), "marks": number}]}`,
  assignment: `{"title": string, "overview": string, "tasks": [{"title": string, "description": string, "deliverable": string}], "rubric": [{"criterion": string, "excellent": string, "good": string, "needs_work": string, "marks": number}]}`
};

export default async (req) => {
  if (req.method !== "POST") return Response.json({ error: "Use POST" }, { status: 405 });
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_BASE_URL)
    return Response.json({ error: "Wakeel's AI is not switched on yet. The site needs one production deploy on a credit-based Netlify plan." }, { status: 503 });

  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "Bad request" }, { status: 400 }); }
  const type = ["quiz", "exam", "assignment"].includes(body.type) ? body.type : "quiz";
  const count = Math.min(Math.max(parseInt(body.count) || 10, 3), 25);
  const level = ["easy", "medium", "hard"].includes(body.level) ? body.level : "medium";
  const lang = body.lang === "ar" ? "Arabic" : "English";
  const extra = String(body.notes || "").slice(0, 600);
  const text = String(body.text || "").slice(0, 60000);
  if (text.trim().length < 80) return Response.json({ error: "Not enough text in the slides. Try another file or paste the content." }, { status: 400 });

  const what = type === "assignment" ? `${Math.min(count, 8)} tasks` : `${count} questions`;
  const system = `You are Wakeel, a friendly AI teaching agent. You turn slide content into a ${type}. Use ONLY facts from the slides. Write clearly and simply in ${lang}. Difficulty: ${level}. Reply with JSON only, no markdown, matching exactly: ${SHAPES[type]}`;
  const user = `Create a ${type} with ${what} from these slides.${extra ? `\nTeacher requirements: ${extra}` : ""}\n\nSLIDES:\n${text}`;

  try {
    const msg = await new Anthropic().messages.create({
      model: MODEL,
      max_tokens: 6000,
      system,
      messages: [{ role: "user", content: user }]
    });
    const raw = msg.content.map(c => c.text || "").join("").trim();
    const json = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    return Response.json({ type, lang: body.lang === "ar" ? "ar" : "en", ...json });
  } catch (e) {
    return Response.json({ error: "Wakeel couldn't build it this time. Please try again.", detail: String(e).slice(0, 300) }, { status: 500 });
  }
};

export const config = {
  path: "/api/generate",
  rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
