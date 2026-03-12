# Cloud Console Vue

这是云端控制面板的 Vue 迁移工作区，目标不是重做一套新后台，而是把当前静态控制面板逐步迁到 `Vue 3 + Vite + Vue Router + Pinia + Tailwind`，同时继续保留现有桌面端 UI 语言。

## 命令

在仓库根目录执行：

```bash
npm run cloud:ui:dev
npm run cloud:ui:build
```

也可以直接在工作区目录执行：

```bash
npm run dev
npm run build
```

## 路径与输出

- 开发地址：`http://127.0.0.1:5174/`
- 开发代理：`http://127.0.0.1:9080`
- 生产输出：`../cloud-public`
- 控制台访问地址：`http://127.0.0.1:9080/`

当前项目已经统一使用根路径 `/`。开发阶段直接访问 Vite 根地址，构建后通过云控制台服务根地址访问。

## 旧版视觉复用

- `src/style.css` 会直接导入 `../../cloud-public/styles.css`
- 新的 Vue 页面优先复用旧版 `.tj-*` 设计 token、布局类和组件语义
- 这可以保证新框架先“像旧控制台”，再逐页替换业务代码

## 迁移顺序

1. Shell、导航、页头、Hero、卡片系统
2. Overview 与 Message Center
3. Agents 与 Groups
4. Settings 与真实保存逻辑
5. 完成能力对齐后再考虑替换旧静态前端

## 开发代理

如需直接代理旧控制台 API，可在 `cloud-console-vue/.env` 中设置：

```bash
VITE_PROXY_TARGET=http://127.0.0.1:9080
```
