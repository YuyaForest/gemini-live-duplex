# AI Idol KANON — Gemini Live Duplex 1 ライブチャット Web アプリ

**Gemini Live Duplex 1 (`gemini-live-duplex-1`)** の Live Interactions API（`v1beta` / WebRTC）を使い、「AIアイドル カノン」とリアルタイムにフルデュプレックス会話ができるWeb アプリです。ユーザーの声に合わせてカノンの表情が変わり、カノン自身の声に合わせて口が動きます。

ターン制ではなく同一タイムライン上で「聴く・見る・考える・話す」を同時に処理するため、相槌（バックチャネル）や自然な割り込み（バージイン）、バックグラウンドでの Google 検索グラウンディングを途切れずに楽しめます。

## デモ動画

<p align="center">
  <a href="./demo.mp4">
    <img src="./live2d/01_base_character/char_transparent.png" alt="AI Idol KANON デモ動画" width="320" />
  </a>
</p>

[▶ 最新デモを再生（2026年12月26日収録）](./demo.mp4)

## 主な機能

- **フルデュプレックス音声対話（WebRTC）**: ブラウザと Gemini API を WebRTC（RTP + `"events"` DataChannel）で直接接続。エコーキャンセル（AEC）有効・無音フレーム自動送信。
- **音声に応じた表情の自動選択** — [Gemini Decision 2](https://aistudio.google.com/docs/models/gemini-decision-2) が発話ごとに「笑顔・驚き・ウィンク・悲しい・怒り・通常」からカノンの表情を選びます。返答中は口パクと同時に表情が動き、待機中は通常の表情に戻ります。
- **リアルタイム・リップシンク**: カノンの音声出力（WebRTC リモートトラック）を Web Audio `AnalyserNode` で解析し、AIアイドルKANON の口の開きを音量に合わせて連続制御。無音・切断時は閉口。モデル読込中や失敗時は従来のPNGを使用。
- **Rolling Captions（3行ウィンドウ）**: 同時発話・割り込みに対応した 3 行ロール字幕表示（`カノン` / `プロデューサーさん`）。
- **Google 検索グラウンディング（デフォルト有効）**: バックグラウンド推論（`thinking_level: "medium"`）により、会話を止めずに最新情報を検索して応答。
- **女性アイドル向け標準プリビルト音声**: デフォルトで **`Leda`（Youthful / Female）** を採用し、通話開始前に `Zephyr`・`Laomedeia`・`Autonoe`・`Aoede` など他の標準音声へ切替可能。
- **1 FPS ライブカメラ送信（任意）**: 通話中にカメラボタンを押すと、640×360 JPEG を 1 FPS で `"events"` DataChannel 経由（`input.video.append`）で送信。
- **セキュアなエフェメラルトークン認証**: 長期 API キーはバックエンド（FastAPI）のみに保持し、ブラウザにはインタラクション限定の短期 `auth_token` のみを発行。通話終了時に自動失効。
- **シームレス再接続**: サーバーメンテナンス時の `interaction.requires_reconnection` を検知し、同じ `interactionId` へ自動再接続。

## ファイル構成

```text
gemini-duplex/
├── app.py                          # FastAPI バックエンド（セッション作成・トークン発行/失効）
├── templates/
│   └── index.html                  # メイン画面 UI
├── static/
│   ├── app.js                      # WebRTC クライアント・リップシンク・Rolling Captions
│   ├── kanon.js                    # Canvas版KANON本体（生成物）
│   ├── kanon-mic.js                # マイク音声を表情判定用に変換
│   ├── kanon-expression.js         # 発話の検出・表情の切り替え・待機時の復帰
│   ├── style.css                   # スタイルシート
│   └── images/
│       ├── char-mouth-closed.png   # カノン画像（口閉じ）
│       └── char-mouth-open.png     # カノン画像（口開き）
├── live2d/                         # KANON の制作・再生成用ファイル（配信対象外）
│   ├── 01_base_character/
│   │   └── char_transparent.png    # 全身パーツの切り出し元
│   ├── 04_head_rig_prototype/
│   │   ├── head_editor_v2.html     # 頭部の描画処理
│   │   └── head_layers_512/
│   │       └── head_base_512.png   # 頭部のベース画像
│   └── 05_full_rig/
│       ├── build.py                # 原画と頭部リグから parts/ と index.html を生成
│       ├── studio.template         # 全身エディターのひな形
│       ├── body.js                 # 全身リグの描画処理
│       ├── parts/                  # 切り出したパーツ画像（PNG）
│       ├── index.html              # 画像と描画処理を埋め込んだ全身エディター
│       ├── duplex-runtime.js       # Duplex の音声・表情と描画を連動
│       └── export_duplex.py        # index.html と duplex-runtime.js から static/kanon.js を生成
├── demo.mp4                        # デモ動画
├── requirements.txt                # Python 依存パッケージ
├── .env.example                    # 環境変数サンプル
└── README.md
```

## 動作要件

- Python 3.10 以上（動作確認: Python 3.13）
- Google AI Studio の Gemini API キー（`GOOGLE_API_KEY` または `GEMINI_API_KEY`）
- WebRTC・マイク対応のモダンブラウザ（Chrome / Edge 等）

## セットアップ

### 1. 仮想環境の作成と依存パッケージのインストール

```powershell
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
```

### 2. 環境変数の設定

`.env.example` をコピーして `.env` を作成し、Gemini API キーを設定します。

```powershell
Copy-Item .env.example .env
```

`.env` の例:

```env
GOOGLE_API_KEY=your_gemini_api_key_here
```

## 起動と使い方

```powershell
.\.venv\Scripts\python.exe app.py
```

起動後、ブラウザで `http://127.0.0.1:8000` を開きます。

1. 必要に応じて左下のドロップダウンからカノンの声（デフォルト: `Leda`）を選びます。
2. **「ライブ開始」** をクリックし、ブラウザのマイク使用を許可します。
3. 接続されるとカノンから挨拶が始まります。話の途中で相槌を打ったり、割り込んで質問したりできます。
4. 通話中は右側のアイコンから **マイクミュート（ソフトミュート）** と **カメラ映像（1 FPS）** の ON/OFF を切り替えられます。
5. **「通話終了」** でセッションを完了し、エフェメラルトークンを失効させます。

## 環境変数一覧（すべて任意・API キー以外）

| 変数名 | デフォルト値 | 説明 |
|---|---|---|
| `GOOGLE_API_KEY` / `GEMINI_API_KEY` | — | Gemini API キー（いずれか必須） |
| `GEMINI_DUPLEX_MODEL` | `gemini-live-duplex-1` | 使用するモデル |
| `GEMINI_DUPLEX_VOICE` | `Leda` | デフォルト音声（`Leda`, `Zephyr`, `Laomedeia`, `Autonoe`, `Aoede`, `Achernar`, `Erinome`, `Sulafat`, `Fola`） |
| `GEMINI_DUPLEX_LANGUAGE` | `ja-JP` | `speech_config` の言語コード |
| `GEMINI_DUPLEX_THINKING_LEVEL` | `medium` | バックグラウンド推論の深さ（`low` / `medium` / `high`。※ `minimal` は非対応） |
| `GEMINI_DUPLEX_GOOGLE_SEARCH` | `true` | Google 検索グラウンディングの有効/無効 |
| `GEMINI_DUPLEX_TOKEN_TTL_MINUTES` | `30` | エフェメラルトークンの有効期限（分、5〜120） |
| `HOST` / `PORT` | `127.0.0.1` / `8000` | サーバー待受ホスト・ポート |

## 注意事項

- **イヤホン / ヘッドホン推奨**: オープンスピーカー環境ではカノンの音声がマイクに回り込み、意図しない割り込みとして認識される場合があります。
- **常時接続（Always-on）非推奨**: `gemini-live-duplex-1` はマイク・カメラを連続処理するため、利用終了時は必ず **「通話終了」** でセッションを終了してください。
- **参考ドキュメント**: [Full-duplex audio and video with Gemini Live Duplex 1 (Google AI Studio)](https://aistudio.google.com/docs/live-api/duplex)

## KANON の再生成

プロジェクト直下で Python と Pillow を使い、次の順で実行します。[build.py](live2d/05_full_rig/build.py) が生成した全身エディターから、[export_duplex.py](live2d/05_full_rig/export_duplex.py) が描画処理と画像を取り出します。配信画面の [templates/index.html](templates/index.html) は、書き出した [static/kanon.js](static/kanon.js) を読み込みます。

```sh
python live2d/05_full_rig/build.py
python live2d/05_full_rig/export_duplex.py
```

## Gemini Decision 2 の表情選択

「ライブ開始」を押し、マイクの使用を許可して「今日、試験に合格したよ！」などと話しかけてください。少し間を置くと表情の判定が始まります。同じ言葉でも判定結果は変わることがあります。

通話中はユーザーのマイク入力を20ms単位で測り、発話が約360ms途切れたところで直近最大12秒の音声を /api/duplex/expression に送ります。サーバーが音声をWAVに変換し、既存のGeminiキーで gemini-decision-2 の choice を呼びます。アプリは音声ファイルを保存しません。Duplexとは別にAPI利用料とクォータが発生します。

笑顔、驚き、ウィンク、悲しい、怒り、通常の6択です。返答後約1.25秒の無音、ミュート、通話終了、判定エラーで通常に戻ります。ウィンクは約850msです。AudioWorkletにはHTTPSまたはlocalhostが必要です。
