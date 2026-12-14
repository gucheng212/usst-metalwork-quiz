**[▶ 点击在线刷题 · 无需下载或登录](https://gucheng212.github.io/usst-metalwork-quiz/)**

# 金工实习 B · 刷题与模考

**14 个章节，964 道题，214 道重点题。** 可以按章节刷题、对照解析背题，也可以随机抽一套 65 题的模拟卷。支持在线使用和下载后离线练习。进度保存在当前浏览器，在线版与本地文件的记录各自独立。

[下载项目 ZIP](https://github.com/gucheng212/usst-metalwork-quiz/archive/refs/heads/main.zip) · [查看全部截图](docs/screenshots/) · [题库与合并记录](data/README.md) · [原版说明](legacy/README.md)

![刷题首页，已选择车削章节，从 57 道重点题里随机抽取 20 道，右侧可切换章节](docs/screenshots/start.png)

## 开始使用

- **在线练习**　打开[刷题网页](https://gucheng212.github.io/usst-metalwork-quiz/)，选择章节和题量，点击「开始刷题」。想先看答案可以切换到「背题模式」，需要练习整卷时选择「模拟考试」。
- **离线练习**　下载并完整解压仓库，保留 `src/` 和 `data/` 文件夹，用 Edge 或 Chrome 打开根目录的 `index.html`。

如果只想携带一个文件，按[单文件打包说明](CONTRIBUTING.md)生成独立 HTML。打包后可以直接复制该文件。

## 手机端练习

先用背题模式看懂解析，再切到刷题模式试一遍。遇到想回头看的题，点星标就能收藏。下图是浏览器在手机屏幕尺寸下的实际界面，点击图片可查看大图。

| 背题 · 对照解析 | 刷题 · 即时判分 | 特殊题 · 逐空选择 |
| :---: | :---: | :---: |
| [![背题模式，高亮多选题的三个正确选项并展示解析](docs/screenshots/learn.png)](docs/screenshots/learn.png) | [![刷题模式，答对一道车削重点题并加入收藏](docs/screenshots/practice.png)](docs/screenshots/practice.png) | [![S341 顺序填空，前两空选择了同一项，第三空等待作答](docs/screenshots/blanks.png)](docs/screenshots/blanks.png) |

## 模拟考试

![模考进行到第 31 题，已答 24 道，右侧答题卡标出已答、未答和当前题号](docs/screenshots/exam.png)

点击答题卡上的题号可以跳题或改答。蓝色表示已答，白色表示未答，橙色边框标出当前题目。

| 题型 | 每卷题量 | 判定方式 |
| --- | ---: | --- |
| 单选题 | 30 | 选中唯一正确项 |
| 多选题 | 5 | 全部选对才算正确，漏选、错选均不计对 |
| 判断题 | 30 | 正确或错误二选一 |

每卷 **65 题**，按题型随机抽取，卷内不重复题干。考试不限时，交卷后才显示答案。正确率按答对题数除以 65 计算，例如答对 52 题即为 80%。未答题可以在交卷后回顾。

## 复习和续练

- **刷题**　单选和判断选完即判。多选可反复调整，点击「提交答案」或按 Enter 确认。
- **特殊题 S341**　在题型中选择「特殊」，或在「看题库」搜索 S341。依次为钢件、铸件、硬质合金选择砂轮，允许重复选择，三空填完后提交。
- **背题**　正确选项和解析直接显示。阅读不会改变错题本。
- **收藏夹**　点击题目旁的星标，再从首页进入收藏夹，可以对收藏题刷题或背题。
- **错题本**　答错的题自动收录，再次答对后移出。模考仅在交卷后更新，未作答的题不会自动加入。
- **保存退出**　三种模式各保留最近一组未完成进度。回到对应模式点击「继续」。开始新一组时会提示是否替换同模式的旧进度。

请尽量使用同一浏览器和同一网址或文件路径。浏览器限制本地存储、清除站点数据、切换设备或移动文件，都可能影响续练。仓库不包含个人答题记录。

<details>
<summary>查看错题回顾截图 · 这一组 10 道题，只重练答错的 1 道</summary>

展开错题可以对照自己的选择、正确答案和解析。点击「只刷本次错题」即可重练。

<a href="docs/screenshots/review.png"><img src="docs/screenshots/review.png" width="390" alt="练习结束后答对 9 道题，展开第 5 题核对答案，下次可单独重练这道错题"></a>

</details>

<details>
<summary>查看刷题、背题和模考流程图</summary>

![刷题、背题和模拟考试的选题、作答与复习流程](docs/maps/modes.svg)

</details>

## 题库分布

![14 个章节按四个复习主题分组，包括车削、数控、磨削等章节及各章题量](docs/maps/chapters.svg)

题库含 350 道单选、212 道多选、401 道判断和 1 道特殊题。模拟考试只抽取前三类题。详见[题库说明](data/README.md)。

## 项目结构

| 路径 | 用途 |
| --- | --- |
| [index.html](index.html) · [共用判题脚本](src/questions-ui.js) · [src/app.js](src/app.js) · [src/style.css](src/style.css) | 升级版入口、交互与样式 |
| [legacy/](legacy/) | 原版入口、脚本、样式和独立说明 |
| [data/questions.js](data/questions.js) | 两版共用的题库，每道题占一行 |
| [docs/screenshots/](docs/screenshots/) | 桌面与手机尺寸的实际操作截图，使用独立的示例进度 |
| [docs/maps/](docs/maps/) | 升级版、原版和章节概念图 |
| [scripts/](scripts/) | 题库检查、概念图生成和单文件打包 |

[上传 GitHub](docs/publish.md) · [维护与测试](CONTRIBUTING.md) · [版本记录](CHANGELOG.md)

公开仓库前请先确认题库和解析的公开分发权限。本项目未指定开源许可证。
