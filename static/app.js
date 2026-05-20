'use strict';

const btnMic = document.getElementById('btn-mic');
const statusEl = document.getElementById('status');
const convEl = document.getElementById('conversation');
const connDot = document.getElementById('conn-dot');
const connLabel = document.getElementById('conn-label-text');

let ws = null;
let mediaRecorder = null;
let audioChunks = [];
let isRecording = false;
let isProcessing = false;

// WebSocket setup
function connect() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/ws`);
  ws.binaryType = 'arraybuffer';

  ws.onopen = () => {
    connDot.className = 'connected';
    connLabel.textContent = 'Connecté';
    setStatus('Prêt. Appuyez pour parler.');
  };

  ws.onclose = () => {
    connDot.className = 'error';
    connLabel.textContent = 'Déconnecté';
    setStatus('Connexion perdue. Reconnexion...');
    setTimeout(connect, 2000);
  };

  ws.onerror = () => {
    connDot.className = 'error';
    connLabel.textContent = 'Erreur';
  };

  ws.onmessage = (event) => {
    if (event.data instanceof ArrayBuffer) {
      // Binary = MP3 audio
      playAudio(event.data);
      return;
    }
    const msg = JSON.parse(event.data);
    handleMessage(msg);
  };
}

function handleMessage(msg) {
  switch (msg.type) {
    case 'status':
      setStatus(msg.text, true);
      break;
    case 'transcript':
      addBubble('user', msg.text);
      break;
    case 'response':
      addBubble('assistant', msg.text);
      break;
    case 'done':
      isProcessing = false;
      btnMic.classList.remove('processing');
      setStatus('Prêt. Appuyez pour parler.');
      break;
  }
}

function setStatus(text, active = false) {
  statusEl.textContent = text;
  statusEl.className = active ? 'active' : '';
}

function addBubble(role, text) {
  const div = document.createElement('div');
  div.className = `bubble ${role}`;
  const label = document.createElement('div');
  label.className = 'label';
  label.textContent = role === 'user' ? 'Vous' : 'Local AI';
  const body = document.createElement('div');
  body.textContent = text;
  div.appendChild(label);
  div.appendChild(body);
  convEl.appendChild(div);
  div.scrollIntoView({ behavior: 'smooth', block: 'end' });
}

function playAudio(arrayBuffer) {
  const blob = new Blob([arrayBuffer], { type: 'audio/mpeg' });
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  audio.onended = () => URL.revokeObjectURL(url);
  audio.play().catch(err => console.error('Lecture audio :', err));
}

// Recording
async function startRecording() {
  if (isProcessing) return;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
  } catch (err) {
    setStatus('Microphone inaccessible : ' + err.message);
    return;
  }

  audioChunks = [];
  const mimeType = getSupportedMime();
  mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});

  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) audioChunks.push(e.data);
  };

  mediaRecorder.start(100);
  isRecording = true;
  btnMic.classList.add('recording');
  btnMic.textContent = '🔴';
  setStatus('Écoute...', true);
}

function stopRecording() {
  if (!isRecording || !mediaRecorder) return;
  isRecording = false;

  mediaRecorder.onstop = () => {
    const blob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
    mediaRecorder.stream.getTracks().forEach(t => t.stop());

    if (blob.size < 1000) {
      setStatus('Enregistrement trop court, réessayez.');
      btnMic.classList.remove('recording');
      btnMic.textContent = '🎙️';
      return;
    }

    isProcessing = true;
    btnMic.classList.remove('recording');
    btnMic.classList.add('processing');
    btnMic.textContent = '🎙️';
    setStatus('Envoi...', true);

    blob.arrayBuffer().then(buf => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(buf);
      } else {
        setStatus('Non connecté.');
        isProcessing = false;
        btnMic.classList.remove('processing');
      }
    });
  };

  mediaRecorder.stop();
}

function getSupportedMime() {
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/ogg'];
  return types.find(t => MediaRecorder.isTypeSupported(t)) || '';
}

// Button events — mouse + touch
btnMic.addEventListener('mousedown', (e) => { e.preventDefault(); startRecording(); });
btnMic.addEventListener('mouseup',   () => stopRecording());
btnMic.addEventListener('mouseleave', () => { if (isRecording) stopRecording(); });
btnMic.addEventListener('touchstart', (e) => { e.preventDefault(); startRecording(); }, { passive: false });
btnMic.addEventListener('touchend',   (e) => { e.preventDefault(); stopRecording(); }, { passive: false });

connect();
