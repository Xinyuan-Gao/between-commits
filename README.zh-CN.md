# 提交之间 Between Commits

<img src="public/app-icon.png" width="112" alt="提交之间 Between Commits 分支与叶片图标" />

只读的本地 Git 仓库查看器。基于 [Oil Git](https://github.com/oil-oil/oil-git) 的独立修改版，并非原项目官方发行版；来源与修改说明见 [FORK-NOTICE.md](FORK-NOTICE.md)，原 MIT 许可证和作者署名完整保留。

- 全仓库分支全景：逐一查看本地分支、已有远程跟踪、HEAD 和工作树，支持共线、同指、真实分叉与合并。
- 完整文件树和只读原文预览：未修改文件和干净仓库也能浏览，保留暂存、更改、冲突和差异查看。
- 原有完整提交图、路径历史、中文/英文和深色/浅色/绿色主题。

Between Commits 不执行 Git 写操作，不切换分支、不下载 LFS 内容。仅从选中的仓库读取真实数据。

## 本地构建

```sh
npm ci
npm test
cargo test --manifest-path src-tauri/Cargo.toml --tests
npm run tauri -- build --config src-tauri/tauri.between-commits.conf.json --bundles app
```

macOS 应用为 `Between Commits.app`，标识为 `local.betweencommits.desktop`，与原应用及其配置隔离。默认不自动重开最近项目。

安装包内提供 `Contents/Resources/bin/between-commits`：

```sh
between-commits open <项目路径> --view history
between-commits inspect <项目路径> --json
between-commits skill --path
```

本修改版源码仓库：[Xinyuan-Gao/between-commits](https://github.com/Xinyuan-Gao/between-commits)，尚未发布二进制安装包。本仓库 `site/` 为上游保留的静态网站，不由 Between Commits 应用加载，也不是本修改版的官网。
