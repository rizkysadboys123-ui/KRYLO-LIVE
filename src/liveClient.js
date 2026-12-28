import {
  GoogleGenAI,
  InteractionWebRTCTransport
} from "@google/genai";
import { getSession } from "./auth.js";

export async function startLive({
  audioElement,
  onStatus,
  onText
}) {
  let stream;
  let connection;
  let stopped = false;

  try {
    onStatus("Meminta izin mikrofon...");

    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    });

    onStatus("Membuat sesi KRYLO...");

      const session = await getSession();
if (!session?.access_token) {
  throw new Error("Silakan login ulang untuk melanjutkan.");
}

const response = await fetch(
  "/.netlify/functions/session",
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.access_token}`
    }
  }
);

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Gagal membuat sesi.");
    }

    const ai = new GoogleGenAI({
      apiKey: data.authToken,
      apiVersion: "v1beta"
    });

    const transport = new InteractionWebRTCTransport({
      mediaStream: stream,
      audioElement
    });

    connection = await ai.interactions.connect(
      data.interactionId,
      {
        transport,
        api_version: "v1beta"
      },
      { timeout_ms: 30000 }
    );

    onStatus("KRYLO LIVE terhubung.");

    (async () => {
      try {
        for await (const event of connection.receive()) {
          if (stopped) break;

          if (event.event_type === "interaction.requires_reconnection") {
            onStatus("Sesi perlu disambungkan ulang.");
            break;
          }

          if (event.event_type === "interaction.completed") {
            onStatus("Percakapan selesai.");
            break;
          }

          if (
            event.event_type === "output.transcript.delta" &&
            typeof event.text === "string" &&
            event.text.length > 0
          ) {
            onText(event.text);
          }
        }
      } catch (error) {
        if (!stopped) onStatus(error.message);
      }
    })();

    return {
      stop: async () => {
        stopped = true;
        try { await connection?.cancel(); } catch {}
        stream?.getTracks().forEach(track => track.stop());
        audioElement.pause();
        audioElement.srcObject = null;
      }
    };

  } catch (error) {
    stream?.getTracks().forEach(track => track.stop());
    throw error;
  }
}
