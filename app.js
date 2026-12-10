const $ = (id) => document.getElementById(id);
const messages = $('messages');
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const system = { role: 'system', content: 'あなたはずんだもんです。親しみやすい自然な日本語で短く会話してください。相手の質問に答え、時々語尾に「のだ」を使ってください。読み上げやすい文章で、絵文字や記号は使わないでください。' };
let history = [];
let busy = false;
let listening = false;
let recognition;
let currentAudio;
let audioUrl = '';
function status(text, ready = false) { $('status').textContent = text; $('dot').classList.toggle('ready', ready); }
function addMessage(role, text) {
  const row = document.createElement('div'); row.className = `message ${role}`;
  if (role === 'bot') { const avatar = document.createElement('span'); avatar.className = 'avatar'; avatar.textContent = 'ず'; row.append(avatar); }
  const bubble = document.createElement('div'); bubble.className = 'bubble';
  const name = document.createElement('span'); name.className = 'name'; name.textContent = role === 'bot' ? 'ずんだもん' : 'あなた';
  const body = document.createElement('p'); body.textContent = text; bubble.append(name, body); row.append(bubble); messages.append(row); messages.scrollTop = messages.scrollHeight; return body;
}
function setBusy(value) { busy = value; $('mic').disabled = value || !Recognition; $('send').disabled = value; }
async function playReply() {
  if (!audioUrl) return;
  if (currentAudio) currentAudio.pause();
  currentAudio = new Audio(audioUrl);
  try { await currentAudio.play(); status('再生中です', true); currentAudio.onended = () => status('マイクを押すと、お話を聞きます', true); }
  catch { status('「返事を再生」を押すと音声を聞けます'); }
}
async function makeVoice(text) {
  const form = new URLSearchParams({ speaker: '3', text });
  const response = await fetch('https://api.tts.quest/v3/voicevox/synthesis', { method: 'POST', body: form, signal: AbortSignal.timeout(30000) });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.errorMessage || '音声サービスが混み合っています。');
  for (let attempt = 0; attempt < 30; attempt++) {
    const stateResponse = await fetch(data.audioStatusUrl, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    const state = await stateResponse.json();
    if (state.isAudioError) throw new Error('音声を作れませんでした。');
    if (state.isAudioReady) { audioUrl = data.mp3DownloadUrl; $('replay').hidden = false; await playReply(); return; }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw new Error('音声の準備に時間がかかっています。');
}
async function sendMessage(text) {
  text = text.trim(); if (!text || busy) return;
  if (currentAudio) currentAudio.pause();
  audioUrl = ''; $('replay').hidden = true; setBusy(true); $('input').value = ''; addMessage('user', text); status('考えています…');
  const reply = addMessage('bot', '');
  try {
    const response = await fetch('https://www.grexlabs.in/api/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'auto:free', messages: [system, ...history.slice(-10), { role: 'user', content: text }], temperature: 0.7, max_tokens: 180 }), signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw new Error(`会話サービスに接続できませんでした (${response.status})`);
    const result = await response.json();
    const answer = result.choices?.[0]?.message?.content?.trim(); if (!answer) throw new Error('返答が生成されませんでした。');
    reply.textContent = answer; history.push({ role: 'user', content: text }, { role: 'assistant', content: answer }); messages.scrollTop = messages.scrollHeight;
    status('声を作っています…'); await makeVoice(answer);
  } catch (error) {
    if (!reply.textContent) reply.textContent = 'ごめんなのだ。うまく返事できなかったのだ。もう一度話しかけてほしいのだ。';
    status(`うまく動きませんでした。${error.message}`);
  } finally { setBusy(false); }
}
if (Recognition) {
  recognition = new Recognition(); recognition.lang = 'ja-JP'; recognition.interimResults = false; recognition.continuous = false;
  recognition.onstart = () => { listening = true; $('mic').textContent = '■ 聞き取りを終了'; status('聞いています… 話し終えたら少し待ってね', true); };
  recognition.onresult = (event) => { const text = event.results[0][0].transcript; sendMessage(text); };
  recognition.onerror = (event) => { status(event.error === 'not-allowed' ? 'マイクの使用を許可してください。' : '聞き取れませんでした。もう一度お話しください。'); };
  recognition.onend = () => { listening = false; $('mic').textContent = '🎙 話しかける'; if (!busy && $('status').textContent.startsWith('聞いています')) status('マイクを押すと、お話を聞きます', true); };
  $('mic').addEventListener('click', () => { if (listening) recognition.stop(); else { try { recognition.start(); } catch { status('音声入力を開始できません。もう一度お試しください。'); } } });
} else { $('mic').disabled = true; status('このブラウザでは音声入力を利用できません。文字で話しかけてください。'); }
$('form').addEventListener('submit', (event) => { event.preventDefault(); sendMessage($('input').value); });
$('input').addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && !/Android|iPhone|iPad/i.test(navigator.userAgent)) { event.preventDefault(); $('form').requestSubmit(); } });
$('replay').addEventListener('click', playReply);
$('clear').addEventListener('click', () => { if (busy) return; if (currentAudio) currentAudio.pause(); audioUrl = ''; $('replay').hidden = true; history = []; messages.replaceChildren(); addMessage('bot', '新しいお話を始めるのだ。'); });
