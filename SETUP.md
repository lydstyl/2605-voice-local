# Local AI — Assistant vocal & Dictée système

Deux outils vocaux 100% locaux installés sur le PC de Gabriel (RX 7800 XT, Linux, COSMIC desktop).

---

## 1. App vocale Local AI (interface web)

### Ce que c'est

Une interface web push-to-talk accessible sur **http://localhost:8765** qui enchaîne :

```
Micro → Whisper (STT) → Qwen3.6 local (LLM) → Edge TTS → Haut-parleurs
```

- **faster-whisper** : transcription vocale offline (modèle `tiny`, ~40 Mo)
- **Qwen3.6-35B** : LLM qui tourne sur le PC via llama.cpp sur `localhost:8080`
- **Edge TTS** : synthèse vocale (voix `fr-FR-HenriNeural`, nécessite internet)

### Utilisation

1. Ouvrir http://localhost:8765
2. Maintenir le bouton rond enfoncé → parler → relâcher
3. Le transcript s'affiche, la réponse vocale se joue automatiquement

### Démarrage / arrêt

```bash
cd ~/apps/2605-voice-local
docker compose up -d      # démarrer
docker compose down       # arrêter
docker compose logs -f    # voir les logs en direct
```

### Structure du projet

```
~/apps/2605-voice-local/
├── app/
│   ├── main.py       # FastAPI + WebSocket + pipeline STT→LLM→TTS
│   └── tts.py        # Wrapper Edge TTS
├── static/
│   ├── index.html    # Interface push-to-talk
│   ├── app.js        # WebSocket + MediaRecorder + lecture audio
│   └── style.css     # Thème sombre
├── Dockerfile
├── docker-compose.yml
├── .env              # Configuration (LLM_MODEL, TTS_VOICE, etc.)
└── requirements.txt
```

### Configuration (fichier `.env`)

| Variable | Valeur par défaut | Description |
|---|---|---|
| `WHISPER_MODEL` | `tiny` | Modèle Whisper (`tiny`, `base`, `small`) |
| `LLM_API_URL` | `http://host.docker.internal:8080/v1/chat/completions` | URL de l'API LLM locale |
| `LLM_MODEL` | `qwen3.6` | Nom du modèle |
| `TTS_VOICE` | `fr-FR-HenriNeural` | Voix Edge TTS |

### Notes techniques

- Le LLM tourne en **mode thinking désactivé** (`chat_template_kwargs: {enable_thinking: false}`) — sans ça, Qwen3 raisonne sur ~5000 tokens avant de répondre et le champ `content` reste vide.
- Le modèle Whisper est mis en cache dans un volume Docker (`whisper_models`) : le premier démarrage télécharge ~40 Mo, les suivants sont instantanés.
- `host.docker.internal` est résolu vers le PC hôte grâce à `extra_hosts: host-gateway` dans docker-compose.

### Dépôt GitHub

https://github.com/lydstyl/2605-voice-local

---

## 2. Dictée vocale système (Super+D)

### Ce que c'est

Un raccourci clavier global qui permet de dicter du texte dans **n'importe quelle application** (navigateur, terminal, éditeur, etc.) sans aucune connexion internet.

```
Super+D → Micro ouvert → tu parles → Super+D → texte inséré au curseur
```

- **vosk** : moteur STT offline, modèle français `vosk-model-small-fr-0.22`
- **nerd-dictation** : gestion du micro et de la transcription
- **wtype** : injection du texte dans l'app active (compatible Wayland)

### Utilisation

| Action | Raccourci |
|---|---|
| Démarrer / arrêter la dictée (toggle) | `Super + D` |

**Première pression** : le micro s'ouvre (nerd-dictation écoute).  
**Deuxième pression** : l'enregistrement s'arrête, le texte transcrit s'insère automatiquement à l'endroit où se trouve le curseur.

### Fichiers installés

| Fichier | Rôle |
|---|---|
| `~/.local/bin/dictate` | Script toggle principal |
| `~/apps/nerd-dictation/` | nerd-dictation (cloné depuis GitHub) |
| `~/apps/nerd-dictation/vosk-models/fr/` | Modèle vosk français (~40 Mo) |
| `~/.config/cosmic/com.system76.CosmicSettings.Shortcuts/v1/custom` | Raccourci COSMIC |

### Script `~/.local/bin/dictate`

Le script détecte si une dictée est en cours (via un PID en `/tmp`) :
- Si **pas de dictée** → lance nerd-dictation en arrière-plan
- Si **dictée en cours** → arrête, lit le texte transcrit, le tape via `wtype`

### Modifier le raccourci

Éditer `~/.config/cosmic/com.system76.CosmicSettings.Shortcuts/v1/custom` et changer la ligne `key: "d"` et/ou les `modifiers`.

Touches modificatrices disponibles : `Super`, `Ctrl`, `Alt`, `Shift`.

### Ajouter d'autres langues

Télécharger un modèle vosk sur https://alphacephei.com/vosk/models et changer `MODEL` dans le script `dictate`.

```bash
# Exemple : modèle anglais
cd ~/apps/nerd-dictation/vosk-models
curl -LO https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip
unzip vosk-model-small-en-us-0.15.zip && mv vosk-model-small-en-us-0.15 en
```

---

## Dépendances installées

| Outil | Installé via | Rôle |
|---|---|---|
| Docker + Docker Compose | — (préexistant) | Fait tourner l'app web |
| `faster-whisper` | pip (dans Docker) | STT dans l'app web |
| `vosk` | `pip3 install vosk --break-system-packages` | STT pour la dictée système |
| `wtype` | `sudo apt install wtype` | Injection texte Wayland |
| `nerd-dictation` | `git clone` | Orchestration dictée système |
| `edge-tts` | pip (dans Docker) | Synthèse vocale app web |
