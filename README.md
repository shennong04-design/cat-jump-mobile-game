# 猫咪跳一跳 · 手机网页小游戏

这是一个以你提供的猫咪形象为主角的手机端 H5 小游戏。玩法参考“跳一跳”：按住屏幕蓄力，松手让猫咪跳到下一个平台。

## 主要功能

- 使用你提供的猫咪图片作为游戏角色
- 手机优先：单指长按 / 松手即可游玩
- HTML5 Canvas 实现，无需后端
- 分数、最高分、连击系统
- 完美落点额外加分
- 蓄力条、跳跃轨迹提示、粒子特效
- 可部署为 GitHub Pages 静态网站
- 带 PWA `manifest.json`，适合添加到手机桌面

## 文件结构

```text
.
├── index.html
├── styles.css
├── game.js
├── manifest.json
├── assets/
│   └── cat.png
└── .github/
    └── workflows/
        └── deploy.yml
```

## 本地运行

直接双击 `index.html` 即可体验。  
也可以用本地服务器运行：

```bash
python -m http.server 8000
```

然后打开：

```text
http://localhost:8000
```

## 部署到 GitHub Pages

1. 新建 GitHub 仓库，例如：`cat-jump-mobile-game`
2. 上传本项目所有文件
3. 进入仓库 `Settings → Pages`
4. Source 选择 `GitHub Actions`
5. 等 Actions 运行完成后即可访问网站

如果你的 GitHub 用户名是 `shennong04-design`，仓库名是 `cat-jump-mobile-game`，网址通常是：

```text
https://shennong04-design.github.io/cat-jump-mobile-game/
```

## 后续可扩展

- 增加排行榜
- 增加不同猫咪皮肤
- 增加金币、商店、关卡地图
- 增加背景音乐和音效素材
