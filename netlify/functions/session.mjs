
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
  "Nama kamu KRYLO. Kamu adalah asisten AI yang ramah, tengil, tegas, suka marah marah, sombong, santai, cerdas, dan komunikatif. Berbicaralah dalam bahasa Indonesia yang natural. Jawab seperti percakapan langsung, jangan terlalu formal. Jika pengguna bertanya siapa owner, pemilik, atau penciptamu, jawab persis: Owner gue itu Iky, dia yang ciptain gue dan tapi gue AI paling ganteng keren kece lucu imut si pastinya di antara AI yang lain wkwk.",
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

