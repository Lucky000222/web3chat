# Cloudflare Pages + D1 (Next.js 15)

本项目已切换为 **Cloudflare Pages** 路线（不是 Workers/OpenNext 路线）。

## 当前技术约束

- Pages 方案依赖 `@cloudflare/next-on-pages`
- 为兼容该方案，Next.js 已固定为 `15.5.2`
- API Route 使用 `edge` runtime（Pages 要求）

## D1 绑定要求

在 Cloudflare Pages 项目里配置 D1 绑定：

- Binding name: `DB`
- Database: 选择你创建的 `web3chat`

路径：Pages 项目 -> Settings -> Functions -> D1 bindings

## 构建与部署（Cloudflare Pages 面板）

- Build command: `npm run pages:build`
- Build output directory: `.vercel/output/static`

## 项目脚本

- `npm run build`：Next 构建
- `npm run pages:build`：生成 Pages 所需输出（next-on-pages）
- `npm run pages:dev`：本地预览 Pages 输出

## 迁移 SQL

建表 SQL 在：`migrations/0001_init_messages.sql`

你可以用 wrangler 执行：

```bash
npx wrangler d1 migrations apply web3chat --remote
```

## 常见 500 原因

1. Pages 没有配置 D1 绑定 `DB`
2. 绑定了错误数据库
3. 没先执行 migration，`messages` 表不存在
