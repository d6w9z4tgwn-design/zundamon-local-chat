# ずんだもんとおしゃべり

**[チャットを開く](https://d6w9z4tgwn-design.github.io/zundamon-local-chat/)**

ずんだもんと文章で会話し、返答を音声で聞けるチャットです。会話モデルと音声合成は利用するパソコンで動きます。

## 使い方

1. パソコンに [VOICEVOX](https://voicevox.hiroshiba.jp/) をインストールして起動します。
2. [VOICEVOX の設定画面](http://127.0.0.1:50021/setting) の「Allow Origin」に `https://d6w9z4tgwn-design.github.io` を追加します。ほかの設定がある場合はスペースで区切って追加します。
3. VOICEVOX のエンジンを再起動し、[チャットを開きます](https://d6w9z4tgwn-design.github.io/zundamon-local-chat/)。
4. 「会話の準備をする」を押します。Chrome で端末内のサービスへの接続許可が表示されたら許可します。
5. 初回のモデルのダウンロードと準備が終わったら、メッセージを入力して送信します。

WebGPU 対応のブラウザが必要です。初回は約 1.6 GB のモデルをダウンロードします。動作速度と返答の品質は端末やモデルに左右されます。スマートフォンでは、その端末で動作する VOICEVOX が必要です。

音声には VOICEVOX:ずんだもんを使用しています。会話モデルには WebLLM と Qwen2.5 を使用しています。
