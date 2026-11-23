# 品信智慧 · 数字人展厅（React 版）

由原 Vue 展厅入口（`apps/client/exhibition.html`）1:1 迁移的独立 React + TypeScript + Vite 项目，保持所有 DOM 结构、样式、交互、动效、软键盘与媒体资源完全一致，不影响现有 Vue 用户端。

## 启动与构建

```powershell
cd apps/exhibition-react
npm install
npm run dev      # 默认 http://127.0.0.1:5174/（如需 5173 可执行 npx vite --port 5173）
npm run build    # TypeScript 检查 + Vite 生产打包，产物位于 dist/
```
