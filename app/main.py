import asyncio
import json
import logging
import os
import subprocess
import tempfile

import httpx
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from faster_whisper import WhisperModel

from app.tts import synthesize

logging.basicConfig(level=logging.INFO)
log = logging.getLogger(__name__)

app = FastAPI(title="Hermes Voice")
app.mount("/static", StaticFiles(directory="static"), name="static")

WHISPER_MODEL = os.getenv("WHISPER_MODEL", "tiny")
LLM_API_URL = os.getenv("LLM_API_URL", "http://host.docker.internal:8080/v1/chat/completions")
LLM_MODEL = os.getenv("LLM_MODEL", "qwen3.6")
LLM_API_KEY = os.getenv("LLM_API_KEY", "not-needed")

SYSTEM_PROMPT = (
    "Tu es un assistant vocal intelligent. "
    "Réponds toujours en français, de façon naturelle et concise. "
    "Limite tes réponses à 2-3 phrases maximum, adaptées au format vocal. "
    "Pas de listes, pas de markdown, pas de symboles spéciaux. "
    "Parle comme si tu répondais à voix haute à quelqu'un."
)

log.info("Chargement du modèle Whisper '%s'...", WHISPER_MODEL)
_whisper = WhisperModel(WHISPER_MODEL, device="cpu", compute_type="int8")
log.info("Modèle Whisper prêt.")


async def send_json(ws: WebSocket, data: dict):
    await ws.send_text(json.dumps(data, ensure_ascii=False))


async def transcribe(audio_webm: bytes) -> str:
    with tempfile.TemporaryDirectory() as tmpdir:
        webm_path = os.path.join(tmpdir, "audio.webm")
        wav_path = os.path.join(tmpdir, "audio.wav")

        with open(webm_path, "wb") as f:
            f.write(audio_webm)

        ffmpeg_result = subprocess.run(
            ["ffmpeg", "-y", "-i", webm_path, "-ar", "16000", "-ac", "1", "-f", "wav", wav_path],
            capture_output=True,
            text=True,
        )
        if ffmpeg_result.returncode != 0:
            log.error("ffmpeg error: %s", ffmpeg_result.stderr)
            raise RuntimeError("Conversion audio échouée")

        loop = asyncio.get_event_loop()
        segments, _ = await loop.run_in_executor(
            None,
            lambda: _whisper.transcribe(wav_path, language="fr", beam_size=1),
        )
        texts = [s.text.strip() for s in segments if s.text.strip() and not s.text.strip().startswith("[")]
        return " ".join(texts)


async def ask_llm(transcript: str) -> str:
    payload = {
        "model": LLM_MODEL,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": transcript},
        ],
        "temperature": 0.7,
        "max_tokens": 256,
        "chat_template_kwargs": {"enable_thinking": False},
    }
    headers = {"Authorization": f"Bearer {LLM_API_KEY}", "Content-Type": "application/json"}

    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(LLM_API_URL, json=payload, headers=headers)
        response.raise_for_status()
        data = response.json()
        content = data["choices"][0]["message"].get("content") or ""
        return content.strip()


@app.get("/")
async def index():
    from fastapi.responses import FileResponse
    return FileResponse("static/index.html")


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    log.info("WebSocket connecté")

    try:
        while True:
            audio_data = await ws.receive_bytes()
            log.info("Audio reçu : %d octets", len(audio_data))

            try:
                await send_json(ws, {"type": "status", "text": "Transcription..."})
                transcript = await transcribe(audio_data)
                log.info("Transcript : %s", transcript)

                if not transcript:
                    await send_json(ws, {"type": "status", "text": "Rien compris, réessayez."})
                    await send_json(ws, {"type": "done"})
                    continue

                await send_json(ws, {"type": "transcript", "text": transcript})
                await send_json(ws, {"type": "status", "text": "Réflexion..."})

                reply = await ask_llm(transcript)
                log.info("Réponse LLM : %s", reply)
                await send_json(ws, {"type": "response", "text": reply})

                await send_json(ws, {"type": "status", "text": "Synthèse vocale..."})
                audio_mp3 = await synthesize(reply)
                await ws.send_bytes(audio_mp3)

                await send_json(ws, {"type": "done"})

            except Exception as exc:
                log.exception("Erreur pipeline : %s", exc)
                await send_json(ws, {"type": "status", "text": f"Erreur : {exc}"})
                await send_json(ws, {"type": "done"})

    except WebSocketDisconnect:
        log.info("WebSocket déconnecté")
