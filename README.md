# Alan Chen · Study

A personal site built as a 3D study (Vite + React + Three.js / @react-three/fiber + drei + GSAP).

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm build      # static site in dist/
```

## 日常维护只改这几处

| 想改什么 | 改哪里 |
| --- | --- |
| 显示器壁纸和 About 里的头像 | 用自己的照片替换 `public/avatar.jpg`（任意尺寸，自动裁切，脸放在画面上三分之一最好） |
| 简历 | 替换 `public/cv/Yanyou_Alan_Chen_CV_2026.pdf`；文件名变了就改 `src/content/profile.js` 里的 `cv` 和 `cvFileName` |
| About 文字、邮箱、LinkedIn | `src/content/profile.js` 的 `profile` 和 `about` |
| 桌游区文字和经历列表 | `src/content/profile.js` 的 `games` |
| 书柜三层的文章 | `src/content/writings.js` |

### 往书柜里加文章

在 `src/content/writings.js` 对应的 `items` 里加一条，书柜那一层会自动多出一本封面朝外的册子。

- 期刊论文：加到 `journal`（现在为空，网页显示 "Working papers in progress."）。
- 评论文章：加到 `op-eds`。上线后把链接填进 `url`，网页会出现 "Read at …" 按钮；`url` 为空时显示 "Link to follow"。现在三篇的 `url` 都是空的，因为网上还检索不到原文链接。
- 写作样本：把 `.docx` 放进 `public/papers/`，在 `samples` 里加一条并写上 `docx: '/papers/文件名.docx'`。网页会直接把 Word 排成阅读版。正文从标题段之后开始，标题之前的姓名、日期、字数行会自动去掉。脚注按出现顺序重新编号。

`cover` 控制 3D 册子的颜色：`paper` 是封面底色，`ink` 是文字色，`accent` 是装饰线。

### 网址

每个视图都有自己的地址，可以直接发给别人：

- `/#/cv` 简历
- `/#/writing/op-eds`、`/#/writing/samples`、`/#/writing/journal`
- `/#/read/taxi-driver` 直接打开那篇文章
- `/#/about`、`/#/games`

## 结构

```
src/
  content/      profile.js, writings.js     ← 内容
  scene/        3D 房间（Room, Desk, Bookcase, CVPapers, GameTable, Steam, CameraRig）
  ui/           浮层（CVViewer, Archive, Reader, About, Games, Chrome）
  styles.css
public/
  avatar.jpg, cv/, papers/, images/
```

房间尺寸、配色和镜头推近的位置在 `src/scene/layout.js`。

World Order box art © Hegemonic Project Games, from the publisher's website.
