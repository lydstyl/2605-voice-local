# Dictée vocale système — Guide d'installation

Dictée offline par raccourci clavier, fonctionne dans **toute application** (navigateur, terminal, éditeur...).

```
Super+D → micro ouvert → tu parles → Super+D → texte inséré au curseur
```

Moteur : **vosk** (offline, ~40 Mo) + **nerd-dictation** + injection clavier native.

---

## Linux

### Prérequis

- Python 3.8+
- `git`, `curl`, `unzip`
- Un serveur graphique : **Wayland** ou **X11**

### 1. Installer les dépendances système

**Wayland (GNOME, KDE, COSMIC, Sway…)**
```bash
sudo apt install wtype python3-pip   # Debian/Ubuntu/Pop!_OS
sudo dnf install wtype python3-pip   # Fedora
sudo pacman -S wtype python-pip      # Arch
```

**X11**
```bash
sudo apt install xdotool python3-pip
sudo dnf install xdotool python3-pip
sudo pacman -S xdotool python-pip
```

### 2. Installer vosk

```bash
pip3 install vosk --break-system-packages
```

> Sur des systèmes plus anciens (Ubuntu < 23.04) : `pip3 install vosk` sans le flag.

### 3. Cloner nerd-dictation

```bash
git clone https://github.com/ideasman42/nerd-dictation.git ~/apps/nerd-dictation
```

### 4. Télécharger un modèle vosk

```bash
mkdir -p ~/apps/nerd-dictation/vosk-models
cd ~/apps/nerd-dictation/vosk-models
```

**Français**
```bash
curl -LO https://alphacephei.com/vosk/models/vosk-model-small-fr-0.22.zip
unzip vosk-model-small-fr-0.22.zip && mv vosk-model-small-fr-0.22 fr
rm vosk-model-small-fr-0.22.zip
```

**Anglais**
```bash
curl -LO https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip
unzip vosk-model-small-en-us-0.15.zip && mv vosk-model-small-en-us-0.15 en
rm vosk-model-small-en-us-0.15.zip
```

> Autres langues disponibles sur https://alphacephei.com/vosk/models

### 5. Installer le script

```bash
mkdir -p ~/.local/bin
curl -o ~/.local/bin/dictate https://raw.githubusercontent.com/lydstyl/2605-voice-local/main/scripts/dictate.sh
chmod +x ~/.local/bin/dictate
```

Ou depuis le repo cloné :
```bash
cp scripts/dictate.sh ~/.local/bin/dictate
chmod +x ~/.local/bin/dictate
```

Vérifier que `~/.local/bin` est dans le PATH :
```bash
echo $PATH | grep -q ".local/bin" && echo "OK" || echo 'Ajouter: export PATH="$HOME/.local/bin:$PATH" dans ~/.bashrc'
```

### 6. Tester depuis le terminal

```bash
dictate        # démarre l'écoute
# parle...
dictate        # arrête et tape le texte
```

### 7. Configurer le raccourci clavier

#### COSMIC (System76)

Éditer directement le fichier de config :
```bash
nano ~/.config/cosmic/com.system76.CosmicSettings.Shortcuts/v1/custom
```

Ajouter dans l'objet `{}` :
```
(
    modifiers: [Super],
    key: "d",
    description: Some("Dictée vocale"),
): Spawn("/home/TON_USER/.local/bin/dictate"),
```

> Remplacer `TON_USER` par ton nom d'utilisateur (`echo $USER`).

#### GNOME

```bash
gsettings set org.gnome.settings-daemon.plugins.media-keys custom-keybindings \
  "['/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/custom0/']"

gsettings set org.gnome.settings-daemon.plugins.media-keys.custom-keybinding:/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/custom0/ \
  name "Dictée vocale"
gsettings set org.gnome.settings-daemon.plugins.media-keys.custom-keybinding:/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/custom0/ \
  command "$HOME/.local/bin/dictate"
gsettings set org.gnome.settings-daemon.plugins.media-keys.custom-keybinding:/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/custom0/ \
  binding "<Super>d"
```

#### KDE Plasma

Paramètres → Raccourcis → Raccourcis personnalisés → Ajouter une action globale :
- **Déclencheur** : `Super+D`
- **Action** : `/home/TON_USER/.local/bin/dictate`

#### Sway / Hyprland (config fichier)

**Sway** (`~/.config/sway/config`) :
```
bindsym $mod+d exec ~/.local/bin/dictate
```

**Hyprland** (`~/.config/hypr/hyprland.conf`) :
```
bind = SUPER, D, exec, ~/.local/bin/dictate
```

---

### Changer de langue

Éditer `~/.local/bin/dictate` et modifier la ligne `MODEL_DIR` :

```bash
MODEL_DIR="$HOME/apps/nerd-dictation/vosk-models/en"  # anglais
```

Ou définir la variable d'environnement sans modifier le script :
```bash
DICTATE_MODEL="$HOME/apps/nerd-dictation/vosk-models/en" dictate
```

---

## Windows

nerd-dictation est **Linux uniquement**. Sur Windows, deux options :

### Option A — Dictée intégrée Windows (sans installation)

- **Windows 11** : `Win+H` → Voice Access (reconnaissance vocale Microsoft, online)
- **Windows 10** : `Win+H` → Dictée Windows (basique mais offline)

### Option B — Script Python vosk (offline, similaire à Linux)

Nécessite Python 3.8+ installé.

```powershell
pip install vosk pyaudio keyboard pyperclip
```

Télécharger un modèle vosk Windows : https://alphacephei.com/vosk/models  
→ choisir `vosk-model-small-fr-0.22.zip`, extraire dans `C:\vosk-models\fr\`

Script `dictate.py` (raccourci à créer sur `Win+D`) :
```python
import queue, sys, sounddevice as sd, vosk, json, pyperclip, keyboard

MODEL_PATH = r"C:\vosk-models\fr"
model = vosk.Model(MODEL_PATH)
q = queue.Queue()

def callback(indata, frames, time, status):
    q.put(bytes(indata))

print("Écoute... (Ctrl+C pour arrêter)")
with sd.RawInputStream(samplerate=16000, blocksize=8000, dtype="int16",
                        channels=1, callback=callback):
    rec = vosk.KaldiRecognizer(model, 16000)
    while True:
        data = q.get()
        if rec.AcceptWaveform(data):
            result = json.loads(rec.Result())
            text = result.get("text", "")
            if text:
                pyperclip.copy(text)
                keyboard.send("ctrl+v")
```

> Note : l'injection de texte sur Windows via `pyperclip` + `Ctrl+V` est moins précise qu'`wtype` sur Linux.

---

## Dépannage

| Problème | Cause probable | Solution |
|---|---|---|
| `wtype: command not found` | wtype non installé | `sudo apt install wtype` |
| Rien ne se tape après arrêt | `WAYLAND_DISPLAY` non défini | Vérifier que le script exporte la variable |
| `vosk` import error | vosk non installé | `pip3 install vosk --break-system-packages` |
| Modèle introuvable | Mauvais chemin | Vérifier `MODEL_DIR` dans le script |
| Raccourci COSMIC inactif | Fichier de config mal formaté | Vérifier la syntaxe RON du fichier custom |
| Audio non capturé | Mauvais périphérique micro | `pactl list sources short` puis `DICTATE_DEVICE=nom dictate` |
