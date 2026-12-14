# 上传到 GitHub

仓库名建议使用 `metalwork-quiz`。根目录的 [README](../README.md) 展示升级版，[原版说明](../legacy/README.md) 与[题库说明](../data/README.md)各自包含概念图。

## 准备

1. 解压源码，进入包含 `README.md`、`index.html`、`src/` 和 `legacy/` 的目录。
2. 在 GitHub 上创建同名空仓库，先不生成默认 README、许可证或忽略文件。题库公开分发权限未确认时，建议选择私有仓库。
3. 运行 `node scripts/check.mjs`。确认检查通过后再提交。

## 第一次上传

如果使用 ZIP 解压的副本，先运行 `git init -b main`。已经初始化的本地仓库可跳过这一步。

```sh
git status --short
git add .gitattributes .gitignore README.md CHANGELOG.md CONTRIBUTING.md index.html data docs legacy scripts src
git diff --cached --stat
git commit -m "整理金工实习题库、三种学习模式及原版文档"
```

将下方地址中的 `YOUR_NAME` 替换为你实际使用的账号或组织名。若仓库名不同，也要替换 `metalwork-quiz`。

```sh
git remote add origin https://github.com/YOUR_NAME/metalwork-quiz.git
git push -u origin main
```

如果已有远程地址，先用 `git remote -v` 核对，避免重复添加。已有提交历史的远程仓库应先克隆，再复制项目并检查差异。

## 上传后的核对

- 浏览仓库首页、`legacy/`、`data/`，确认三份 README 中的相对链接和概念图正常显示。
- 下载仓库 ZIP 并完整解压，分别打开 `index.html` 和 `legacy/index.html`。
- 如果需要发送独立 HTML，按[维护说明](../CONTRIBUTING.md)生成两份离线文件，再选择需要分发的版本。

上传源码和公开部署网页是两个独立步骤。仓库未预设远程地址或自动发布任务。
