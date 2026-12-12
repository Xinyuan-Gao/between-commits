# Between Commits / 提交之间

<img src="public/app-icon.png" width="112" alt="Between Commits branch-and-leaf icon" />

An independent, read-only desktop Git viewer derived from [Oil Git](https://github.com/oil-oil/oil-git). This is a modified fork, not an official upstream release. See [FORK-NOTICE.md](FORK-NOTICE.md); the original MIT license and attribution are retained.

[简体中文](README.zh-CN.md) · [Source repository](https://github.com/Xinyuan-Gao/between-commits)

- Repository-wide branch panorama with separate local and remote tracking identities, shared tips, real ancestry and worktree indicators.
- Full project tree and read-only raw previews, including unchanged files and clean repositories; staged changes, working changes, conflicts and diffs remain available.
- Full commit graph, path history, English/Chinese and Dark/Light/Green themes.

No Git write operations, checkout or LFS downloads. The app reads real data from the selected local repository.

## Build locally

```sh
npm ci
npm test
cargo test --manifest-path src-tauri/Cargo.toml --tests
npm run tauri -- build --config src-tauri/tauri.between-commits.conf.json --bundles app
```

The macOS package is `Between Commits.app`, with identifier `local.betweencommits.desktop` and isolated settings. Recent projects are not reopened automatically. Its bundled launcher is `Contents/Resources/bin/between-commits` and supports `open`, read-only JSON `inspect`, and `skill --path`.

Source code is maintained in [Xinyuan-Gao/between-commits](https://github.com/Xinyuan-Gao/between-commits). No binary release has been published. The retained `site/` belongs to the upstream project and is neither loaded by the application nor this fork's website.
