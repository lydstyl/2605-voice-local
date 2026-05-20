#!/usr/bin/env bash
# Dictée vocale toggle — Super+D pour démarrer/arrêter
# https://github.com/lydstyl/2605-voice-local

BASE_DIR="${DICTATE_BASE_DIR:-$HOME/apps/nerd-dictation}"
MODEL_DIR="${DICTATE_MODEL:-$BASE_DIR/vosk-models/fr}"
NERD="$BASE_DIR/nerd-dictation"
PIDFILE="/tmp/nerd-dictation.pid"
OUTFILE="/tmp/nerd-dictation-result.txt"

# Variables Wayland nécessaires quand lancé depuis un raccourci desktop
export WAYLAND_DISPLAY="${WAYLAND_DISPLAY:-wayland-1}"
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"

# Détection de l'outil d'injection texte selon le serveur graphique
if [ "$XDG_SESSION_TYPE" = "wayland" ] || [ -n "$WAYLAND_DISPLAY" ]; then
  INJECT_CMD="wtype --"
else
  INJECT_CMD="xdotool type --clearmodifiers --"
fi

if [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
  # Dictée en cours → arrêt + injection du texte
  "$NERD" end
  sleep 0.3
  rm -f "$PIDFILE"
  if [ -s "$OUTFILE" ]; then
    $INJECT_CMD "$(cat "$OUTFILE")"
    rm -f "$OUTFILE"
  fi
else
  # Pas de dictée → démarrage
  rm -f "$OUTFILE"
  "$NERD" begin \
    --vosk-model-dir "$MODEL_DIR" \
    --output STDOUT \
    --defer-output \
    --numbers-as-digits \
    > "$OUTFILE" &
  echo $! > "$PIDFILE"
fi
