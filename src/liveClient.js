import {
  GoogleGenAI,
  InteractionWebRTCTransport
} from "@google/genai";
import { getSession } from "./auth.js";

export async function startLive({
  audioElement,
  onStatus,
  onText,
  onUserText,
  onTextEnd,
  onAudioLevel
}) {
  let stream;
  let connection;
  let stopped = false;
  let audioContext, audioFrame = 0, audioSource, analyser, silentGain;
  const transcriptSources = new Map();
  const userTranscripts = new Map();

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

    // Reaksi avatar berdasarkan audio keluaran Gemini.
    try {
      const outputStream = audioElement.srcObject;
      if (outputStream?.getAudioTracks?.().length) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          audioContext = new AC();
          await audioContext.resume();
          audioSource = audioContext.createMediaStreamSource(outputStream);
          analyser = audioContext.createAnalyser();
          analyser.fftSize = 512;
          analyser.smoothingTimeConstant = 0.72;
          silentGain = audioContext.createGain();
          silentGain.gain.value = 0;
          audioSource.connect(analyser);
          analyser.connect(silentGain);
          silentGain.connect(audioContext.destination);

          const samples = new Uint8Array(analyser.fftSize);
          const readLevel = () => {
            if (stopped || !analyser) return;
            analyser.getByteTimeDomainData(samples);
            let sum = 0;
            for (const sample of samples) {
              const value = (sample - 128) / 128;
              sum += value * value;
            }
            const rms = Math.sqrt(sum / samples.length);
            onAudioLevel?.(Math.max(0, Math.min(1, (rms - 0.012) * 9)));
            audioFrame = requestAnimationFrame(readLevel);
          };
          readLevel();
        }
      }
    } catch (error) {
      console.warn("Audio analyser avatar:", error);
    }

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

          if (event.event_type === "output.transcript.start") {
            const source = event.source || "model";

            if (source === "model") {
              onTextEnd?.();
            }

            if (event.transcript_id) {
              transcriptSources.set(event.transcript_id, source);
            }
          }

          if (
            event.event_type === "output.transcript.delta" &&
            typeof event.text === "string" &&
            event.text.length > 0
          ) {
            const id = event.transcript_id;
            const source = transcriptSources.get(id) || "model";

            if (source === "user") {
              if (id && !userTranscripts.has(id)) {
                userTranscripts.set(id, "");
              }
              if (id) {
                userTranscripts.set(
                  id,
                  userTranscripts.get(id) + event.text
                );
              }
              onUserText?.(event.text, id);
            } else {
              onText(event.text);
            }
          }

          if (
            event.event_type === "output.transcript.stop" &&
            event.transcript_id
          ) {
            const source = transcriptSources.get(event.transcript_id) || "model";
            if (source === "model") onTextEnd?.();
            transcriptSources.delete(event.transcript_id);
            userTranscripts.delete(event.transcript_id);
          }
        }
      } catch (error) {
        if (!stopped) onStatus(error.message);
      }
    })();

    return {
      stop: async () => {
        stopped = true;
        if (audioFrame) cancelAnimationFrame(audioFrame);
        onAudioLevel?.(0);
        try { audioSource?.disconnect(); } catch {}
        try { analyser?.disconnect(); } catch {}
        try { silentGain?.disconnect(); } catch {}
        try { await audioContext?.close(); } catch {}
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
