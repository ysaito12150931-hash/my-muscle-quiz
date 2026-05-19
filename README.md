# 筋肉毎日4択

筋肉の起始・停止・支配神経を4択クイズで学ぶ Web アプリです。PWA 対応のため、一度読み込めばオフラインでも利用できます。

## 機能

- 通常クイズ（ジャンル・筋肉を選択）
- 毎日5筋トレ（指定時刻・ブラウザ通知）
- 復習コース（誤答が多い筋肉を優先出題）
- 回答者ごとの成績記録・管理者モード

## 開発

```bash
npm install
npm run dev
```

## ビルド

```bash
npm run build
npm run preview
```

## GitHub Pages 公開

1. リポジトリの **Settings → Pages**
2. **Build and deployment → Source** を **Deploy from a branch** にする
3. **Branch** を **`gh-pages`** / **`/ (root)`** にする（`main` ではない）
4. `main` に push すると Actions が `npm run build` した `dist` を `gh-pages` ブランチへ反映する

公開 URL: `https://<ユーザー名>.github.io/my-muscle-quiz/`

## ライセンス

Private
