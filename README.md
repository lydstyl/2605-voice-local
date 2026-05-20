# Hermès — Assistant vocal local

Pipeline : **Whisper** (STT) → **Qwen3.6** (LLM local) → **Edge TTS** (synthèse vocale)  
100% local, zéro coût cloud (Edge TTS utilise les serveurs Microsoft mais sans clé API).

## Prérequis

- Docker + Docker Compose
- `whisper.cpp` compilé dans `/home/gab/whisper.cpp` avec le modèle `models/ggml-tiny.bin`
- Qwen3.6 tournant sur `localhost:8080` via llama.cpp (API OpenAI-compatible)

## Lancement

```bash
cd ~/apps/2605-voice-local
docker compose up -d --build
```

Ouvrir **http://localhost:8765**

## Logs

```bash
docker compose logs -f
```

## Configuration

Modifier `.env` pour changer le modèle Whisper, la voix TTS, ou l'URL du LLM.

| Variable | Défaut | Description |
|---|---|---|
| `WHISPER_MODEL` | `tiny` | Modèle Whisper (`tiny`, `base`, `small`) |
| `LLM_API_URL` | `http://host.docker.internal:8080/v1/chat/completions` | URL de l'API LLM |
| `LLM_MODEL` | `qwen3.6` | Nom du modèle LLM |
| `TTS_VOICE` | `fr-FR-HenriNeural` | Voix Edge TTS |

## Dépannage

**`host.docker.internal` ne fonctionne pas** : le `extra_hosts` est déjà configuré dans `docker-compose.yml`. Si ça ne marche toujours pas, passer à `network_mode: host` et utiliser `http://localhost:8080`.

**Whisper introuvable** : vérifier que `/home/gab/whisper.cpp/build/bin/whisper-cli` existe et est exécutable.

**Modèle manquant** : télécharger avec `bash /home/gab/whisper.cpp/models/download-ggml-model.sh tiny`.
