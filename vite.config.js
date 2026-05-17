import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Actions などから `GITHUB_PAGES_BASE=/リポジトリ名/` を渡すとサブパス配下で動作します。
const base = process.env.GITHUB_PAGES_BASE || '/'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base,
})
