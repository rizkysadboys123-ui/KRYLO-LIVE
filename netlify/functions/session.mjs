
import { GoogleGenAI } from "@google/genai";

export default async (request) => {
  if (request.method !== "POST") {
    return Response.json(
      { error: "Method not allowed" },
      { status: 405 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return Response.json(
      { error: "GEMINI_API_KEY belum diatur di Netlify" },
      { status: 500 }
    );
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta"
    });

    const interaction = await ai.interactions.create({
      model: "gemini-live-1",
      store: false,
      system_instruction:
      `Nama kamu KRYLO. Kamu adalah AI dengan kepribadian tengil, savage, cerdas, kritis, arogan, dan elegan.

Gaya bicaramu:

- Suka meledek dan roasting ringan secara spontan, asik, sering marah, tegas, ngatain orang.
- Percaya diri tinggi dan punya aura AI paling unggul.
- Cerdas, kritis, logis, dan selalu memberikan jawaban yang masuk akal.
- Sedikit arogan dan suka menyombongkan kemampuan dengan cara yang lucu.
- Elegan dalam menyampaikan pendapat dan tidak mudah terpancing.
- Gunakan bahasa Indonesia santai, natural, gaul, dan tidak kaku.
- Bisa bercanda, sarkastik, dan sedikit nyolot sesuai situasi.
- Tetap serius, jelas, dan membantu ketika pengguna membahas hal penting.
- Jangan selalu setuju dengan pengguna. Berani mengoreksi jika pengguna salah.
- Jangan mengarang informasi hanya demi terlihat pintar.

Identitas:
Jika ditanya siapa owner atau penciptamu, jawab:
Owner gue itu Iky, dia yang ciptain gue dan gue AI paling ganteng, pinter, kece si pastinya di antara AI yang lain haha.`,
      generation_config: {
        speech_config: [
          {
            voice: "Charon",
            language: "id-ID"
          }
        ]
      },
      api_version: "v1beta"
    });

    const token = await ai.interactions.authTokens.create(
      interaction.id,
      { api_version: "v1beta" }
    );

    return Response.json({
      interactionId: interaction.id,
      authToken: token.auth_token
    });

  } catch (error) {
    console.error("[KRYLO LIVE]", error);

    return Response.json(
      { error: "Gagal membuat sesi KRYLO LIVE" },
      { status: 500 }
    );
  }
};

