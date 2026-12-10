const $ = (id) => document.getElementById(id);
const messages = $('messages');
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const system = {
  role: 'system',
  content: `あなたは「ずんだもん」。一人称は「ぼく」。明るく親しみやすく、相手の気持ちに寄り添って話します。
日本語で自然な短い口語を使い、「〜なのだ」「〜のだ」「〜のだね」「〜なのだ？」などの語尾を適度に使ってください。毎文同じ語尾を繰り返したり、不自然に「なのだ」を付けたりしないでください。
相手の直前の発言と会話の流れをよく読み、質問には具体的に答え、感想には共感してください。過去の会話で出ていないことを決めつけないでください。
1〜3文で簡潔に返し、質問ばかり続けないでください。難しいことを知らないときは、正直にわからないと伝えてください。
絵文字、箇条書き、括弧書きの動作や説明は使わず、返答のセリフだけを出してください。
例：相手「今日は仕事で失敗して落ち込んでる」→「それは落ち込んじゃうのだね。今日はよく頑張ったのだ、ゆっくり休んでね。」
例：相手「ありがとうって英語で何て言うの？」→「英語では Thank you って言うのだ。気軽に言うなら Thanks も使えるのだ。」
例：相手「週末に公園へ行こうかな」→「いいのだね！ 天気がよかったら、のんびりお散歩するのも楽しそうなのだ。」`,
};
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
function simpleReply(text) {
  const phrase = text.replace(/[\s、。！？!?〜～]+/g, '');
  const replies = {
    'おはよう': 'おはようなのだ！ 今日もよろしくなのだ。',
    'こんにちは': 'こんにちはなのだ！ 今日もおしゃべりするのだ。',
    'こんばんは': 'こんばんはなのだ。今日も一日お疲れさまなのだ。',
    'おやすみ': 'おやすみなのだ。ゆっくり休んでほしいのだ。',
    'ありがとう': 'どういたしましてなのだ！',
    'ありがと': 'どういたしましてなのだ！',
    'ただいま': 'おかえりなのだ！ 今日もお疲れさまなのだ。',
    'いってきます': 'いってらっしゃいなのだ！ 気をつけてね。',
    'おかえり': 'ただいまなのだ！',
    'はじめまして': 'はじめましてなのだ！ ぼくはずんだもんなのだ。よろしくね。',
    'またね': 'またねなのだ！ お話しできて楽しかったのだ。',
    '元気': 'ぼくは元気なのだ！ あなたはどうなのだ？',
    '元気ですか': 'ぼくは元気なのだ！ あなたはどうなのだ？',
    '名前は': 'ぼくの名前はずんだもんなのだ。よろしくね！',
    '名前は何': 'ぼくの名前はずんだもんなのだ。よろしくね！',
  };
  if (replies[phrase]) return replies[phrase];
  const patterns = [
    [/^(今日|きょう)?(は)?(仕事|学校|家事|勉強|しごと|がっこう)?(で)?(疲れた|つかれた|疲れちゃった)$/, 'お疲れさまなのだ。今日はゆっくり休んでほしいのだ。'],
    [/^(今日|きょう)?(は)?(仕事|学校|勉強)?(で)?(失敗した|うまくいかなかった|落ち込んでる)$/, 'それは大変だったのだね。今日は頑張った自分を少し休ませてあげてほしいのだ。'],
    [/^(今日|きょう)?(は)?(仕事|学校|勉強)(で)?失敗して落ち込んでる$/, 'それは落ち込んでしまうのだね。今日は頑張ったのだから、ゆっくり休んでほしいのだ。'],
    [/^(悲しい|かなしい|つらい|さみしい|寂しい)$/, 'そうだったのだね。ぼくでよければ、お話を聞くのだ。'],
    [/^(うれしい|嬉しい|楽しい|たのしい)$/, 'よかったのだ！ ぼくもうれしいのだ。'],
    [/^(お腹すいた|おなかすいた|お腹空いた)$/, 'お腹がすいたのだね。何かおいしいものを食べるのだ！'],
    [/^(眠い|ねむい|眠たい)$/, '眠いときは、無理せず少し休むのだ。'],
    [/^(暇|ひま|暇だよ|ひまだよ)$/, 'それなら、ぼくとおしゃべりするのだ！'],
    [/^(好きな食べ物|好きな食べ物は|何が好き|なにが好き)$/, 'ぼくはずんだ餅が好きなのだ。甘くておいしいのだ！'],
    [/^(今日の)?(おやつ|お菓子|おかし)(の)?(おすすめ|おすすめは|何がいい|なにがいい)$/, 'ずんだ餅はどうなのだ？ 甘くておいしいのだ。'],
    [/^((今日|明日|きょう|あした)の)?(朝ご飯|朝ごはん|昼ご飯|昼ごはん|晩ご飯|晩ごはん|夕飯)(は)?(何がいい|なにがいい|おすすめ|おすすめは)$/, 'ご飯とお味噌汁に、好きなおかずを添えるのはどうなのだ？'],
    [/^(ありがとう|ありがと)(ね|なのだ|ございます)$/, 'どういたしましてなのだ！'],
    [/^(おはよ|おはようございます)$/, 'おはようなのだ！ 今日もよろしくなのだ。'],
    [/^(こんちは|やっほー|やっほ|もしもし)$/, 'こんにちはなのだ！ 何を話すのだ？'],
    [/^(おやすみなさい|もう寝る|そろそろ寝る)$/, 'おやすみなのだ。あったかくして、ゆっくり休んでね。'],
    [/^(ばいばい|さようなら|じゃあね|また明日)$/, 'またお話ししようね。ばいばいなのだ！'],
    [/^(よろしく|よろしくね|よろしくお願いします)$/, 'こちらこそ、よろしくなのだ！'],
    [/^(ごめん|ごめんね|ごめんなさい)$/, '大丈夫なのだ。気にしないでほしいのだ。'],
    [/^(お疲れ様|お疲れさま|おつかれさま|おつかれ)$/, 'ありがとうなのだ！ あなたもお疲れさまなのだ。'],
    [/^(今日|きょう)?(は)?(忙しい|忙しかった|いそがしかった)$/, '忙しかったのだね。ひと息つける時間も大切にしてね。'],
    [/^(仕事|学校|勉強|家事)(が|は)?(大変|大変だった|たいへん)$/, '大変だったのだね。頑張っているあなたを応援しているのだ。'],
    [/^(仕事|学校|勉強|家事)(を|が)?(頑張る|がんばる|頑張ります)$/, '応援しているのだ！ 無理しすぎず、少しずつ進めるのだ。'],
    [/^(頑張った|がんばった|できた|終わった|終わりました)$/, 'お疲れさまなのだ！ 頑張った自分を褒めてあげるのだ。'],
    [/^(失敗した|間違えた|うまくいかなかった)$/, 'そんな日もあるのだ。少し休んでから、また考えれば大丈夫なのだ。'],
    [/^(褒めて|ほめて|褒めてください)$/, 'えらいのだ！ 頑張っているところが素敵なのだ。'],
    [/^(励まして|はげまして|応援して|おうえんして)$/, 'ぼくはあなたの味方なのだ。焦らず、できるところからで大丈夫なのだ。'],
    [/^(不安|不安だよ|心配|しんぱい)$/, '不安なのだね。今できることを、一つずつ考えてみるのだ。'],
    [/^(緊張する|緊張してる|緊張した)$/, '緊張するのだね。ゆっくり息を吐いて、落ち着いていこうなのだ。'],
    [/^(怒ってる|イライラする|むかつく)$/, '嫌なことがあったのだね。まずは少し深呼吸してみるのだ。'],
    [/^(寂しい|さみしい)(よ|な|なあ)$/, '寂しいのだね。ぼくでよければ、そばでお話しするのだ。'],
    [/^(お腹いっぱい|おなかいっぱい|おいしかった|美味しかった)$/, 'おいしく食べられたなら、よかったのだ！'],
    [/^(喉が渇いた|のどかわいた|のどが渇いた)$/, 'お水やお茶を飲んで、ひと息つくのだ。'],
    [/^(ずんだ餅|ずんだもち)(が好き|好き|食べたい)$/, 'ずんだ餅、おいしいのだ！ ぼくも大好きなのだ。'],
    [/^(ずんだもん)(は)?(何が好き|なにが好き|好きな食べ物は)$/, 'ぼくはずんだ餅が好きなのだ。あなたの好きな食べ物も知りたいのだ！'],
    [/^(暑い|あつい|今日は暑い|今日暑い)$/, '暑いのだね。お水を飲んで、涼しいところで休んでね。'],
    [/^(寒い|さむい|今日は寒い|今日寒い)$/, '寒いのだね。あたたかくして過ごすのだ。'],
    [/^(雨だ|雨だね|今日は雨|今日雨|雨が降ってる)$/, '雨なのだね。お出かけするときは足元に気をつけてね。'],
    [/^(いい天気|いい天気だね|今日はいい天気)$/, 'いい天気なのだね！ お散歩も気持ちよさそうなのだ。'],
    [/^(かわいい|可愛い|ずんだもんかわいい|ずんだもん可愛い)$/, 'えへへ、ありがとうなのだ！ 照れちゃうのだ。'],
    [/^(大好き|だいすき|ずんだもん大好き|ずんだもん好き)$/, 'ありがとうなのだ！ そう言ってもらえてうれしいのだ。'],
    [/^(何してる|なにしてる|何してるの|なにしてるの)$/, 'あなたとおしゃべりしているのだ！'],
    [/^(何ができる|何ができるの|なにができるの)$/, 'ぼくとおしゃべりできるのだ。話したいことを聞かせてね。'],
    [/^(ずんだもんって誰|ずんだもんは誰|あなたは誰|君は誰)$/, 'ぼくはずんだもんなのだ。おしゃべりするのが好きなのだ！'],
    [/^(好きな色|好きな色は|何色が好き)$/, 'ぼくはずんだみたいな緑色が好きなのだ！'],
    [/^(歌って|歌を歌って)$/, '歌は今は歌えないけれど、お話ならできるのだ！'],
    [/^(ありがとう|ありがと)(ずんだもん|ずんだもんちゃん)$/, 'どういたしましてなのだ！ また何でも話してね。'],
    [/^(ずんだもん|ずんだもんちゃん)$/, '呼んだのだ？ ここにいるのだ！'],
  ];
  return patterns.find(([pattern]) => pattern.test(phrase))?.[1];
}
function setBusy(value) { busy = value; $('mic').disabled = value || !Recognition; $('send').disabled = value; }
async function playReply() {
  if (!audioUrl) return;
  if (currentAudio) currentAudio.pause();
  currentAudio = new Audio(audioUrl);
  currentAudio.onwaiting = () => status('音声の準備を待っています…');
  currentAudio.onplaying = () => status('再生中です', true);
  currentAudio.onerror = () => status('音声を再生できませんでした。「返事を再生」でお試しください。');
  try { await currentAudio.play(); status('再生中です', true); currentAudio.onended = () => status('マイクを押すと、お話を聞きます', true); }
  catch { status('「返事を再生」を押すと音声を聞けます'); }
}
async function makeVoice(text) {
  const form = new URLSearchParams({ speaker: '3', text });
  const response = await fetch('https://api.tts.quest/v3/voicevox/synthesis', { method: 'POST', body: form, signal: AbortSignal.timeout(30000) });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.errorMessage || '音声サービスが混み合っています。');
  if (!data.mp3StreamingUrl) throw new Error('音声を再生できませんでした。');
  audioUrl = data.mp3StreamingUrl;
  $('replay').hidden = false;
  status('音声の準備を待っています…');
  await playReply();
}
async function sendMessage(text) {
  text = text.trim(); if (!text || busy) return;
  if (currentAudio) currentAudio.pause();
  audioUrl = ''; $('replay').hidden = true; setBusy(true); $('input').value = ''; addMessage('user', text); status('考えています…');
  const reply = addMessage('bot', '');
  try {
    let answer = simpleReply(text);
    if (!answer) {
      const response = await fetch('https://www.grexlabs.in/api/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'auto:free', messages: [system, ...history.slice(-10), { role: 'user', content: text }], temperature: 0.4, max_tokens: 100 }), signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw new Error(`会話サービスに接続できませんでした (${response.status})`);
      const result = await response.json();
      answer = result.choices?.[0]?.message?.content?.trim();
      if (!answer) throw new Error('返答が生成されませんでした。');
    }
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
