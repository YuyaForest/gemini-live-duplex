# AI Idol KANON — Gemini Live Duplex 1 ライブチャット Web アプリ

**Gemini Live Duplex 1 (`gemini-live-duplex-1`)** の Live Interactions API（`v1beta` / WebRTC）を使い、「AIアイドル カノン」とリアルタイムにフルデュプレックス会話ができるリップシンク対応 Web アプリです。

ターン制ではなく同一タイムライン上で「聴く・見る・考える・話す」を同時に処理するため、相槌（バックチャネル）や自然な割り込み（バージイン）、バックグラウンドでの Google 検索グラウンディングを途切れずに楽しめます。

## デモ動画

<p align="center">
  <a href="./demo.mp4">
    <img src="./static/images/char-mouth-open.png" alt="AI Idol KANON デモ動画" width="320" />
  </a>
</p>



https://github.com/user-attachments/assets/be4a9fba-c71c-40a0-ab02-c5e12a22aabe



## 主な機能

- **フルデュプレックス音声対話（WebRTC）**: ブラウザと Gemini API を WebRTC（RTP + `"events"` DataChannel）で直接接続。エコーキャンセル（AEC）有効・無音フレーム自動送信。
- **リアルタイム・リップシンク**: カノンの音声出力（WebRTC リモートトラック）を Web Audio `AnalyserNode` で解析し、音量レベルに連動して `char-mouth-open.png` / `char-mouth-closed.png` をリアルタイムに切り替え。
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
│   ├── style.css                   # スタイルシート
│   └── images/
│       ├── char-mouth-closed.png   # カノン画像（口閉じ）
│       └── char-mouth-open.png     # カノン画像（口開き）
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
