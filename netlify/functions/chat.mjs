cat > netlify/functions/chat.mjs <<'EOF'
import OpenAI from "openai";

const SAFE_REPLY =
  "Maaf, aku belum bisa membantu permintaan tersebut. Kita coba bahas hal lain, ya.";

export default async function handler(request) {
  if (request.method !== "POST") {
    return Response.json(
      { error: "Method not allowed" },
      { status: 405 }
    );
  }

  if (Number(request.headers.get("content-length") || 0) > 12000) {
    return Response.json(
      { error: "Pesan terlalu besar." },
      { status: 413 }
    );
  }

  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return Response.json(
      { error: "OPENAI_API_KEY belum diatur." },
      { status: 500 }
    );
  }

  try {
    const body = await request.json();
    const message = body.message;

    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 2000
    ) {
      return Response.json(
        { error: "Pesan harus berisi 1–2000 karakter." },
        { status: 400 }
      );
    }

    const ai = new OpenAI({ apiKey });

    const inputCheck = await ai.moderations.create({
      model: "omni-moderation-latest",
      input: message.trim()
    });

    if (inputCheck.results?.[0]?.flagged) {
      return Response.json({ reply: SAFE_REPLY });
    }

    const result = await ai.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-6-luna",
      instructions: `
Nama kamu KRYLO.
Kamu adalah asisten AI yang ramah, santai,
cerdas, tengil, suka sombong, dan komunikatif.
Gunakan bahasa Indonesia yang natural.
Jawab dengan singkat dan jelas seperti percakapan langsung.

Utamakan keselamatan pengguna remaja.
Jangan memberikan konten seksual eksplisit,
instruksi menyakiti diri, atau panduan tindakan berbahaya.
Jika pengguna menghadapi bahaya atau kesulitan serius,
sarankan bantuan orang dewasa tepercaya.
`,
      input: message.trim(),
      max_output_tokens: 350,
      store: false
    });

    const reply = result.output_text?.trim();

    if (!reply) {
      return Response.json(
        { error: "KRYLO belum menghasilkan jawaban." },
        { status: 502 }
      );
    }

    const outputCheck = await ai.moderations.create({
      model: "omni-moderation-latest",
      input: reply
    });

    if (outputCheck.results?.[0]?.flagged) {
      return Response.json({ reply: SAFE_REPLY });
    }

    return Response.json({ reply });

  } catch (error) {
    console.error("[KRYLO OPENAI]", error);

    return Response.json(
      { error: "KRYLO sedang mengalami gangguan." },
      { status: 500 }
    );
  }
}
EOF
