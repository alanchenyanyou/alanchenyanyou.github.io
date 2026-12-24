# Yanyou (Alan) Chen — Personal Academic Website

极简出版物风格的个人学术主页（Vite + React 静态站点，内置 `.docx` 脚注阅读器）。
原 3D 互动书房版本已完整保留在 Git 分支 `archive/3d-study`。

## 本地运行与构建

```bash
pnpm install
pnpm dev      # http://localhost:5173
pnpm build    # 输出静态文件至 dist/
pnpm preview  # 本地预览构建产物
```

## 日常维护只需改这几处

| 想改什么 | 改哪里 |
| --- | --- |
| 个人简介、教育、研究项目、经历、Beyond Research | `src/content/profile.js` |
| 政策评论（含外链）与写作样本 | `src/content/writings.js` |
| 头像 | 替换 `public/avatar.jpg` |
| 简历 PDF | 替换 `public/cv/Yanyou_Alan_Chen_CV.pdf` |
| 写作样本 Word 文件 | 放入 `public/papers/` 并在 `src/content/writings.js` 注册 |

## 免费部署（GitHub Pages 已预置工作流）

本仓库已配置 `base: './'` 与 `.github/workflows/deploy.yml`：
1. 在 GitHub 新建公开仓库（推荐命名为 `<你的GitHub用户名>.github.io`，可直接获得根域名网址）。
2. 将本地代码推送到 `main` 分支。
3. 在仓库 `Settings → Pages → Build and deployment → Source` 选择 **GitHub Actions**，之后每次 `git push` 即自动构建上线。
