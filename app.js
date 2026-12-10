import * as webllm from 'https://esm.run/@mlc-ai/web-llm@0.2.79';

const model = 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC';
const engineUrl = 'http://127.0.0.1:50021';
const $ = (id) => document.getElementById(id);
const messages = $('messages');
let engine;
let busy = false;
let history = [];
const system = { role: 'system', content: 'あなたはずんだもん。親しみやすく自然な日本語で短めに会話する。語尾に「のだ」を時々使う。相手の質問に具体的に答える。' };
function status(text, ready = false) { $('status').textContent = text; $('dot').classList.toggle('ready', ready); }
function addMessage(role, text) {
  const row = document.createElement('div'); row.className = `message ${role}`;
  if (role === 'bot') { const avatar = document.createElement('span'); avatar.className = 'avatar'; avatar.textContent = 'ず'; row.append(avatar); }
  const bubble = document.createElement('div'); bubble.className = 'bubble';
  const name = document.createElement('span'); name.className = 'name'; name.textContent = role === 'bot' ? 'ずんだもん' : 'あなた';
  const body = document.createElement('p'); body.textContent = text; bubble.append(name, body); row.append(bubble); messages.append(row); messages.scrollTop = messages.scrollHeight; return body;
}
async function speak(text) {
  const query = await fetch(`${engineUrl}/audio_query?speaker=3&text=${encodeURIComponent(text)}`, { method: 'POST' });
  if (!query.ok) throw new Error(`音声の準備に失敗しました (${query.status})`);
  const response = await fetch(`${engineUrl}/synthesis?speaker=3`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(await query.json()) });
  if (!response.ok) throw new Error(`音声の生成に失敗しました (${response.status})`);
  const url = URL.createObjectURL(await response.blob()); const audio = new Audio(url);
  audio.onended = () => URL.revokeObjectURL(url); audio.onerror = () => URL.revokeObjectURL(url);
  try { await audio.play(); } catch (error) { URL.revokeObjectURL(url); throw error; }
}
$('start').addEventListener('click', async () => {
  $('start').disabled = true;
  try {
    if (!navigator.gpu) throw new Error('WebGPU に対応したブラウザが必要です。');
    status('VOICEVOX を確認しています…');
    const voice = await fetch(`${engineUrl}/version`, { signal: AbortSignal.timeout(8000) });
    if (!voice.ok) throw new Error('VOICEVOX に接続できません。');
    status('会話モデルを準備しています…'); $('progress').hidden = false;
    engine = await webllm.CreateMLCEngine(model, { initProgressCallback: (p) => { $('progress').value = p.progress || 0; status(`会話モデルを準備中 ${Math.round((p.progress || 0) * 100)}%`); } });
    $('progress').hidden = true; $('input').disabled = false; $('send').disabled = false; $('start').textContent = '準備完了'; status('準備完了・ずんだもんと話せます', true); $('input').focus();
  } catch (error) { $('progress').hidden = true; $('start').disabled = false; status(`準備できませんでした。VOICEVOX の起動と接続許可、WebGPU を確認してください。 ${error.message}`); }
});
$('form').addEventListener('submit', async (event) => {
  event.preventDefault(); const text = $('input').value.trim(); if (!text || busy || !engine) return;
  busy = true; $('send').disabled = true; $('input').value = ''; addMessage('user', text); status('考えています…');
  const reply = addMessage('bot', '');
  try {
    const result = await engine.chat.completions.create({ messages: [system, ...history.slice(-12), { role: 'user', content: text }], temperature: 0.7, max_tokens: 180 });
    const answer = result.choices[0]?.message?.content?.trim(); if (!answer) throw new Error('返答が生成されませんでした。');
    reply.textContent = answer; history.push({ role: 'user', content: text }, { role: 'assistant', content: answer }); messages.scrollTop = messages.scrollHeight;
    status('声を作っています…'); await speak(answer); status('準備完了・ずんだもんと話せます', true);
  } catch (error) { if (!reply.textContent) reply.textContent = 'うまく返事を作れなかったのだ。もう一度試してほしいのだ。'; status(`処理できませんでした。VOICEVOX の起動と接続許可を確認してください。 ${error.message}`); }
  finally { busy = false; $('send').disabled = false; $('input').focus(); }
});
$('input').addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); $('form').requestSubmit(); } });
$('clear').addEventListener('click', () => { if (busy) return; history = []; messages.replaceChildren(); addMessage('bot', '新しいお話を始めるのだ。'); });
