# 开放 PR 处理台账

## 2026-12-23 原应用复验请求

- #391 已回帖提供 npm 2.3.2 与 2.3.3 的桌面 WebKit 背景对照及较大位图的默认重绘边界。请作者用 2.3.3 在原 Windows Firefox 应用复测，确认导出是否完成、背景是否出现，并补页面、资源响应和导出参数。收到结果后再决定是否关闭。[回帖](https://github.com/bubkoo/html-to-image/issues/391#issuecomment-7981933250)
- #542 已回帖提供 2.3.3 的 SVG 体积和像素对照。请作者在原 Chrome 138 应用用 2.3.3 复测 JPEG 画面与停顿，补 Chrome DevTools Performance 记录。收到结果后再决定是否关闭。[回帖](https://github.com/bubkoo/html-to-image/issues/542#issuecomment-7981934412)
- #687 已回帖提供 2.3.3 的 SVG 路径样式对照。请作者在 Pixel 6 和 iPhone 11 的同一分享图场景，对照默认配置与按路径选择样式，保持 `pixelRatio: 4` 和 `skipFonts: true`，核对画面及导出中位耗时。[回帖](https://github.com/bubkoo/html-to-image/issues/687#issuecomment-7982312538)
- #519 已回帖提供 Markmap 标签淡入的对照。请作者补原 SVG、主题样式，以及导出相对于布局和标签动画的时机。[回帖](https://github.com/bubkoo/html-to-image/issues/519#issuecomment-7982311907)
- #294 已回帖提供 CSS 背景与 HTML 图片的请求对照。请作者补可用图片地址、导出时失败的请求记录及实际 CSS 和 `toBlob()` 参数。[回帖](https://github.com/bubkoo/html-to-image/issues/294#issuecomment-7982311439)
- #311 已回帖提供零尺寸容器的对照。请作者在原 Obsidian 应用用 2.3.3，把图表容器挂载到可排版的节点下再导出，确认容器尺寸、PNG 和字体诊断。[回帖](https://github.com/bubkoo/html-to-image/issues/311#issuecomment-7983628368)
- #348 已回帖提供 PNG 生成和下载字节的对照。请作者在原 Safari 场景用 2.3.3，等待图片 `decode()` 后再生成并下载，补原图与导出的 PNG。[回帖](https://github.com/bubkoo/html-to-image/issues/348#issuecomment-7983628876)
- #556 已回帖提供叠图与字体请求的对照。请作者在原 iPhone 用 2.3.3，补两层图片的 `currentSrc`、解码状态、实际响应及分享前的 PNG。[回帖](https://github.com/bubkoo/html-to-image/issues/556#issuecomment-7983629380)
- #463 已回帖请作者用 2.3.3 按原宽高比导出，补 PDFTron 场景的源尺寸、输出尺寸、嵌套样式和提交更新的时机。[回帖](https://github.com/bubkoo/html-to-image/issues/463#issuecomment-7986835001)
- #569 已回帖请作者用 2.3.3 复验原 Hydrogen 页面，补 Safari 版本、Canvas 类型和缓冲设置，以及导出时的源 Canvas 读回。[回帖](https://github.com/bubkoo/html-to-image/issues/569#issuecomment-7986836532)
- #339 已回帖请作者用 2.3.3 复测，补 `CardGradient` 样式、导出时引用的节点尺寸和打不开的 PNG。[回帖](https://github.com/bubkoo/html-to-image/issues/339#issuecomment-7986834376)

#687 作者已补两台设备的复测。2.2.5 与 2.0.0 在两台设备上的输出逐像素一致。Pixel 6 原应用的 2.2.5 中位耗时为 957 ms，使用 MIME 修补的 1.11.13 为 370 ms。iPhone 11 静态副本分别为 634 ms 与 209 ms。Pixel 的独立阶段采样显示，2.2.5 的克隆为 680 ms，序列化已从 441 ms 降到 76 ms。作者扩大样式合组的实验进一步缩小了 SVG，耗时变化有限。剩余优化优先验证克隆阶段。[作者复测](https://github.com/bubkoo/html-to-image/issues/687#issuecomment-7953886250)

### 并行复验

- #687 用 npm 2.2.5 与 2.3.3 对照原帖 400 路径和重建的 4 个 SVG、334 路径、262 渐变引用用例。三引擎共 144 张计时输出，同一引擎和用例内逐像素一致，克隆耗时接近。2.3.3 用 `stylePropertiesForNode` 在这两组已知路径上只复制 `fill`、`stroke`、`stroke-width` 时，96 张计时输出仍逐像素一致。多 SVG 克隆中位数在 Chromium、Firefox、WebKit 分别为 69.7→17、57.5→27.5、49→15 ms。原应用仍需用实际 SVG 和 CSS 确认可选属性，再补真机对照。[作者输入](https://github.com/bubkoo/html-to-image/issues/687#issuecomment-7953886250) · [正式包测量](evidence/open-pr-current-audit.json)
- #519 用实际 npm Markmap 0.18.10 和 D3 7.9.0 复跑。2.3.3 在默认 500 ms 标签淡入刚开始时，三引擎导出的完全不透明字色像素均为 0。等标签的计算样式 `opacity` 达到 1 后，分别恢复 563、560、333 个。单独等待 Markmap 的 `fit()` 在复验中仍早于标签动画结束。浅色和深色的稳定状态共 12 张图、60 个标签区，均有预期字色。原应用仍需补 SVG、主题样式、导出调用及捕获时的标签 `opacity`。[正式包测量](evidence/issue-519-markmap-official.json)
- #294 用 2.3.3 正式 ESM／UMD 在三引擎完成 84 次捕获，60 张 PNG 与页面逐通道一致。受控服务在 `cacheBust` 改写查询后返回 403，跨域缺少允许头则以 200 返回图片但导出请求无法读取。这两类失败各有 6 次省略 CSS 背景、6 次拒绝 HTML 图片导出。关闭 `cacheBust` 并设 `fetchRequestInit: { cache: 'no-cache' }` 保留查询和画面。原 iStock 地址仍返回 400，待原响应、CSS、导出选项和失败请求记录。[复验矩阵](evidence/issue-294-background-blob.json)

回读仍有 69 个开放 Issue、4 个开放 PR 和 6 项专项验收待办。#536、#374、#555、#524、#571 继续等待原作者资料。


## 2026-12-23 Base64、连接器与文字裁切复验

- #414 用正式 2.3.3 在三引擎得到 18 张 PNG，Base64 与同源图片地址的 9 对输出逐像素一致。80×56 源布局在 `pixelRatio: 5` 输出 400×280。6 组窄幅长边对照从请求的 17,000×40 缩到 16,384×38，保留图像并报告 `canvas-auto-scaled`。原手机场景仍需设备与浏览器版本、解码的源图、布局和失败 PNG。[证据](evidence/issue-414-base64-high-dpr.json)
- #565 原帖问题 PNG 的黑楔为不透明纯黑。真实 JointJS 4.2.1 的开放折线移除填充声明时，原生画面及导出都会出现黑楔。Chromium 的 CSS-only `fill: none` 对照中，1.11.13 的冻结 SVG 丢失填充样式，导出含 2,377 个黑像素，与原生相差 7,623 个通道。2.3.3 保留该样式，两项归零。原图仍需连接器路径、属性和实际 CSS 才能确认为同一原因。[证据](evidence/issue-565-jointjs.json)
- #378 复用原 BaORKBy 段落，在祖先 `scale(.9)` 时用 `capture(document.documentElement)` 保留原布局，再用区域导出裁切。Firefox DPR 1.5、2 和 Chromium DPR 2 均与原生逐像素一致。WebKit DPR 2 仍差 11,696 个字形像素。五组区域 PNG 都与整视口导出后手工裁切逐字节一致，且均需要整视口栅格。继续调整默认行为前，需隔离 WebKit 的文字取样并验收其他变换。[证据](evidence/issue-378-ancestor-scale.json)

上一份台账 `3eb8b1e` 的远端源码测试再次报 Firefox 根外边距 iframe 回收断言，原生对照已回收，捕获组未回收。[CI](https://github.com/bubkoo/html-to-image/actions/runs/51276163070/job/158392436225)

当前有 69 个开放 Issue、4 个开放 PR 和 6 项专项验收待办。


## 2026-12-23 画布与嵌套布局复验

- #463 复跑原帖的 `canvasWidth: this.canvas.height`。320×160 的页面按该参数导出为 160×160。18 组中，12 组原尺寸输出与页面逐通道一致，已提交的深层样式和新增节点均被保留。非等比的正方形对照中，Firefox 默认等比居中，单独给外层 SVG 设置 `preserveAspectRatio="none"` 后，与拉伸参考的 70,328 个通道差异归零。三引擎的 160×80 等比控制均归零。正式 1.8.0 包缺可执行代码，旧版实验使用 `v1.8.0` 标签源码重建。原 PDFTron 场景仍需实际尺寸、样式与更新时序。[证据](evidence/issue-463-nested-layout.json)
- #569 用 2.3.3 在三引擎复跑 42 张 PNG。6 次默认 WebGL 缓冲在合成后读回全透明，页面截图仍有内容。导出与捕获时的源读回逐通道一致。保留绘图缓冲和同任务内重绘后捕获，各 6 次与页面逐通道一致。稳定绘制的嵌套 2D Canvas 也通过 6 次对照。WebKit 曾发生一次 1×1 黑图读回，另做八次冷启动无复现。原 Hydrogen 页面仍需 Canvas 类型、参数、Safari 版本和导出时源读回。[证据](evidence/issue-569-canvas-readback.json)
- #339 用 React 18.2、styled-components 5.3.6 和两版导出包完成 30 组复验。24 组有布局的用例均下载有效 PNG，18 组 styled-components 输出与各自普通 DOM 对照逐像素一致。隐藏祖先令引用的内层 DOM 尺寸为 0×0，1.10.8 下载 0 字节文件，2.3.3 报告零尺寸。显示同一节点后，两个版本的六组均恢复导出。原帖仍需实际 `CardGradient` 样式、调用时尺寸和失败文件。[证据](evidence/issue-339-styled-components.json)

仅更新台账的 `c4431f4` 在远端源码测试中触发了两条 Firefox iframe 回收断言，原生对照已回收，持有快照的对照未回收。继续跟踪同次失败进程里的原生持有链。[CI](https://github.com/bubkoo/html-to-image/actions/runs/51267755882/job/158364907363)

当前有 69 个开放 Issue、4 个开放 PR 和 6 项专项验收待办。


## 2026-12-23 下载与布局就绪复验

- #311 按原帖固定提交的 Functionplot 绘图和导出代码，用 1.10.6 和 2.3.3 在三引擎完成 72 组。未挂载的容器尺寸为 0×0，内部已有 550×350 的 SVG。1.10.6 的 12 组均返回 `data:,`，包括字体请求成功的组。2.3.3 的 12 组明确报告零尺寸。捕获前挂载同一节点后，48 组均有非空 PNG，HTTP 404 和 `app:` 字体失败也可导出。原 Obsidian／Electron 环境仍需复核捕获时的尺寸和字体协议。[原导出代码](https://github.com/leonhma/obsidian-functionplot/blob/f013d84cf43015031f736ac49200610cff7d7243/src/utils.ts#L34-L41) · [证据](evidence/issue-311-functionplot.json)
- #348 用公开的 `toPng()` 和链接下载调用，在三引擎对 1.11.2、2.3.3 完成 30 次实际点击下载。下载文件与当次导出的 PNG 逐字节一致，24 张与页面稳定后逐通道一致。其余 6 次在图片仍为 0×0 时捕获，栅格 SVG 已嵌入图片数据，布局仍为零，PNG 生成时已经缺图。等 `decode()` 完成或提前给足宽高后，对照归零。原 Safari 场景仍需图片、点击时布局和实际 SVG 或 PNG。[证据](evidence/issue-348-image-download.json)
- #556 用 2.3.3、Arial 与正式 TikTok Sans 对照，得到 108 张可解码的 PNG。24 组在原页面请求仍挂起但地址已赋值时，导出另行获取了可读图像，两层像素与就绪基准一致。24 组有地址尚未赋值，其中两层都未赋值的 8 组只剩用户名。赋值并解码后的 48 次复验均与基准一致。4 组只让导出字体请求返回 404 的对照均保留了两层图片和文字。原 iPhone 仍需记录两层 `currentSrc`、解码状态、资源响应和下载前的 PNG。[证据](evidence/issue-556-font-image-readiness.json)

核对仍有 69 个开放 Issue、4 个开放 PR 和 6 项专项验收待办。


## 2026-12-23 V2.3.3 发布与正式包验收

`3fa1d6d` 的远端 CI 首轮通过 3,797 项覆盖、3,676 项源码和 1,330 项打包回归。CodeQL、Coveralls 与 Codecov 通过。npm `latest` 已更新为 **2.3.3**，发布流水线确认正式包与待发布归档逐字节一致，GitHub 标签指向同一提交。[CI 首轮](https://github.com/bubkoo/html-to-image/actions/runs/51238938657/attempts/1) · [CodeQL](https://github.com/bubkoo/html-to-image/actions/runs/51238938608) · [自动发布](https://github.com/bubkoo/html-to-image/actions/runs/51241953985) · [v2.3.3](https://github.com/bubkoo/html-to-image/releases/tag/v2.3.3)

#391 用正式 2.3.2 和 2.3.3 的 ESM／UMD 在三引擎复跑 232 次。隔离复跑的 104 对 PNG 中，12 对在桌面 WebKit 恢复背景，其余 92 对像素一致。原组合夹具的两种构建均由 478,030 个色通道差异归零。HTTP 404、超时及取消各 6 组均通过。完成导出的位图对照保持相同的资源请求次数。[正式包验收](evidence/issue-391-webkit-css-bitmap-background.json)

默认重绘次数在 1930×610 和 3072×1536 的两张合成 PNG 上仍可能漏绘。1930×610 的 JPEG 在隔离复跑中归零，并行复跑时 UMD 仍有 480,716 个色通道差异。这三组在显式设置 `stabilizationAttempts: 10` 后，两种构建均逐通道一致。恢复这部分工作需找到可观测的嵌套位图解码就绪信号，或在保持原生像素的前提下验证其他绘制路径。#391 原 Windows Firefox 111.0.1 报告仍待页面、资源响应与导出调用。[默认重绘边界](evidence/issue-391-webkit-css-bitmap-background.json)

#542 用两个正式包在 Chromium、Firefox、WebKit 和 Chrome for Testing 138.0.7204.94 完成 ESM／UMD 共 8 对复验。Chrome 138 的 480 个伪元素用例中，SVG 从 10.71 MB 降至 3.10 MB，减少 71%。探针声明从 173,160 条降到 1,080 条，生成的伪元素规则从 480 条降到 2 条。各组像素与 JPEG 字节一致。原 Chrome 138.0.7204.93 应用的停顿仍待实际 DOM、主题样式和性能记录。[正式包验收](evidence/issue-542-pseudo-style-sharing.json)

当前有 69 个开放 Issue、4 个开放 PR 和 6 项专项验收待办。#536 等原 Angular 应用复测，#374 等导出循环和失败请求记录，#555 等报错 SVG 与对应 DOM/CSS。[开放 Issue](https://github.com/bubkoo/html-to-image/issues?q=is%3Aissue%20is%3Aopen) · [开放 PR](https://github.com/bubkoo/html-to-image/pulls?q=is%3Apr+is%3Aopen) · [验收台账](evidence/open-pr-current-audit.json)

## 2026-12-23 桌面 Safari 背景与伪元素样式

#391 的桌面 WebKit 复验中，外层 SVG 已解码，第一次绘制才触发内嵌 CSS 位图的解码。默认对超过 500 KiB 解码大小的静态 JPEG 背景绘制两次，PNG 背景绘制三次。每次使用同一份冻结快照，显式 `stabilizationAttempts` 优先。2.3.2 与本地候选共复跑 232 次，104 对 PNG 中 14 对恢复漏绘背景，其余 90 对像素一致。原组合用例的两种构建均由 478,030 个色通道差异归零。6 组 HTTP 404、6 组超时及 6 组取消均符合原有行为。原 Windows Firefox 111 的页面和资源响应仍待取得。[复验](evidence/issue-391-webkit-css-bitmap-background.json) · [WebKit 位图解码条件](https://github.com/WebKit/WebKit/blob/348c9324d4c80d8921b841fbb4fa1363048eed9e/Source/WebCore/loader/images/bitmap/BitmapImageSource.cpp#L346-L350)

#542 共享声明完全相同的生成伪元素规则，局部变量仍显式声明。合组保留克隆定制、显式样式选择及原生滚动的私有样式路径。Chrome for Testing 138 的 480 个徽标对照从 10.71 MB 降到 3.10 MB，探针声明从 173,160 条降到 1,080 条。Chrome 138 与当前三引擎的 ESM／UMD 对照均逐通道一致，JPEG 字节一致。原应用实际停顿仍需 Chrome 138.0.7204.93 的 DOM、样式和性能记录。[复验](evidence/issue-542-pseudo-style-sharing.json)

基线 `aa93b8b` 的两轮远端 CI 都在 Firefox 的移除 iframe 回收断言失败。原生对照已回收，持有快照的对照仍未回收。两处修复的验收保留该回归检查。[基线 CI 第 2 轮](https://github.com/bubkoo/html-to-image/actions/runs/51146192937/attempts/2)

## 2026-12-22 原帖复验请求

- #536 已回帖提供 npm 2.3.1 与 2.3.2 对照。请原作者在 Windows Firefox 的原 Angular 应用复测画面是否正确、停顿是否仍发生，收到结果后再决定是否关闭。[回帖](https://github.com/bubkoo/html-to-image/issues/536#issuecomment-7963891084)
- #374 已请原作者补完整的导出函数和循环、外层 Promise 的结算位置，以及卡住时的循环位置、最后一条日志与请求记录。[回帖](https://github.com/bubkoo/html-to-image/issues/374#issuecomment-7963892194)
- #555 已请原作者保留原转义，提供报错 SVG 第 21 行第 51 列附近片段及对应的最小 DOM、CSS 和浏览器版本。[回帖](https://github.com/bubkoo/html-to-image/issues/555#issuecomment-7963891601)

### 正式包独立复验

#520 将灰块和标记的样式只放在样式表中时，1.11.13 在三引擎的 12 组对照均丢失这两处颜色，PNG 每组与原生截图相差 10,368 个通道。生成 SVG 仍包含这两个节点，缺少计算后的颜色声明。把样式移到行内后，1.11.13 的 12 组均逐通道一致。1.11.11 和 2.3.2 的 48 组在两种样式来源下均逐通道一致。原应用仍需 SVG、对应 HTML 与样式表以及导出参数。[复验](evidence/issue-520-foreignobject-css.json)

#501 用 React Flow 12.4.3 的实际节点结构复验。2.3.2 的三引擎、ESM／UMD 和两个缩放倍率中，仅用 `skipFonts: true` 的 12 组均复现文字溢出，等待字体就绪后结果一致。默认嵌入或保留 `skipFonts: true` 并传入 `fontEmbedCSS` 的 12 对输出逐字节一致，溢出均归零。原 Linux Firefox 135 页面仍需原节点类样式、字体和视口参数。[字体溢出对照](evidence/issue-501-react-flow-font-overflow.json)

#542 的 macOS Chrome for Testing 137.0.7151.119 未枚举探针变量，138.0.7204.94 默认枚举继承的 CSS 自定义属性。Chrome 138.0.7204.94 的 1,441 节点、360 个探针变量用例中，1.11.11 与 2.3.2 的探针声明由 518,760 条降至 360 条，SVG 由 18.18 MB 降至 9.10 MB。480 个伪元素用例中的 173,160 条探针声明可用原帖属性白名单去除，该组 SVG 从 10.71 MB 降至 7.66 MB。60 组 SVG 像素与各自原生截图一致，JPEG 与各自截图以同参数编码后的结果逐字节一致。原 Chrome 138.0.7204.93 应用的停顿仍需实际 DOM、主题样式及性能记录。[自定义属性对照](evidence/issue-542-css-variable-matrix.json)

#391 依据原帖 JSX/CSS 和 Next 13.2.3 Image 重建用例，1.11.11 与 2.3.2 在三引擎 ESM／UMD 共跑 108 次。Firefox 157 的 2.3.2 共输出 16 张 PNG，均与各自页面逐通道一致。三引擎的 6 组 HTTP 404 均输出 PNG 并记录资源错误，6 组有意拉长的响应均按 450 ms 配置超时。WebKit 27.2 在使用关联公开仓库图片的固定 SVG 用例中，单次栅格漏绘背景，两种构建均差 478,030 个通道。设置 `stabilizationAttempts: 3` 后两种构建均归零。原 Windows Firefox 111.0.1 的页面、实际图片和响应仍待取得。[背景与遮罩对照](evidence/issue-391-background-replay.json)

## 2026-12-22 V2.3.2 发布与大 DOM 复验

`a6fae8f` 的第 4 轮 CI 通过 3,770 项覆盖、3,649 项源码和 1,329 项打包回归，CodeQL 和覆盖上报通过。首轮 WebKit 有三项 SVG 资源跟踪清理超时，第 2、3 轮因 Ubuntu 浏览器依赖下载过慢而取消。自动发布的 npm `latest` 为 **2.3.2**，tarball 与发布流水线产物逐字节一致，GitHub 标签指向同一提交。[CI 第 4 轮](https://github.com/bubkoo/html-to-image/actions/runs/51123032682/attempts/4) · [CodeQL](https://github.com/bubkoo/html-to-image/actions/runs/51123032691) · [自动发布](https://github.com/bubkoo/html-to-image/actions/runs/51138695935) · [v2.3.2](https://github.com/bubkoo/html-to-image/releases/tag/v2.3.2)

#536 用正式 2.3.1 与 2.3.2 的 ESM／UMD 在 macOS 三引擎复跑。同一 2,073 节点报表每引擎、每种构建交错测试八对。Firefox 以 4 ms 定时器记录每次导出中的最长回调间隔，ESM 的中位数由 230.5 ms 降至 99.0 ms，UMD 由 320.5 ms 降至 138.0 ms，两种构建的八对结果均下降。Firefox 导出总耗时中位数，ESM 为 808.5→768.0 ms，UMD 为 942.0→947.5 ms。96 张 800×1120 JPEG 在各引擎内逐字节一致。共享资源每次只解析一次，替换像素和诊断一致。六组均在调用资源解析器和序列化前取消，六组挂起的 HTTP 响应均在取消时关闭并在同 URL 重试时成功导出。禁用时间片的导出也通过。原 Windows Firefox／Angular 场景保持开放，待实际子树、样式、资源响应和冻结时的性能记录。[原报告](https://github.com/bubkoo/html-to-image/issues/536) · [正式包验收](evidence/issue-536-resource-step-yields.json)

#374 的批量表格导出与 #555 的 SVG 箭头及旋转已并行复验，保留原应用的复现条件。[表格导出](evidence/issue-374-table-batch-replay.json) · [SVG 箭头与旋转](evidence/issue-555-marker-rotate-replay.json)

## 2026-12-22 V2.3.1 发布与多边形复验

`1c27016` 的第 3 轮 CI 通过 3,764 项覆盖、3,644 项源码和 1,329 项打包回归，CodeQL 通过。首轮只失败于 Firefox 根外边距 iframe 的回收断言。第 2 轮因 Ubuntu 依赖下载过慢而取消。自动发布的 npm `latest` 为 2.3.1，tarball 与流水线产物逐字节一致，GitHub 标签指向同一提交。[CI 第 3 轮](https://github.com/bubkoo/html-to-image/actions/runs/51096613301/attempts/3) · [CodeQL](https://github.com/bubkoo/html-to-image/actions/runs/51096613323) · [自动发布](https://github.com/bubkoo/html-to-image/actions/runs/51121532531) · [v2.3.1](https://github.com/bubkoo/html-to-image/releases/tag/v2.3.1)

#486 用正式 ESM／UMD 在 Chromium、Firefox、WebKit 完成 204 组裁切矩阵和 156 组资格对照，基线为 2.3.0。WebKit 26 组边缘差异归零，其他 178 组输出逐通道一致。标准斜边在 DPR1／2／3 的差从 160／320／480 个通道归零。60 张实际 PNG 中，36 组透明区的 alpha 为 0，24 组资源替换正确绘出 RGBA `[214, 70, 52, 255]`。Google Maps 用例保持开放，待原页面、渲染方式、导出调用及失败图片响应。[正式包验收](evidence/issue-486-webkit-polygon-readback.json)

#536 的资源步骤时间片修复通过本地覆盖、源码和三引擎全量打包回归。#320 的同源目标视口方案与异步报表就绪对照已收录，原自动重排诉求保持开放。[停顿对照](evidence/issue-536-resource-step-yields.json) · [排版对照](evidence/issue-320-isolated-viewport.json)

## 2026-12-22 V2.3.0 发布与字体原帖复验

npm 官方 `latest` 为 **2.3.0**，tarball 与自动发布产物逐字节一致，GitHub 标签指向 `d6d7fe4`。其第 2 轮远端 CI 全部通过，包括 3,764 项覆盖、3,644 项源码、1,329 项打包回归及覆盖上报。CodeQL 通过。首轮源码只失败于 Firefox 的 iframe 源文档回收断言。保存原日志后原样重跑，同提交通过。[第 2 轮 CI](https://github.com/bubkoo/html-to-image/actions/runs/51086172825/attempts/2) · [首轮 CI](https://github.com/bubkoo/html-to-image/actions/runs/51086172825/attempts/1) · [CodeQL](https://github.com/bubkoo/html-to-image/actions/runs/51086172570) · [自动发布](https://github.com/bubkoo/html-to-image/actions/runs/51094519491) · [v2.3.0](https://github.com/bubkoo/html-to-image/releases/tag/v2.3.0)

#439 用 npm 正式包的 ESM／UMD 在 Chromium、Firefox、WebKit 重放原 CodePen。核对现有 CSS、DOM 与启动脚本，保留原帖的两份字体，并控制其网络加载时机。DPR1 的 36 个用例包含原始调用、等待字体、显式裁切和两个字体设置的对照。

- 网络字体未就绪时，原始调用六组都复现字形偏差。Chromium 输出 732×130，Firefox 与 WebKit 输出 734×194，稳定后的原页为 550×130。
- 启用 `waitForFonts` 后，两行字形掩膜与页面一致，输出为 549×130。按物理边界显式取整并恢复克隆的计算 CSS 盒后，六组均为 550×130，字形掩膜差异为零。Chromium／Firefox 剩 30 个色通道差异，WebKit 剩 18 个。`ss01`、`YTFI` 对照也覆盖了实际字形变化。
- DPR 1.25、1.5、2、3 的 48 个用例与 2.2.5 手动等待字体后的相应结果一致。#439 保持开放，恢复条件是解决原始启动时的字体布局读取，并验证自动尺寸选取与物理像素边界。[原报告](https://github.com/bubkoo/html-to-image/issues/439)

#486 的桌面 WebKit 多边形边缘修复通过 204 组矩阵和 144 组资格对照，完整本地打包通过 1,400 项。#383 已区分 Canvas 数据就绪与 Firefox PNG 往返色差。#481 已补 WebKit 位图放大及缩小的取样分界。三项的原场景与恢复条件见下文。[裁切证据](evidence/issue-486-webkit-polygon-readback.json) · [图表证据](evidence/issue-383-canvas-png-replay.json) · [背景证据](evidence/issue-481-propagated-background-sampling.json)

## 2026-12-22 文字裁切与字体就绪

以 npm 2.2.5 的 ESM 与 UMD 为基线，在 macOS 的 Chromium 156、Firefox 157、WebKit 27.2 上复验。

- #378 的三个原例覆盖 DPR 1、1.25、1.5、2、3，以及无变换、分数布局、根节点与祖先的平移、根节点缩放与旋转、子节点平移和祖先缩放。720 组显式裁切的尺寸都符合原生页面按物理像素向外取整的范围。Firefox 无变换的 30 组字形均一致，其中 20 组整图一致。祖先缩放的 90 组仍有字形差异，WebKit 240 组仍有色值差异。继续推进需确定页面坐标下的取样规则，并验证祖先变换与各引擎的文字栅格。[原报告](https://github.com/bubkoo/html-to-image/issues/378) · [裁切矩阵](evidence/issue-378-crop-matrix.json)
- #439 的首次导出可能在字体就绪前测量，再以已加载字体绘制。在 WebKit 同一轮插入使用网络字体的内容后，先读 `fonts.ready` 可得到上一轮已完成的 Promise。新增 `waitForFonts: true`，先让源节点参与布局，再等其所属文档的字体就绪后测量。六组打包用例覆盖 iframe、实际字体绘制、超时和取消。三引擎的源节点在字体仍加载时可正常回收，字体随后完成也未触发克隆。[选项用法](../README.md#waitforfonts)
- #439 原例在 DPR1 的三引擎 ESM／UMD 中，等待后均为 **549×130**，两行字形掩膜与页面一致。显式取页面物理像素范围，并在 `onClone` 中恢复克隆根节点的计算 CSS 宽高，六组均为 **550×130**。两行字形掩膜仍一致，Chromium／Firefox 剩 30 个色通道差异，WebKit 剩 18 个。禁用 `ss01` 或 `YTFI` 会改变对应行。DPR 1.25、1.5、2、3 的 48 组候选与基线手动等字体后的尺寸和像素指标一致。自动宽度取整仍待解决分数坐标和不同 DPR 下的原生取样差异。[原报告](https://github.com/bubkoo/html-to-image/issues/439)

## 2026-12-22 V2.2.5 原帖继续复验

[#432](https://github.com/bubkoo/html-to-image/issues/432) 已关闭。使用 Debian 12 Linux x86-64 容器、X11／Xvfb 和 Mozilla Firefox 117.0，重放原 StackBlitz 的模板、Ionic 5.0.5 与下载函数。在新会话中实际点击两次下载按钮。1.11.11 和 2.2.4 的首张在上沿采样区均为 0 个黑色虚线像素，第二张恢复至 807 个。2.2.5 的 ESM 与 UMD 首张均为 807 个，上沿与原生截图逐通道一致。两次下载的整个边框一致，与原生截图均差 6 个通道，等于旧版正常第二张的差异。四组均下载了两张 485×389 PNG。[原预览](https://stackblitz.com/edit/html-to-image-shadow-3goghm) · [Firefox 117 官方归档](https://archive.mozilla.org/pub/firefox/releases/117.0/linux-x86_64/en-US/)

GitHub 回读剩 69 个开放 Issue、4 个 PR 和 6 条专项验收。#432 评论中的 Safari 用例需原页面、浏览器版本及首次和第二次导出结果。

用 npm 2.2.5 的 ESM 与 UMD 在 macOS 的 Chromium 156、Firefox 157、WebKit 27.2 复验，并用 Mozilla 正式版 Firefox 146.0.1 复核 SVG 用例。

- #378 的 18 组结果与 2.2.2 一致。Firefox DPR2 的三个原例默认输出高度为 268、336、336px，各少 2px，字形蒙版分别差 9,598、9,598、9,524 个像素。显式保留分数偏移并按物理像素边界裁切后，三个字形蒙版均归零，第三例另有 21 个像素色值不同。继续推进默认行为前，需确定裁切边界，并补变换与不同倍率的对照。[原报告](https://github.com/bubkoo/html-to-image/issues/378)
- #439 的原脚本在两套字体加载中立即导出，三引擎输出尺寸为 732×130 或 734×194。等待字体就绪并按物理像素边界裁切后，六组均输出 550×130，两行字形蒙版与页面一致。单独关闭 `ss01`、`YTFI` 时对应行均发生变化。需确定首次捕获的默认时机及宽度取样规则。[原报告](https://github.com/bubkoo/html-to-image/issues/439)
- #524 的精简示例在当前三个引擎和 Firefox 146.0.1 均绘出绿色矩形。Firefox 146.0.1 的 DPR1、DPR2 分别得到 20,000、80,000 个绿色像素，导出多一行纯白，重叠区域零通道差。1.11.11、1.11.13 与 2.2.5 的表现一致。继续复验需原故障页面的 DOM、CSS、浏览器及导出参数。[原报告](https://github.com/bubkoo/html-to-image/issues/524) · [已请求原作者补最小复现](https://github.com/bubkoo/html-to-image/issues/524#issuecomment-7953502511)
- #571 在报告者同版 Firefox 146.0.1 中以原帖 CSS 测试三组 DPR1 尺寸和一组 DPR2 尺寸，2.2.5 两种构建及两个旧版的 PNG 均与各自原生截图逐字节一致。以原帖截图标注的尺寸做独立对照也保留了重复条纹，WebKit 27.2 的 2.2.5 对照归零。继续复验需原 Vite／React／Linaria 构建、完整布局及导出参数。[原报告](https://github.com/bubkoo/html-to-image/issues/571) · [已请求原作者补最小复现](https://github.com/bubkoo/html-to-image/issues/571#issuecomment-7953501765)

## 2026-12-22 V2.2.5 发布与验收

npm `latest` 已更新为 2.2.5，tarball 与发布验收产物逐字节一致，GitHub 标签指向 `3770f6e`。同提交的第二轮 CI 与 CodeQL 通过，远端构建包 1,324 项通过。首轮在 Firefox 外边距 iframe 回收断言处失败，保存日志后结束该轮并重跑原提交。[主分支 CI](https://github.com/bubkoo/html-to-image/actions/runs/51035822529/attempts/2) · [首轮日志](https://github.com/bubkoo/html-to-image/actions/runs/51035822529/attempts/1) · [CodeQL](https://github.com/bubkoo/html-to-image/actions/runs/51035822627) · [自动发布](https://github.com/bubkoo/html-to-image/actions/runs/51043714602) · [v2.2.5](https://github.com/bubkoo/html-to-image/releases/tag/v2.2.5)

正式 ESM／UMD 的 #481、#432、#317 复跑结果与候选一致。#470 的插槽与进度条、#429 的字体复用和 #480 的 URL 保留用法也由正式包复验。回读开放 Issue 仍为本轮基线的 70 项，另有 4 个开放 PR 和 6 条专项验收。各条目的原应用、浏览器或原生绘制复验条件见下文及结构化台账。[待办索引](evidence/open-pr-current-audit.json)

## 2026-12-22 图片 URL 与缓存刷新

[#480](https://github.com/bubkoo/html-to-image/issues/480) 的原调用启用了 `cacheBust`。用要求查询字符串保持原样的测试服务复验，页面图片可见，加入缓存刷新参数的导出请求返回 HTTP 403。2.2.4 的三引擎 ESM／UMD 均在资源诊断中带上原 URL 与 403 状态。

需要重验证这类 URL 时，可关闭 `cacheBust` 并传入 `fetchRequestInit: { cache: 'no-cache' }`。沿用原帖的 1.4 倍缩放和 JPEG 调用，六组均导出 140×70 JPEG，与同一 URL 的基准图逐字节一致。下载名可使用 `.jpg`。待取得原请求 URL 和实际失败响应，以确认报告中的图片是否遇到同一限制。

## 2026-12-22 Recharts 矢量导出与 Node.js

[#329](https://github.com/bubkoo/html-to-image/issues/329) 用可运行的 Recharts 对照页复验。2.2.4 的 SVG 快照包含 `foreignObject`，librsvg 渲染结果为全透明。单独复制图表 SVG 后，14 根柱子的中心色仍因缺少页面 CSS 而不同。将实际填色、描边和字体样式写入 SVG 后，librsvg 绘出的 14 根柱子中心色均与页面一致。待用原报告的 SVG 和图例在 Figma、Illustrator 复验。[Recharts 对照页](https://tq79dv.csb.app/)

需要矢量图表时，可复制 Recharts 的 `svg.recharts-surface`，在副本上保留实际宽高，并将源 SVG 节点的计算样式写入对应副本。HTML 图例可留在整图 PNG 中，或由应用使用相同的数据绘制独立 SVG 图例。

[#338](https://github.com/bubkoo/html-to-image/issues/338) 已验证 Node.js 可调用 `rsvg-convert` 将上述纯 SVG 转成 PNG。V2 的 HTML 捕获入口仍依赖浏览器布局、CSSOM 和 Canvas。从 HTML 开始的纯 Node.js 路径需要可接受的排版后端及要保真的 CSS 范围。

## 2026-12-22 Firefox 大 DOM 停顿复验

[#536](https://github.com/bubkoo/html-to-image/issues/536) 的原 Angular 节点未随报告提供。用 2,073 节点的报表夹具沿用原帖 JPEG 参数，逐引擎预热后交错测试三次。Firefox 157 的主线程回调最长间隔中位数，1.11.11 为 806 ms，2.2.4 默认设置为 315 ms，2.2.4 关闭克隆分片后为 938 ms。三种 2.2.4 分片设置生成的 JPEG 在各引擎内逐字节一致。

Firefox 默认设置的克隆阶段最长回调间隔为 18 ms，资源阶段为 240 ms，三次总耗时中位数为 977 ms。单独取样观察到 SVG 引用检查耗时 89 ms，图片资源处理耗时 55 ms。继续减小克隆分片至 4 ms 时，克隆间隔中位数为 13 ms，全程最长间隔仍为 309 ms。待在原 Windows Firefox 环境对照 Angular 节点、实际资源与阶段耗时。[克隆分片选项](../README.md#clonetimeslicems)

2.3.0 的 Firefox 阶段采样显示，SVG 引用检查、图片处理和序列化的耗时中位数分别为 94、62 与 57 ms。复用时间片在资源步骤之间让出主线程后，同一源码基线的 7 次交错试验中，2,073 节点的总最长定时回调间隔中位数从 261 ms 降至 102 ms，总耗时从 889 ms 到 851 ms。三引擎的 60 张 JPEG 逐字节一致。共享资源请求、实际换色、取消与禁用时间片的对照均通过。仍需原 Windows Firefox／Angular 页面及性能记录确认冻结场景。[资源阶段对照](evidence/issue-536-resource-step-yields.json)

## 2026-12-22 首次背景绘制、文字渐变与字体复用

[#432](https://github.com/bubkoo/html-to-image/issues/432) 用原 StackBlitz 的模板、Ionic 5.0.5 和下载处理函数，在 macOS Firefox 117.0 的新会话复现首次空白。2.2.4 ESM／UMD 第一次导出在上沿抽样区有 0 个黑色虚线像素，第二次恢复 807 个。单独解码背景图和在捕获前等待两帧的试验均复现首次空白。显式设置 `stabilizationAttempts: 2` 复用同一份快照，首次即可绘出 807 个像素。

候选在 Firefox 117 捕获到内嵌 SVG 背景时默认绘制两次。macOS 原按钮的首次 485×389 PNG 已复验，整个边框与原生截图的差异由 8,127 降至 217 个通道，上沿差异归零。217 与 2.2.4 第二次导出的结果相同。当前 Chromium、Firefox 和 WebKit 均通过首次与第二次边框对照。Linux 的正式包验收见本轮[原帖复验](#2026-12-22-v225-原帖继续复验)。

[#317](https://github.com/bubkoo/html-to-image/issues/317) 用原帖的文字渐变声明和 480×80 夹具复验。WebKit 将复制后的默认透明 `stroke-color` 当作显式描边，改变了渐变的字形蒙版。保留默认值后，WebKit 两种构建的 Canvas 差异从 7,638 个通道归零。显式描边和透明描边继续按作者样式绘制。Chromium 逐通道一致，Firefox 157 的独立 SVG 图像仍为零彩色像素。待可在 Firefox 的 SVG 图像中绘制原 CSS 或验证等价的字形合成。

应用可使用内联 SVG 的 `<text fill="url(#gradient)">` 搭配 `<linearGradient>`。同一个 480×100 SVG 的 ESM／UMD 输出在 Chromium、Firefox 与对应原生截图逐通道一致，WebKit 单通道最大差为 2。

[#429](https://github.com/bubkoo/html-to-image/issues/429) 原截图显示 `fontawesome-webfont.woff`、`fontawesome-webfont.ttf` 各出现四次。用 Font Awesome 4.7.0 的两个文件和四个字体声明复验，1.11.11 单次导出发送 7–8 次字体请求，2.2.4 ESM／UMD 在三引擎每种格式只请求一次。四次独立捕获共八次请求。用 `getFontEmbedCSS(node, { preferredFontFormat: 'woff' })` 取一次字体 CSS，四次导出都传入 `fontEmbedCSS`，合计只请求一次，四张图与各自引擎的基准逐字节一致。需原应用的捕获调用次数及完整 URL 才能确认原请求来自单次还是多次导出。[字体 CSS 复用接口](../README.md#fontembedcss)

## 2026-12-22 页面背景与进度条

[#481](https://github.com/bubkoo/html-to-image/issues/481) 的根因是透明 HTML 根会接管第一个 body 的背景，body 的透明度只作用于前景。快照按 HTML 根盒定位已内嵌的背景图，单独绘制背景，再叠加 body。源码回归覆盖根透明、body 外边距、显式根背景、绘制隔离和克隆改写。[CSS 文档画布背景规则](https://www.w3.org/TR/css-backgrounds-3/#special-backgrounds)

用原帖 CSS、等价 JPEG 和 npm 2.2.4 对照三引擎 ESM／UMD。图中原帖 JPEG 地址为相对路径，未取得其文件。Chromium、Firefox 的 300×400 输出与页面截图逐通道一致。WebKit 的图像采样 alpha 由 128 恢复到 255，超过 2 级的差由 360,000 降至 12,693 个通道。三引擎均逐通道通过无缩放 PNG、body 外边距和较短 HTML 根盒对照。显式根背景与绘制隔离输出保持基准。原资源和 WebKit 缩放采样继续跟踪。

2.2.5 的同一份 SVG 在 WebKit 普通 Canvas 中复现放大时的差值。启用读回上下文后，主场景超过 2 级的差从 12,693 个通道降至 0，最大色差从 50 降至 2。缩小对照超过 2 级的差从 1,054 增至 1,056。继续推进需要原 JPEG 和视口，并在选择绘制路径前可靠取得位图固有尺寸。WebKit 在嵌入 JPEG 加载前返回 0×0。[放大与缩小对照](evidence/issue-481-propagated-background-sampling.json)

[#470](https://github.com/bubkoo/html-to-image/issues/470) 用 2.2.4 复跑原下载按钮，两种构建均保留默认插槽和页脚。macOS Chromium 的原生进度条逐通道一致，Firefox、WebKit 分别有 8,454 和 7,304 个通道不同。独立 SVG 图像也重现原生主题差。恢复条件是有可由页面导出、且在目标主题和尺寸下通过逐像素验收的原生绘制路径。[SVG 图像中的原生控件限制](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_as_an_image#restrictions)

需要页面和导出使用同一套自定义配色时，可明确设置进度条的轨道、填充、尺寸和无障碍数值。以下 32% 示例替换原帖的进度条后，三引擎两种构建的进度条区域均与页面逐通道一致。

```html
<span id="progress-label">Progress bar</span>
<span
  role="progressbar"
  aria-labelledby="progress-label"
  aria-valuemin="0"
  aria-valuemax="100"
  aria-valuenow="32"
  style="display:block;width:160px;height:10px;overflow:hidden;background:#e6e6e6"
>
  <span style="display:block;width:32%;height:100%;background:#007aff"></span>
</span>
```

## 2026-12-22 #687 共享 SVG 路径样式

同一份快照内，符合条件的 SVG 路径共用完全相同的序列化 CSS 声明。路径各自保留几何和其他属性。作者样式表、克隆回调和依赖行内样式的栅格路径沿用行内序列化，含资源 URL 的路径声明也按行内序列化。[SVG 样式优先级](https://www.w3.org/TR/SVG2/styling.html#PresentationAttributes)

复跑原帖的 400 路径、800×800 输出。npm 正式包 2.2.3 和候选 UMD 各预热四次，交错取样 16 次。

| 引擎 | 2.2.3 SVG 字符数 | 候选 SVG 字符数 | 2.2.3 耗时中位数 | 候选耗时中位数 |
| --- | ---: | ---: | ---: | ---: |
| Chromium | 2,856,628 | 54,135 | 159.05 ms | 95.65 ms |
| Firefox | 2,387,429 | 50,569 | 129.5 ms | 106 ms |
| WebKit | 2,880,713 | 54,280 | 94 ms | 62 ms |

原例、交替填色、绘制属性和逐路径独立样式这四组在三引擎均逐像素一致。独立样式组的 SVG 字节一致。待在原应用的 Pixel 6 WebView 和 iPhone 11 Safari 复验。保留 #687 开放。[原报告](https://github.com/bubkoo/html-to-image/issues/687) · [结构化证据](evidence/open-pr-current-audit.json)

## 2026-12-22 #687 内联 SVG 性能

使用 npm 1.11.13 和 2.2.2 的 UMD 包复跑原帖 400 路径用例。每种构建预热四次，再交错取样 16 次。1.11.13 将原帖绿色路径输出为黑色，2.2.2 的 800×800 像素与原生截图一致。将填充和描边也写入 SVG 属性后，两版输出均与原生一致，2.2.2 仍明显较慢。[原报告](https://github.com/bubkoo/html-to-image/issues/687)

克隆同一父节点下的路径时复用 CSSOM 标准属性名，保留每个路径的实际属性值及自定义属性。去除解析样式上的优先级读取，原行内优先级继续由已有流程恢复。[CSSOM](https://drafts.csswg.org/cssom/#dom-window-getcomputedstyle)

| 引擎 | 原帖 1.11.13 | 原帖 2.2.2 | 本地构建 |
| --- | ---: | ---: | ---: |
| Chromium | 3.3 ms | 177.7 ms | 146.2 ms |
| Firefox | 18.5 ms | 141 ms | 121.5 ms |
| WebKit | 3 ms | 105.5 ms | 96.5 ms |

原帖、直接设置绘制属性及交替填色三组中，新构建与 2.2.2 的 SVG 字节和 Canvas 像素一致。原帖耗时下降 8%–18%。#687 保持开放，待用原应用在 Pixel 6 WebView 和 iPhone 11 Safari 复验。进一步缩小冻结样式需要保持像素、克隆回调及取消捕获行为。[结构化证据](evidence/open-pr-current-audit.json)

## 2026-12-22 V2.2.2 文本导出复验

npm 正式包 2.2.2 的 ESM／UMD 已用原 CodePen 在 Chromium 156、Firefox 157 和 WebKit 27.2 复验。npm tarball 与 `d93bd5b` 的发布产物逐字节一致。仓库仍有 70 个开放 Issue、4 个 PR、6 条专项验收。[结构化证据](evidence/open-pr-current-audit.json) · [CI](https://github.com/bubkoo/html-to-image/actions/runs/50940803070) · [发布](https://github.com/bubkoo/html-to-image/actions/runs/50944920307)

### #378 段落位置与裁切尺寸

Firefox DPR2 下，原页的根节点从约 51.2 CSS px 开始绘制。默认导出原点归零，三个用例分别有 9,598、9,598、9,524 个字形像素差。默认高度来自整数 `clientHeight` 加边框，成图分别为 1248×268、1248×336、1248×336。元素截图为 1248×270、1248×338、1248×338。只对齐源原点可清除字形差，只显式增加高度可匹配截图尺寸。这两项各自复现。[原报告](https://github.com/bubkoo/html-to-image/issues/378) · [clientHeight](https://developer.mozilla.org/en-US/docs/Web/API/Element/clientHeight)

三个原例可用现有选项按页面的物理像素范围导出。将根边界向外取整到物理像素作为输出尺寸，通过 `onClone` 恢复原 CSS 宽高并保留根落在首个物理像素内的偏移。Firefox 两种构建均匹配尺寸且字形差归零，第三例还有 21 个不同色值的像素。Chromium 和 WebKit 的原例对照保持各自基准，WebKit 的两个例子各有 1 个字形像素差。

```js
const node = document.querySelector('#capture')
const ratio = window.devicePixelRatio
const { left, top, right, bottom } = node.getBoundingClientRect()
const { width, height } = getComputedStyle(node)
const firstX = Math.floor(left * ratio)
const firstY = Math.floor(top * ratio)
const offsetX = left - firstX / ratio
const offsetY = top - firstY / ratio

const canvas = await htmlToImage.toCanvas(node, {
  pixelRatio: ratio,
  width: (Math.ceil(right * ratio) - firstX) / ratio,
  height: (Math.ceil(bottom * ratio) - firstY) / ratio,
  onClone({ root }) {
    Object.assign(root.style, { width, height })
    if (offsetX || offsetY) {
      Object.assign(root.style, {
        position: 'relative',
        left: `${offsetX}px`,
        top: `${offsetY}px`,
      })
    }
  },
})
```

此例适用于原帖静态、无变换的普通块。恢复条件是明确何时按页面像素边界裁切，以及用其他分数原点、裁切边缘、变换和不同导出倍率验证该规则。把根向下移动到约 51.65 CSS px 后，元素截图取 272px 高，整页截图按物理边界裁切取 270px 高。两种参考需要明确区分。

### #439 变量字体与首次导出

字体就绪后，两行字形掩膜在所有六组引擎和构建组合中与原页一致。分别关闭 Alegreya 的 `ss01` 和 Roboto Flex 的 `YTFI` 后，原页和导出的对应一行均发生变化。原脚本立即调用 `toBlob` 时，两种字体均仍在加载，导出尺寸为 732×130 或 734×194，字形和页面最终排布仍有差异。等待 `node.ownerDocument.fonts.ready` 后，导出为 549×130，元素截图为 550×130。使用方式见 README 的 [width, height](../README.md#width-height)。恢复条件是为立即捕获和字体就绪后捕获明确选择时机，再用原启动脚本核对字体加载前后布局。[原报告](https://github.com/bubkoo/html-to-image/issues/439) · [原预览](https://cdpn.io/blueset/fullpage/RwvrQyK)

## 当前四个开放 PR

对 `master` 的 `d0ef31f` 与各 PR 的原始提交做了本地合并预演。四个 PR 均有冲突，剩余验收以当前 V2 的渲染结果为准。GitHub 远端分支仅有 `master`。

| PR | 冲突文件数 | 还需验证的范围 |
| --- | --- | --- |
| [#585](https://github.com/bubkoo/html-to-image/pull/585) | 17 | 外部 SVG 的动态实例、跨文件样式和分数坐标。需原生绘制对照，包含 iPhone 的分数起点。 |
| [#504](https://github.com/bubkoo/html-to-image/pull/504) | 2 | 响应式图片的分数偏移、密度及复杂合成。需能解释像素落格的原生测量。 |
| [#473](https://github.com/bubkoo/html-to-image/pull/473) | 10 | 复杂页面的区域导出与整图内存开销。需目标页面、设备、尺寸和峰值内存预算。 |
| [#451](https://github.com/bubkoo/html-to-image/pull/451) | 1 | 视频分数缩小及海报状态。需同一暂停帧的原生截图或能区分海报可见状态的信号。 |

## 2026-12-22 V2.2.1 发布与验收

`master` 的 `d0ef31f` 通过常规 CI 和 CodeQL。npm `latest` 的 2.2.1 tarball 与发布流水线产物逐字节一致，GitHub 标签匹配。GitHub 回读剩 70 个 Issue、4 个 PR、6 条专项验收。开放事项的复验记录及恢复条件见本台账和 [V2 跟踪表](v2-issue-pr-tracker.md)。[CI](https://github.com/bubkoo/html-to-image/actions/runs/50935966885) · [自动发布](https://github.com/bubkoo/html-to-image/actions/runs/50939457941) · [v2.2.1](https://github.com/bubkoo/html-to-image/releases/tag/v2.2.1)

[#448](https://github.com/bubkoo/html-to-image/issues/448) 已关闭。2.1.0 的 `preferredFontFormat` 筛选会漏掉第二个匹配字重。正式包 2.2.1 的三引擎 ESM／UMD 均嵌入原帖三款思源黑体，修复在 `e77d947`。用测试字符的 WOFF2 子集，嵌入 CSS 从约 66.6 MB 降至 20.5 KB，Canvas 与原生截图逐通道一致。复用 `fontEmbedCSS` 生成 JPEG 时字体请求数为零。原应用的完整耗时仍需原页面测量。[原版字体](https://github.com/adobe-fonts/source-han-sans/tree/2.004R/OTF/SimplifiedChinese)

2.2.1 的空图片修复覆盖了 #255 评论中另一个可复现情形。18 项缺失、空 `src` 或回调移除 `src` 的对照均保留图片框，页面地址请求从 18 次降至 0。12 项 `srcset` 和实际 404 对照通过。[修复提交](https://github.com/bubkoo/html-to-image/commit/545c491ba4bb0e4bc7d578dc3cff30127290c4f2)

## 2026-12-22 V2.2.0 发布与验收

`master` 的 `4aa1ee6` 通过常规 CI 和 CodeQL。npm `latest` 的 2.2.0 tarball 与发布流水线产物逐字节一致，GitHub 标签匹配。GitHub 回读剩 71 个 Issue、4 个 PR、6 条专项验收。[CI](https://github.com/bubkoo/html-to-image/actions/runs/50930371548) · [自动发布](https://github.com/bubkoo/html-to-image/actions/runs/50933695118) · [v2.2.0](https://github.com/bubkoo/html-to-image/releases/tag/v2.2.0)

| 已关闭 | 正式包验收 |
| --- | --- |
| [#375](https://github.com/bubkoo/html-to-image/issues/375) | 三引擎 ESM／UMD 验证 24 个 JPEG。Pillow 读回 240 或 300 DPI，像素尺寸可独立设置。六张默认 JPEG 与 2.1.0 逐字节一致。 |
| [#538](https://github.com/bubkoo/html-to-image/issues/538) | 原 CodePen 的 PNG、SVG、JPEG 和 Canvas 共通过 24 项。Firefox 的第二行从第 23 行恢复到原生的第 63 行。JPEG 使用白底对照。Firefox 的导出为 524×80，原生截图为 524×81。[原预览](https://cdpn.io/chahu/fullpage/OJzrQYQ) |

## 2026-12-21 V2.1.0 发布与验收

`master` 的 `95f2e0c` 通过常规 CI 和 CodeQL。npm `latest` 的 2.1.0 tarball 与发布流水线产物逐字节一致，GitHub 标签指向同一提交。下列验收使用该产物的 ESM／UMD，在 Chromium、Firefox 和 WebKit 复跑。GitHub 回读剩 74 个 Issue、4 个 PR、6 条专项验收。[CI](https://github.com/bubkoo/html-to-image/actions/runs/50925332192) · [自动发布](https://github.com/bubkoo/html-to-image/actions/runs/50929182475) · [v2.1.0](https://github.com/bubkoo/html-to-image/releases/tag/v2.1.0)

| 已关闭 | 正式包验收 |
| --- | --- |
| [#523](https://github.com/bubkoo/html-to-image/issues/523) | `stylesheetFilter` 通过 18 项对照。排除跨域样式、嵌套导入或重定向结果后，仍能嵌入允许的字体。 |
| [#370](https://github.com/bubkoo/html-to-image/issues/370) | `styleSheets` 缺失和 getter 报错的 12 项对照均输出 20×20，继续嵌入 adopted stylesheet 字体。报错时诊断保留省略回退和原始异常。原 Firefox 109 应用需要其暗色模式环境才能重放。 |
| [#314](https://github.com/bubkoo/html-to-image/issues/314) | 原故障形态的 24 项对照保留 HTTP 404、网络、解码的诊断和坏资源地址。保留原异常消息。占位图对照输出 80×40。 |

## 2026-12-21 V2.0.5 发布与验收

GitHub 回读剩 77 个 Issue、4 个 PR、6 条专项验收。master `f381da7` 的 CI 和 CodeQL 通过，三引擎构建包测试通过 1,324 项。自动发布完成，npm `latest` 的 2.0.5 tarball 与 CI 产物逐字节一致，GitHub 标签指向同一提交。[CI](https://github.com/bubkoo/html-to-image/actions/runs/50894746417) · [自动发布](https://github.com/bubkoo/html-to-image/actions/runs/50899002967) · [v2.0.5](https://github.com/bubkoo/html-to-image/releases/tag/v2.0.5)

| 已关闭 | 正式包验收 |
| --- | --- |
| #394、#440 | 2.0.5 的 ESM／UMD 在三引擎恢复了原帖的 SVG 颜色。显式黑色描边仍生效。同页引用用例在 Chromium、Firefox 与原生逐通道一致，WebKit 有 1,148 个通道差异。 |
| #417、#450 | 2.0.5 三引擎均无错误资源请求，原图案和渐变可见。WebKit 独立会话中两种格式的图案序列化完全一致，取样最大通道差为 2。原渐变取样最大通道差为 1。 |
| #460 | 2.0.5 的 ESM／UMD 在三引擎均恢复 fixed 根的左上和右下定位导出，两种输出均为 70×40 的原色块。 |
| #528 | WebKit 描边用例由 2.0.4 的 0 个恢复到 2.0.5 的 1,519 个描边像素，原生有 1,537 个，显式透明对照仍为 0。Chromium 和 Firefox 的输出相符。 |
| #395 | 1.11.11 在不可读的跨域样式表场景中把上次图片带入第二次导出。2.0.5 的 ESM／UMD 在三引擎均使用了新图片。按 URL 省略该样式表也通过，页面已有样式保留，控制台错误数为 0。 |
| #496 | 使用原 StackBlitz 下载按钮，按锁定的 React Flow 版本补齐示例的 `padding` 参数。三引擎中 1.11.12 都丢失了 5 条连线，1.11.11 和 2.0.5 的 ESM／UMD 均绘出了全部连线。 |
| #500 | 两份原 Recharts 预览的下载按钮在三引擎分别输出 14 根有色柱和 0 根。以 2.0.5 捕获同一图表，两种格式均恢复 14 根，红蓝像素掩膜与正常示例一致。WebKit 中 ESM 通过 Rollup 导入，UMD 使用正式包脚本原文。 |
| #539 | 对 `overflow: hidden` 容器设置中段和底部滚动。1.11.13 两种位置均导出顶部内容，2.0.4 的 ESM／UMD 与三引擎的原生截图逐通道一致。 |
| #552 | 按报告的直接子节点 margin 条件复现。正、负折叠外边距在 1.11.13 的 SVG 分别有 3,240 和 1,080 个通道差。2.0.5 ESM／UMD 在三引擎均归零，flow-root、内边距和 flex 对照也一致。 |
| #531 | 验证 Xterm.js 的 WebGL 缓冲区保留选项后，使用说明已合入 master `2a6fd3c`，GitHub 回读已关闭。 |
| #465 | 2.0.5 的 ESM／UMD 在 Chromium、Firefox 输出真实 WebP，在 WebKit 输出 PNG。三引擎均保留尺寸和透明度，调用方可按 `blob.type` 使用实际格式。 |
| #396 | 原 CodePen 的 1.11.11 在三引擎均因没有媒体的 video 中止导出。2.0.5 ESM／UMD 驱动同一页面的原导出代码，全部输出含标题文字的 PNG。 |
| #312 | 原尺寸 960×540 的 MP4 与 WebM 各取两个已解码帧。2.0.5 ESM／UMD 在 Chromium、Firefox 和 WebKit 均与浏览器源视频帧的画布读回逐通道一致。 |
| #288 | README 的剪贴板示例使用 PNG Promise。三引擎的真实点击均在手势仍生效时调用写入接口，`ClipboardItem` 可解出 160×80 PNG。试验拦截了系统写入。 |
| #327 | README 的 PDF 示例将正式包的 PNG 居中放进一页 A4。三引擎 ESM／UMD 生成的 6 份 PDF 均含 320×160 位图，Poppler 读回保留图像颜色及留白。 |

[PR #498](https://github.com/bubkoo/html-to-image/pull/498) 已关闭。原补丁在 WebKit 对冻结选项报错，两个并发调用共用了重绘计数。2.0.4 的 ESM／UMD 在三引擎均通过默认单次、独立三次解码和真实字体对照。iOS 空白报告 [#556](https://github.com/bubkoo/html-to-image/issues/556) 和 [#569](https://github.com/bubkoo/html-to-image/issues/569) 仍开放，待原应用资源和可运行复现。

[PR #407](https://github.com/bubkoo/html-to-image/pull/407) 的附加 CSS 由已发布的 `onClone` 覆盖。2.0.5 在三引擎的 SVG 中均保留样式，Chromium 与 WebKit 两种包格式在滚动 0 和 50px 时都绘出绿色轨道。原生滚动条保真继续由 #345 跟踪。

[PR #427](https://github.com/bubkoo/html-to-image/pull/427) 的原测试文件已用正式包复跑。三引擎均保留查询参数，ESM／UMD 的图标前景掩膜与本机原生图一致。对原作者参考图的 Pixelmatch 差异为 1–3 像素。外部 SVG 的后续边界由 #585 跟踪。

[PR #408](https://github.com/bubkoo/html-to-image/pull/408) 的内容滚动位置已由 2.0.5 覆盖。用 #81 留存页面复跑原按钮，两个包格式的内容区相对各引擎原生导出相差 0、15 和 6 个通道。新增横向 113px、纵向 90px 的对照在三引擎逐通道一致。

[PR #376](https://github.com/bubkoo/html-to-image/pull/376) 的原滚动条示例在 Chromium 上与作者参考图和原生截图逐通道一致。现有 `onClone` 可在保留红黑轨道样式的同时排除默认伪元素，排除操作已在三引擎验证。WebKit 的原例仍有 675 个通道差，由 #345 跟踪。

[#470](https://github.com/bubkoo/html-to-image/issues/470) 的原下载示例已复跑，2.0.5 在三引擎均恢复了默认插槽和页脚。macOS Chromium 的原生进度条已恢复，本地 ESM／UMD 均从相差 7,390 个通道降为 0，作者显式背景和边框仍生效。Linux Chromium 的原生对照在 `f1224fa` 上还有差异，后续修复按已验平台启用。在 Firefox 和 WebKit 的独立 SVG 图像中也有原生主题差异，继续跟踪可复用的主题绘制路径。[Chromium 原生控件样式选择](https://chromium.googlesource.com/chromium/src/%2B/b2cb08aba4e0b700007339e30c0aa2cd0d21bc1c/third_party/blink/renderer/core/layout/layout_theme.cc) · [Linux CI](https://github.com/bubkoo/html-to-image/actions/runs/50905467928)

[#355](https://github.com/bubkoo/html-to-image/issues/355) 已关闭，README 的下载进度示例已合入 `master`。2.0.5 ESM／UMD 在三引擎通过 18 项真实 HTTP 分段对照。有可用长度时报告 6,210／12,420 和 12,420／12,420 字节。分块传输与 gzip 响应显示已收字节数，三种输出均与原图逐通道一致。[示例](https://github.com/bubkoo/html-to-image/blob/master/README.md#show-image-download-progress-during-export)

[#287](https://github.com/bubkoo/html-to-image/issues/287) 的原应用现网仍以 1080×1080 和 `pixelRatio: 4` 请求 4320×4320。桌面 WebKit 点击原按钮能下载有效 PNG。在同一应用模拟旧 iOS 的 16,777,216 像素限制后，按钮下载 0 B 文件。只改比例为 2 后，恢复 2160×2160 PNG。README 已补充尺寸配置。待在 iPadOS 15.5 设备复测原按钮和比例对照。[原应用](https://clydedz.github.io/tweet-to-image/) · [WebKit 上限](https://bugs.webkit.org/show_bug.cgi?id=271002)

[#383](https://github.com/bubkoo/html-to-image/issues/383) 按原帖的 818×446 CSS 尺寸和 1636×892 Canvas 尺寸运行 G2Plot。数据绘制前，两代包均输出无柱状图的空白图。绘制后，1.11.11 的 WebKit 导出有色像素为 0，2.1.0 的两种格式恢复 508,740 个有色像素，与源 Canvas 逐通道一致。Chromium 的两代包均能导出已绘制的柱形。原 Chromium 故障待用原图表配置和导出时的画布状态复验。

以正式包 1.11.11 和 2.2.5 补做 36 次冷会话首张／第二张导出。三引擎输出均为 1636×892。图表绘制后，WebKit 的 1.11.11 首张为零柱形像素，第二张恢复 508,740 个。2.2.5 的两种构建首张即完整。Firefox 的 521,758 个通道差可由源 Canvas 的 PNG 编解码独立复现，柱形掩膜和透明度一致。白底合成后与页面截图的最大单通道差为 2。原 Chrome／Arch Linux 故障仍需浏览器版本、图表配置与导出时的 Canvas 读回。[三引擎冷态证据](evidence/issue-383-canvas-png-replay.json)

[#374](https://github.com/bubkoo/html-to-image/issues/374) 用表格的真实 HTTP 资源挂起做对照。1.11.11 在三引擎到 650 ms 仍等待。2.1.0 ESM／UMD 在 `timeout: 200` 下于 203–209 ms 拒绝并终止该请求，随后正常导出 72×32 表格。原 300 表循环仍需完整 Promise 收尾代码及挂起时的请求或渲染阶段记录。

用 npm 2.3.1 的 ESM／UMD 在三引擎各顺序导出 300 张表。1,800 次调用中，1,782 张 PNG 的图像、背景及当次表格标识像素正确。18 次注入的超时、主动取消及 HTTP 404 均在下一张同 URL 捕获恢复。12 次挂起响应在写入部分 PNG 数据后由客户端关闭。按原帖展示的代码包裹已成功或已拒绝的捕获，外层 Promise 在 100 ms 观察内均未结算。直接等待 `toBlob` 并在循环内处理单项错误可完成该夹具。原 Windows Brave／Angular 场景仍需完整循环和失败时的请求记录。[批量验收](evidence/issue-374-table-batch-replay.json)

[#255](https://github.com/bubkoo/html-to-image/issues/255) 已找回原 StackBlitz 的 Angular 模块和模板，用声明的 Angular／Material 13.2.1 重建应用。原 Export 按钮在三引擎的 400 和 150 个复选框对照中均下载 654×400 PNG，1.9.0 和 2.2.0 正式包共通过 12 项。原 Windows Firefox 97.0.1 的失败仍需在该版本复验。[原项目](https://stackblitz.com/edit/angular-ivy-bq1svc)

[#486](https://github.com/bubkoo/html-to-image/issues/486) 在两个真实 HTTP 源之间复验了跨域样式和多边形裁切。2.1.0 三引擎均保留页面已应用的裁切。用 `stylesheetFilter` 省略不可读取的样式表后，六个构建包对照均消除字体发现阶段的资源警告。Chromium 与 Firefox 逐通道一致，WebKit 仍有 160 个边缘通道差。原 Google Maps 部分需地图渲染方式和失败图片响应。

以 2.2.5 补做 204 组裁切对照。WebKit 在四种样式表来源的 DPR1 对照中均相差 160 个通道，手写 SVG 图像复现同一边缘差。限定桌面 WebKit 的有界实色多边形，使用 Canvas 的读回上下文后，26 组差异归零。额外 144 组资格对照中有 12 组 WebKit 与原生画面一致，其余 132 组与基线逐通道一致，包括图片插件实际换色、滤镜和显式缩放。原 Google Maps 仍需原页面、渲染方式与失败图片响应。[矩阵与证据](evidence/issue-486-webkit-polygon-readback.json)

[#403](https://github.com/bubkoo/html-to-image/issues/403) 的缩略图代码连续调用三次 `toJpeg`。2.2.0 的静态幻灯片对照中，单次 `stabilizationAttempts: 3` 将捕获的节点处理由 1,092 次降至 364 次，应用图片请求由三次降至一次。三引擎两种包格式的最终 JPEG 字节一致。Windows 的实际编辑器卡顿仍需原页面和性能记录。

[#418](https://github.com/bubkoo/html-to-image/issues/418) 用真实跨域 HTTP 响应复验 `<image xlink:href>`。2.2.0 的三引擎 ESM／UMD 共通过 24 项。允许跨域时绘出源图。资源服务器拒绝跨域时，导出错误带上资源地址和失败原因，`filter` 与 `imagePlaceholder` 均能继续导出。原 `user/gallery/` 路径仍需实际响应来验证其权限和回退。

[#369](https://github.com/bubkoo/html-to-image/issues/369) 的延迟图片对照说明，捕获尺寸依赖图片固有尺寸时，应先等待该图片 `decode()`。2.2.0 三引擎 ESM／UMD 中，自动尺寸在解码前为 0，解码后能输出 64×64。显式给出图片尺寸时，首次调用可自行等待资源并生成相同图像。原报告的多图和 iOS 首次空白仍需当时页面复验。

[#381](https://github.com/bubkoo/html-to-image/issues/381) 用真 Chromium 87.0.4280.0 重放内联样式和作者提出的等价 class 对照。1.11.4 与 2.2.0 正式包均完整保留基础样式，两种用法的导出取样一致。待原故障中的节点样式、浏览器版本及失效属性。[Chromium 快照 812851](https://storage.googleapis.com/chromium-browser-snapshots/Mac/812851/REVISIONS)

[#488](https://github.com/bubkoo/html-to-image/issues/488) 的首张空白已有真机对照。iPhone 16 Pro 的 800×800 PNG 在首次栅格透明，使用 `stabilizationAttempts` 后可得到正确的中心像素。原帖另外两种 SVG 图片和跨域场景仍需原资源 URL、响应头及 Safari 版本。[专项记录](v2-issue-pr-tracker.md)

| 开放事项 | 恢复条件 |
| --- | --- |
| [#338](https://github.com/bubkoo/html-to-image/issues/338) | 当前输出依赖浏览器 DOM 布局、SVG 图像解码和 Canvas。若必须在纯 Node.js 中运行，需确定可接受的排版后端及需要保真的 CSS 子集。 |
| [#329](https://github.com/bubkoo/html-to-image/issues/329) | 当前 HTML 导出嵌在 SVG `foreignObject` 中。需原始 SVG，确认 Figma 和 Illustrator 的图表与 HTML 图例导入行为，以及哪些部分必须可编辑。 |
| [#564](https://github.com/bubkoo/html-to-image/issues/564) | 当前 Capture 冻结一个页面状态。恢复时需明确期望交付可交互文档还是动画帧序列，并提供需要保留的操作或过渡用例。 |
| [#555](https://github.com/bubkoo/html-to-image/issues/555) | npm 1.11.0／2.3.1 的 72 组公开静态片段均可解析 SVG 并解码 PNG。带引用的 60 组绘出两种箭头，独立 `rotate: 45deg` 生效。WebKit DPR1 的 96 个边缘掩膜像素差可由默认 Canvas 独立复现。待原错误 SVG 第 21 行、第 51 列附近内容及最小 DOM/CSS、浏览器版本。[复验](evidence/issue-555-marker-rotate-replay.json) |
| [#565](https://github.com/bubkoo/html-to-image/issues/565) | 需要可公开重放的 JointJS 图和导出选项。原截图可作为比对参考。 |
| [#501](https://github.com/bubkoo/html-to-image/issues/501) | 需要 `data.className` 对应的样式、字体加载状态和 React Flow 的视口变换。用它们区分 `skipFonts: true` 后的字形度量和布局宽度。 |
| [#414](https://github.com/bubkoo/html-to-image/issues/414) | 原调用用 `pixelRatio: 5`。需原图和容器尺寸、设备型号及 Safari 版本，对照实际位图面积、数据图像解码和最终原生画面。 |
| [#464](https://github.com/bubkoo/html-to-image/issues/464)、[#467](https://github.com/bubkoo/html-to-image/issues/467) | 需要原 `mainDiv` 或页面中失败的图片响应，或用 2.1.0 读出的 `error.diagnostic` 资源地址和原因，才能区分请求失败及解码失败。 |
| [#311](https://github.com/bubkoo/html-to-image/issues/311) | 需要 Obsidian／Electron 应用的捕获盒尺寸、字体 URL 协议和具体失败状态，区分字体请求失败与空 Canvas 输出。 |
| [#485](https://github.com/bubkoo/html-to-image/issues/485) | 2.0.5 在桌面 WebKit 用 Blob URL 导出 HTML 图片、SVG `href` 和 `xlink:href` 均保留预期像素。需要原 Safari 17 的失败资源和可重放页面。 |
| [#420](https://github.com/bubkoo/html-to-image/issues/420) | 当前示例部署仍可访问，报告引用的旧导出源码返回 404。原始 iOS 16 环境需记录连续三次导出的资源就绪和各次 PNG 的背景像素。 |
| [#368](https://github.com/bubkoo/html-to-image/issues/368) | 原 Restocks 图片返回 HTTP 530，帖子中的 StockX 图片返回 200 和 JPEG。需恢复原图片响应，再从原页面来源核对 MIME、CORS 和解码。 |
| [#293](https://github.com/bubkoo/html-to-image/issues/293) | 报告使用单独发布的 `html-to-image-clone`。需要以 `html-to-image` 重放同一 DOM、宽高和 macOS 浏览器设置。[npm 包记录](https://www.npmjs.com/package/html-to-image-clone) |
| [#454](https://github.com/bubkoo/html-to-image/issues/454)、[#379](https://github.com/bubkoo/html-to-image/issues/379) | 需要原节点的文字阴影和盒阴影规则及对应 iOS 原生截图。#379 的原站目前返回 429。 |
| [#413](https://github.com/bubkoo/html-to-image/issues/413)、[#349](https://github.com/bubkoo/html-to-image/issues/349) | 需要原地图渲染器、容器尺寸、缩放和图层配置。#413 另需首次和第二次点击时的实际瓦片及覆盖层状态。 |
| [#466](https://github.com/bubkoo/html-to-image/issues/466)、[#438](https://github.com/bubkoo/html-to-image/issues/438)、[#278](https://github.com/bubkoo/html-to-image/issues/278) | 需要调用页面的来源、失败时实际请求地址和响应头。用正式包的资源诊断区分服务器权限与返回数据格式。 |
| [#463](https://github.com/bubkoo/html-to-image/issues/463)、[#291](https://github.com/bubkoo/html-to-image/issues/291) | 需要更新完成后实际进入捕获的 DOM 和选择条件。#463 还需复现嵌套节点的动态样式，#291 需还原条件命中及 React 提交时机。 |
| [#404](https://github.com/bubkoo/html-to-image/issues/404)、[#300](https://github.com/bubkoo/html-to-image/issues/300) | 需要文本原盒、所用字体及捕获后换行处的实际宽度。#404 还需 `filter` 排除的 class 和节点，#300 需有问题那次的 `clientWidth` 与 `scrollHeight`。 |
| [#391](https://github.com/bubkoo/html-to-image/issues/391) | 需要原 Firefox 页面所用 `background-image`、mask 和 Next Image 的进程内资源值及实际响应，以区分下载、解码和合成问题。 |
| [#348](https://github.com/bubkoo/html-to-image/issues/348) | 需要生成时 `setState` 放入的图片类型、解码状态和原 Safari 版本。现有 `link.click()` 片段可用来重放下载。 |
| [#347](https://github.com/bubkoo/html-to-image/issues/347) | V2 已提供 `cloneTimeSliceMs`。需原 Angular PDF 导出节点和长任务分布，区分克隆阶段与序列化停顿。 |
| [#339](https://github.com/bubkoo/html-to-image/issues/339) | 需要有问题的 styled-components 包装、传入捕获的 DOM 引用和原错误信息。 |
| [#331](https://github.com/bubkoo/html-to-image/issues/331)、[#292](https://github.com/bubkoo/html-to-image/issues/292) | 需要初次与再次导出前各自的 DOM、图片和字体就绪状态。#292 还需实际出现问题的 iOS Safari 版本。 |
| [#321](https://github.com/bubkoo/html-to-image/issues/321) | 需要 Capacitor 构建产物中相同的导出调用、页面 URL 协议和 Redmi 8 的 Android 10 WebView 复现。 |
| [#307](https://github.com/bubkoo/html-to-image/issues/307) | 需要 iPadOS 13.7 上的 flex 节点布局和同次导出，以区分源布局和 SVG 图像的居中差异。 |
| [#295](https://github.com/bubkoo/html-to-image/issues/295) | 2.2.0 发布入口未发现 `regeneratorRuntime.mark`、`wrap` 或 `async` 的直接引用。需原 `create-elm-app` 的锁文件、Babel 目标和报错的生产 bundle，区分转译产物和大节点崩溃。 |

远端 `710b0ba` 的进度条与字体筛选用例已通过。Linux Chromium 的原生进度条与独立 SVG 图像在默认和自定义强调色下分别相差 4,472 和 4,764 个通道，重现上一轮的差异。源码检查余下的失败是 Firefox 根外边距用例的 iframe 回收断言。[源码 CI](https://github.com/bubkoo/html-to-image/actions/runs/50909428452)

`6633ecf` 的两次常规源码检查均只失败于同一条 Firefox iframe 回收断言。两次均观察到原生对照已回收、捕获组仍存活。首轮构建包已通过。同提交的失败后观测流水线全绿，这次没有触发回收失败。恢复条件仍是取得发生失败的 Firefox 内容进程及对应的原生所有者引用链。[常规重跑](https://github.com/bubkoo/html-to-image/actions/runs/50911504255/attempts/2) · [失败后观测](https://github.com/bubkoo/html-to-image/actions/runs/50911635041)

`75e74d0` 已通过 CodeQL，常规源码检查再次只失败于 Firefox iframe 回收断言。正式发布仍需通过此门禁。已从同一提交发起新的失败后观测。[常规 CI](https://github.com/bubkoo/html-to-image/actions/runs/50917505637) · [失败后观测](https://github.com/bubkoo/html-to-image/actions/runs/50919616051)

同提交的首轮构建包通过 1,323 项，失败后观测流水线全绿。第二次常规源码检查在 SVG 文档回收用例复现两处失败。无字体案例的捕获组仍存活，带字体案例的原生对照仍存活。[常规重跑](https://github.com/bubkoo/html-to-image/actions/runs/50917505637/attempts/2)

[#296](https://github.com/bubkoo/html-to-image/issues/296) 已恢复原 JSFiddle 源码和按钮。模拟 Safari 15.3 的 CSSOM 省略行为后，1.9.0 在三引擎均丢失原变换位置，2.0.5 两格式的差异数保持原结果。桌面 WebKit 原生截图对照仍有 2,034 个通道差，待用 Safari 15.3 原生环境区分早期 CSSOM 问题和其余绘制偏差。

[#439](https://github.com/bubkoo/html-to-image/issues/439) 已用原 CodePen 的 Alegreya 和 Roboto Flex 复验。字体就绪后，2.0.5 两种格式的两行字形掩膜在三引擎均与页面一致。页面脚本立即导出时仍以字体加载前的宽度取样，生成 732 或 734px 宽的图，而等待后得到 549px。快速配置可先等待 `document.fonts.ready`，原始启动流程的测量时机仍待处理。[原预览](https://cdpn.io/blueset/fullpage/RwvrQyK)

[#378](https://github.com/bubkoo/html-to-image/issues/378) 的三个原段落例已复跑。2.0.5 的 Chromium 字形掩膜与原生一致，WebKit 最多差 1 个字形像素。Firefox 将源节点对齐到物理像素后，三个例子的字形掩膜都归零。仍需复验分数原点下的字形采样和底部 2px 尺寸差。

[#320](https://github.com/bubkoo/html-to-image/issues/320) 的 1920×1080 用例已复现。导出选项调整根盒，百分比子节点仍用原计算尺寸。克隆回调可恢复百分比，实际以目标尺寸排版后再捕获则同时触发容器查询。自动响应式排版需要在目标视口和样式环境中验收。

用正式包 2.3.0 在三引擎补做 90 组对照，覆盖两种宿主视口、两种 DPR、ESM／UMD 及异步挂载。48 组同源隔离视口的报告按 1920×1080 CSS 像素实际排版，媒体查询与容器查询均生效。设 `pixelRatio: 1` 后输出为 1920×1080，同引擎内的解码像素一致。Chromium 和 Firefox 与独立原生截图逐通道一致，WebKit 有 27 个文字边缘像素差异，字形掩膜一致。[尺寸与就绪对照](evidence/issue-320-isolated-viewport.json)

可将应用的同源报表路由放到离屏 iframe。异步报表让路由提供 `reportReady` Promise，等数据和目标 DOM 就绪后再捕获。`waitForFonts` 会等该文档的字体布局。

```js
import { toPng } from 'html-to-image'

async function exportReportAt1920(url) {
  const frame = document.createElement('iframe')
  frame.style.cssText =
    'position:fixed;left:-2100px;top:0;width:1920px;height:1080px;' +
    'border:0;pointer-events:none'
  frame.tabIndex = -1
  frame.setAttribute('aria-hidden', 'true')
  const loaded = new Promise((resolve) => {
    frame.addEventListener('load', resolve, { once: true })
  })
  frame.src = url
  document.body.append(frame)
  try {
    await loaded
    await frame.contentWindow.reportReady
    const report = frame.contentDocument.querySelector('.report')
    if (!report) throw new Error('The report did not render')
    return await toPng(report, {
      pixelRatio: 1,
      waitForFonts: true,
    })
  } finally {
    frame.remove()
  }
}
```

[#213](https://github.com/bubkoo/html-to-image/issues/213) 的程序化字体在 2.0.5 加入 `fontEmbedCSS` 后与三引擎原生截图逐通道一致。浏览器的 `FontFace` 提供描述符和加载状态，自动发现仍需要应用提供字体来源。[CSS Font Loading](https://www.w3.org/TR/css-font-loading-3/#fontface-interface)

[#255](https://github.com/bubkoo/html-to-image/issues/255) 的原 StackBlitz 源码可读，预览没有渲染 Angular 复选框或导出按钮。复验需要可运行的原项目和能重现报错的 Firefox 环境。

[#294](https://github.com/bubkoo/html-to-image/issues/294) 的原图片 URL 返回 HTTP 400。待取得仍可访问的图片和实际 CSS 后对照 `background-image` 与 `img`。

[#306](https://github.com/bubkoo/html-to-image/issues/306) 用 Webpack 3.6.0 的生产压缩分别构建 1.9.0 和 2.0.5。三引擎对 17,000px 的长边均缩到 16,384px，PNG 有效。复验原报的常量赋值错误需要原 loader、压缩配置或构建产物。

[#459](https://github.com/bubkoo/html-to-image/issues/459) 的对照将输出从 480×240 缩到 1×1。Chromium 和 WebKit 上，1.11.11 与 2.0.5 的中间 SVG URL 仍接近 2 MB，返回的 JPEG 则缩到 761–775 字节。复验原报的 Safari 体积差异需要同次捕获的网络记录、原场景和最终文件，分别核对中间请求与返回数据。

## 2026-12-21 资源去重与正式包复验

上一批关闭 29 个 Issue 和两个旧 PR。

| 已关闭 | 验收 |
| --- | --- |
| #425、#313 | 2.0.4 ESM／UMD 在三引擎保留 SVG 外链的版本参数，五种导出均绘出图形。CSS 计数器与各引擎的原生截图逐通道一致。 |
| #281、#455、#435、#686 | 克隆时加入品牌标记可导出 PNG、JPEG、SVG。维护状态已核对，感谢和替代库分享均完成处置。 |
| #508、#535 | Firefox 157 的临时页模拟原报告中缺失的字体描述符属性。1.11.13 重现错误，2.0.4 ESM／UMD 用 CSS 属性接口取得真实字体并导出 95×35 PNG。 |
| #289、#304、#262 | 2.0.4 CDN 脚本与 npm UMD 字节一致，直接加载可用。DOMParser 生成节点插入活动文档后，三引擎输出 72×36 的原色块。旧字体规则类型错误已由 c7a664e 修复，当前类型检查与常规源码检查通过。 |
| #515、#353、#303 | 正式包在三引擎可通过 filter 排除 SVG foreignObject。裁掉显示区域及显式设置克隆尺寸和 display 均可导出隐藏内容。带正确 Content-Type 的无后缀 URL 在加载后可导出。 |
| #431、#469、#548 | 以报告中的 /_next/image 查询参数和 srcset 构造等价请求。1.11.13 单独和合并导出都复用了第一张图片，2.0.4 ESM／UMD 在三引擎保留了红绿蓝三个资源。 |
| #426、#497 | 5 项视觉比较辅助测试通过，1000 像素中的 20 像素错误会被拒绝。原饼图的三个文字标签在 1.11.13 缺失或裁切，2.0.4 ESM／UMD 在三引擎恢复。Firefox 整图与原生一致，Chromium 和 WebKit 有剩余像素差。 |
| #506、#534 | 从 Vue Flow 原示例的截图按钮导出 720×440 PNG，1.11.13 的多余黑色区域在 2.0.4 中消除。远程 @import 样式表中的字体在 2.0.4 ESM／UMD 均嵌入独立 SVG 并改变 PNG 字形。 |
| #333 | 本地构建通过绝对路径 pnpm link 安装到独立消费项目。浏览器打包解析到本地 ESM，指南已记录构建、链接与 tarball 验收。 |
| #502 | 在 Chrome 159 的原生同窗口标签页中复验原 5 秒触发。后台期间动画帧暂停，1.11.13 切回前台才出图，2.0.4 ESM／UMD 在后台即生成正确的 50×50 PNG。 |
| #309、#299 | npm 2.0.4 的 113 份源码映射全部可解析。Xterm.js 6.0.0 的 WebGL 缓冲区保留开关在三引擎复验，开启后 ESM／UMD 的绿色字形像素数与原生一致。 |
| #402 | 用原附件的内联位图复验。WebKit 27.2 用 1.11.5 导出为空白，2.0.4 恢复了原图的 11,568 个深色像素。 |
| #301、#362 | 在独立跨域服务复现 cssRules 拒绝。正式包能继续导出，并报告样式表的网络错误及省略回退。skipFonts 和按 URL 省略单份样式表均在三引擎保留了裁切和像素，也没有触发样式表抓取的跨域错误。 |
| #544 | Chromium 维护者已在原帖关联同一个 Chrome 138 大 DOM 卡顿。此重复项已关闭，原报告 #542 继续跟踪。 |

[#430](https://github.com/bubkoo/html-to-image/pull/430) 已关闭。2.0.4 ESM／UMD 的四个相同无后缀图片在每次捕获中只发起一次库请求，第二次捕获绘出了更新后的响应。全局永久保留旧 Promise 会使后续捕获取得上一次响应。仍保留 [#429](https://github.com/bubkoo/html-to-image/issues/429)，若重复请求来自并发的多次独立捕获，需要原始请求记录和共享取消与缓存的预期。

[PR #442](https://github.com/bubkoo/html-to-image/pull/442) 已关闭。2.0.4 的 URL／kind 资源解析器支持在同一次导出中对私有图片发送凭据、对公共资源省略凭据，ESM／UMD 在 Chromium、Firefox 和 WebKit 上均验得私有图、公用图和实际字形。原 iOS 应用里的偶发白图继续由 [#361](https://github.com/bubkoo/html-to-image/issues/361) 跟踪，恢复时需要原始资源、响应和复现步骤。

[#432](https://github.com/bubkoo/html-to-image/issues/432) 已找回原 StackBlitz 的模板、虚线样式和下载函数。用项目声明的 Ionic 5.0.5 绑定原点击处理，1.11.11 和 2.1.0 ESM／UMD 在三引擎的首张与次张 PNG 都有 807 个黑色边框像素，边框采样逐通道一致。待 Firefox 117 和原应用首次下载时的资源状态，以复现原帖的首张缺失。[原项目](https://stackblitz.com/edit/html-to-image-shadow-3goghm)

[#519](https://github.com/bubkoo/html-to-image/issues/519) 的 Markmap 简化图在旧版和 2.0.4 中均可导出标签。仍需原始 SVG、CSS 主题和输出设置。

[#481](https://github.com/bubkoo/html-to-image/issues/481) 按原 CSS 复现了三引擎的根背景差异。透明 HTML 根会把 body 背景绘制到文档画布，2.0.4 的 body 导出则对背景应用了 body 的 0.5 透明度。对齐根盒时，独立背景层原型在 Chromium 和 Firefox 上逐通道一致，WebKit 仍有缩放差异。后续在 WebKit 中用 Canvas、独立 SVG image 和普通 CSS 背景层复现同一采样差。待验证可等价绘制的 WebKit 路径，以及 body 外边距、定位和显式 HTML 背景的回归。

[#542](https://github.com/bubkoo/html-to-image/issues/542) 用 Chromium 和 240 个元素、240 个继承自定义属性复验，1.11.11 写入 57,840 条变量声明，2.0.4 写入 240 条，生成的 JPEG 均为 400×552。保留原 Chrome 大页面卡顿，待取得原页面规模、CSS 和性能记录。

[#520](https://github.com/bubkoo/html-to-image/issues/520) 的灰色 foreignObject 在简化用例中可由旧版和 V2 导出。恢复时需原 HTML、SVG 及嵌套样式。

[#317](https://github.com/bubkoo/html-to-image/issues/317) 的文字渐变在 Firefox 157 的独立 SVG 图像控制中同样为零彩色像素。Chromium 和 WebKit 能绘出渐变。恢复条件是取得能绘制该输入的 Firefox 原生路径，或明确可验证的文字栅格方案。

[Firefox 专项](https://github.com/bubkoo/html-to-image/actions/runs/50883372919) 在无字体的已打开 SVG 环境重现捕获侧未回收，原生对照已回收。该用例在内容进程的三次循环收集均于同步点前完成。失败后快照看到 Preserved wrapper 路径，另开的 5 项循环收集器记录均通过。还需同次失败的原生图来定位 holder。

[9292e86 常规 CI](https://github.com/bubkoo/html-to-image/actions/runs/50883265842/attempts/1) 的覆盖率和源码检查通过，1323 项构建包测试通过。Chromium 全量冒烟页因累计超过 90 秒失败，npm 自动发布跳过。远端三组外部 SVG 用例约耗时 68 秒，88 秒前仍有定位用例通过。同一提交在本机隔离 Chromium 中的全量冒烟页用时 22.2 秒并通过。[同提交第二轮](https://github.com/bubkoo/html-to-image/actions/runs/50883265842/attempts/2) 的 Firefox 源码检查再次出现根外边距 iframe 捕获侧未回收，原生对照已回收，构建包通过。

[首次推进的远端检查](https://github.com/bubkoo/html-to-image/actions/runs/50893690157) 在新增冒烟循环的 lint 停止。循环按仓库规则修正后，本地 lint、类型与三引擎冒烟均通过。

[#440](https://github.com/bubkoo/html-to-image/issues/440) 的同页 SVG 圆形保留三个独立的颜色上下文。Chromium 和 Firefox 的候选构建包与原生截图逐通道一致。WebKit 恢复了正确颜色与红色描边，仍有 1,148 个通道差异。

[#528](https://github.com/bubkoo/html-to-image/issues/528) 的 WebKit 文字描边由克隆写入默认透明 stroke-color 覆盖。候选保留默认状态及其继承链，ESM／UMD 均从 0 恢复到 1,519 个描边像素，显式透明描边仍透明。Chromium、Firefox 的对照像素数保持一致。完整本地覆盖率 3,737 项，源码 3,616 项均通过。

[Vue Flow 原示例源码](https://github.com/bcakmakoglu/vue-flow/blob/67b652e159b7866eb2edb75d1324614ff7ca5702/examples/vite/src/Screenshot/ScreenshotExample.vue) · [WebKit 文字描边选择逻辑](https://chromium.googlesource.com/external/github.com/WebKit/webkit/+/f6a1d35c9ae3555b89ba2d3677b7366efedefcf1/Source/WebCore/style/computed/StyleComputedStyle.cpp)

## 2026-12-21 CSS 内联 SVG 资源与 Firefox 回收

正式包复验后又关闭 6 个 Issue。当前开放 123 个 Issue、11 个 PR，保留 6 条验收项。

| 已关闭 | 验收 |
| --- | --- |
| [#363](https://github.com/bubkoo/html-to-image/issues/363) | 三引擎中 1.11.11 遗漏了 before 和 after 的红蓝背景。2.0.4 ESM／UMD 两个背景与原生截图逐通道一致。 |
| [#324](https://github.com/bubkoo/html-to-image/issues/324) | 2.0.4 的 exclude 选择器排除了 add-button，保留其余图形并生成有效 JPEG。DOMTokenList 使用 contains 检查类名。 |
| [#416](https://github.com/bubkoo/html-to-image/issues/416) | 2.0.4 ESM／UMD 用原帖的 1rem 偏移后，三引擎的下划线色带都移到 46–48 行，和各自的原生截图一致。auto 对照的色带在 31–35 行。 |
| [#336](https://github.com/bubkoo/html-to-image/issues/336) | 404 图片使用透明 imagePlaceholder 后，2.0.4 ESM／UMD 在 0.5 像素比输出 40×30 PNG，背景像素正确，诊断记录 http 和 placeholder。 |
| [#386](https://github.com/bubkoo/html-to-image/issues/386) | 在 Firefox 157 的临时扩展中加载原报告的内容脚本。测试通过扩展消息触发导出，1.11.5、1.11.6、2.0.4 均生成 480×766 的 PNG、SVG 和 Canvas。 |
| [#428](https://github.com/bubkoo/html-to-image/issues/428) | 原帖 HTML 导出的段落在旧包 1.11.1 被截去大部或全部。2.0.4 ESM／UMD 的段落在三引擎恢复完整，段落区域的深色文字像素与原生截图各自一致。 |

#450 和 #417 的原 SVG 输入均在三个引擎复现。2.0.4 会将数据 URL 内部的 url(#id) 当成外层 CSS 资源，尝试请求不存在的路径。候选改为按 CSS URL 词法读取与替换，三引擎均消除错误请求，并恢复图案与渐变。#450 的 Chromium、Firefox 与原生逐通道一致。#417 的 Firefox 逐通道一致，Chromium 和 WebKit 的代表性渐变样点与原生每通道最多差 1，整图仍有差异。两项待正式包复验。[图案报告](https://github.com/bubkoo/html-to-image/issues/450) [渐变报告](https://github.com/bubkoo/html-to-image/issues/417)

#460 的普通固定定位根节点在旧版和 2.0.4 均返回透明 PNG。候选将左右或上下视口偏移纳入已有的根节点坐标归零，原来的固定定位框与克隆回调写入的偏移均有对照。三引擎的 ESM／UMD 从透明恢复为预期的 70×40 色块，510 项布局测试通过，正式包待验。[固定根节点报告](https://github.com/bubkoo/html-to-image/issues/460)

#439 和 #538 的 CodePen 编辑器在当轮返回 HTTP 403。后续已通过公开预览恢复原字体示例和嵌套边距例，复验见上方记录。[字体报告](https://github.com/bubkoo/html-to-image/issues/439) [嵌套边距报告](https://github.com/bubkoo/html-to-image/issues/538)

371f379 常规 CI 的 Firefox SVG 文档回收阶段出现两条失败。无字体用例的捕获组未回收，有字体用例的原生对照未回收。同提交的观测任务通过，覆盖率和源码阶段各收到 12 条匹配的收集回执，未复现这两条失败。首轮常规 CI 的构建包阶段通过。第二轮源码检查复现外边距 iframe 回收问题，原生对照已回收，捕获组仍存活。Mac Firefox 在隔离进程生成了两组循环收集器记录，外边距测试在这次观测通过，仍需关联 Linux 原断言失败同次的原生持有路径。[常规 CI](https://github.com/bubkoo/html-to-image/actions/runs/50876442472) [诊断任务](https://github.com/bubkoo/html-to-image/actions/runs/50878844961) [Firefox 循环收集器日志](https://firefox-source-docs.mozilla.org/performance/memory/leaked_until_shutdown.html)

## 2026-12-21 同文档 SVG 颜色与正式包复验

本批继续关闭 5 个 Issue。GitHub 当前开放 129 个 Issue、11 个 PR，另有 6 条验收项。

| 已关闭 | 验收 |
| --- | --- |
| [#433](https://github.com/bubkoo/html-to-image/issues/433) | 原 CSS 的 backgroundColor: var(--blue) 在 1.11.13 三引擎渲染为黑色。2.0.4 ESM／UMD 恢复为 RGB(30, 144, 255)。 |
| [#356](https://github.com/bubkoo/html-to-image/issues/356) | 2.0.4 的 ESM／UMD 在三个引擎生成可按 UTF-8 严格解码的 SVG。中文、日文、韩文及 emoji 都保留，XML 可解析。 |
| [#257](https://github.com/bubkoo/html-to-image/issues/257) | npm 1.9.0 的源码映射有 29 条未解析引用。2.0.4 包含 56 个 TypeScript 源文件，ESM、CJS、UMD 的 113 份映射、167 条引用均可解析。 |
| [#323](https://github.com/bubkoo/html-to-image/issues/323) | README 已链接报表示例。三引擎复验预览、PNG／JPEG／SVG 下载、归档样式和资源诊断。 |
| [#532](https://github.com/bubkoo/html-to-image/issues/532) | Firefox 157 访问原帖的 PADDashFormation 页面。1.11.13 和 2.0.4 均导出有内容的 648×356 PNG，未复现 trim 异常。 |

#394 的两枚图标在 2.0.4 都导出为黑色。隐匿的本地 symbol 被复制时，计算后的黑色覆盖了 currentColor。来源样式表可读且没有竞争声明时，修复保留 symbol 的绘制声明，由各个 use 实例继承自己的颜色。原帖在三个引擎的候选 ESM／UMD 恢复红、黄两色。改变首个实例颜色的克隆回调和显式 CSS 黑色覆盖也已复验。WebKit 候选包的颜色像素计数与原生截图仍有小幅差异。Issue 保留到正式包读回。[原报告](https://github.com/bubkoo/html-to-image/issues/394) [SVG 样式继承](https://www.w3.org/TR/SVG2/struct.html#UseStyleInheritance)

#470 的原页默认插槽标题和页脚已在 2.0.4 的三个引擎复验，进度条默认配色仍与原生截图不同。恢复条件是目标浏览器可读取的部件颜色和几何，或可以逐像素验证的原生等价绘制。#524 的原帖精简 g 示例在 1.11.11、1.11.13、2.0.4 都绘出绿色矩形，恢复条件是可以重现原截图的 DOM、样式及浏览器输入。[进度条报告](https://github.com/bubkoo/html-to-image/issues/470) [图形组报告](https://github.com/bubkoo/html-to-image/issues/524)

#394 候选本地覆盖率 3,721 项、源码 3,601 项、构建及安装包检查通过。#687 的 84d7d64 与先前 b665393 的两轮远端源码检查均观察到 Firefox 外边距 iframe 回收断言失败，捕获组未回收。#394 与 #687 由新的主分支提交合并验收。整合后的 400 路径对照在三引擎分别从 246.7、212.5、190 ms 降到 177.6、143.5、101.5 ms，PNG 像素和 SVG 文本一致。颜色交替对照的耗时变化小于 3%。Firefox 仍需同次失败的原生持有链。[性能提交 CI](https://github.com/bubkoo/html-to-image/actions/runs/50872563157) [此前的 CI 重跑](https://github.com/bubkoo/html-to-image/actions/runs/50867913475/attempts/2)

## 2026-12-21 SVG 样式复制与正式包复验

复验后开放 134 个 Issue、11 个 PR，6 条验收项继续按各自恢复条件跟踪。

| 已关闭 | 正式包 2.0.4 验收 |
| --- | --- |
| [#516](https://github.com/bubkoo/html-to-image/issues/516) | 用 JSontree 的 cde2580 提交，通过原 PNG／SVG 下载入口对照 1.11.11、1.11.13 和 2.0.4。1.11.13 的颜色丢失在三引擎复现，2.0.4 恢复分支颜色和 SVG 的 16 条路径、8 个标签。PNG 均为 905×718。 |
| [#277](https://github.com/bubkoo/html-to-image/issues/277) | ESM／UMD 在三引擎保存脚本更新的第二项选择。导出像素与直接声明第二项的对照一致，来源节点仍保留原来的 HTML 属性。 |
| [#334](https://github.com/bubkoo/html-to-image/issues/334) | 使用原帖 600×600 渐变与遮罩 CSS，补入同源三角形 alert.svg。1.10.8 的 PNG 全透明，2.0.4 在三引擎中心显示原渐变、遮罩外保持透明。WebKit 与白底原生截图一致，Chromium 和 Firefox 仍有合成差异。 |
| [#409](https://github.com/bubkoo/html-to-image/pull/409) | Stackticon 原流程已有尺寸对照。正式 ESM／UMD 在 DPR 1、2、3 默认按有效 DPR 输出，pixelRatio 设为 1 时都为 700×260，指定另一组画布尺寸时可输出 350×130。历史截图中的高度仍需当时的选图及设备输入才能复现。 |
| [#577](https://github.com/bubkoo/html-to-image/pull/577) | 原 PR 的 200×80、20px 周期 CSS 在三引擎 ESM／UMD 保留 SVG 声明及八条红蓝色带。关联 #571 保留开放，等待原 Vite／Linaria 页面复现。 |

#687 的 400 片同样式 SVG 路径用例使用正式 2.0.4 与候选 UMD 交错采样。预热两次、测八次，Chromium、Firefox、WebKit 的导出中位耗时分别为 219.35→180.15、210.5→139、186→102 ms。800×800 PNG 像素及 SVG 文本在每个引擎内一致。颜色交替的对照为 219.25→218.2、215→217.5、189→190 ms，输出也一致。采用同父级样式副本，连续三次比较失败后恢复常规复制。原报告的 Pixel 6 WebView 和 iPhone 11 Safari 应用仍待作者复测。[性能报告](https://github.com/bubkoo/html-to-image/issues/687)

候选本地覆盖率 3,718 项通过，源码复跑 3,598 项通过，构建包 SVG 定向回归 18 项通过。源码首轮和 b665393 的远端首轮均遇到已知 Firefox 外边距 iframe 回收断言失败。b665393 的构建包、两个贡献者名单任务和 CodeQL 通过，整轮 CI 已发起同提交重跑。[首轮 CI](https://github.com/bubkoo/html-to-image/actions/runs/50867913475/attempts/1) [重跑](https://github.com/bubkoo/html-to-image/actions/runs/50867913475/attempts/2)

## 2026-12-21 正式包契约与贡献者更新 CI

2.0.4 的 ESM 和 UMD 在 Mac Chromium 156、Firefox 157、WebKit 27.2 通过下列复核，关闭 7 个 Issue。开放数为 137 个 Issue、13 个 PR。

| 已关闭 | 验收 |
| --- | --- |
| [#543](https://github.com/bubkoo/html-to-image/issues/543) | 直接导出 srcdoc iframe 与导出它的祖先。1.11.11／1.11.13 的 SVG 各含两份内容，2.0.4 各保留一份，绿色内容及下方白底像素正确。 |
| [#527](https://github.com/bubkoo/html-to-image/issues/527) | TypeScript 4.9.5 和 5.9.3 从安装包解析 ESM、CJS 引用，toPng 和 toJpeg 均接受 SVGElement。三引擎用 SVG 根导出 36×24 PNG 和 JPEG。 |
| [#503](https://github.com/bubkoo/html-to-image/issues/503) / [#399](https://github.com/bubkoo/html-to-image/issues/399) | 同次捕获按 URL 为私有图片与公开图片、字体选择凭据。含固定查询串的可缓存资源发出重新验证请求，保留完整 URL，并把缓存预热的红色替换为新响应的蓝色。 |
| [#458](https://github.com/bubkoo/html-to-image/issues/458) | toBlob 指定 image/jpeg 后，Blob 类型及二进制标记均为 JPEG。旧包返回 PNG。 |
| [#457](https://github.com/bubkoo/html-to-image/issues/457) | 等待 onClone 回调完成后再导出，副本由红色变蓝，来源 DOM 保留原样。 |
| [#529](https://github.com/bubkoo/html-to-image/issues/529) | 当前 textarea 克隆路径写入文本节点，包含尖括号和 & 的普通值在生成 SVG 中保持字面文本。 |

#465 继续开放。2.0.4 的 WebP 请求在 Chromium／Firefox 返回 WebP，WebKit 的原生 Canvas 编码器及库均返回 PNG。恢复条件是目标 WebKit 有可验证的 WebP 编码路径。React Flow 离线回归复验通过，原 StackBlitz 和 JSontree 的报告按各自应用继续回放。[WebP 请求](https://github.com/bubkoo/html-to-image/issues/465) [React Flow 报告](https://github.com/bubkoo/html-to-image/issues/496) [JSontree 报告](https://github.com/bubkoo/html-to-image/issues/516)

贡献者和作者更新产生的提交会进入常规 CI。此前 #688 合入后，两个名单提交跳过了 CI，master 更新到了没有对应 CI 的提交。调整两个动作的提交消息后，实际发生的名单更新会触发主分支检查，发版可核对最新提交。[原提交对照](https://github.com/bubkoo/html-to-image/compare/8b441742ea7dd2f3f38e884a99b80123360d953f...0051ae83f4a67d64478a069a9742a2b8da0e4334)

## 2026-12-21 旧 PR 的 V2 替代路径

本批从 155 个开放 Issue、26 个开放 PR 推进到 144 个开放 Issue、13 个开放 PR。关闭 11 个 Issue，合入 #688，关闭另外 12 个旧 PR。

用 npm 2.0.2 的 ESM 和 UMD 在 Chromium、Firefox 和 WebKit 复验后，关闭 12 个已由 V2 覆盖的旧 PR。

| 已关闭的旧 PR | 验收结果 |
| --- | --- |
| [#393](https://github.com/bubkoo/html-to-image/pull/393) / [#499](https://github.com/bubkoo/html-to-image/pull/499) | 定义位于导出根之外。标准 href 和 xlink:href 各自绘制正确，同时存在时采用 href。1.11.13 在两个标准 href 样例中遗漏图形。关联 [#392](https://github.com/bubkoo/html-to-image/issues/392) 已关闭。 |
| [#400](https://github.com/bubkoo/html-to-image/pull/400) | fetchRequestInit.cache 设为 no-cache 时向真实测试服务发出重新验证请求，读取更新后的蓝色资源，输入 RequestInit 保留原值。 |
| [#560](https://github.com/bubkoo/html-to-image/pull/560) | 单次捕获中三个共享资源只发起一次捕获请求。释放快照及渲染器后不能再使用旧对象，新捕获取得更新资源。原 20 MB 应用的进程内存仍缺测量。 |
| [#401](https://github.com/bubkoo/html-to-image/pull/401) | 在设置 src 并完成加载后调用原生 decode。对已加载的有效图像让 decode 拒绝后，仍返回预期像素。 |
| [#443](https://github.com/bubkoo/html-to-image/pull/443) | 同一次捕获中，私有图片携带凭据，公开图片和字体使用按 URL 选择的不携带凭据路径。实际 HTTP 和三处输出像素均通过。 |
| [#568](https://github.com/bubkoo/html-to-image/pull/568) | srcdoc 内容节点、iframe 和祖先导出，以及嵌套字体、相对 URL 和字体 CSS 复用的八组字体像素对照均通过。 |
| [#511](https://github.com/bubkoo/html-to-image/pull/511) | 1.11.13 把 20.75px 写成 19.9px。2.0.2 两种构建保留 20.75px。关联 [#415](https://github.com/bubkoo/html-to-image/issues/415) 已关闭。 |
| [#581](https://github.com/bubkoo/html-to-image/pull/581) | SVG text 属性、行内样式、继承字体，分别在 SVG 根与外层 HTML 捕获，共六组。自动嵌入、显式字体与跳过字体对照均得到预期像素。 |
| [#575](https://github.com/bubkoo/html-to-image/pull/575) | 原 PR 的 CSS var() 矩形样例在 1.11.13 导出为黑色。2.0.2 将 fill 冻结为解析后的颜色，像素恢复绿色。 |
| [#533](https://github.com/bubkoo/html-to-image/pull/533) | 控制测试暂停 requestAnimationFrame 回调。1.11.13 发出一次请求并等待。2.0.2 在三引擎直接完成 PNG 导出。 |
| [#482](https://github.com/bubkoo/html-to-image/pull/482) | 损坏图片通过异步错误回调恢复为绿色输出，原 DOM 保留。调用方的恢复回调若拒绝，原错误仍传给调用方。 |

#557 的内容与库的维护无关，已关闭。[Issue](https://github.com/bubkoo/html-to-image/issues/557)

#429／#430 仍缺能区分单次捕获与并发独立捕获的原请求记录。单次捕获的去重已在 ESM、UMD 复验。#502／#533 的历史 Chrome 158 证据已经观察到原生后台暂停动画帧。此次自动化的新会话切换标签后仍报告 visible，需能进入真实后台且动画帧暂停的会话复验正式包。[请求报告](https://github.com/bubkoo/html-to-image/issues/429) [后台导出回执](evidence/pr533-native-tabs-89d.json)

#534 当时仍待原应用的字体字节和页面复验。#500 的原 CodeSandbox 预览当时返回 HTTP 400，后续通过站点的预览提示进入，并已在 2.0.5 上完成正式包复验。[字体报告](https://github.com/bubkoo/html-to-image/issues/534) [图表报告](https://github.com/bubkoo/html-to-image/issues/500)

## 2026-12-21 正式包 Issue 复验与 SVG 性能

使用 npm 正式包 2.0.2，在 Mac Chromium 156、Firefox 157 和 WebKit 27.2 对照旧发布包，共复验并关闭 8 个 Issue。

| 已关闭 | 正式包复验 |
| --- | --- |
| [#594](https://github.com/bubkoo/html-to-image/issues/594) / [#475](https://github.com/bubkoo/html-to-image/issues/475) | 原帖页面的 860×640 PNG 从红色第 1–4 行恢复为绿色第 5–8 行。源滚动值保持 200，即滚动到底部。 |
| [#388](https://github.com/bubkoo/html-to-image/issues/388) | 复现设有最大高度的聊天区。滚动到底部后，auto 和 hidden 两组均从旧版的顶部内容恢复为底部消息，导出前后源滚动值为 60。 |
| [#579](https://github.com/bubkoo/html-to-image/issues/579) | 同文档绝对、根相对和片段 URL，分别通过 SVG 属性、行内样式、样式表添加。每个引擎的 9 组裁剪、保留区颜色及序列化片段均符合预期。 |
| [#578](https://github.com/bubkoo/html-to-image/issues/578) / [#570](https://github.com/bubkoo/html-to-image/issues/570) | 旧包遇到四个非法 XML 控制字符和两种非法 XML 注释均在生成 PNG 前报错。2.0.2 均导出有效的 220×90 PNG，原 DOM 内容保留。 |
| [#553](https://github.com/bubkoo/html-to-image/issues/553) | 两层 CSS 1280×720、位图 1920×1080 的 Canvas 在 DPR 1.5 下导出。旧版只返回 3,686,400 个 RGBA 字节。2.0.2 返回完整的 8,294,400 字节，与 PNG 解码逐通道一致。pixelRatio 设为 1 时两种输出均为 1280×720。 |
| [#558](https://github.com/bubkoo/html-to-image/issues/558) | 按报告中的 /home、样式表和两条相对导入路径复现。旧包错误请求文档根的两条 CSS。2.0.2 对替代字体的路径和 JPEG 像素复验通过，两份字体均嵌入，无错误路径请求。 |

#688 已合入 8b44174。#687 的 400 路径复现使用 2.0.2 与候选 UMD 交错采样，每组预热两次、测八次。Chromium、Firefox、WebKit 的中位耗时分别为 399.4→272.35、264.5→220.5、208.5→195 ms，800×800 输出逐通道一致。候选构建树与合并提交一致，本地覆盖率 3,715 项、源码 3,595 项及 15 项构建回归通过。继续保留 #687，SVG 子元素样式写入量仍需在像素一致和捕获取消回归通过的条件下优化。[合并记录](https://github.com/bubkoo/html-to-image/pull/688) [性能报告](https://github.com/bubkoo/html-to-image/issues/687)

#571 的原帖渐变 CSS 在 Firefox 157 里，1.11.13 和 2.0.2 的 PNG 均与原生截图零差。恢复条件是原 Vite/Linaria 布局、影响渐变的尺寸或使用原报告 Firefox 146 的稳定失败。#552 已按原描述复现直接子元素外边距折叠，2.0.5 正式包验收见本日发布记录。[渐变报告](https://github.com/bubkoo/html-to-image/issues/571) [外边距报告](https://github.com/bubkoo/html-to-image/issues/552)

合并提交 8b44174 的首轮 CI 在 Firefox 源 iframe 回收断言出现间歇失败。相同源码的 3b16ac4 通过完整远端 CI，构建包 1,324 项通过。#688 随 2.0.4 自动发布到 npm latest，正式包与流水线验收包逐字节一致。[合并提交 CI](https://github.com/bubkoo/html-to-image/actions/runs/50857604420) [发布提交 CI](https://github.com/bubkoo/html-to-image/actions/runs/50858507810) [发布流水线](https://github.com/bubkoo/html-to-image/actions/runs/50863096039)

合并后贡献者自动化在 master 追加两个带 [skip ci] 的名单提交 0051ae8 和 eee1e8e，源树与 8b44174 一致。发版按最新 master 的常规 CI 核对。[提交对照](https://github.com/bubkoo/html-to-image/compare/8b441742ea7dd2f3f38e884a99b80123360d953f...0051ae83f4a67d64478a069a9742a2b8da0e4334)

## 2026-12-21 六项验收复核

本轮从 V2.0.1 对应的源码 `68c3231` 开始复核。已覆盖的限定场景和仍待验证的边界均记录在表中。

| 验收项 | 本轮结果 | 剩余验收条件 |
| --- | --- | --- |
| 外部 SVG（#585 / #427） | Mac WebKit 27.2 DPR2 的合格静态 SVG 使用纯二维等比 `transform: scale(1.125)` 时，ESM/UMD 从 799 个差异通道归零。独立 scale 以及带平移、非等比矩阵的对照通过。 | 旋转、非等比、偏离设备像素网格、动态实例、文件样式组合和 iPhone 分数采样仍需稳定的原生像素对照及可读取的几何或绘制依据。 |
| 原生滚动条（#376 / #407 / #408） | Mac Chromium 156 DPR1 的空闲纵向自定义滚动条，轨道一层内阴影加一层外阴影由 6 个差异通道归零。ESM/UMD 双内阴影和相反方向双外阴影与原生截图均无像素差异，公共 SVG 保留原输出。 | 悬停、拖动、视口及双轴配对仍需可读取的原生状态、几何或等价像素证据。 |
| 响应式图片（#504） | Mac WebKit 27.2 DPR2 的像素对齐衬层无边框和内边距时，两组等价背景盒裁区各从 25,061 个通道差归零。单层 `no-repeat` 的 7px / -4px 偏移在源与冻结副本的生效位置相同时从 20,871 归零。两组区外均无额外差异。 | 分数 CSS 偏移仍缺可预测的采样依据。`7.5px` 已对齐设备像素，试验读回仍有 25,064 个通道差。复杂混合、实际不同的背景盒及历史密度需独立的原生像素对照。 |
| Firefox 对象回收 | Mac Firefox 原样复跑 6 次通过。Linux 在 `734906d` 的常规 CI 首轮再现捕获组未回收，同提交重跑通过。专项运行也复现，并记录同次堆快照。排除调试器和 WeakRef 路径后，剩一条指向文档的原生 `Preserved wrapper` 边。[同次失败回执](https://github.com/bubkoo/html-to-image/actions/runs/50827113221/artifacts/17449488857) | v10 快照未采集循环收集器图，无法追到 wrapper 的原生所有者。恢复时需要在同一次失败、同一 Firefox 内容进程中，把 holder 关联到循环收集器持有链或等价的原生引用证据。 |
| 超大图区域导出（#473） | 1024×18000 的 900 个普通流不透明行在 V2.0.1 基线中触发整图尺寸拒绝，修复后 Mac 上三引擎 ESM/UMD 各两块 1024×500 分片与原生截图零差，仅创建两个分片 Canvas，无 SVG 解码。多列、保留空白及混合定位继续走普通路径。 | 复杂页面仍需明确目标设备、尺寸和峰值内存预算，并对照原生或整图裁切像素，测量区域导出的实际峰值分配。 |
| Safari 视频（#451） | iPhone Safari 27.2 / iOS 27.2.1 DPR3 已用 USB 复验 6883dba 的 ESM/UMD。格子放大零差。960×540 纹理缩小的生产输出差 578,267 个通道，试验路径剩 605 个，最大差 1。视频、PNG 和 VideoFrame 在原尺寸对照均为 0。 | 分数缩小仍需取得可预测原生采样的信号，并用同帧真机原生截图对照。海报仍需能区分实际显示海报和背景的公开信号。 |

#473 的 Linux WebKit 复验在 DPR1 原始截图中定位到同一个差异，视口 (0, 0) 的红通道为 217，预期为 255。两张截图的其它裁区通道与预期一致，两个导出分片也与预期色带逐通道一致。回归将完整分片放在视口内侧，按设备像素读取，保留原生零差与独立色带断言。最终提交 `734906d` 的 Linux 三引擎 ESM／UMD 分片对照全部通过，完整构建包矩阵 1,324 项通过。[原始截图对照](https://github.com/bubkoo/html-to-image/actions/runs/50818754251) [同提交 CI 重跑](https://github.com/bubkoo/html-to-image/actions/runs/50824736342/attempts/2)

本轮修复的 5 个场景已随 `2.0.2` 自动发布。npm `latest` 的包与流水线留档逐字节一致，`v2.0.2` 标签指向通过验收的 `734906d`。[自动发布回执](https://github.com/bubkoo/html-to-image/actions/runs/50834384485)

## 2026-12-20 阶段暂停与恢复条件

阶段性暂停时保留 6 条验收项。恢复时按下表逐项复核。[结构化台账](evidence/open-pr-current-audit.json)

| 验收项 | 阻塞原因 | 恢复条件 |
| --- | --- | --- |
| 外部 SVG（#585 / #427） | 动态实例、文件样式组合、其他 CSS 变换和非网格坐标缺少能稳定解释当前页面绘制和像素落格的信号。 | 取得能稳定对照原生画面和导出结果的最小复现，或获得可读取的原生绘制及落格信号。涉及 iPhone 分数起点时用真机对照。 |
| 原生滚动条（#376 / #407 / #408，关联 #345 / #81） | 公开 CSSOM 和命中状态不足以区分受测的滑块悬停、拖动与轨道状态，多阴影合成和视口滚动条配对也缺少原生依据。 | 取得对应浏览器可读取的部件状态、几何或等价像素采样，能用原生对照区分目标状态及相关静止、交互或双轴场景。 |
| 响应式图片（#504） | 复杂混合、其他背景几何及缺少可测边缘的历史分数密度，仍缺原生合成或采样依据。 | 取得能隔离目标图层或测出所选图片密度的最小复现，或取得可读取的原生合成、密度和落格信号，以同一输入对照截图与导出像素。 |
| Firefox 对象回收 | 生命周期断言偶发失败，现有记录缺少失败同次的持有链，诊断器本身也可能持有待回收对象。 | 在同一次常规测试失败中记录未回收对象和堆引用图，排除诊断器强引用后，找到从 GC root 到该对象的持有路径。 |
| 超大图区域导出（#473） | 按需区域接口已可用，复杂内容仍从整图栅格裁切，受完整位图的分配成本和浏览器画布上限约束。 | 明确目标页面、设备、图片尺寸和峰值内存预算后恢复方案评估，以整图裁切对照像素并实测区域导出的峰值内存。 |
| Safari 视频（#451） | iPhone 分数缩小与原生采样仍有差异，普通 URL 海报的可见状态在已测场景里无法从公开媒体状态区分。 | 缩小场景需可读取的原生采样信号，或能按公开输入限定适用范围的稳定真机复现。海报场景需能区分正在显示海报与已切到视频帧的信号，并用原生画面对照。 |

## 2026-12-19 #685 自动缩放诊断

当前仍有 6 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #685 的完整 Canvas 自动缩小诊断已合入：当请求位图超过浏览器上限而被缩小时，`capture.diagnostics` 与 `onEvent` 发出同一条 `canvas-auto-scaled` 警告，包含位图请求尺寸和实际尺寸；`skipAutoScale` 不触发该警告，CSS 尺寸和像素输出不变。三引擎源码回归、正式 ESM／UMD 构建包回归、完整本地检查及[远端 CI 50494576377](https://github.com/bubkoo/html-to-image/actions/runs/50494576377) 通过。

## 2026-12-17 #473 与 #659 生产修复

当前仍有 6 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #473 已合入 `capture.toCanvas({ region })`，按源图 CSS 坐标返回独立可写区域 Canvas；纯色绝对定位行带不解码整图，复杂内容从冻结整图裁取。`64d6284` 修正整图与区域均直接复制冻结像素，三引擎源码 18 项和正式 ESM／UMD 6 项通过；远端 Linux WebKit 的整图与区域独立 Canvas 读回按当前测试门禁允许最大 5 级单通道差，已与复制结果对照分离记录，不能宣称三引擎逐像素完全一致。
- #659 的生产接线和真机条件已闭环：`85e552f` 仅在合格 iOS DPR3 同尺寸回调路径记录分数固定节点，将同一映射表挂到 `fixedHooks.fractional`，并接受纯平移矩阵的默认中心 `transform-origin`。真实 iPhone Safari 27.2 DPR3 目标样本的可见视口参考由基线 65,475 个通道差降为新 ESM/UMD 0 差；元素截图相位差仍单列为 306。本地覆盖率 3,684 项、源码 3,565 项、构建包 1,379 项及类型/lint/包烟测通过；[远端 CI 50247199215](https://github.com/bubkoo/html-to-image/actions/runs/50247199215) 对 `20a0887` 的完整流程通过。[真机回执](evidence/pr659-iphone-fractional-fold-c12b38d-raw.tar.gz)
- #504 的零位置 `background-repeat: no-repeat` 本地径向图片衬底已由 `f69eeae` 支持，非零偏移和多图层继续回退；三引擎源码 73 项和桌面 WebKit ESM／UMD 构建包 2 项通过。
- #585／#427 的外部 SVG 剩余边界暂未形成可合入缺陷；动态实例、文件样式组合、其他 CSS 变换、非布局网格坐标和 iPhone 分数起点需要具体失败 fixture 或 Safari 原生绘制／落格信号。
- #376／#407／#408 的多阴影、活动滑块和视口配对需要浏览器原生部件状态或等价采样信号；现有滚动条源码测试通过，但不能据此宣称完整保真。

## 2026-12-16 SVG 缩放、图片合成与分片验证

仍有 7 条验收待办。[待办索引](evidence/open-pr-current-audit.json)

- #585／#427 保留 Mac WebKit DPR2 合格静态 SVG 的均匀 CSS 缩放。24 组原生对照归零，24 组旋转和非网格负控保持基准像素。[像素和回放](evidence/pr585-uniform-css-scale-native-clip-01d017c-raw.tar.gz)
- #504 在已验证的不透明根和局部衬底上保留原生图片合成。三组整图从 31,010、21,149、23,082 个差异通道归零。独立定位的径向衬底在裁区从 26,282 归零，区外保持原栅格。下方有文本的对照仍走原路径。ESM、UMD 的公开 SVG 一致。[像素和构建回执](evidence/pr504-opaque-root-paint-stack-b3f8579-raw.tar.gz)
- #473 已选定按源图坐标逐块导出，由调用方按需消费。Chromium 加留边的短视口通过四组原生对照，WebKit 的复杂输入需要从完整生产栅格裁切才能通过这批对照。后者仍有整图分配成本，公开接口的候选仍在验收。[Chromium 数据](evidence/pr473-chromium-padded-viewport-01d017c-raw.tar.gz) · [WebKit 数据](evidence/pr473-webkit-region-fallback-b3f8579-raw.tar.gz)
- Firefox 复现两种历史 SVG owner 回收失败。两次诊断回复分别晚到 940ms 和 1,734ms。诊断工具现在会保存同次晚到的引用图，原测试的回收次数和断言时机保留。当前仍待真实持有路径。[远端回执](https://github.com/bubkoo/html-to-image/actions/runs/49709352978) · [失败原件](evidence/firefox-owner-postfailure-ab9da12-raw.tar.gz) · [工具回归](evidence/firefox-owner-late-result-ab9da12-raw.tar.gz)
- #659 在真实 iPhone Safari 27.2 DPR3 上对照可见视口。先前的定位候选还差 255、306 个通道，私有 SVG 的位置折算原型在两组、两种构建中归零。生产路径接入和真机复验待完成。[真机诊断回执](evidence/pr659-iphone-fractional-raster-fold-b3f8579-raw.tar.gz)

## 2026-12-16 Firefox 同高度分片与外边距回收

仍有 7 条验收待办。[待办索引](evidence/open-pr-current-audit.json)

- #473 在 Firefox 157 以相同源高度和截图坐标复验。20,000px 与 24,576px 两档的 72×99 短视口均与各自原生截图逐字节一致。跨高度的 216 个红通道差以及相对独立短 SVG 的 38 个通道差，在原生参考中同样出现。[原生截图和回放](evidence/pr473-firefox-matched-height-01d017c-raw.tar.gz)
- Firefox 的失败后诊断复现了保留外边距快照时原生对照已回收、被捕获文档仍存活。该用例已接入原三次 GC 后的取证入口。正常路径和人为持有来源文档的失败路径均已验证。真实失败的持有路径待同次采样。[诊断运行](https://github.com/bubkoo/html-to-image/actions/runs/49705807716) · [前后对照](evidence/firefox-root-margin-postfailure-01d017c-raw.tar.gz)

## 2026-12-16 七条验收的并行复验

七条待办均已缩小范围。具体反例和继续验证所需的条件见[待办索引](evidence/open-pr-current-audit.json)。

- #585／#427 的合格 Mac WebKit DPR2 静态 SVG 覆盖九种 `preserveAspectRatio` 对齐、`meet`／`slice` 和视口裁切。旧构建在 288 组中有 272 组出现像素差，两个新构建全部归零。CSS 变换和非布局网格坐标的 12 组回退对照通过。[原生回放](evidence/pr585-standard-viewbox-alignment-1263664-raw.tar.gz)
- #345／#408 的 Mac Chromium DPR1 静态滚动条支持单个外阴影轨道。圆角、透明、阴影扩展及前景覆盖共八组整图与原生逐通道一致。[原生前后对照](evidence/pr345-outset-track-shadow-1263664-raw.tar.gz)
- #504 补齐 Mac WebKit DPR2 中合格的不透明多层径向衬底，以及不透明根背景下仅隔一个半透明衬底的图片。多层两组图片裁区归零，半透明两组整图归零。[原生像素与对照](evidence/pr504-complex-picture-backing-1263664-raw.tar.gz)
- #659 的整数外部与局部固定锚点混排、仅有局部固定锚点两组，在真实 iPhone Safari 27.2 DPR3 上分别从 231,939 和 217,818 个差异通道归零。ESM、UMD 的独立补丁和整合版本均复验通过。[真机回执](evidence/pr659-nested-fixed-anchor-iphone-1263664-raw.tar.gz)
- #659 补齐固定子节点自身的整数平移。真实 iPhone 上，视口锚点、树外包含块及回调写回原值的三组对照分别从 212,931、211,851、65,475 个通道差归零。两种构建均通过位置和变换回调。分数平移对照的 RGBA 和冻结 SVG 与基准一致。[真机和桌面回执](evidence/pr659-fixed-own-integer-translate-1263664-raw.tar.gz)
- 释放 SVG 测量文档借入的脚本字体。测量文档仍被持有时，Chromium 和 Firefox 的来源文档恢复回收，WebKit 的借入字体从 1 项降到 0。旧 CI 中另外两类间歇失败仍需各自同次回执。[前后回收对照](evidence/firefox-owner-script-fonts-1263664-raw.tar.gz)
- 本地 Chromium 的 GC 测试复现了测试工具丢失仍在运行的 iframe 记录时的报错。同步改为核对当前会话的同一份 runner 文档后，两项注入故障的用例通过，真实移除、替换和重载仍会失败。[测试桥复验](evidence/chromium-gc-runner-document-7fb26e7-raw.tar.gz)
- #473 的透明长图省一次完整 XML 解析。401 节点的 96×8000 夹具在三引擎导出相同 RGBA 和 SVG，单次数据量减少 238 万至 292 万字符。轮换对照的渲染中位数从 128.6、67、88ms 降至 70.6、48、59ms，依次对应 Chromium、Firefox、WebKit。[复跑与原始样本](evidence/pr473-transparent-raster-parse-1263664-raw.tar.gz)
- #451 的 iPhone DPR3 分数方角居中 `contain` 放大，在两段暂停素材上分别从 649,119 和 577,100 个差异通道归零。整合 ESM、UMD 公开 SVG 与基准一致。分数缩小的生产像素保持基准，诊断路径仍有 605 个通道差，海报仍缺原生可见状态。[真机及采样对照](evidence/pr451-iphone-fractional-sampling-1263664-raw.tar.gz)

## 2026-12-16 SVG 缩放、长图分片与回收验证

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #585／#427 在 Mac WebKit 27.2 DPR2 保留合格静态 SVG 的非单位 `viewBox` 映射。横向缩小、均匀放大、纵向缩小并触及裁边，在外部图案能力开关、白黑底和 ESM／UMD 的 24 组原生对照均归零。带留边、旋转、非布局网格位移及 CSS 缩放的 16 组负控保持原像素。[前后像素和回放](evidence/pr585-static-viewbox-scale-48fbfb3-raw.tar.gz)
- #585／#427 在同一 Mac DPR2 路径补齐居中 `meet` 的横向和纵向留边。显式和缺省设置均有原生对照，覆盖外部图案能力开关、白黑底和 ESM／UMD，16 组差异归零。[原生像素与正式构建回归](evidence/pr585-centered-viewbox-meet-e307262-raw.tar.gz)
- #81 的离线原件在两版 Mac Chromium 中复现了滑块悬停和拖拽的 2,724 个通道差。命中链、滚动条 CSSOM 及元素状态无法区分轨道与滑块悬停。Chrome 159 静止轨道的 72 个差异可由局部绘制归零，半透明前景以及双轴、双侧留槽对照限定了适用范围。[原件、原生事件和像素](evidence/pr81-original-state-48fbfb3-raw.tar.gz)
- Chrome 159 的合格静止经典滚动条从已解码 SVG 读取 15×180 的不透明条带。#81 原页的静止、指针离开、Tab 聚焦和可信点击在 ESM／UMD 中各从 72 个差异通道归零。半透明前景、半透明祖先、活动滑块、双轴和双侧留槽均有原生对照。[原生像素和失败回退](evidence/pr81-default-scrollbar-34cc991-raw.tar.gz)
- Firefox 的同次诊断可关联原有回收回执、候选 frame 及失败角色的堆引用。Mac 正控在四份快照中读到预先设置的强引用，原样寿命测试的 12 条回执全部关联。真实 CI 失败的持有根待同次采样。[诊断校验](evidence/firefox-owner-combined-48fbfb3.json) · [复跑配置](../scripts/css-animation-gc-witness/README.md)
- `1a9dd92` 的常规 CI 再次复现无字体 owner 仍持有来源和有字体原生对照仍存活，构建包及 CodeQL 通过。同版本联合诊断的覆盖和源码各匹配 12 条回执和 10 个 frame，目标断言均通过，失败快照为零。[常规失败日志](evidence/firefox-owner-ci-49587506380-raw.tar.gz) · [联合回执](evidence/firefox-owner-combined-49587535522.json)
- 新增标准 CI 的失败后快照模式。覆盖率和源码命令、Firefox 回收次数及先后顺序保持原样。捕获只在两类目标断言失败后启动，两种预置强引用正控均采到对应持有根。探针仍需在浏览器启动前安装。[正控回执](evidence/firefox-owner-postfailure-standard-2042591.json) · [运行方式](../scripts/css-animation-gc-witness/README.md)
- `e307262` 的失败后诊断从常规覆盖率及源码阶段分别通过 3,540 与 3,421 项。目标失败快照为零，Firefox 副本已恢复至原版 SHA。[远端运行](https://github.com/bubkoo/html-to-image/actions/runs/49597924579) · [日志和浏览器回执](evidence/firefox-owner-postfailure-49597924579-raw.tar.gz)
- Chromium 本地覆盖曾在验证 runner iframe 时遇到 Playwright 的 frame-owner 查询失败。同源 runner 可直接读回宿主标记。确定性对照复现原报错，修订后同一 runner 仍完成三次回收和三次回程探测。真实移除 runner 及错误标记仍报错。[前后回执](evidence/chromium-gc-runner-marker-48fbfb3-raw.tar.gz)
- #473 缩小外层 SVG 视口，保留 `foreignObject` 的完整布局。Chromium 加 64px 上下留边后 14 组原生对照归零。Firefox 无留边的 10 组归零，包含远端文字阴影和混合效果。两组透明合成仍有差异，WebKit 的重复渐变和混合输入差异扩大。[三引擎原生回放](evidence/pr473-viewbox-regions-48fbfb3-raw.tar.gz)
- #473 的 Firefox 157 进程测量将混合输入从 4,096px 加到 24,576px。固定 72×99 分片的短视口首跑峰值增量为 1.31–1.41 MiB，整尺寸 SVG 只绘分片从 2.16 MiB 增至 7.88 MiB。两种执行顺序与整高 Canvas 正控已复验。高位混合输入相对独立短图仍差 38 通道。[进程与原始像素](evidence/pr473-firefox-viewport-peaks-48fbfb3-raw.tar.gz)
- #504 在 Mac WebKit 27.2 DPR2 支持合格不透明衬底上的单层径向渐变。透明上层、组透明度和短裁切的旧构建各差 25,061、22,877、17,114 个通道，新 ESM／UMD 均归零。区外像素及公开 SVG 一致。多层、混合模式、背景裁边和半透明底继续走原路径。[原生回放和构建包测试](evidence/pr504-radial-backdrop-48fbfb3-raw.tar.gz)
- #504 在同一 Mac WebKit 路径读取浏览器保留的精确 `object-position` 数值。CSSOM 字符串相同的像素和百分比位置在私有栅格中按来源布局单位落格。36 组原生像素差归零，36 组原已一致，8 组普通百分比和作者回调的像素、请求对照通过。[像素、冻结 SVG 和源码回放](evidence/pr504-webkit-native-position-2042591-raw.tar.gz)

## 2026-12-15 滚动条内阴影与回收复核

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #345／#408 的 Mac Chromium 156 DPR1 合格静态纵向滚动条在原生位置绘制轨道和滑块的透明合层。首部、中部、末部、前景遮挡和异色偏移对照均归零。辅助位图全透明时继续使用原 SVG。[原生与回退对照](evidence/pr345-grouped-shadow-9ecb5fe-raw.tar.gz)
- 自动滑块回归补齐错误解码尺寸、不可用画布、异常读回像素、过短轨道和方角回退。图片、PNG 与像素读回复用同一次栅格化。
- 9ecb5fe 的 Firefox 源码阶段重复两种打开 SVG owner 的寿命失败。无字体用例的原生对照已回收，持有 owner 的源文档仍活着。有字体用例先在原生对照失败。原始断言和对应源码已归档。[早期失败证据](evidence/firefox-owner-ci-49575862943-raw.tar.gz) · [当前版本诊断](https://github.com/bubkoo/html-to-image/actions/runs/49577920069)

## 2026-12-15 SVG 内部平移与定位精度

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #585／#427 的 Mac WebKit DPR2 合格静态 SVG 保留单位缩放、布局网格上的 viewBox 内部平移。三个场景在外部图案能力开关、白黑底和 ESM／UMD 共 24 项原生对照归零。旋转、缩放和非网格平移有独立负控。[原生回放](evidence/pr585-static-viewbox-translation-9ecb5fe-raw.tar.gz)
- #345／#408 的独立局部 SVG 在水平原点还原带阴影轨道的透明像素。只在左侧增加留量会重现已知差异。生产导出仍需把两个部件合在同一图层并保留覆盖顺序。[透明轨道回放](evidence/pr345-transparent-track-9ecb5fe-raw.tar.gz)
- #504 两组近界像素值和两组百分比值，在 WebKit 的 CSSOM 和 Typed OM 分别读成同一个数，原生位置仍不同。按可读数值导出时，四组向上取值对照归零，向下取值仍有差异，其中一组比旧版多 11 个差异通道。[原生与快照精度回放](evidence/pr504-object-position-float-9ecb5fe-raw.tar.gz)

## 2026-12-15 图片定位与合成复核

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #504 在 Mac WebKit DPR2 的合格静态 HTTP PNG 上，按原布局单位处理横纵两轴的分数定位与裁边。两种源尺寸覆盖正负偏移、非零百分比、等价像素和双轴叠加，16 组原生对照均归零。资源重取与公开 SVG 也已核验。[两轴回放](evidence/pr504-both-positions-3a68a89-raw.tar.gz)
- #345／#408 在 Mac Chromium DPR1 先合成透明轨道和滑块，再叠到白底，整段与原生一致。先叠轨道背景则精确重现旧版 45 个通道的差异。带阴影轨道的透明原生像素仍缺生产读取路径。[逐像素回放](evidence/pr345-shadow-composition-3a68a89-raw.tar.gz)
- #473 把 Firefox 对照的短图加高后，两处原生截图与短 SVG 均逐通道一致。先前短图的 480 个通道差来自越界读取。高位完整 SVG 仍差 2,319 个通道，局部滤镜层把文字与已知纯色背景一起绘制时，小夹具恢复一致。[更正及局部滤镜对照](evidence/pr473-native-gradient-phase-680051c-raw.tar.gz)

## 2026-12-15 原生栅格与渐变分片

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #345／#408 的 Mac Chromium 156 DPR1 合格静态纵向滑块可读取原生自动最小长度。旧版 18 格中 12 格有像素差，两种最小长度模式下的新 ESM／UMD 各 18 格均归零。并发导出共用测量，取消保留原原因。[原生和回退对照](evidence/pr345-auto-minimum-680051c-raw.tar.gz)
- #585／#427 的合格 Mac WebKit DPR2 静态 SVG 保留布局网格内的分数宽高。含内部边缘、右侧裁边和双轴裁边的三组原生对照，在外部图案能力开关、白黑底和 ESM／UMD 共 24 项均归零。超出受测 SVG 内部坐标网格时继续走已有路径。[原生对照与回归](evidence/pr585-off-grid-svg-child-size-680051c-raw.tar.gz)
- #504 的 Mac WebKit DPR2 静态 HTTP PNG 在图像起点对齐时支持合格纵向分数裁边。两种源尺寸的旧 ESM／UMD 分别差 764 和 2,401 个通道，新构建均归零。分数起点和横向分数裁边仍需验证。[原生像素和 HTTP 回放](evidence/pr504-fractional-clip-680051c-raw.tar.gz)
- #473 的 Chromium 渐变按原始绘制范围在 8,191px 处分块，8×8 抖动随块重置。保留各块相位后横纵八组接缝全部归零。两层不透明渐变用统一相位至少差 2,835 个通道，按原绘制范围分别合成后归零。长图圆角阴影会随 Chromium 目标画布尺寸切换边缘绘制。Firefox 的长 SVG 文字阴影本身异于页面。独立渐变的 Canvas 背板可从 24 MiB 降至约 514 KiB，仍有一个通道差 1，短时中间分配上界仍待核验。[三引擎回放](evidence/pr473-native-gradient-phase-680051c-raw.tar.gz)
- #659 的两个嵌套定位用例仍待真机。Mac 未枚举到 USB iPhone，SafariDriver 未建立会话。

## 2026-12-15 整点视口与 CI 复验

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #585／#427 的合格 Mac WebKit DPR2 整点父视口也可保留子 SVG 的独立平移。能力开关与白黑底的八组原生 ESM／UMD 对照均归零。旧 WebKit 两个正式构建用例失败，新三引擎六项通过。[原生像素和正式回归](evidence/pr585-zero-phase-svg-viewport-7f42173-raw.tar.gz)
- #345 的模拟平台夹具显式设置指针后，`e56ca2a` 的 Linux 覆盖率测试通过。补充回归核验分组规则、转义选择器、重要声明、渐变、不可读样式表和私有画布异常时的回退。[指针对照](evidence/pr345-linux-pointer-7f42173-raw.tar.gz) · [回退用例](evidence/pr345-renderer-fallback-coverage-e56ca2a-raw.tar.gz)
- `64b1ca3` 的远端构建包 1,261 项通过，Firefox 源码再次出现两种原有回收失败。`4e33649` 的独立诊断通过，目标失败采样为零。根因仍需同次失败的回收回执与引用链。[原始回执](evidence/firefox-owner-ci-64b1ca3-4e33649.tar.gz)

## 2026-12-15 分数视口中的 SVG 子平移

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #585／#427 在 Mac WebKit 27.2 DPR2 的合格分数父视口中，保留静态 SVG 子元素各自的平移，并按浏览器能力应用图案回退。两种布局在外部图案能力开关、白黑底和 ESM／UMD 的 16 组原生对照均归零。整点父视口和子尺寸偏离设备像素网格的负控保留原输出。[原生像素与回放](evidence/pr585-independent-child-phase-4e33649-raw.tar.gz)

## 2026-12-15 显式滚动滑块与嵌套固定锚点

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #345／#408 在 Mac Chromium 156 DPR1 上，通过原生滑块层绘制合格静态纯色纵向滑块。18px、28px 和前景部分遮挡三组，旧 ESM／UMD 各差 8、6、8 个通道，新构建均归零。6.5px 圆角对照也与原生一致，公开 SVG 保留原输出。Chromium 源码回归核验私有位图入口及状态式规则回退。[真实像素及回归](evidence/pr345-native-thumb-canvas-a20933c-raw.tar.gz)
- #659 的嵌套定位候选只换算树外锚点的坐标，已复制的直属绝对平移容器保持内部 fixed 坐标。原两组在三引擎旧构建分别差 25,771、24,202 个通道，新 ESM／UMD 的 12 项桌面对照均归零。真机验收仍待完成。[候选原始回执](evidence/pr659-nested-fixed-anchor-64b1ca3-raw.tar.gz)

## 2026-12-15 图片百分比定位

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #504 的静态 PNG 缩小可在百分比计算结果落在整设备像素网格时使用已有的精确裁切路径。Mac WebKit DPR2 的三个原生百分比场景与等价像素坐标一致。旧 ESM／UMD 分别出现 1,259、3,518 和 3,737 个通道差异，新构建均归零。真实 HTTP 对照保留单次带凭据的资源重取。非对齐负控保留既有输出。[原始像素、HTTP 回执和回归结果](evidence/pr504-aligned-percent-position-64b1ca3-raw.tar.gz)
- #504 的两组分数裁边中，百分比和等价像素坐标的原生结果一致。高度只变动 0.046875 CSS 像素时，原生差异局限于裁切边界一行，现有私有 SVG 在共同的前六行已差 719 个通道。后续需确定这条路径实际使用的源裁窗和设备像素采样位置。[可独立回放的原生对照](evidence/pr504-fractional-clip-sample-a20933c-raw.tar.gz)

## 2026-12-15 固定定位回调与静态图案相位

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #345 在真实 Mac Chromium DPR1 上复现了显式最小滑块长度的独立差异。18px 和 28px 的最小长度均实际生效，旧位图分别差 8、6 个 RGBA 通道，隔离候选均归零。固定伪元素遮挡等负控证明该路径需要严格资格，候选仍待正式回归入口。[公开导出与原生对照](evidence/pr345-explicit-minimum-a20933c-raw.tar.gz)
- #659 采用最终定位声明规则。回调读取原坐标，合格直接树外 fixed 的定位声明相同时换算到根原点，改变坐标或锚点时沿用回调结果。真实 iPhone Safari DPR3 上，只改颜色及用原生 setter 写回 `90px` 的旧 ESM／UMD 各差 68,769 个通道，新构建均归零。`110px` 和 `16px` 外边距对照与原生逐通道一致。[三引擎对照](evidence/pr659-fixed-final-a39cf03-raw.tar.gz) · [真机回执](evidence/pr659-iphone-fixed-hook-f4777a5-raw.tar.gz)
- #585／#427 在 Mac Safari 27.2 DPR2 的合格静态 SVG 共享分数相位时，从原生设备像素起点裁取私有视口。两组相位在能力开／关、白／黑底均与原生一致。旧 Mac ESM／UMD 的正式用例各差 2,228 个通道，新版归零。[分数相位原生对照](evidence/pr585-shape-phase-2e7fddb-raw.tar.gz)
- #451 在真实 iPhone 上复验同一暂停帧和同一分数布局。方格视频的两种插值质量均零差，flower 的默认质量仍差 605 个通道，设为高质量后增至 280,259。原生截图和同配置重复输出均稳定。[两段视频的真机回执](evidence/pr451-iphone-video-quality-b116cb8-raw.tar.gz)

## 2026-12-15 整设备像素裁切

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #504 在 Mac WebKit 27.2 DPR2 上，静态 PNG 的缩小可使用与设备像素对齐的绝对偏移和裁切边。偏移、单轴裁切和负偏移双轴裁切的构建包对照从 3,945、2,353 和 1,259 个差异通道归零。16 项真实 HTTP 对照验证了原凭据、单次重取和公开 SVG。百分比定位、分数裁切和与盒无交集的图像继续使用原有路径。[原生像素与 HTTP 回执](evidence/pr504-device-aligned-clips-2f12312-raw.tar.gz)
- #451 的桌面 DPR3 仿真已隔离最终 Canvas 插值质量。高质量设置会改变 flower 的内区像素，grid 在两种设置下逐像素一致。真实 iPhone 的同帧、同裁切两素材对照待设备接入后执行。[材料与复跑脚本](evidence/pr451-iphone-video-final-quality-92e8dc4-raw.tar.gz)

## 2026-12-15 静态 SVG 图案边缘与验收对照

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #585／#427 在 Mac Safari 27.2 DPR2 的对齐静态 SVG 上，按外部绘制能力选择图案或回退，并用读回型 Canvas 还原原生边缘。同源 HTTP 载体、Blob 载体及直接 Blob 的 6 种形状逐通道一致。真实 iPhone Safari 27.2 DPR3 的圆和椭圆覆盖三条来源路径，白底和黑底旧 ESM／UMD 各差 42,264 和 42,272 个通道，新构建均归零。分数起点、样式表和动态实例仍有独立条件。[桌面原生对照](evidence/pr585-shape-canvas-b059e85-raw.tar.gz) · [真机 ESM／UMD 配对](evidence/pr585-shape-iphone-b059e85-raw.tar.gz)
- #504 在远端 WebKit 源码用例遇到图片来源切换中断解码。夹具等待实际候选载入，再核验对齐图片层。`a39cf03` 的远端构建包 1,201 项通过。另有分数裁切负控，放宽缩小资格后在同一原生参考下出现 838 个差异通道。[远端 CI](https://github.com/bubkoo/html-to-image/actions/runs/49536689761) · [缩小定位与裁切回执](evidence/pr504-downsample-position-and-clip-a39cf03-raw.tar.gz)
- #345／#408 的实时 CSS 盒与两种原生滚动条阴影逐像素一致。相同 SVG 图像和实验性 DOM Canvas 离屏绘制各差 54 和 78 个通道，两条离屏路径的像素一致。仍需等价于页面合成的轨道阴影读数。[两式阴影与画布回执](evidence/pr345-shadow-offscreen-a39cf03-raw.tar.gz)
- #473 保留完整布局并只解码 1×125 渐变色带时，WebKit 和 Chromium 分别差 249 和 183 个通道。直接读取整图原生色带后按梯度投影复用，三引擎仍有差异。区域导出仍需复现二维绘制相位，并证实剪裁前的中间分配有界。[三引擎色带回执](evidence/pr473-paint-axis-a39cf03-raw.tar.gz)
- Firefox 在 `a39cf03` 的本地原版源码测试中复现两个回收失败。一组原生对照已释放而被测文档仍在，另一组在原生对照处失败。42 次带回执的通过对照以及匹配并发拓扑的原版复验均未重现，仍需失败同次的回收与保活链证据。[本地带回执对照](evidence/firefox-svg-owner-window-a39cf03-raw.tar.gz) · [原版复验](evidence/firefox-svg-owner-postfailure-a39cf03-raw.tar.gz) · [Linux 诊断](https://github.com/bubkoo/html-to-image/actions/runs/49540558150)

## 2026-12-15 图片采样与定位判定

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- 在设备像素对齐的固定盒内，#504 的静态 `sizes=auto`／`object-fit:none` PNG 在 Mac WebKit 27.2 DPR2 按原生采样绘制。原尺寸和放大的 20 项原生对照归零，覆盖定位、裁切、半透明衬底和 HTTP 响应更新。左上完整图像的缩小另用软件 Canvas 的高质量滤波，两个倍率、两种纹理的 8 项原生对照也归零。旧构建 ESM／UMD 在放大和缩小用例分别各差 5,030 和 4,326 个通道。公开 SVG 和按原策略重取的 HTTP 请求已复验。带偏移或裁切的缩小、非设备网格仍保留原路径。[放大对照](evidence/pr504-native-upscale-92e8dc4-raw.tar.gz) · [缩小对照](evidence/pr504-native-downsample-92e8dc4-raw.tar.gz)
- #451 的真实 iPhone Safari 27.2 DPR3 分数元素盒对照将背景、采样和媒体裁切分别复演。方角测试图的 649,119 个差异通道归零，第二段纹理视频仍差 605 个通道。两次不同序列的同一目标盒原生读数差 1,797 个通道。同一会话仅切换前一布局的三次对照均一致，仍需可预测采样和裁切的状态。[真机像素与同会话对照](evidence/pr451-iphone-fractional-phase-92e8dc4-raw.tar.gz)
- #659 在 `8875ad2` 上复验了三个引擎的树外 fixed 回调。原生 setter 写回同值时，克隆定位声明和变更记录与只改颜色一致。建议回调先读到原坐标，完成后以有效定位声明为准。声明相同走原点换算，改变坐标或锚点时保留回调声明。此规则待确认。[三引擎回调对照](evidence/root659-fixed-hook-native-setter-8875ad2-raw.tar.gz)

## 2026-12-15 Blob 图案的原生回退

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #585／#427 的静态矩形在同源 Blob 到 Blob、Blob 到 HTTP(S) 及直接 Blob 图案上按浏览器能力保留回退。WebKit 27.2 关闭外部绘制能力时，桌面六格各有 19,200 个差异通道归零，开启时继续零差。实际 iPhone 同源可信 HTTPS 的六格旧 ESM／UMD 各差 50,400 个通道，最终构建均归零。局部片段、自定义资源替换、拒绝原因和显式请求均有对照。[桌面回执](evidence/pr585-blob-pattern-71d6041-raw.tar.gz) · [真机回执](evidence/pr585-blob-pattern-iphone-71d6041-raw.tar.gz)
- #585／#427 的独立非矩形对照验证了同一回退规则。圆、椭圆和路径等形状的内部达到逐通道一致。启用和关闭外部绘制能力时，原生和冻结图像仍有边缘差异，圆和椭圆的最大差异为 33。[非矩形原生对照](evidence/pr585-shape-edges-a3f3fbb-raw.tar.gz)

## 2026-12-15 iPhone 暂停视频原生像素复验

当前仍有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #451 的 iPhone Safari 27.2 DPR3 在合格暂停 URL 视频中使用原尺寸私有帧和只读栅格。两段真实视频的 12 个整数盒对照覆盖缩放、裁切、圆角和普通流，旧 ESM／UMD 各有 6,835,160 个差异通道。新版 ESM／UMD 的 PNG、Canvas 和 ImageData 各自归零。公开 SVG 逐字节相同，四个分数元素盒对照保持原结果。真实 iPhone 的外部 SVG 绝对图案也已用同一最终构建复验。[构建、真机截图和复跑回执](evidence/pr451-iphone-readback-b116cb8-raw.tar.gz)

## 2026-12-15 外部图案和滚动条合成复验

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #504 的 Mac WebKit 27.2 从符合条件的同源 HTTP 位图读取已加载的 sizes=auto 分数密度。原始普通盒和同任务改盒分别从 8,160、8,488 个差异通道归零。错误宽度、透明尾、同外观 SVG 和 2,049px 高源继续回退。切换同一 HTTP 响应后按现有策略重新加载，解析器覆盖和原拒绝原因均已复验。缺乏可测边缘的旧密度及纹理合成仍待验收。[真实请求和像素对照](evidence/pr504-http-auto-none-c533f2d-raw.tar.gz)
- #585／#427 的同源 HTTP(S) 原生 use 在无文件样式或动态内容的静态 rect 上，按浏览器的外部 pattern 绘制能力保留作者的颜色或 none 回退。系统 WebKit 和关闭该能力的 WebKit 27.2 在 10 个合格场景中，旧 ESM／UMD 各差 38,400 个通道，候选归零。开启能力的对照保持零差，自定义资源、显式请求和原拒绝原因均已核对。最终构建在真实 iPhone Safari 27.2 的旧 ESM／UMD 各差 86,400 个通道，新版均归零。Blob 载体、非矩形和动态实例仍有独立差异。[桌面回执](evidence/pr585-absolute-use-279aa07-raw.tar.gz) · [USB 真机回执](evidence/pr585-absolute-use-iphone-e86af8b-raw.tar.gz)
- #345／#408 的纯色轨道、显式最小滑块外框和圆弧遮罩各自逐像素吻合。旧阴影对照的 51 个差异中，6 个位于滑块外的轨道绘制，45 个位于滑块与轨道的合成。相同样式和几何的普通 CSS 盒在实时页面零差，冻结为 SVG 图像后仍差 54 个通道。[轨道与滑块的分层回执](evidence/pr345-paint-layers-c533f2d-raw.tar.gz)

## 2026-12-15 视频缩放与分片裁切复验

当前有 7 条验收待办，缺失条件和原始回执见[待办索引](evidence/open-pr-current-audit.json)。

- #451 的 Mac WebKit 27.2 DPR1 暂停视频在方角整数盒内直接绘制到吸附后的坐标。分数定位、越界裁切、缩放以及原尺寸共 14 个新增对照，在旧 ESM 和 UMD 中各差 2,343 至 71,544 个通道，修复后均归零。公开 SVG 保留完整原帧。圆角、媒体流、海报、分数元素盒和真机 DPR3 仍各有独立边界。三引擎通过 12 项相关构建包回归。[截图、源和复跑回执](evidence/pr451-video-fit-ebd46d0-raw.tar.gz)
- #473 保持完整 SVG 布局与整图 Canvas，只裁到历史 40×99 区域时，WebKit 和 Chromium 分别仍差 3,938 和 3,390 个通道，Firefox 零差。输出固定 256×512 时，Chromium 从 4,096px 高源增至 24,576px，高源原位裁切的解码后进程峰值增量为 17.70 MiB，整画布对照为 17.63 MiB。缩小视口后按完整尺寸和偏移定位渐变，Chromium 仍有差异。[三引擎和进程峰值回执](evidence/pr473-native-clip-ebd46d0-raw.tar.gz)

## 2026-12-15 嵌套 SVG 与原生绘制复验

当前有 7 条验收待办。每条的缺失条件及最新证据见[待办索引](evidence/open-pr-current-audit.json)。

- #451 的 Mac Safari 27.2 DPR1 暂停视频在未缩放时可以生成原像素裁片。完整裁窗需在固有帧内，源起点需落在整数像素。正式构建包的旧 ESM／UMD 各差 2,175 个通道，修复后归零。六组有效几何与七组负对照在两种构建中均通过，公开 SVG 继续保留完整视频帧。DPR3、分数源起点和媒体边缘仍各有独立条件。[生产入口与原生对照](evidence/pr451-native-integer-crop-c43cdc2-raw.tar.gz)
- #427／#585 的 Safari 27.2 同源跨文件静态 use 已按原生能力处理。同文件引用、资源解析器自定义内容和显式请求选项沿用各自路径。旧 Mac WebKit 源码差 840 个通道，修复后三引擎回归通过。真实 iPhone 的旧 UMD 差 39,600 个通道，新版归零。橙色资源覆盖和解析器错误的原始 cause 均已复验。[真机与源码前后对照](evidence/pr427-cross-file-paint-fee9924-raw.tar.gz)
- #427／#585 的 Mac WebKit 跨文件嵌套 use 在 HTTP 和 Blob 两种资源间均不展开，预热内层资源也不影响结果。真实 iPhone 的直接引用与同文件嵌套有效，跨文件的覆盖控制保留原底色。隔离测量可用两份资源的几何和命中正控区分资源未就绪与合成场景中的空叶。[桌面及真机绘制回执](evidence/pr427-cross-file-transport-c43cdc2-raw.tar.gz) · [隔离就绪回执](evidence/pr427-nested-ready-c43cdc2-raw.tar.gz)
- #427／#585 的同文件嵌套 use 现在按引用实例冻结样式。相同符号可在两个分支继承不同变量和 currentColor，且文件只解析一次。三引擎旧源码各差 1,400 个通道，修复后归零。iPhone Safari 27.2 在可信 HTTPS 页的同源 Blob 上，旧 UMD 差 18,000 个通道，新 UMD 与模块图均归零。WebKit 跨文件嵌套对照前后仍差 800 个通道。[原生截图和复跑回执](evidence/pr427-nested-contexts-3d58166-raw.tar.gz)
- #345／#408 的公开几何能预测五组原锚点和六组新对照。显式最小长度、纯色轨道的圆弧合成由 6 个差异通道归零，原阴影控制仍差 51 个通道。相同公开输入下，Chromium 的内部开关使自动最小长度在 15px 和 20px 间变化。[几何与合成对照](evidence/pr345-public-thumb-f3363b4-raw.tar.gz)
- #473 的 WebGL2 上传三区域小图正对照通过。Chromium 在源高从 8,192px 到 8,193px 时拒绝同一小纹理上传。固定 64×64 目标中源高从 512px 到 8,192px 时，解码后渲染进程峰值增量从 1.34 MiB 到约 20.1 MiB。WebKit 的历史分片仍差 2,346 个 alpha 通道。[区域读回与源侧分配](evidence/pr473-webgl-regions-f3363b4-raw.tar.gz)
- #451 的 Mac WebKit DPR1 两个无缩放暂停裁片改用只读取帧后，分别从 9,650 和 3,000 个通道差异归零。桌面仿真的 DPR3 contain 同时改变固有帧与最终 Canvas 读回才归零。仍需确定适用几何和真机像素。[同帧读回对照](evidence/pr451-frame-copy-f3363b4-raw.tar.gz)

## 2026-12-15 原生状态复验

- #451 的 `cb54898` 保留了已选 URL、已加载、无海报且固有宽高均为零的媒体盒。三引擎原源码和构建烟雾都复现图片加载错误。真实 iPhone 的旧 UMD 同样失败，修复后 ESM／UMD 均为 192×132，完整像素与原生截图一致。纯音频 `srcObject` 在 Mac WebKit 有独立的盒绘制行为，海报也有同状态反例。[新旧构建与真机回执](evidence/video-audio-and-https-pattern-18a1c80.json) · [原生 URL 对照](evidence/pr451-audio-only-native-423da13-raw.tar.gz) · [音频流对照](evidence/pr451-audio-stream-423da13-raw.tar.gz)
- #585／#427 的 `fd34d29` 将宿主静态矩形图案的同源判定覆盖到 HTTPS。真机 Safari 27.2 在受信任 HTTPS 页面上的 10,800 个通道差异归零，原生 HTTPS、Blob 及本地正控稳定。三桌面引擎的真实 HTTPS 原生正控均与 ESM／UMD 零差。现存外部 `<use>` 仍需可读取的实例绘制状态。[真机及桌面 HTTPS 回执](evidence/pr585-trusted-https-18a1c80-raw.tar.gz)
- #345 的五组静态纯色轨道用实际吸附外框和解析圆弧得到逐通道一致的对照。直接拟合 DOM 的 0.375px 偏移会引入差异。原阴影轨道仍差 45 个通道，生产实现需要可靠确定原生吸附外框并保留轨道组合。[圆角原型回放](evidence/pr345-rounded-primitives-423da13-raw.tar.gz)
- #504 在一个有效 `41w` 的 HTTP 图片上验证旧已加载尺寸可变化，服务器未收到新的页面请求，Resource Timing 对象完全相同。`VideoFrame` 的显示尺寸在三个分数槽位均为 20×20，`CSSImageValue` 未提供密度读数。正常重取合同继续成立。[公开状态与真实 HTTP 对照](evidence/pr504-density-signals-423da13-raw.tar.gz)
- #473 的 WebKit 历史场景在相同 40×138 解码尺寸下复验了同一 40×99 分片。裁区包含 CSS 渐变盒上缘时逐像素一致，仅把 1px 留量从上方移到下方就差 4,679 个通道。无圆角和无阴影的方角渐变也能复现，单色对照归零。三引擎仍需在分片尺寸内保留完整的渐变绘制参考，并测出中间表面的实际分配。[三引擎复跑包](evidence/pr473-composition-a895ab2-raw.tar.gz)
- #504 的 23 项 HTTP 对照验证了 1×1 位图裁片。两个有效 `41w` 旧源的公开尺寸、裁片、20.125px 边缘读数和重取图一致，原生显式倍率对照却区分出 20.125px 与 20.25px。相同新 PNG 用两个倍率会生成不同像素。继续修复要先取得独立于透明度的旧密度，再用原资源策略重取。[HTTP 裁片与倍率回执](evidence/pr504-http-auto-crops-a895ab2-raw.tar.gz)
- #585／#427 在 Chromium、Firefox 和 WebKit 复验非安全 HTTP、回环 HTTP 和 HTTPS。27 个色块共 43,200 个 RGBA 通道零差，HTTPS 的同源直接图案与 Blob 图案均呈绿色。后续真实 iPhone 安全上下文的结果见本节 `fd34d29` 记录。[三桌面引擎对照](evidence/pr585-https-native-a895ab2-raw.tar.gz)
- Firefox 回收诊断新增可手动运行的 `svg-owner` 模式。Mac 上原版和观察版各通过四项，12 次 GC／CC 均匹配同一目标进程和原帧往返。`a895ab2` 的另一个 Linux 诊断完整通过 3,466 项覆盖率测试与 3,348 项源码测试，未触发 SVG 来源的失败观察。归因仍需同一次失败的回执。[本机回执](evidence/firefox-svg-owner-collections-a895ab2.json) · [Linux 参考诊断](https://github.com/bubkoo/html-to-image/actions/runs/49491989482) · [诊断流程](../scripts/css-animation-gc-witness/README.md#svg-owner-collection-timing)
- #451 的 `7d5dc97` 补齐真实 iPhone Safari 27.2 的五组彩色暂停帧。在同一 DPR3 原生截图下，ESM 和 UMD 的输出与 `98d24f8` 逐通道相同。`contain` 保留上下留白，整帧及分数边缘仍与原生有差异。相同 HTTP 视频在同一 `HAVE_NOTHING` 状态下由黄色海报切到蓝色背景，前后记录到的公开状态与 Canvas 像素一致。两版都因零尺寸帧编码而拒绝导出，原生截图各自稳定。海报修复仍需有可读取的实际显示状态。[真机配对回执](evidence/pr451-iphone-native-video-7d5dc97.json)
- #585／#427 的 `76d2cfa` 修复了合格的宿主静态矩形对同源 HTTP 外部图案的直接引用。真机 Safari 27.2 同页对照恢复原生紫色，1,200 个通道差异归零。本地图案和纯色对照零差，调用方的资源覆盖和拒绝原因均保留。三桌面引擎的真实 HTTP 正负对照共 9,600 个通道零差。外部 `<use>` 的绝对引用仍差 1,200 个通道，动态实例仍缺可读取的源绘制状态。[三引擎与真机回执](evidence/pr585-direct-pattern-paint-3997a85.json)
- #659 补齐混合 inset 同值、优先级、原书写方向和作者覆盖的真机对照。ESM／UMD 共 12 项与 `98d24f8` 输出逐通道相同。八项与原生参考零差，四项 SVG 内才生效的书写方向控制保持 `24px / 16px`，保留原栅格差异。树外 fixed 回调的显式同值定位仍需要写入意图信号。[真机回执](evidence/root659-iphone-insets-3997a85.json)
- #504 在 WebKit 27.2 从同一 HTTP URL 加载蓝图后，服务器将响应换成绿图。原页和 41×41 ImageBitmap 均保留蓝图，导出改取红色备用图。两组 APNG 原生与当前位图一致，首帧透明边使宽度探针出现 29 个部分透明采样点。同一 renderer 的两次默认捕获按 HTTP 策略分别从相同 URL 取回蓝图和绿图，即使原页仍显示蓝图。修复要同时保留已加载源的固有尺寸和资源重取合同。[原始回执和复跑夹具](evidence/pr504-http-auto-none-formats-98d24f8-raw.tar.gz)
- #473 用 36 次 Chromium／WebKit 对照测量固定 256×512 分片。源高升至 24,576px，预裁和整 SVG 只绘分片在解码后均未推高渲染进程最高水位。整图 Canvas 正控额外增加约 17.7／21.4–21.9 MiB。复杂输入仍需兼顾颜色与接缝，并取得中间位图的分配归因。[进程回执与复跑材料](evidence/pr473-process-peaks-4f00455-raw.tar.gz)
- #504 的主线 `98d24f8` 在真实 iPhone Safari 上完成八组新旧构建对照。选图、回调结果、源页面与全部 RGBA 像素一致。[USB 真机回执](evidence/pr504-auto-none-ios-98d24f8.json)
- #585／#427 的修复前真机九格 HTTP 对照中，六格原生使用紫色回退，导出分别使用红或绿。主线 `98d24f8` 与 `4f00455` 的这组导出逐像素一致。同一 HTTP 页中，宿主直接引用 HTTP 或 Blob 外部填充在 iPhone 都无绘制，Mac WebKit 两种都能绘制。[真机像素及命中对照](evidence/pr585-iphone-native-fill-98d24f8.json)
- Linux `98d24f8` 首轮的完整构建包通过 1,182 项。Firefox 源码回收的两个 opened 用例失败，其中有字体用例停在原生对照。同一提交第二轮源码和 1,183 项构建包通过，CodeQL 和 Codecov 通过。Mac 对应主线的原版与观察版各通过四项，仍缺失败同次的目标进程回执。[首轮 CI](https://github.com/bubkoo/html-to-image/actions/runs/49480083490/attempts/1) · [第二轮 CI](https://github.com/bubkoo/html-to-image/actions/runs/49480083490/attempts/2) · [回收对照](evidence/svg-owner-lifetime-mac-98d24f8.json)
- #504 的 Mac WebKit 固定盒现在保留符合条件的 `sizes=auto`／`object-fit:none` 原图和已解码尺寸。两个原本导出备用图的槽实测为 20.125px 和 20.875px。四组实色和两组相同标记的尺寸历史对照逐像素一致，纹理合成仍有差异。三引擎 265 项定向源码测试、12 项构建包测试通过。[选图、尺寸和原生对照](evidence/pr504-auto-none-intrinsic-dd8eab7.json)
- #504 的纹理对照继续比较了直接 Canvas 和独立 SVG 图片的 20 种绘制设置。两个槽的最低差异分别为 4,809 和 5,013 个通道，且内区仍有差异。源页面截图全程稳定。[采样对照](evidence/pr504-auto-none-sampling-98d24f8.json)
- #473 把完整 40×20000 布局按 HTML 坐标放入分片大小的外层 SVG。原平涂的两块在三引擎均逐像素一致。历史合成用例中，WebKit 的接缝前一块归零，后一块仍差 3,938 个通道。通用方案还需保住绘制坐标并实测中间位图分配。[接缝对照](evidence/pr473-layout-crop-4f00455.json)
- #451 的海报候选 `603ece1` 保留为诊断。Mac WebKit 在未收到媒体字节时，预览与同步播放、暂停的公开状态及直接 Canvas 读数相同，原生画面分别是海报和背景。候选在后一组差 9,216 个通道。用户确认导出应跟随原生页面，自动切换待取得可读的海报显示状态。[三引擎回放](evidence/pr451-url-poster-history-603ece1.json)
- #659 的树外 fixed 回调在三引擎复验。提前归位会改变回调读到的坐标，晚归位会覆盖显式写回的同值。实例级拦截无法捕捉对原生 setter 的直接调用。继续修复需要能报告显式写入意图的信号。[回调和原生像素对照](evidence/root659-fixed-hook-native-setter-4f00455.json)

## 2026-12-14 主线结果与待验收项

原始 28 项的 GitHub 提交和状态已逐项核对。25 项开放，#398、#540、#574 已关闭。#540 的 pbkdf2 已退出当前安装树，#574 的 Rollup 3 已由 Rollup 4.67.4 取代。GitHub 远端仅保留 `master`，V1 切换前的提交保留在主线历史。各项原需求和剩余验收见[逐项索引](open-pr-triage.md#2026-11-11-剩余-28-项的当前处置索引)。[远端回读和原提交](evidence/open-pr-current-audit.json) · [本轮 GitHub 回读](evidence/old-pr-current-readback-fe57365.json)

四组修复随 `eb0caa7` 一并进入主线。真实 iPhone Safari 完成 33 项，含原生像素、MP4 视频和实际 HTTP/CORS。Linux 合流检查覆盖 Chromium、Firefox、WebKit 的源码和构建包。[真机和合流记录](evidence/iphone-usb-master-20261214.json) · [合流 CI](https://github.com/bubkoo/html-to-image/actions/runs/49135913825)

`088b0a8` 的四项离线用例已完成桌面预验。SafariDriver 识别到 USB 设备后在配对阶段停止。随后 `ce4abb9` 的四项桌面预验也通过，SafariDriver 本次报告 iPhone 处于锁屏状态，真机未执行用例。[`088b0a8` 配对回执](evidence/iphone-088b0a8-pairing-check.json) · [`ce4abb9` 设备回执](evidence/iphone-ce4abb9-device-readback.json)

| PR | 主线处置 | 证据和剩余范围 |
| --- | --- | --- |
| [#672](https://github.com/bubkoo/html-to-image/pull/672) | 层叠留白与遮罩已合入 | `858ef9d` 真机 14 项，包含内阴影和遮罩。颜色回调去掉原有 24px，显式 16px 保留。[CI](https://github.com/bubkoo/html-to-image/actions/runs/49135240297) |
| [#675](https://github.com/bubkoo/html-to-image/pull/675) | 窄轴与小数视频根尺寸已合入 | `515cffd` 真机 3 项。首轮 Linux 的另一次源码执行有一项视频状态失败。新对照证实浏览器缓冲深度可能单独变化，`bbc1566` 改为要求当前帧可解码并继续逐字节比较完整帧。 |
| [#678](https://github.com/bubkoo/html-to-image/pull/678) | 条件字体与 HTTP 导入顺序已合入 | `eb0caa7` 八项原生字形和两项 HTTP 真机检查均通过。#581 的 PR 原有 Georgia 夹具已回放，#534 的原应用和原始自定义字体仍待取得。[网页字体和原夹具对照](evidence/pr581-original-fixture-ce4abb9.json) |
| [#680](https://github.com/bubkoo/html-to-image/pull/680) | 固定填充盒的选图已合入 | `5ccb0fc` 真机通过四项离线和两项 HTTP/CORS，含带凭据的拒绝。固有密度及自动布局仍有独立用例。 |
| [#674](https://github.com/bubkoo/html-to-image/pull/674) | 桌面 WebKit 经原生验证的相对填充路径合入 | 原始带连字符的点击时序用例由 800 通道差异归零。同源独立 HTTP 图案的有效单点击也经验证恢复。Firefox 实例绘制及 iPhone 的紫色回退仍有独立反例。[点击解析与 HTTP 对照](evidence/pr674-webkit-click-timing-088b0a8.json) · [原生点击与 Firefox 配对](evidence/pr427-webkit-isolated-click-ce4abb9.json) |
| [#669](https://github.com/bubkoo/html-to-image/pull/669) | 由主线与窄范围 PR 接续 | 原 24 项源码变更中 20 项已由主线覆盖，另外四项由 #674 接续。原分支与真机证据保留提交身份。[逐提交映射](evidence/pr669-source-mapping-e7.json) |

## 2026-12-14 原用例和桌面渲染复验

- #504 的 Mac WebKit DPR2 图片叠层现在按不透明覆盖范围读回像素。实色根底上的裁切衬层有 20 组整图归零，有额外绘制时的矩形裁切或短衬层有 12 组覆盖区域归零。分数组在双方都落入可判定的设备像素相位，且子图位置与物体偏移对齐时，只修正完整的内部像素。三引擎源码定向 57 项及构建包 12 项通过。[新旧构建原生对照](evidence/pr504-backdrop-clips-fractional-02efbdd.json)
- #451 的原 SVG 使用同一暂停帧，经默认 Canvas 编码后保持帧内容。圆角对照的 CSS 尺寸 SVG 放大路径在 9,940 个原生不透明像素内差 25,336 个 RGB 通道。按视频局部整数边界重放可还原内区，整图的 424 个边缘通道仍需匹配原生裁切。[同帧采样与边缘回执](evidence/pr451-video-sampling-a85766a.json)
- #345 的同一冻结 SVG 作为活文档绘制时与原生零差，作为图片时圆角滑块和圆角阴影轨道分别差 54／6 个通道，方角零差。ImageBitmap 和 VideoFrame 路径在解码或读回时被浏览器拒绝。[绘制阶段与读取对照](evidence/pr345-rounded-image-api-a85766a.json)
- #504 在 Mac WebKit DPR2 的半透明图片组中，最高层与同尺寸不透明底层可做局部像素读回。9 组原生通道差异归零，13 组边界对照与旧构建逐字节一致。[叠层透明度原生对照](evidence/pr504-picture-layer-opacity-1cb5937.json)
- #659 复现了树外 fixed 的回调重定位差异。子节点只改颜色和显式写回原坐标，事后 CSSOM、DOM 变更记录和导出均相同。两种授权意图的原生参考相差 1,554 个通道，自动归位仍需可识别的坐标写入信号。[三引擎复现](evidence/root659-fixed-node-hook-7ad1a35.json)
- #504 的固定图片盒可以保留 `<picture>` 候选列表中已选中的分辨率。覆盖 active source 和回退 IMG 的倍率列表及固定像素宽度列表。三引擎的 15 组原生对照归零，重复 URL 和作者改写的 9 组对照沿用旧结果。iPhone 的四项旧构建加载错误均恢复出图，并与原生逐像素一致。[选图与真机对照](evidence/pr504-picture-candidate-lists-e6acb91.json)
- #659 的平坦纯逻辑 inset 现在也可识别克隆回调写入的定位。只改颜色会归零旧偏移，显式写回 24px 或改为 9px 会保留新设置。三引擎源码和 ESM／UMD 的 27 项旧失败全部通过。iPhone 同一会话的 3 项旧差异全部归零，2 项回退与旧构建逐字节一致。[修复与真机证据](evidence/root659-logical-clone-hooks-66b65d4.json)
- #659 在 iPhone Safari 27.2 补齐混合 inset 的归零、优先级与书写方向对照。保留原书写方向时，旧构建的 218,709 个通道差异归零。两种只在导出 SVG 中匹配的竖排规则保留原定位值，真机导出与修复前逐字节一致。[真机新旧对照](evidence/root659-iphone-writing-flow-752fb48.json)
- #345／#408 在 Chromium 上复现了同一 CSSOM 和槽宽下的两种视口画法，原生相差 5,400 个通道。独立同源页面判定画法后，六组只改 SVG 副本的回放全部零差，源页没有 DOM 或滚动变化。自动导出仍需可读取的源视口画法信号。[视口原生对照](evidence/pr345-chromium-viewport-752fb48.json)

- #504 的普通 `src` 与 `srcset` 共用一个 PNG URL 时，浏览器仍可能选择不同密度。现用已解码的自然宽高与 PNG 编码尺寸判定能否保留倍率。40×48 样例在 DPR2 的三引擎均从 2,880 个通道差异归零，在 DPR3 的 iPhone 也与原生像素一致。1.5x 也有原生对照。同 URL 多个描述符或 1x 尺寸重合的场景保留原有回退。[桌面与真机对照](evidence/pr504-shared-url-density-783643f.json)
- #504 的 `sizes=auto`／`scale-down` 也能保留符合条件的 HTTP PNG。Mac WebKit 以活图 Canvas 行确认原图需要缩小，再检查资源请求返回的静态 PNG 尺寸。iPhone 通过已有 USB 链路完成六项真机用例。同源和获授权跨域各请求一次，导出与普通 IMG 零差。小图、404、未授权或撤回跨域授权均沿用原 `src`。普通 IMG 的桌面导出与原生仍差 5,333 个通道。[桌面回执](evidence/pr504-http-scale-down-dc7ce19.json) · [真机回执](evidence/pr504-shared-url-density-783643f.json)
- #585／#427 的外部 SVG 单事件、多事件与定时依赖图案已经在 iPhone Safari 上用真实 HTTP 复验。三组的原页与导出均为紫色，逐通道一致。iPhone 原页中已激活的外部图案仍需有效的原生参考。[真机状态与像素回执](evidence/pr585-iphone-http-156c0f8.json)
- #473 用现有 `filter`、`onCloneNode` 和裁区视口复验原始 40×20000 示例。已知绝对定位节点边界时，两片在三引擎均与预期色带逐通道一致。900 行样例仅序列化交叠的 26 行，Chromium 解码后 SVG 图像资源归账从 24,460,871 降至 733,904 字节。全页百分比渐变仍有差异，阶段采样尚不足以证明任意内容的峰值上界。[区域与分配回执](evidence/pr473-known-regions-dc7ce19.json)
- #504 的普通 `img` 现保留已选资源的密度描述符。三引擎中，两种显式密度用例及一组隐式 1x 用例从无法导出恢复到原生像素零差。固定 `sizes=10px` 的真实 HTTP 候选从 800 个通道差异归零，导出仅请求一次选中的资源。iPhone 已复验三组密度用例和两个回退对照。自动尺寸的分数内在宽度仍待验证。[选图、构建包和真机回执](evidence/srcset-and-retained-root-a535519.json)
- #659 的平坦混合定位声明现在也支持克隆回调。只改颜色会去掉原有 24px 横向和 16px 纵向偏移，显式写回 24px 或写入 9px 会保留作者指定的横向偏移。三引擎和 iPhone 的对应原生对照均为零差。回调改书写方向的对照仍保留回退结果。[混合定位与原生回执](evidence/srcset-and-retained-root-a535519.json)

`8fbaf0e` 的 Chromium、Firefox、WebKit 通过 3,366 项覆盖率测试、3,248 项源码测试和 1,093 项构建包测试。CodeQL 通过，Codecov 补丁覆盖率为 90.19%。同一 UMD 在 USB iPhone Safari 27.2 上通过内阴影及七组逻辑和混合 inset 的原生像素对照。三项选图对照同时记录了旧版回退和作者选图行为。[主线 CI](https://github.com/bubkoo/html-to-image/actions/runs/49217907503) · [CodeQL](https://github.com/bubkoo/html-to-image/actions/runs/49217907364) · [Codecov](https://app.codecov.io/gh/bubkoo/html-to-image/commit/8fbaf0e2966a18b39cf00e03ee742a19afefdebb) · [真机回执](evidence/iphone-master-8fbaf0e.json)

- #451 的 Mac WebKit 流视频测试先确认连续两张原生截图逐像素一致，再导出。原先的 7,493 个颜色通道差异可由两张先后原生截图复现。刻意提前读取时旧测试 7/12 失败，修正后 12/12 都与稳定原生帧零差。[原生帧回执](evidence/pr451-stream-native-reference-3dddddc.json)
- #427／#585 的 HTTP 源图案测试按实际时间等待三个原生 `use` 的 20px 几何。将响应延后 1,350ms 后，原 60 帧上限在三引擎均提前结束，新测试三引擎均逐像素一致，真实缺失资源仍报错。[HTTP 就绪对照](evidence/pr427-http-native-readiness-6bb05c9.json)
- #585 的 Chromium UTF‑16 CSS 导入在诊断中曾因样式探针提前结束而从原生绿色回退为红色。四个探针现共享 5 秒实际时间验证几何，最后一组仍须读到原生对照。在延后原生 Blob 引用的 UMD 对照中，Chromium 的 800 个差异通道归零，三引擎均无就绪诊断，源画面不变。[原生与 UMD 前后回执](evidence/pr585-svg-style-probe-readiness-a58e3ef.json)
- #504 的 Mac WebKit `sizes=auto`／`scale-down` 在固定盒可证明选中静态 PNG 仍按 `contain` 绘制时，保留原页候选。实色由 3,600 个差异通道归零，41×73 纹理图从误选回退图恢复到与普通 IMG 导出逐像素相同。普通 IMG 的 5,852 个栅格差异、`none` 的分数内在尺寸及 HTTP 选图仍有独立边界。[原生选图和构建回执](evidence/pr504-auto-slot-fe57365.json)
- #504 的同一固定盒在 USB iPhone Safari 27.2 上也可证明按 `contain` 绘制。扩展该路径后保留已选的 41×73 PNG，导出与普通 IMG 逐通道一致，与原生截图的差异从 12,784 降到 3,443。小图和克隆回调的输出与基线逐字节一致。[iPhone 逐帧前后对照](evidence/pr504-auto-slot-iphone-8fbaf0e.json)
- #451 用同一未预裁的暂停帧作无 `src` 视频的 `poster`。Mac WebKit 的五组实时页面截图与原生视频逐像素一致，内联 SVG 中的海报也保留同帧。放进导出所用的 SVG image 后，确认加载并解码的画布首读和 457ms 后重读都与空视频一致。同 PNG 的 `img` 正常绘制，仍缺能导出原生媒体边缘的栅格路径。[海报与图像读回对照](evidence/pr451-poster-939be63.json)

`fe57365` 的远端 CI、CodeQL 和 Codecov 均通过。三引擎执行 3,344 项覆盖率测试、3,226 项源码测试和 1,056 项构建包测试，补丁覆盖率 88.63%。[主线 CI](https://github.com/bubkoo/html-to-image/actions/runs/49213305228) · [CodeQL](https://github.com/bubkoo/html-to-image/actions/runs/49213305086) · [Codecov](https://app.codecov.io/gh/bubkoo/html-to-image/commit/fe5736514152cd9decf23edd6868f74ee19dfd97)

- #427／#585 的独立同源 HTTP 图案在 Mac WebKit 27.2 支持仅等待指针事件的多个填充声明和事件列表。五次可信点击、悬停和离开对照各从 1,200 个差异通道归零。独立 SVG 文档能变色，宿主原生像素与按时间触发的蓝色对照保持一致。[事件列表回执](evidence/pr427-webkit-isolated-event-list-fe57365.json)
- #659 对别名可唯一判定的混合物理／逻辑 inset 按实际 CSSOM 顺序归零旧偏移，保留同值显式设置。三引擎的 18 项构建包像素失败通过。扩展原生对照中 21 组归零，21 组歧义、回调或改轴等回退与基线逐字节一致。[混合声明回执](evidence/root659-mixed-insets-939be63.json)
- #659 的同值混合声明即使有多个可能的别名映射，也可在全部映射对最终物理边和优先级达成一致时归零。三引擎 ESM／UMD 原先各差 24,301 个通道，修复后归零。对照加入 `!important` 后各映射的优先级不同，沿用已核验的偏移。真机待复验。[同值映射回执](evidence/root659-mixed-invariant-4169f04.json)
- #659 的保留规则若逐项重述原页计算出的书写方向，也可归零根定位。标准属性和 WebKit 前缀分别与原页同名计算值比较，三引擎的 24,301 个通道差异归零。进入 SVG 容器后才生效的竖排选择器和作者覆盖继续保留原有 inset。真机待复验。[保留书写方向回执](evidence/root659-retained-flow-79248ca.json)
- #451 的 Mac WebKit 对齐方角以同一暂停帧复验零差。13.25px 圆角时 Canvas 和 VideoFrame 单次绘制各差 424 通道。分数起点方角去掉重复顶夹后，单次绘制仍差 1,600 通道。五次诊断绘制在这组归零，仍缺原生媒体合成次数或等效路径的可验证判据。[同帧边缘回执](evidence/pr451-native-edges-939be63.json)
- #473 的原 900 节点纯色带在 WebKit 用源组裁剪的 `<feImage>` 输出两个 1024×500 裁区均零差。三块新增 VM 映射各为 2,048,000 字节。40×20000 接缝的文字、阴影、透明图仍有反例，同尺寸纯色带也会错位。Chromium 的 HTML 片段和 Firefox 的 SVG 对照均缺可读源像素。[裁区和实际分配回执](evidence/pr473-inline-feimage-d3a5a03.json)

主线 `d3a5a03` 的 Chromium、Firefox 和 WebKit 通过 3,336 项覆盖率测试、3,216 项源码测试和 1,039 项构建包测试。CodeQL 通过，Codecov 补丁覆盖率为 87.20%，项目覆盖率为 83.98%。[主线 CI](https://github.com/bubkoo/html-to-image/actions/runs/49210002087) · [CodeQL](https://github.com/bubkoo/html-to-image/actions/runs/49210002101) · [Codecov](https://app.codecov.io/gh/bubkoo/html-to-image/commit/d3a5a03c7ffe220d9d20f8b03bc2269287d2e59c)

- #659 在无克隆回调的平坦纯逻辑 inset 规则中，用同名逻辑属性归零旧偏移。横排与 `vertical-rl` 的 `upright` 在三引擎按各自原生坐标出图。18 项 ESM／UMD 对照中，基线 12 项像素失败全部通过。混合物理和逻辑声明继续走已核验的回退。[逻辑属性前后对照](evidence/root659-logical-insets-d3a5a03.json)
- #504 将背景完全透明的图片层纳入既有实色衬层判据。Mac WebKit DPR2 的 147 个通道差异归零，公开 SVG 和局部读回区域外的像素逐字节一致。衬层缺一列和整层 `opacity` 的对照保持基线输出。[透明叠层回执](evidence/pr504-transparent-top-d3a5a03.json)

- #659 在完整保留本地命名层、无克隆回调时按 CSS 层序判断原有物理 inset 是否仍生效，包含跨样式表重开同名层和 `!important` 的反向层序。三引擎源码原先 9 项失败全部通过，ESM／UMD 原先 18 项各有 14,995–24,301 个通道差异，修复后逐通道一致。外部或过滤掉的层序、匿名层和读取 `clone.style.left` 的回调均通过原输出对照。[原生像素和构建回执](evidence/root659-local-layers-0305c16.json)
- #504 的 Mac WebKit DPR2 半透明图片叠层在紧邻同矩形不透明实色衬层时，局部读回的 15,717 个通道差异归零，区域外像素和公开 SVG 仍逐字节一致。衬层半透明或少覆盖 1 CSS px 时保持默认绘制，两项输出均与基线逐字节一致。[同一 SVG 的前后对照](evidence/pr504-picture-matte-0305c16.json)

`0305c16` 的主线 CI、CodeQL 和 Codecov 均通过，覆盖率测试 3,311 项、源码测试 3,192 项、构建包测试 996 项。Codecov 项目覆盖率为 83.87%。两次提交的生产源码树相同，按 `7a45939` 对照原有 368 行改动，完全命中由 297 行增加至 319 行，补丁覆盖率由 80.70% 增至 86.68%。[主线 CI](https://github.com/bubkoo/html-to-image/actions/runs/49206891245) · [CodeQL](https://github.com/bubkoo/html-to-image/actions/runs/49206891315) · [Codecov](https://app.codecov.io/gh/bubkoo/html-to-image/commit/0305c1655213d913a93cd82241c4ef54062743ed)

`3680f9c` 的主线 CI 通过 3,299 项覆盖率测试、3,180 项源码测试和 997 项构建包测试，CodeQL 通过。相对 `7a45939` 的补丁覆盖率为 80.70%。随后新增三组回归，覆盖 Windows-1252 页面中的 SVG 片段、根节点样式经 CSSOM 或媒体查询改变，以及叠层图片的顶层位置与变换边界。[主线 CI](https://github.com/bubkoo/html-to-image/actions/runs/49203091200) · [覆盖率](https://app.codecov.io/gh/bubkoo/html-to-image/commit/3680f9c2fc0ef1e6da5361ca3f0fb75744c2b348) · [SVG 回归](../test/browser-unit/svg-paint-url-tokens.test.ts) · [根定位回归](../test/browser-unit/root-layout.test.ts) · [图片叠层回归](../test/browser-unit/webkit-fractional-grid.test.ts)

`6fbedd8` 的主线 CI 完成 3,138 项覆盖率测试、3,019 项源码测试和 834 项构建包测试，CodeQL 通过。Codecov 以 `9a79c14` 为基线，补丁命中 28/39 行，低于 82.13% 门槛。未命中集中在流视频私有位图路径和固定 `sizes` 的无效候选列表回退。[CI](https://github.com/bubkoo/html-to-image/actions/runs/49182518804) · [Codecov](https://app.codecov.io/gh/bubkoo/html-to-image/commit/6fbedd800f2fa4186803f01f7a992144e5ccf7ce)

源码回归用 Chromium 的真实流和帧受控进入预栅格路径，验证两次绘制使用同一帧、编码出错时回退到普通视频，并各关闭帧一次。另一项回归在三引擎核对浏览器容错选中带前导逗号的宽度候选后，导出仍保留 20px 绘制边界。[流视频测试](../test/browser-unit/webkit-video-raster.test.ts) · [候选回退测试](../test/browser-unit/responsive-images.test.ts)

`9d12381` 的补测通过主线 CI、CodeQL 和 Codecov。按原基线 `9a79c14` 核对原来 39 行变更，完全命中从 28 行增至 36 行，补丁覆盖率为 92.30%。[主线 CI](https://github.com/bubkoo/html-to-image/actions/runs/49185218398) · [同基线覆盖率](https://api.codecov.io/api/v2/github/bubkoo/repos/html-to-image/compare/?base=9a79c146b8525c000468878a3dcee8690f6b6037&head=9d12381f0d6da4edc4668ce6ac0f443cc20fd484)

- #408 的 Mac WebKit 混向视口按根方向与实际占用恢复为 240×120。纯横轴四组反向 Flex／Grid 的 44,415／48,210 通道差归零，混向双轴另外十二组的 14,070–34,812 通道差归零。覆盖正文 auto 传播、不对称边距及正负滚动极限，作者设定和同方向控制均按原样输出。系统活动滑块仍需原生对照。[混向横轴](evidence/pr408-webkit-mixed-horizontal-9a79c14.json) · [混向双轴](evidence/pr408-webkit-mixed-both-axes-939cc84.json)
- #504 的宽度描述符在明确固定 `sizes` 等于原页所选 `w`、同 URL 密度无歧义时保留选中图。三引擎的十二项源码基线失败通过，涵盖只使用 `srcset` 与坏字节。桌面 WebKit DPR3 的导出与直接 `src` 像素相同，二者与原生均差同样 12 个通道。非单位密度仍有独立差异，iPhone 验收待进行。[固定 sizes 回执](evidence/pr504-fixed-sizes-9a79c14.json)
- #504 的固定盒 `picture` 在选中 URL 能唯一确定来源时保留 `x` 密度。1.5x、2x 和 3x 对照覆盖 `none`、`scale-down`、选中 Blob 与坏字节。源码 21 项、构建包 6 项基线失败通过。DPR2 半透明图在 Chromium、Firefox 的图片区域归零，WebKit 从 9,335 降至 241 个差异通道。仅对图片像素区域读回的实验也归零；整图读回会改变普通 PNG 和文本区域的 9,021 个通道。[密度与读回对照](evidence/pr504-picture-density-9d12381.json)
- #504 的 Mac WebKit 孤立 `picture` 在选中 PNG 密度与设备网格一致时，用同一份公开 SVG 绘制一次并读回。DPR2／3 的 156／337 个通道差异归零，换底色和两层不同实底后也与原生一致。混合内容、滤镜及分数位置仍需单独核验，iPhone 待验。[合成像素与公开 SVG 回执](evidence/pr504-isolated-picture-readback-d4c796.json)
- #504 对 Mac WebKit DPR2 中设备像素对齐、带绘制隔离的不透明最高层作局部读回。两张交叠 PNG 所在区域的 241 个通道差异归零，层外沿用基线导出像素，仍与原生差 24,241 个通道。滤镜置顶、半透明层和分数起点沿用默认绘制。[叠层合成对照](evidence/pr504-stacking-context-7a45939.json)
- #451 的 Mac WebKit DPR2 方角流视频使用同一帧生成公开 SVG 和内部位图。播放、暂停、根与视频偏移相消及捕获后流推进四组对照中，原先的 14,932–18,237 个通道差异均归零。同一原生帧的四轮源码回放逐字节一致。每组均确认两次绘制共用同一个帧对象，并在捕获后关闭。物理像素未对齐的边缘和分数圆角仍待验。[流视频回执](evidence/pr451-webkit-live-frame-9a79c14.json)
- #451 的 Mac WebKit DPR2 方角视频在 `none` 时保留固有画幅，`scale-down` 仅在画幅放不下时按比例缩小。预栅格也按作者给出的负值或超出 100% 的百分比定位。五个暂停文件视频与流视频对照的 4,151–140,640 个通道差异归零。公开 SVG 保留固有帧和作者样式，未对齐的边缘及圆角仍需原生绘制证据。[画幅和定位对照](evidence/pr451-webkit-intrinsic-fit-9d12381.json)
- Firefox SVG 文档回收在 `9a79c14` 的原版、内容进程观测及等待回执对照均通过 4 项。两轮观测／等待有 24 次目标子进程完成回执，未重现旧失败。旧版本在三次直接内容进程收集后仍有两项失败，待取得失败当次的完成回执与对象引用链。[回收对照](evidence/firefox-svg-owner-ack-9a79c14.json)
- #659 的普通绝对和相对定位根以源边框盒为导出原点。三引擎源码 18 项和构建包 36 项基线差异归零，覆盖右下或逻辑定位、四侧约束的自动尺寸及回调设置的定位。留在克隆中的样式表和树外 `fixed` 锚点需要单独处理。保留规则的原型会被较低优先级的新规则错误覆盖，三引擎各差 13,452 个通道。[基线和复杂样式对照](evidence/root659-positioned-root-inset-9a79c14.json) · [根定位修复对照](evidence/root659-positioned-root-origin-1acae28.json)
- #659 的合流检查曾发现六项 WebKit 阴影及滚动差异。零坐标根的 CSSOM 仍报告非零的右下距离，清空 inset 后私有位图失去了显式零坐标的覆盖判据。最终依据 SVG 的唯一子节点结构和缺省 inset 证明零原点，前置文本及作者显式右下偏移会排除该证明。修正后三引擎定向回归 484 项通过。[覆盖判据源码对照](../test/browser-unit/opaque-snapshot.test.ts)
- #659 固定定位在根元素和直接后代的边框坐标均为整 CSS 像素时，按原浏览器的视口或树外包含块换算到导出原点。三引擎 33 项构建包原生对照零差，另 33 项分数相位、作者设置及其他边界与基线逐字节相同。复杂变换、嵌套锚点和保留样式表的定位级联仍待验。[固定定位配对回执](evidence/root659-external-fixed-a537c01.json)
- #659 的平坦保留样式表按声明来源、优先级与顺序处理普通定位根的物理 inset。仅仍胜出的旧侧归到导出原点，作者胜出侧和同值回调写入保留。三引擎 15 组原生像素差异归零，24 组保持基线字节。旧内联与回调并存、逻辑 inset 和外部未知级联仍待验。[保留样式表对照](evidence/root659-retained-physical-7a45939.json)
- #427／#425 的 SVG 片段按原生保留字面 `%` 并解码有效转义。三引擎 57 项 HTTP 原生对照中，14 项导出差异归零。包含外部 `<use>`、捕获范围外的本地定义和嵌套图案。[字面百分号回执](evidence/pr427-literal-percent-fragment-a537c01.json)
- #427／#425 的含非 ASCII 字节片段已覆盖本地 `#片段`、完整 URL、绘制属性和外部嵌套图案。Firefox 的短引用只解码 ASCII 转义，完整引用跟随文档编码。Chromium 与 WebKit 对无效 UTF-8 的取值不同。UTF-8 和 Windows-1252 页面共 168 个原生色块对照逐像素一致，iPhone 待验。[浏览器解码与像素回执](evidence/pr427-byte-fragments-7a45939.json)
- #427 的 Firefox 动态复验同时保留绿色早实例和红色晚实例。同 URL 的 `object` 和同源 iframe 各自创建 SVG 文档，能读取各自的时钟和变色。原页面两实例在八次截图中保持同一画面。恢复原实例还缺页面脚本可读的实时图案绘制或激活历史。[实例接口对照](evidence/pr427-firefox-instance-api-7a45939.json)
- #345 的 Chromium 圆角阴影和滑块交互分别复现。在真实方角对照给出滑块位置和尺寸后，三个半径及三个滚动位置的纯色圆角 Canvas 绘制都与原生一致。圆角带阴影轨道配方角滑块仍差 6 个通道。真实鼠标分别悬停轨道和滑块时，已读取的 DOM 和 CSSOM 状态相同，滑块颜色不同。生产实现还需要可读取的滑块几何和交互状态。[几何和交互对照](evidence/pr345-chromium-native-state-9d12381.json)
- #345／#408 在 Chromium 156 的同一页面中，两次悬停所读的 DOM、命中拓扑与公开计算样式一致，原生滑块分别高 14px 和 33px。改变浏览器内部设置时，默认最小滑块长度为 20px 或 15px，公开样式也一致。原圆角用例在源码、ESM 和 UMD 各差 54 个通道。切片试验会改变原来匹配的 RTL 与纯色滑块，还需要原生几何和绘制信号。[几何与像素回执](evidence/pr345-chromium-thumb-geometry-a537c01.json)

- [#408](https://github.com/bubkoo/html-to-image/pull/408) 在 Mac WebKit 没有横向滚动范围时按根元素方向还原经典留槽。新增 16 组原生对照覆盖双侧留槽、根与正文方向相反时的单侧与双侧留槽、两种厚度及正文溢出传播。输出恢复 240×120，内容像素全部归零。源码和构建包原有的 12 项尺寸失败均通过，源页面及作者设置对照保持原结果。活动滑块的外观仍有独立验收。[原生与回归回执](evidence/pr408-webkit-double-vertical-viewport-d5fc4a0.json)
- #408 的 Mac WebKit 同向文档仅横向滚动时，单侧 `stable` 原先回退到 240×112 的根盒。沿用普通视口路径后恢复 240×120，六组 LTR／RTL 原生内容零差。覆盖两个方向的中段与极限、正文溢出传播及作者几何对照。系统滑块外观仍有独立验收。[横轴回执](evidence/pr408-webkit-horizontal-only-viewport-272b310.json)
- #408 的 Mac WebKit `stable both-edges` 在仅横轴滚动且两侧实际无留槽时，也按普通视口恢复 240×120。六组同向原生对照可见内容逐通道一致。原来真正占双侧留槽的用例和作者尺寸覆盖均通过对照。原生滑块外观仍待验。[双侧设定的横轴回执](evidence/pr408-webkit-double-horizontal-c2e0806.json)
- [#575](https://github.com/bubkoo/html-to-image/pull/575) 的原 Recharts 样例把 14 个 CSS 变量改成等价字面色后，当前原生截图和 V2 导出各自零差。240 个透明通道差分别出现在实时 `foreignObject` 的刻度及 Canvas 读回。同一 SVG 的独立图像阶段零差，配色需求在当前 V2 等价解决。[变量与绘制路径回执](evidence/pr575-raster-120f602.json)
- [#345](https://github.com/bubkoo/html-to-image/issues/345) 的 Chromium 圆角像素差已定位到 SVG 图像绘制。同一 SVG 在页面内联和独立 SVG 文档中与原生逐通道一致，作为图像时有 18 个像素、54 个 RGB 通道差异。分开绘制轨道与滑块及切换画布读回路径仍有差异，两组直角控制均零差。[绘制路径对照](evidence/pr345-chromium-rounded-d5fc4a0.json)
- [#473](https://github.com/bubkoo/html-to-image/pull/473) 的全尺寸嵌套 SVG 图案在三引擎 36 个小裁区均零差，放大到 1024×18000 的纯色带时差 307,200 通道。裁区大小的图案在 Chromium 的 1024×500 纯色裁区零差，追踪记录画布 2,048,000 字节和图案缓存 2,048,080 字节。64 物理像素对齐的试验在 Chromium 的两种偏移起点对照中归零，WebKit 仍有差异。历史 40×20000 分片在 16,384px 切缝的阴影叠放仍有反例，Chromium／WebKit 的裁区图案分别差 5,079／8,140 通道。通用分片仍需要同时保持整图像素和限制中间栅格。[区域像素及分配](evidence/pr473-nested-pattern-d5fc4a0.json) · [阴影、字形及透明图](evidence/pr473-physical-tiles-272b310.json)
- [#504](https://github.com/bubkoo/html-to-image/pull/504) 的单图直接采样在 Mac WebKit DPR1／2 能逐通道对齐原生。放回 SVG 树后，DPR2 有色父背景差 3,980 通道，两图叠放差 7,855。Firefox 的多色纹理仍差 79／129 通道。密度采样仍需保持树内合成及作者选图。固定盒选图的真机验收单独跟踪。[取样和选图对照](evidence/pr504-sampling-d5fc4a0.json)
- #504 的固定盒 `picture` 在 `none`／`scale-down` 下沿用已加载的单一 1x 候选。原页面显示蓝图，旧三引擎导出错选红绿图；只用 `srcset` 时会报加载错误。修复后 21 项原失败均通过，ESM／UMD 保留回调选图和资源错误语义。多密度与自动盒仍有边界，新增五项离线真机用例待验。[原生选图与回归](evidence/pr504-unit-art-direction-120f602.json)

- [#581](https://github.com/bubkoo/html-to-image/pull/581) 原测试使用系统 Georgia。三引擎的 ESM／UMD 共六项输出与当前原生图逐通道相同，存档 PNG 仍有字形像素差异。按 #534 另做直接及 `@import` 的 HTTP 字体对照，覆盖包装根和直接 SVG 根。v1.11.13 的十二项均漏嵌字库，当前两种构建共二十四项原生像素零差。v1.11.11 可嵌入直接声明的字体，`@import` 对照仍缺字库。[原夹具和字体像素回执](evidence/pr581-original-fixture-ce4abb9.json)

- [#427](https://github.com/bubkoo/html-to-image/pull/427) 和 #585 的静态继承修复随 `bdd3533` 合流。父页面捕获异基址 HTTP iframe 时，子元素沿用已纠正的父元素 `fill`／`stroke` 地址。Firefox 和 WebKit 合计 12 项源码失败归零，三引擎 ESM／UMD 的 102 对原生像素全部一致，其中 24 对原各差 800 通道。显式覆盖和源页面的对照保持一致，真机待复验。[同输入前后对照](evidence/pr427-inherited-paint-bd74405.json)
- [#81](https://github.com/bubkoo/html-to-image/issues/81) 的原预览已取证。原页面在滚动 90px 时导出的第一行仍与顶部相同。冻结页在 Chromium 可信点击时的原生 PNG 与旧归档逐字节相同。主线 ESM／UMD 的纵向文本在 Chromium 零差，Firefox 和 WebKit 分别有 15、6 个通道差 1。Chromium 整图另有 72 个滚动条通道和 6,420 个按钮悬停通道的差异。两个相同外部 DOM 和 480 项计算样式的按钮，在仅一方受封闭 Shadow DOM 内作者样式影响时已有 1,500 个原生通道差异。原页只可纵向滚动。[回放与原生对照](evidence/pr81-original-scroll-preview.json)
- [#473](https://github.com/bubkoo/html-to-image/pull/473) 的原 900 节点分片使用同一个 **1024×18000** SVG 图像。`CanvasPattern` 在 Chromium 和 Firefox 的 32 个跨缝裁区零差，WebKit 的 16 个读回均触发 `SecurityError`。Chromium 只输出 1024×500，渲染器仍分配了 **73,728,000 字节**的整图像素对象，裁区表面另占 2,048,000 字节。项目默认的三个浏览器均未暴露 HTML-in-Canvas 的 `drawElementImage` 或 `layoutSubtree`。通用分片仍需同时保持原像素、限制中间栅格并覆盖三引擎。[原分片回放](evidence/pr473-native-region-5e81000.json) · [像素与分配追踪](evidence/pr473-platform-regions-bd74405.json)
- [#504](https://github.com/bubkoo/html-to-image/pull/504) 的固定 `contain`／`cover` 盒已在三引擎的 36 组对照中选择正确资源。Mac WebKit 的静态 `contain` 私有栅格副本隔离解码缓存，并在布局时恢复源的设备像素相位。两组分数起点的原生裁区在 DPR2 各由 **17,032／16,993** 通道差异归零，DPR3 两组均由 **39,498** 归零，输出尺寸保持 104×94／156×141。负坐标、滚动裁切、祖先变换和克隆回调的对照保持原导出。选图真机仍待验证。[选图和 HTTP](evidence/pr504-responsive-selection/fixed-box-contain-cover-ffd4bc8.json) · [预热缓存](evidence/pr504-responsive-selection/webkit-bitmap-cache.json) · [分数起点](evidence/pr504-responsive-selection/webkit-fractional-origin.json)
- #504 的页面滚动复验覆盖固定定位与文档定位。页面按整设备像素滚动且图片仍完整可见时，恢复源图的分数相位，8 组原生裁区差异归零。密度回放另做 12 组对照，Firefox 与 WebKit 在普通 `src` 存在时会选择隐含的 1x。仅保留已选 `srcset` 后，分数密度的 WebKit 和 DPR1 Firefox 仍有采样残差。[根滚动对照](evidence/pr504-responsive-selection/webkit-scrolled-phase-088b0a8.json) · [嵌入密度对照](evidence/pr504-embedded-descriptor-eae49c4.json)
- [#451](https://github.com/bubkoo/html-to-image/pull/451) 的 Mac WebKit DPR2 对齐方角暂停视频有 5 组原生对照和 27 组尺寸定位对照零差。根和视频分数偏移相消、可见边缘仍在整设备像素上时，`cover` 与 `contain` 分别从 **254,737／222,669** 通道差异归零。macOS Firefox 157 的圆角、回调定位和近等比 `contain` 已在 DPR1／2／3 逐像素复验。WebKit 未对齐的边缘仍需复现浏览器媒体合成。用黑白底反推第三种背景时，两组绝对分数起点分别有 488、130 个边缘 RGB 通道差异。同盒普通 CSS 和整设备像素起点的控制通过。分数圆角及当前真机仍待验。[WebKit 回执](evidence/pr451-paused-native-video-dpr2.json) · [分数偏移](evidence/pr451-webkit-fractional-root-088b0a8.json) · [边缘合成对照](evidence/pr451-webkit-edge-compositing-ce4abb9.json) · [Firefox 回执](evidence/pr451-firefox-paused-frame.json)
- Mac 桌面 WebKit 27.2 的透明根半像素修复限定 DPR2。无圆角的两组渐变从 **241,325**、**324,520** 通道差异归零，组合构建的圆角渐变在桌面 DPR1／2 四组也归零。模拟 DPR3 的残差与主线基线一致。普通实色圆角的 628／1,267 个通道差异也已在 Mac WebKit 的 DPR1／2 读回路径归零。半透明与多个实色盒通过，滤镜、混合、图片及其他未匹配的场景沿用现有路径。[私有栅格与整图原生对照](evidence/native-raster-followup-5e81000.json)
- #345／#408 的 240×120 原生滚动条复验保留原样式与滚动位置。Chromium 圆角仍差 **54** 通道，两种视口偏好仍各差 **5,400** 通道。临时活 iframe 即使藏在新增的闭合 Shadow DOM 里，也能经作者选择器使源滚动从 **91px** 归零。Chrome 158 的 HTML-in-Canvas 要求源节点位于目标 Canvas 内，另建的可绘制副本仍有三组各差 72 通道。下一步需要保持源状态的实际视口样式信号。[逐项回执](evidence/native-rendering-followup-f504f7e.json)
- #345／#408 的 Mac WebKit 双侧经典滚动条已恢复 240×120 的视口导出，旧值为 220×112。根与正文方向一致的 RTL 四组内容区逐像素对齐，覆盖滚动起点、中段、反向终点和正文溢出传播。LTR 的像素对照继续通过。双轴均占用的单侧留槽已恢复 240×120，LTR／RTL 十组可见内容逐像素一致，DPR2 八组也零差。仅纵向轴占用时也已从 230×120 恢复到 240×120，六组内容像素一致。存在横向滚动范围的反向布局和原生滑块边缘仍待验。[LTR 内容与窗口对照](evidence/pr408-webkit-gutter-088b0a8.json) · [RTL 原生像素对照](evidence/pr408-webkit-rtl-gutter-8d6eb19.json) · [单侧留槽回执](evidence/pr408-webkit-single-gutter-ce4abb9.json) · [仅纵轴回执](evidence/pr408-webkit-vertical-gutter-eae49c4.json)
- macOS WebKit 27.2 的默认 Canvas 解码会改变普通线性渐变颜色。读回模式使 24 组对照中的 18 组色差归零，6 组纯色保持零差。首轮主线 CI 在 Linux WebKit 复现根节点 **3,120**、嵌套节点 **2,200** 通道差异，源码和 ESM／UMD 一致。两个桌面环境共用读回路径，回归仍要求零差。[修复与像素结果](evidence/native-rendering-followup-f504f7e.json)
- 本机 Safari 26.5.2 的 DPR2 已回放 #571 原声明和 #577 原尺寸用例，两组导出均保留条纹。同一 SVG 的默认 Canvas 与导出逐通道一致，软件读回分别差 **139,276** 和 **23,761** 通道。Firefox 146.0.1 的 DPR1 在同两组原 CSS 上生成与原生截图逐字节一致的 PNG。Safari 26.5.2 的 DPR1 待验，原 Vite／Linaria 应用仍缺源码和构建配置。[旧版 Safari 回执](evidence/pr577-safari-2652-40deabb.json) · [Firefox 146 回执](evidence/pr577-firefox-146-2283c5f.json)
- [#409](https://github.com/bubkoo/html-to-image/pull/409) 的固定尺寸需求已有等价调用。使用 Stackticon 合入时的 BlockLoading、StackGroup、转换函数和实际 CommonJS 补丁，三个引擎的两种视口合计 60 份 PNG 均符合尺寸预期。原 1.11.11 和 V2 默认按有效 DPR 输出，旧补丁和 V2 的 `pixelRatio: 1` 均为 **700×260**。两条固定尺寸路径各自跨 DPR 逐像素一致，路径间仍有颜色差异。原报告的截图高度仍缺当时的设备与输入。[应用合入记录](https://github.com/msdio/stackticon/pull/122) · [尺寸和像素指纹](evidence/native-rendering-followup-f504f7e.json)
- #674 的九个 HTTP 原始用例做了三引擎成对验证。图像模式和独立同源文档均无法保留原实例绘制。加入或移除原生图案时，三个引擎的紫色回退用例都发生像素变化，`getComputedStyle`、包围盒和命中点结果相同。Chromium 和 WebKit 的图形相交查询结果也相同。iPhone 的紫色回退仍需原实例的实际绘制信号。[实例归属证据](evidence/native-rendering-followup-f504f7e.json) · [命中与像素对照](evidence/pr427-inherited-paint-bd74405.json)
- #674 原来的 `dependency-paint.click` 在实测 WebKit 中无法启动动画。同一 ID 写作 `dependency-paint.click+0s` 可以启动。用隔离的原生动画时钟确认两种语法可区分后，原 HTTP 用例 6 个阶段的 800 通道差异均归零。[解析与真实点击回执](evidence/pr674-webkit-click-timing-088b0a8.json)
- 桌面 WebKit 的独立同源 HTTP 图案与宿主 `<use>` 的点击作用域分开。真实点击使本地图案由绿变蓝，外部实例仍是绿色，四组 UMD 对照均由 800 通道差异归零。定时动画仍能改变外部绘制。Firefox 同一 DOM 的原生截图保持绿色，主线与候选的 ESM 均输出红色，各差 800 通道。将同一实例的 `href` 切到缺失片段再恢复后，原生画面由绿变红。两次公开 DOM、计算填充、包围盒和命中结果相同，需要该实例的实际绘制信号。[原生点击与 Firefox 配对](evidence/pr427-webkit-isolated-click-ce4abb9.json) · [Firefox 实例历史回执](evidence/pr427-firefox-instance-history-eae49c4.json)
- 当前主线 Firefox 的原动画与 SVG 源文档回收断言通过，三组组合动画的原生对照在 ESM／UMD 均零差。WebKit 的独立六对原生与库侧 iframe 都在三次 GC 后存活。#672 真机结果覆盖留白、阴影与遮罩。[当前基线与回收证据](evidence/native-rendering-followup-f504f7e.json)
- SVG 源文档回收在 `7a45939` 的原版 Firefox 覆盖率套件及观察复跑中均通过四项，48 次请求已与目标内容进程的 GC 和 CC 完成事件匹配。历史 Mac 失败分别停在库路径和原生对照，尚缺失败当次完成回执。观察轮的 Chromium 报告是 runner 定位超时，发生在首次回收请求前。[回收配对回执](evidence/firefox-svg-owner-ack-7a45939.json)

## 2026-12-12 自有 PR 统一集成（随 #650 合入生效）

本轮按用户要求收拢 bubkoo 名下的 19 个 PR：#646、#649、#650、#651、#653、#654、#655、#656、#657、#658、#659、#660、#661、#662、#663、#664、#665、#666，以及过程中新增的 #668。依赖分支先合入各自父分支，再由 [#650](https://github.com/bubkoo/html-to-image/pull/650) 统一进入 master；独立的修复、工作流和依赖更新直接合入 master。#667 的学习笔记清理由用户此前合入，本轮所有分支继续保持 `.learnings` 不跟踪。

整合保留 native DOM 访问、SVG URL 与 inline priority、分栏尺寸、根节点留白与 content-visibility、原生滚动及动画快照的修复。依赖锁沿用 #668 的更新，不回退旧 minimatch/cross-spawn/terser/ws。额外 observer 实验仅手动启用；#657 的有界失败后记录仍保留原始失败判定。历史 CSS 动画诊断继续严格固定旧源码身份，不能作为当前 master 的验证。

**合并完成不等于旧 Issue 全部解决。** 原有严格 GC 和原生像素断言保留；外部 SVG 当前浏览器保真、完整原生滚动像素、生命周期和 #398 真实点击等剩余边界继续跟踪。旧 28 项贡献者 PR 未在本轮批量关闭。分支级三引擎、构建包及真机记录保留其准确输入范围，不替代最终集成树的 CI。下方较早的“草稿／未合入”描述仅代表当时状态。npm 发布仍须显式手动触发，本轮没有发布 npm。

## 2026-11-25 独立修复、当前整合检查与远端结果

取消原因修复已直接基于 master 拆为[草稿 #654](https://github.com/bubkoo/html-to-image/pull/654)，head `b652860`。SVG 环境的同测试固定对照为 **60 失败 / 33 通过 → 93 通过**；公开 API 与图片解码另一个独立基线为 **48 失败 / 36 通过 → 84 通过**，不能合并两组失败数。修复保留 `null`、`false`、`0`、空字符串等取消原因的身份，并覆盖待决操作和晚到解码。完整本地检查在最终纯格式修改之前为 **1411 coverage / 1292 source / 162 包**通过（各 4 项既有跳过）；格式修改后仅复核 AST/产物边界、84 新例及 40 项已有渲染例，不冒称重复完整检查。[207 份固定输入与失败前后证据](evidence/cancellation-reasons-master.json)已独立封存。我们自己的旧堆叠 #652 已于 **2026-11-24 21:32:30 UTC 关闭、未合并**，由 #654 取代；`3c0ec09` 分支及原失败记录仍保留，关闭不代表回收失败已解决。

#654 的[准确 head CI](https://github.com/bubkoo/html-to-image/actions/runs/45489531716)为 **1411 coverage 通过 / source 1291 通过、1 WebKit 失败、4 跳过**；失败是 `svg-fragment-lifetime.test.ts:44` 的源文档 WeakRef 仍存在，图片断言、包测试和 Codecov 未执行。CodeQL 通过。[远端两项独立修复原始回执](evidence/master-independent-fixes-remote.json)保留实际合并测试的父提交和树身份。静态[SVG 所有权复核](evidence/svg-fragment-owner-b652.json)没有找到最终结果显式强持有源文档的路径，但这不证明实际回收，也不把旧[纯 HTML 案例](evidence/html-capture-owner-3c0ec09.json)的早退路径套用于 SVG。

[草稿 #653](https://github.com/bubkoo/html-to-image/pull/653) 的 `5b074c4` 只更新两个开发依赖声明及必要锁图，显式 pnpm 依赖图使用 minimatch 11.0.9；npm 11.21.1 自带的 10.2.5 副本仍在受影响范围，不称整机零漏洞，也不增加强制覆盖。[CI 45488840651](https://github.com/bubkoo/html-to-image/actions/runs/45488840651)为 **1234 coverage 通过 / source 1113 通过、2 Firefox 失败、4 跳过**：`font=false, opened=true` 原生参考先通过、held 失败；`font=true, opened=true` 原生参考先失败，held 未执行。包和 Codecov 未执行，CodeQL 通过；本地通过不能替代这次远端失败。

[草稿 #655](https://github.com/bubkoo/html-to-image/pull/655) 的 `5fcd839` 修正 GC 命令等待目标 iframe 的方式。实际 Vitest provider 的对照证明：缺失命名 runner 时，旧等待可能选中先到的无关 frame；候选明确等待 `data-vitest` runner，并在原单次 GC 前释放 frame handle。没有增加回收次数、重试、超时或跳过，也不据此反推旧失败的唯一原因。[CI 45491737937](https://github.com/bubkoo/html-to-image/actions/runs/45491737937)仍为 **1234 coverage 通过 / source 1112 通过、3 Firefox 回收失败、4 跳过**，包和 Codecov 未执行；CodeQL 通过。[准确 head 远端证据](evidence/gc-runner-frame-controls-remote.json)明确保留 owner/native 负对照差异。

#650 仅整合该 runner 工具后的新 head `877c476`，21 个运行时文件逐字节不变。本地默认流程曾为 **1299 通过 / 1 Firefox 原生截图准备超时 / 4 跳过**，发生在库导出之前；独立 source **1181 通过 / 4 跳过**、包 **162 通过**，[原始本地失败](evidence/document-property-lifetime-runner-recheck.json)保留。[新 head CI 45496161113](https://github.com/bubkoo/html-to-image/actions/runs/45496161113)实际为 **1300 coverage / 1181 source / 162 包通过**（各 4 项既有跳过），CodeQL 通过；[新旧 head 与合并树回执](evidence/document-property-lifetime-877-remote.json)独立核验。旧 `25e8381` 本来也绿，不叙述成旧红到新绿；#650 保持未合并草稿，不宣称普遍稳定或整项完成。

主工作区 `854fa0a` 已整合取消、开发依赖和 runner 工具，仍保留 #651 的严格原生绘制失败。默认 **1638 通过 / 2 WebKit 失败 / 45 跳过**；独立源码 **1519 通过 / 2 失败 / 45 跳过**；构建包 **176 通过 / 2 原生滚动组失败 / 2 不支持**。447→449 输入只增加两份 runner helper、修改其配置，生产与生成文件 hash 不变；此前 **1636/4** 到此次 **1638/2** 是两次运行观察，不作严格因果归因。[601 成员整合证据](evidence/integrated-current-checks-20261125.json)保留四轮失败与准确截图来源。严格字形、内阴影及 DPR2 分数坐标边界没有放宽。

四小时等待后，于 **2026-11-24 22:23:42–22:24:56 UTC** 在锁屏 iPhone 的镜像中完成当前整合 UMD 真机子集：**14/14** 取消原因身份、真实已加载字体/移除源 iframe 后输出、默认 160×80 PNG 的 **6400 红 / 6400 蓝像素**均通过。原生指针点击 `_blank` / `noopener` 链接后新标签页显示红蓝图片；返回原页再点击清理，两次事件均 `isTrusted:true` 且激活有效，activeURL 为空、自有 frame/renderer/snapshot 为零，记录实际撤销同一 Blob URL。没有另做 revoke 后 fetch 探针。[手机原始 JSON、仅自有页面截图及指纹](evidence/ios-integrated-acceptance.json)绑定 HTML `204f0f43…`、UMD `9c090fc2…` 和全部 449 输入。字体控制显式使用 3 次稳定化，不扩大为默认首帧、设备 GC、ESM/完整套件或原生像素保真；也不将混合整合版子集称为独立 #654 分支完整验收。

长地址逐键输入排队后已退出重连，改用[三引擎核验的 247 字入口](evidence/ios-offline-bootstrap.json)加载[冻结页](evidence/ios-offline.html)。手机需要一次公开 GitHub HTTPS 加载，不称全会话零网络；没有完整手机网络跟踪。仅关闭自建验证标签页，选回原用户标签；剪贴板、输入法恢复，私有备份删除，镜像已退出。#398 的可信点击/新页/清理缺口现已补齐，原 PR 仍 closed/unmerged，未执行旧 PR 状态或评论操作。未改电脑网络配置、未发布 npm。

## 2026-11-25 #652 最新 head 的回收失败

#652 首个源码 `786603d` 的 [CI 45480659033](https://github.com/bubkoo/html-to-image/actions/runs/45480659033)完整通过 **1393 coverage / 1274 source / 162 产物**。但只补四份文档/证据、生产与测试字节不变的 `3c0ec09` 在 [CI 45481650657](https://github.com/bubkoo/html-to-image/actions/runs/45481650657)为 coverage **1393 通过 / 4 跳过**、source **1273 通过 / 1 WebKit 回收失败 / 4 跳过**；`capture-lifetime.test.ts:81` 原三次 GC 后源文档 WeakRef 仍存在，后续图片断言及产物没有执行。不能用首轮绿色替代最新失败，也不据同字节判断无关或偶发；保持草稿，先复核实际持有路径，不增加回收、重试或等待。

两轮实际合并测试都已核对准确 head、父提交及相同源码树；上传物各 8/6 成员完整核验。旧源码的 Codecov upload 成功只证明上传，不等于外部 patch/project verdict；最新失败后未执行 Codecov。堆叠 base 的既有 CodeQL 分支过滤仍不调度本 PR。[39 份远端原始记录和哈希](evidence/svg-style-environment-remote.json)同时保留成功与失败。

同一归档还记录 #651 的 `b6bd47b`：[CI 45481800953](https://github.com/bubkoo/html-to-image/actions/runs/45481800953)为 **1555 通过 / 1 Chromium 字形失败 / 45 跳过**，source/产物/Codecov未执行。native/capture 两张原始 PNG 与 `c621e09` 相同；严格原生保真门禁仍未通过。

根原点测量的 nested-owner 后续路线也未集成：Chromium/Firefox 的窄安全/XML 控制通过，但 WebKit 的源 Blob HTML 后代实际向服务器发出 CSS、图片、frame、字体四类 HTTP；随后触发原 5 秒 guard，两个 URL 的 revoke 后 fetch 仍成功，清理不能算通过。未运行的 WebKit 语义与取消控制明确保留，[19 份新增安全负控](evidence/root-origin-nested-owner.json)不覆盖旧归档。手机仍未使用，电脑网络配置未改。

## 2026-11-25 独立取消修复与剩余绘制边界

新增[草稿 #652](https://github.com/bubkoo/html-to-image/pull/652)将 SVG 环境取消缺陷独立到 #650 的 `25e8381` 基线，源码 `786603d`，只改一个生产文件和一个测试文件；不包含 #651 原生滚动实现。旧实现丢失 `null` / `false` / `0` / 空字符串 reason，并可能在 raw 文档就绪后向默认消费者返回已释放文档。同一最终测试和配置、只替换该生产文件，由 **60 失败 / 33 通过**变为三引擎 **93 通过**；另有 **51 项**独立原生 iframe 边界控制通过。

独立分支 lint、构建、包消费者/类型通过，最终原样默认检查 **1393 coverage / 1274 source** 通过（各 4 项既有跳过），完整构建包 **162/162**。首轮 coverage 曾有两项 Firefox 原生参考在库导出前准备超时，原始失败保留，后续通过不证明其根因。新准确 head 的远端检查与真机仍分开验收。[固定输入、首轮失败和独立验证证据](evidence/svg-style-environment-cancellation.json)不替代原生滚动门禁。

#651 已推送的 `c621e09` 在[第二次 CI 45465861503](https://github.com/bubkoo/html-to-image/actions/runs/45465861503)仍为 **1462 通过 / 1 Chromium 字形失败 / 45 跳过**；合并测试树与 head 相同，native/capture PNG 与首次远端逐字节一致，source/产物/Codecov未运行。另一个固定 `08d35a1` 的隔离 Linux 补测 source **1343 通过 / 1 失败 / 45 跳过**，产物 **174 通过 / 4 失败 / 2 不支持**；Node26、Rosetta 及现有 Node wrapper 与 GitHub Node24 有实质差异，不能算等价 CI。[147 份明确筛选的原始记录](evidence/native-fidelity-linux-supplement.json)保留这些环境限制、首次 Git 元数据不足的中断和最终清理。

主工作区集成相同取消修复的 `d250169`，coverage **1554 通过 / 2 既有 WebKit 失败 / 45 跳过**，独立 source **1435 通过 / 2 失败 / 45 跳过**，完整产物 **176 通过 / 2 原生滚动组失败 / 2 不支持**，每轮 446 输入不变。默认命令因 coverage 失败未进入 source；包消费者通过。它保持候选状态，不沿用 #652 的全绿。

原生部件 primitive DTO/executor 现有 **24/24** 窄场景真值对照，32 项不支持上下文为 unknown；没有通用缺席证明或生产 filter。Blob/data 图像 decode 阳性而 ResourceTiming/Observer 均不可见，只能 unknown。[105 份原始记录及独立重算](evidence/native-part-context-followup.json)保留安全、取消和失败负控。

离线预览准备还复现根边框原点问题：三引擎 39 个有效源输入中 33 个导出偏移，简单 margin0 仍漏掉 6 个子 margin 折叠场景；独立真实 XML 坐标原型 39/39 相同，但 Blob 导航的 HTTP 隔离和保留 HTMLDocument 的 XML 选择器语义均有反例，尚无安全生产修复。[318 份坐标与安全证据](evidence/root-capture-origin-boundaries.json)不作为已修复结论。

[原 28 项最新只读回读](evidence/old-pr-readback-20261125.json)仍为 **27 open，#398 closed 且未合并**，head/state/title 全部未变；base SHA 只记录各响应当前值。真机最早于 **北京时间 06:02（2026-11-25）**恢复，本轮未使用；新运行时的离线 Blob 页已通过桌面三引擎可信点击、新 PNG 标签和清理对照，手机仍待验。未修改电脑网络配置，未发布 npm、未评论或关闭旧贡献者 PR。

## 2026-11-25 草稿 #651 与 Linux 字形反例

[草稿 #651](https://github.com/bubkoo/html-to-image/pull/651) 基于 #650 的 `25e8381`，准确 head `08d35a1`；未合入。[CI 45460574610](https://github.com/bubkoo/html-to-image/actions/runs/45460574610) 的测试合并 `a9317f5` 第二父提交就是该 head，二者源码树相同。Linux coverage **1462 通过 / 1 失败 / 45 跳过**，失败为 Chromium 字形；source、产物与 Codecov 未执行。CodeQL 的原有 PR 分支过滤仅为 master，本堆叠草稿没有当前 head 的 CodeQL 结果。父 #650 的绿色继续独立记录。

上传物原始 ZIP 摘要与 13 个成员均核验。CI 源 PNG 与已有隔离容器原夹具的真实截图相同；库输出、手写及重复 SVG 均差 214 通道，不透明画布对该原例零差。但仅给普通白底文字加 `translateZ(0)`，原绘制零差而 opaque 中转新增 **1380 通道 / 最大 91**；输出仍全部不透明，最终 Canvas 也保留 alpha:true。因此否决自动/全局 opaque 方案，没有按一个修复正例更改运行时。

完整原生选择器支线获得 **224/224 对**受控主/私有文档一致信号：56 对为对应 root 轴几何，168 对为对应 part 的真实截图颜色，448 行 fence 到达且零图片 HTTP。普通 light DOM 的 `:is(.absent,.plain) #panel` 同样有条件规则不参与的反例，不能按是否含 host 分类。任意源上下文安全重建、多个 scroller 唯一归因、实际等待取消和通用缺席推断仍未证明，尚无生产过滤。

同一目标 SVG 加不可见文字等 40 个冷首绘控制均未修复 macOS WebKit 字体差异；没有接入额外预绘、计时器、软件画布或变换补丁。[本轮远端原始记录、平台反例和精确选择器证据](evidence/native-fidelity-platform-followup.json)完整保存。原 28 项范围继续开放；真机仍按用户要求延后，电脑网络配置未改。

## 2026-11-25 原生 SVG 准备失败的现场诊断

测试源码 `aaf0491` 仅补充失败记录，运行时代码与 `e014fef` 相同。保留原 60 次 RAF、尺寸读取顺序、成功条件与错误前缀；失败时在清理前保存每次原尺寸、时间、连接状态、SVG/父测试页面位置和可用资源时序，没有新增请求、预热、等待或重试。Firefox 四个真实 HTTP 正常/404 控制验证诊断及清理，未调用生产导出；相关三引擎 coverage **354/354**。

再次完整检查为 coverage **1461 通过 / 2 失败 / 45 跳过**、独立 source **1342 通过 / 2 失败 / 45 跳过**、产物 **176 通过 / 2 失败 / 2 不支持**；严格 WebKit 失败不变，445 输入逐项匹配保存提交及测量生成文件。早先 Firefox 原生准备失败尚未解释；故意 404 是诊断负控，不是历史故障复现，缺少 Timing 也不代表没有请求。

[原始控制、完整日志、当前输入身份与逐成员核验](evidence/native-svg-readiness-diagnostics.json)独立保存，原 28 项处置范围和真机延后不变。

## 2026-11-25 样式资源修复：同输入前后与完整检查

源码 `e014fef` 已保存在 `codex/native-scroll-fidelity`，尚未提交新 PR 或合入。修复将原生滚动条规则接入现有 stylesheet 资源通道，保留 live CSSOM 修改、重定向基址、导入编码、嵌套选择器和尾部声明；取消读取字节时及时释放上层等待，并保持用户回调原始错误。只对副本中实际溢出且有原生占位的 auto 轴固定滚动条存在状态，源页面不变。

最终同一测试与配置、仅替换 4 个生产文件：旧 `f3a00b0` 为 **62 失败 / 2 通过**，修复为 **64 通过**；各另有 **32 项 Firefox legacy 特性不支持**。ESM/UMD 的资源组在 Chromium/WebKit 全部通过，Firefox 两组明确不支持，不能称三引擎滚动条像素验收。完整原生产物用例逐项执行 **284 个输入，278 通过 / 6 失败，另 82 个不支持输入**。

最终完整 coverage **1461 通过 / 2 失败 / 45 跳过**，默认命令因此未进入 source；单独完整 source **1342 通过 / 2 失败 / 45 跳过**。两组均只剩 WebKit 字形与内阴影；完整构建包套件 **176 通过 / 2 失败 / 2 不支持**，失败是 ESM/UMD 的原生滚动组，各含字形、DPR2 分数坐标、内阴影三例。lint、构建、包消费者、TS4.9/当前入口、浏览器类型和静态 DOM 接口审计通过，最终测量的 445 输入在每轮中保持不变，且逐项匹配 `e014fef` 和该轮生成文件。

首次默认测量另有 3 项 Firefox 原生对照失败，首次独立 source 另有一项原生 HTTP SVG 准备失败，均在库导出之前；同输入 117 项复查及最终完整检查未再次出现。原失败仍保留，未认定唯一根因。独立 25 场原样夹具均就绪，同时证明视口外 iframe 可造成约秒级帧降频；它没有复现原失败，不据此增加等待、重试或放宽断言。

本轮仍不解决 thumb 实际 hover、ShadowRoot 条件规则的完整应用、WebKit 严格像素差异及外部 SVG 相对 paint 来源问题。用户延后真机至少四小时；镜像曾连接，随后已退出，没有本候选真机验收，也不借用父版 112/112。新源码远端 CI 尚未运行；#650 的绿色属于父版。旧 PR 无评论或关闭动作，无 npm 发布，电脑网络配置未改。

[本轮结论、1814 份原始记录、哈希索引与重放](evidence/scrollbar-stylesheet-resources.json)独立保存，不覆盖上一阶段归档。

## 2026-11-25 并发推进：原生滚动条状态、资源与绘制边界

未完成候选 `f3a00b0` 保存在 `codex/native-scroll-fidelity`，基于 #650 的 `25e8381`；未提交新的 PR 或合入。它接回原生 snap 滚动原型，并修复方向/轨道条件丢失：同一输入仅替换 `clone-scrollbars.ts`，Chromium/WebKit 从 **12 失败 / 10 通过**变为 **22 通过**；三引擎合计 **24 通过 / 9 项 Firefox legacy 特性不支持**。限定选择器、优先级、important、层叠与资源地址分别保留，源页面未变。

完整默认 `pnpm test` 在 coverage 阶段为 **1397 通过 / 2 失败 / 13 跳过**，因此 source 阶段未执行；不能称完整检查通过。另行滚动源码组为 **430 通过 / 2 失败 / 12 跳过**。两项失败仍是 WebKit 字形和内阴影，严格断言未放宽。12 项滚动组跳过包含 9 项 Firefox legacy 滚动条、2 项原有 Firefox legacy 占位用例及 **1 项原有 Chromium 横向滑块保真边界**；不是全都属于不支持特性。默认组另有一项原有跳过。

新接入 ESM/UMD 的原生源截图回归逐项执行全部支持输入：**12 组中 10 组通过、2 组失败；156 个实际执行输入中 150 通过、6 失败，另 18 个不支持输入明确记录**。Safari 采用原有 DPR2，两个格式各有字形、分数坐标、内阴影三项失败；其余引擎 DPR1。构建、lint、包消费者/类型通过，434 个测量输入稳定且与保存提交及生成文件逐字节匹配；本候选的完整产物套件、远端 CI、真机尚未验收。用户要求手机验证后置，不沿用父版 112/112 为本候选背书。

并发只读审查另取得两个真实缺陷：部分跨源样式不可读时丢掉覆盖规则；原生 thumb 的实际 hover 状态既不在 base computed style，也不在 qualified 查询中。前者正在接入既有 stylesheet 资源通道；独立 HTTP/CORS/resolver 对照已验证导入、层叠及最终响应基址，并发现可读表的 `sheet.href` 也可能仍是重定向前地址。后者仍缺可证明的部件状态来源，未用元素 hover 或基础样式假装解决。

绘制支线将 DPR2 分数差异缩成无库、无滚动、无文字的 40px 色块；WebKit 原生 SVG 图片仍差 60 通道，其他两引擎为零。局部变换与 zoom 的反例保留，未接入运行时。SVG 支线用不同颜色的 query 资源补齐旧盲点：query 身份被保留，问题仍是页面/文件目录基址；`xml:base` 对照否定，修复必须在 import/getComputedStyle 丢失来源之前处理，未按 UA 或旧能力标志猜测。

[归档证据、重放入口及未完成条件](evidence/native-scroll-fidelity-followup.json)包含本轮原始失败、独立对照、输入哈希和逐成员核验索引。[父 PR #650 准确 head 的只读回读](evidence/native-scroll-fidelity-followup-parent-ci.json)确认其 CI 45399037878、CodeQL 45399037913、Codecov 两项与其他已报告检查成功，但 #650 仍为草稿、未合入，且不代表本原生滚动候选通过。旧 28 项仍按各自已证范围处置；不关闭旧贡献者 PR、不发布 npm，电脑网络配置未改。

## 2026-11-24 新源码远端结果与旧 PR 状态回读

Codecov 缺口后补齐真实 Canvas 的七组尺寸上限/比例/取整控制，以及无原生 `toBlob` 时默认参数和 `quality:0` 的真实 PNG 编码/解码。新增 9 例在三引擎 27/27 通过，完整本地 **1300 coverage / 1181 source** 通过（4/4 既有跳过），416 输入前后相同。生产代码、构建产物与原 415 输入全部未变；沿用同字节的 162 构建包及真机 112 子集结果，不称重复执行。未改覆盖率门槛或忽略规则，新 head 的远端与 Codecov 仍须单独验收。

源码 `5c92de3`、证据 head `4d3d2a3` 的默认 [CI 45393116026](https://github.com/bubkoo/html-to-image/actions/runs/45393116026) 已通过 **1273 coverage / 1154 source / 162 构建包**（4/4 既有跳过），[CodeQL 45393116014](https://github.com/bubkoo/html-to-image/actions/runs/45393116014) 通过。实际测试合并 `b0ee66b` 的父提交含准确 head，整棵源码树与该 head 相同；上传物摘要和八个成员均核验。Codecov project 为 87.48% 并通过，但 patch 为 85.53%，低于 87.12% 目标，93 行改动未完整覆盖，尚未全绿。

只读回读原 28 项，head 全部未变；当前 **27 项开放，#398 于 2026-11-14 19:38:55 UTC 已关闭且未合入**。未推断关闭原因或执行者，本轮未关闭、重开或评论旧 PR；关闭也不代表其真机可信点击已通过。机器索引已修正该状态，并把 #585 已确定的“当前浏览器页面保真”与仍开放的具体边界分开，不再把既有决定写成待选择。

[远端原始记录与当前状态回执](evidence/document-property-lifetime/dom-access-remote-validation.json)新增 28 份，累计 772 份、七份可核对索引。#650 仍为未合入草稿，不能称主分支已修复；源文档归因、原 SPA 压力、完整原生滚动条和 #585/#398 的原始验收边界继续保留。后续只改文档的 head 仍单独核对 PR 检查。

## 2026-11-24 DOM 访问隔离与反射自身的缓存路径

源码 `5c92de3` 的正常本地流程通过 **1273 coverage / 1154 source / 162 构建包**，4/4 既有跳过未增加；主机与固定 Linux 的静态、构建、包消费者及类型检查通过。13 项访问语义对照在三引擎共 39/39 通过，包含方法求值顺序、严格赋值、原始值转换及原有 Proxy 陷阱。415 份源码、测试、配置与构建输入前后相同，并与主机字节匹配。

本轮先实现 Node/Window 隔离，原移除 iframe 检查仍失败，取得 4 文件 8 脚本中 17 个 CSS 声明相关缓存入口。补齐样式、集合、字体及四处 any 边界后，正常流程仍保留一次移除 iframe 失败；观察版另捕获 `font=true, opened=false` 的第 83 行失败，原生断言已先通过。目标 HTMLDocument `0xfdeaeeaa4d8` 的库源码直接缓存入口为零，但 `Reflect.get` 的 `self-hosted:2914` 仍经 FontFacePrototype、status getter 两个普通缓存字段连接该文档。排除显式弱边、全部 weak 命名缓存及调试器边界后路径仍存在；过滤后的原生 CC 缺少目标及 holder，不能称为完整原生归因。

当前入口让反射经临时透明代理转发，显式保留原接收者与返回对象身份；处理器无原型、无陷阱且冻结，不保存代理。相关静态 DOM 接口的属性、解构和存在性访问已统一，动态类型审计剩余一处为库自身的 `this.getDocument`。原生命周期测试、三次回收、断言、超时、浏览器/JIT、工作流和脚本未改。所有中间正常失败、观察版通过、两组未形成前后差异的独立控制分别保留，不能用简化场景或一次全绿证明普遍稳定。

同一源码的准确 UMD 在真实 iPhone Safari/iOS 26.6.1 的五 fixture 离线子集 **112/112** 通过，418 份输入相同，无 HTTP 请求；会话与自有驱动已结束，电脑网络设置未改。此次不覆盖 ESM、HTTP、外部 SVG/CSP、已加载字体、源截图或设备 GC；此前因锁屏未建会话的尝试单独留档，不记作测试通过。

[本轮 267 份原始记录、输入回执及边界](evidence/document-property-lifetime/dom-access.json)与之前记录合计 744 份，六份索引的归档及成员哈希均核对。前版 `f374962` 的 CI 45380273999 / CodeQL 45380273748 已通过 1249/1130/162（合并测试 `6e688d5`），它们只验证旧源码；新提交仍须单独核对 [#650 当前 head 检查](https://github.com/bubkoo/html-to-image/pull/650/checks)。#650 保持草稿，#585 当前浏览器外观、资源/字体/原生边界与 #398 可信点击仍开放；无 npm 发布，未关闭旧贡献者 PR。

## 2026-11-24 捕获原测试失败后的元素访问缓存路径

源码 `1e208d4`、补证 head `b0f361f` 的最新默认 CI [45371616776](https://github.com/bubkoo/html-to-image/actions/runs/45371616776) 已通过 1249 coverage / 1130 source / 162 构建包（4/4 既有跳过），合并测试 `8512cf9` 已核对准确 head；CodeQL 45371616813 通过。这些远端通过仍不能替换本地原始失败。

本轮仅在隔离环境增加观察，未改生产字节。先在缓存原判定后采样的版本完整通过 1249/1130，未捕获失败；独立 ESM 场景复用原源文档/字体/环境 helper，64 对文档的 128 个弱引用均回收，也不能替换原完整流程。随后保留所有原测试文件字节，由 WeakRef 包装注册表和测试失败回调采样。两次均在 coverage 复现 Firefox 移除 iframe 快照失败：1248 通过 / 1 失败 / 4 跳过，source 与构建包未运行；原错误保留 nativeCollected=true、capturedCollected=false，原三次请求和断言未变。首轮观察范围未覆盖该文件；扩展到四个已有生命周期文件后取得引用图。

创建栈对应原生 ref0 与 captureFrame 的 ref1：ref0 已无目标，ref1 唯一匹配 HTMLDocument `0x39e243c75388`，堆图和后续原始 GC 日志中身份均存在，工具无错，弱/强对照和已知成员校验通过。排除显式弱边、全部名字带 weak 的缓存边及调试器边界后，仍有 5 文件 14 个脚本中的 49 个属性缓存入口连接该文档（48 个 object、1 个 shape）；包含 ownerDocument、childNodes、style、scrollTop 等 getter 与元素原型。模块根计数为 13，但它们有共享路径，不是 13 个独立根因。相同源码/覆盖率变换重建的 14 个函数起始位置及 SourceMap 原文均匹配。

这些后采样路径支持继续隔离跨窗口 Node/Window 访问，不能证明失败前的唯一原因。注册表改变 WeakRef 构造器身份，测试清理先于采样，两次图采集有先后；过滤后的原生 CC 日志缺失该目标与原生 holder，不能宣称完整原生所有权归因。448 个静态 Node/Window 访问的审计已记录，尚未改写。浏览器、测试、配置和构建共 408 输入已还原；电脑网络设置未改。

[完整原始日志、对照、失败图、排弱敏感性分析、源码映射与访问审计](evidence/document-property-lifetime/source-getter-paths.json)已归档并逐项核对哈希。#650 保持草稿，生命周期、#585 与 #398 等原始边界仍开放；本轮未新增生产修复或发布 npm。

## 2026-11-24 Document 访问类验收：远端通过，本地回收失败

候选 `1e208d4` 在 [#650](https://github.com/bubkoo/html-to-image/pull/650) 的默认 CI [45369299428](https://github.com/bubkoo/html-to-image/actions/runs/45369299428) 完整通过 1249 coverage / 1130 source / 162 构建包（4/4 既有跳过），实际合并测试 `0924183` 已验证含准确 head；CodeQL 45369299463 通过，8 份上传物已下载并核对摘要。

相同源码的固定 Linux 正常本地流程仍失败：coverage 1249 通过，source 1128 通过 / 2 项 Firefox 失败 / 4 跳过。`font=false, opened=true` 在第 83 行被测源文档未回收；`font=true, opened=true` 在第 82 行原生对照未回收，后续被测断言未执行。正常流程未运行构建包；另行独立执行的构建包 162 项通过，不能替换原失败。两次测量各 408 个输入前后未变，Firefox 为原始未改版本。

当前 UMD 在真实 iPhone Safari/iOS 26.6.1 离线五 fixture 子集 112/112 通过，411 个输入前后未变，无 HTTP 资源请求；设备会话和自有驱动均已释放，电脑网络设置未改。不覆盖 ESM、HTTP、外部 SVG/CSP、已加载字体、源截图或设备 GC。

此前审计的 9 文件 69 处 Document 直接访问已转移到反射入口；静态 Document/含 Document 联合类型直接读取归零，Node、any 和动态路径不在审计范围。方法读取保持原接收者、参数求值顺序和重载类型，新增 5 个行为对照在三引擎 15/15 通过，主机与固定 Linux 的静态/构建/包入口检查通过。原三次回收、严格断言、期限、跳过、浏览器配置、工作流及脚本未改。[预检和上一版失败](evidence/document-property-lifetime/access-preflight.json)、[本轮完整日志、上传物、真机和输入回执](evidence/document-property-lifetime/access-validation.json)均已归档，成员哈希逐项验证。

该访问类隔离尚不足以证明稳定修复；原生对照失败需单独诊断，不能据此忽略另一次被测对象保留。下一步在再次复现的失败进程采集有身份对照的实际引用路径，再决定生产改动，不凭猜测扩大反射范围。#650 保持草稿，旧 Issue/PR、#585 当前浏览器外观/资源/字体边界继续开放，无 npm 发布。

## 2026-11-24 WebKit 原生复现与四处文档创建入口

独立草稿 [#650](https://github.com/bubkoo/html-to-image/pull/650) 的准确 `7d7ad94` 默认 CI 45351095140（合并测试 `03a96e2`）保留一次 WebKit 冻结 SVG 源文档回收失败：coverage 1234 / 4 跳过；source 1114 / 1 失败 / 4 跳过，浏览器包未运行，该用例的图片断言尚未执行。CodeQL 45351095581 通过，Firefox 原回收检查通过；不以此前诊断版两轮全绿替换此次正常失败。

真实 iPhone Safari 26.6.1 通过自动化通道接收自包含页面及准确 UMD 构建，直接复用五个既有 fixture 的断言：文档/移除 iframe、混合滚动、fixed、定位及滚动条共 112 项通过，410 个输入前后相同，无 HTTP 资源请求。会话与自有驱动已释放，电脑 Wi-Fi、代理、路由、网卡配置均未改。此为 UMD 离线子集，不能代表完整 HTTP、外部 SVG/CSP、已加载字体、ESM、源截图或设备 GC 验收。

独立 WebKit 控制在库捕获 7 次中保留源文档 1 次；原生样式/导入矩阵又在首次调用库前保留 1 次。进一步在完全未加载或调用库的页面做原生对照：源文档关联的直接创建组 16 次保留 2 次，同文档/同方法接收者的反射组 16 次均回收；全局创建、单独样式读取与导入样式组各 16 次回收，弱/强控制有效。每项仍为原三次请求与 frame 往返，407 项输入未变。该四属性操作组支持继续隔离文档读取缓存，尚不证明某一个 getter 或确定的因果关系。

原生堆工具校验了已知强成员与已回收 WeakRef 的身份。实际失败值先落盘，再做一次任务往返及堆采集；目标此后已回收，未取得原保留者的有效路径，不能用图中缺席声称无泄漏。原生身份句柄仅在不可变原图之后创建并释放，跨世界不可比候选与首次工具错误均保留。

完整检索发现尚有四处 Document.implementation 创建路径；当前候选将克隆文档、图片样式解析、SVG 字体样式和 SVG 导入解析入口及对应 createElement/head/baseURI 改为反射读取，保留原文档、DOMImplementation、方法接收者和创建语义，未改测试/回收次数/断言/配置。主机 lint、构建、包消费者和类型通过；新代码完整本地/默认远端及真机仍须验收。[原始结果、两次失败、原生对照、堆图和候选预检](evidence/document-property-lifetime/factory-preflight.json)已归档。#650 继续草稿，旧 Issue/PR 范围与 #585 当前浏览器外观、资源/字体边界继续开放，无 npm 发布。

## 2026-11-24 文档属性读取的独立修复候选

实际失败图存在长生命周期模块函数经 Document 属性缓存到私有或源窗口/文档的路径。候选从主分支 `f8d1c4b` 提取 10 个生产文件：用内部 Reflect.get 覆盖 15 处 defaultView 读取及私有 CSP 的 createElement/head，仍由原私有文档创建 meta，保留原方法接收者、策略内容和顺序。测试、回收请求/断言/期限/跳过、默认浏览器设置、CI 与脚本均沿用主分支；#646 的诊断修改不进入该修复。

同源候选 `a90ccea` 的诊断 PR CI 45346620012（实际测试合并提交 `f865659`）与直接 push CI 45346613038 均完整通过 coverage 1234 / source 1115 / 浏览器包 162，前两阶段各 4 既有跳过，CodeQL 45346620038 通过。两轮 Firefox 的两项环境原始值均为 nativeCollected=true / ownerCollected=true，待字体 ownerCollected=true 且未额外回收；独立重放均未触发。原基线 `5d22112` 的 4 项 Firefox 失败（1111 / 4 / 4）仍保留，不以本次通过覆盖；同源基线过去也有通过，跨 job、时序及诊断配置不同，不认定唯一根因或完整生命周期修复。

独立生产分支已通过 lint、构建、tarball ESM/CJS/UMD、TS4.9/当前入口与浏览器类型；正式结论仍以该分支当前提交的默认远端流程及真机验收为门禁。[完整日志、上传物、原始布尔值和输入回执](evidence/document-property-lifetime.json)已归档。真实 iPhone Safari 26.6.1 会话已连接，但通过 USB 打开测试页时提示网络连接丢失，没有测试判定；414 个输入前后未变，不能记作真机通过。用户要求保持 USB，且不得修改电脑网络设置；已确认未改 Wi-Fi、代理、路由或网卡配置。

#646 保留诊断和历史失败证据，#649 尺寸标签修复仍独立待验；#585 当前浏览器外观、资源/字体/原生范围及 #398 可信点击仍开放。无 npm 发布，不按整体旧 PR/Issue 完成处理。

## 2026-11-15 无帧视频真实 iPhone 验收完成

[#647](https://github.com/bubkoo/html-to-image/pull/647) 的源码 `ea97a25` 在文档 head `783e9c4` 完成真实 iPhone Safari/iOS 26.6.1 验收（非模拟器）：ESM/UMD × 3 模式共 6 对照、12 张源前后照片，每项 11264 RGBA 通道完全相同；完整冒烟 38 PASS / 2 INFO / 0 FAIL，另 4 项取消/清理控制通过。104 份运行输入哈希未变，设备会话和自建测试服务已释放；不声称设备 GC 通过。[203 份原始记录与重放](evidence/video-empty-frame.json)保留前两轮远端失败。

`783e9c4` 的 CI 43676719909 已通过 1234 coverage / 1115 source / 162 构建包（4/4 既有跳过），CodeQL 43676719916、Codecov 两项及其他检查通过。运行输入未变，因此此次绿色不能证明已修复早先 GC 失败，继续由 #646 排查。补充本次证据后的最终 head 仍须检查，尚未合入；整体 #451/#585、海报历史和其他媒体状态继续开放。

## 2026-11-15 相对 SVG 绘制地址的进一步隔离

#585 继续遵循用户选择的当前浏览器页面显示。新增真实 HTTP 三引擎各 11 列对照：属性、行内样式和查询场景在 Firefox/WebKit 原生从 SVG 文件目录解析，导出却采用页面目录，各差 2400 通道；Chromium 全部相同。其他文件名、父目录、绝对地址、缺失 ID、纯片段与纯色控制保留，所有源前后逐通道不变。查询资源故意同色，不能据此声称任意查询身份正确。

[34 份原始记录与重放](evidence/svg-qualified-paint-bases.json)同时保留被否定的 Blob 裁剪能力探针及首次 srcdoc History 操作失败：该探针不能可靠代表 HTTP 绘制地址行为，不据此写运行时分支，也不按浏览器名称猜测。没有生产修复或新增真机结论；相对 paint 继续开放。

#647 第二轮准确 head `9ee0951` 的 CI 43676154456：coverage 1234 通过 / 4 跳过；source 1112 通过 / 3 项 Firefox 回收失败 / 4 跳过；构建包未运行。两套视频用例各 12 项通过，CodeQL 43676154395 通过。完整日志及全部上传产物已归档，无海报视频证据增至 155 份，104 份输入哈希仍一致。PR 保持草稿，未以局部通过合入。

## 2026-11-15 无海报、无帧视频的可见空白区域

源码 `ea97a25` 修复 `currentSrc` 非空被误当成已有帧的问题：无海报且 HAVE_NOTHING 时原生只有背景/边框，旧路径却把 0×0 画布的 `data:,` 当图片加载并失败。现在保留透明媒体区域及原尺寸/背景/边框；已解码帧与海报路径不变。

同一三引擎定向组修复前 9 失败 / 3 通过，修复后 12 通过；原 3 项真实视频比例控制仍通过。完整本地 1234 coverage / 1115 source / 162 构建包、lint/构建/类型/包消费者通过，4/4 既有跳过未增加。ESM/UMD 的 18 个真实源截图对照逐项 11264 通道相同，源前后及输入哈希不变。[203 份原始记录、104 份输入哈希与重放](evidence/video-empty-frame.json)已保存。

额外对照发现 WebKit 初始海报与 pending play/pause 后可以有相同的已记录公开状态、却显示不同画面；不能机械按 readyState 回退海报。该历史状态边界、其他媒体状态与原提案的更广范围继续开放。后续真实 iPhone 已通过（见本页最新验收记录），最终证据 head 远端门禁待验；不按整体视频或 #585 完成。通用 Linux GC 仍由 [#646](https://github.com/bubkoo/html-to-image/pull/646) 独立排查，未发布 npm、未操作旧 PR。

首轮准确 head `a388d1a` 的 CI 43675541223：coverage 1234 通过 / 4 既有跳过；source 1111 通过 / 4 项 GC 失败 / 4 既有跳过，构建包未运行。两套的三引擎视频用例各 12 项全部通过，CodeQL 43675541268 通过。三项 Firefox 环境/取消和一项 WebKit 源文档失败完整保留，不据同名失败判断根因。此为保留的首轮失败；后续真机和远端结果见本页最新验收记录。

## 2026-11-15 回收检查与内容进程同步

排查 #644 合入后的三项 Firefox GC 失败时，发现测试工具把父进程的回收请求返回当作内容进程完成。准确工具链 Firefox 157.0 的 20 次日志实验（主页面与实际子页面各 10）均显示：请求返回时当前内容进程的 GC/CC 日志仍在写入，目标页面往返后全部结束写入；进程身份由独立堆标记识别，其他进程仍写入的负对照保留。它证明同步缺口，不证明所有不可达对象一定回收，也不把旧失败重新认定为生产泄漏。

修复源码 `771df53` 只在原 `requestGC()` 后等待实际测试 Frame 往返，仍为三次回收，无固定延时、额外回收、断言/超时/跳过放宽。35 项生命周期检查（另 1 既有跳过）及完整 1225 coverage / 1106 source / 159 构建包通过，4/4 既有跳过未增加。273 份输入中仅测试工具配置改变，生产、fixture、构建包与 #644 真机输入一致，不声称新增真机验收。

[123 份原始记录与重放](evidence/svg-environment-release-gc.json)保留主分支失败全部产物、20 组日志和独立进程反例。未加同步的草稿 head `ffa8c98` 在 Linux CI 43662607630 / CodeQL 43662607463 也通过（1225 / 1106 / 159，日志版 Firefox 368 通过 / 2 跳过），说明基线本身并非次次失败，不将它算为修复效果。438 MB 诊断产物只提取并核验所需日志和 ZIP 索引，不宣称全部堆图已归档。临时采集步骤已移除；新准确 head 的远端与后续主分支检查仍待验。

## 2026-11-15 #644 合入后 Firefox 文档回收失败

[#644](https://github.com/bubkoo/html-to-image/pull/644) 已合入 `8d4991e`，准确 PR head `e664f65` 的 CI 43661113765 / CodeQL 43661113735、Codecov patch 95.06% / project 87.42% 全过（1225 / 1106 / 159，4/4 既有跳过），同源真机验收范围见下节。但主分支 CI 43661748647 失败：coverage 1225 通过 / 4 跳过；source 1103 通过 / 3 项 Firefox 文档 GC 失败 / 4 跳过；构建包未运行。主分支 CodeQL 43661748582 通过，不能以 PR 检查代替本次主分支失败。

两个已释放但仍持有的环境未回收，配对原生文档已回收；待字体取消控制未回收，追加诊断中纯原生/共享字体文档回收，而原生测量和库测量文档仍保留。原因尚未建立，不把绘制修复称为 GC 修复。[全部十份失败产物、日志及准确输入](evidence/svg-environment-release-gc.json)已归档；下一步仅在独立排查分支追加 Linux 持有关系日志，原断言、三次回收、超时及跳过不变，诊断重跑不得覆盖主检查结论。Mac 的三项日志能力验证通过但未复现，不能推广为 Linux 根因或修复。

## 2026-11-15 外部 SVG 片段绘制与源树隔离

源码 `f3ab937` 按用户确定的当前浏览器页面保真处理 #585/#427 的片段绘制。WebKit/真实 iPhone 的外部 `<use>` 可从所在页面或 ShadowRoot 查找同名图案；此前导出错误补齐文件定义。现以私有裁剪能力控制选择作用域，嵌套引用继承原始源树，并将源树纳入缓存身份。实际自定义 Blob 的虚拟依赖图与页面已显示的原生实例分开处理；只为跨源树、被引用的 SVG 目标分配新 ID，保留无关 ID 和明确 onClone 改名。

最终同一 102 输入：父运行时 38 失败 / 64 通过，候选 102 通过，源页面与独立语义参考全部一致。98 项与原生屏幕逐字节相同；4 项 WebKit 渐变各差 153 通道、最大值差 1，独立手写 SVG 同样出现该边界，候选与独立图像完全相同，不计为原生字节相等。完整本地 1225 coverage / 1106 source / 159 构建包及 lint、构建、类型、tarball 消费者通过，4/4 既有跳过未增加。

同一源码真实 iPhone Safari/iOS 26.6.1 的 ESM/UMD 共 68 对照、136 张前后照片完成：60 项原生像素相同，8 项为上述渐变边界；全部 68 项独立图像与原生语义参考正确。另 4 项取消控制、完整冒烟 37 PASS / 2 INFO / 0 FAIL 通过，源码/产物哈希未变，会话与服务已结束。[3206 份原始记录与重放](evidence/svg-fragment-paint.json)保留早期失败，含过度改名导致的三项 iframe ID 断言失败，以及同轮三项原因未明的 Firefox GC 失败；未放宽断言、超时、GC 次数或像素阈值。

前批 [#643](https://github.com/bubkoo/html-to-image/pull/643) 已合入 `be2cf35`：最终 PR CI 43654581144 / CodeQL 43654581143、Codecov patch 95.83% / project 87.12%，主分支 CI 43655366497 / CodeQL 43655366483 全部通过（1108 / 989 / 156）；首轮失败保留历史证据。旧探针曾复用 symbol 与 paint 的同一 `inner` ID，不能据此推断嵌套渐变不支持，原记录已加注。限定/相对属性与行内 paint、不同查询文档及其他边界仍开放，#585 不按整体完成。新 PR 精确 head 远端门禁待验；未发布 npm、未评论或关闭旧 PR。

## 2026-11-15 外部 SVG 重定向最终地址

源码 `bafedeb`（生产修复 `5ece820`）保留 HTTP 最终响应地址，并将它用于 SVG 文件 CSS、相对资源和作用域别名。此前重定向后仍沿用请求前地址，原生绿色渐变被导出成错误目录里真实存在的红色渐变。资源加载仍返回 Blob、复用同一等待 Promise；地址元数据与字节共用缓存身份，释放和迟到响应不能留下旧元数据。自定义 Blob 解析器保留各自请求地址，缓存刷新用的内部参数不成为 SVG 文档身份。

同一最终输入三引擎共 6 项原生对照：只撤回两份运行时文件时 2 失败 / 4 通过（Chromium 每项差 1600 通道、原生与独立参考一致），恢复后 6 项全过；包含真实 HTTP、资源与导入控制的定向组 99 项通过。最终完整本地 1108 coverage / 989 source / 156 构建包及 lint、构建、类型、tarball 消费者通过，4/4 既有跳过未增加。真实 iPhone Safari/iOS 26.6.1 的 ESM/UMD、cacheBust 开/关 4 组原生对照及 8 张前后源照片、4 项取消控制、完整冒烟 36 PASS / 2 INFO / 0 FAIL 全过；其文件 CSS 本来不生效，不称为 Safari 正向外部 CSS 修复。会话与服务已结束。

[首批 259 份原始文件与重放](evidence/svg-response-bases.json)保留两类初始失败：查询参数导致原生与独立参考不等价，以及 USB HTTP 页面缺少 crypto.randomUUID；后者改用 getRandomValues 后在同一最终源码重做桌面全套和真机。另归档尚未修复的真机 paint 差异：限定地址回退紫色，#paint 可引用页面同名蓝色定义，导出仍可能错误补齐文件绿色/红色；桌面 WebKit 与实机行为也不同。查询不同文档、属性/行内地址、片段作用域及其他边界仍开放，不把本子项当作 #585 整体完成。精确 head 远端门禁见本批 PR。

远端首轮 `821413c` 的 CI 43653658279 在 coverage 1108 全过后，source 为 986 通过 / 3 项 Firefox 文档 GC 失败 / 4 跳过，构建包未运行；CodeQL 43653658221 通过。失败日志及 10 份产物已保留，归档总数增为 277。Mac Firefox 144 组隔离对照未复现，不据此归因或宣称修复；`4aa8640` 仅补配对原生移除/测量控制与不持有 Document 的布尔/文本诊断，原三次 GC、严格条件不变。诊断后本地 1108 / 989 通过，生产/构建/真机输入未变；需等待新精确 head 远端门禁。

前批 [#642](https://github.com/bubkoo/html-to-image/pull/642) 已合入 `29bcc92`，其 PR CI 43651983816 / CodeQL 43651983823、Codecov patch 100% / project 87%，以及合入提交的主分支 CI 43652637169 / CodeQL 43652637103 均通过（1084 / 965 / 153）。未发布 npm、未评论或关闭旧 PR。

## 2026-11-15 释放后的源字体引用（#560）

源码 `404798d` 修复私有 SVG 测量环境在释放后仍持有已加载 `FontFace`、连带保留源文档的问题：清空内部借用引用，不修改源页面字体集合或浏览器缓存。独立五组实验及 opened/unopened 隔离控制表明，Chromium/Firefox 原生对照可回收，而保留已释放环境且加载字体时不能；单变量清空后可回收。完整旧版组合为 5 失败 / 7 通过，其中含顺序相关的原生对照失败，因此不把五个失败均归因于此根因。两个字体隔离组各 2 失败 / 1 通过，无字体对照 3 通过；最终三引擎 12 项通过，原三次 GC、源字体/DOM/终态断言保持不变。WebKit 原生 iframe 对照也未回收，仅验收 DOM、源字体和释放状态，不宣称 GC。

完整本地 1084 coverage / 965 source / 153 构建包及 lint、构建、类型、tarball 消费者通过，4/4 既有跳过未增加。同一源码真实 iPhone Safari/iOS 26.6.1 通过 10 项字体几何/独立图像像素控制、4 项取消控制及完整冒烟 35 PASS / 2 INFO / 0 FAIL；不把字体控制称为小数边缘原生屏幕像素或设备 GC 通过。设备会话与服务已结束。[原始证据与重放](evidence/svg-source-font-lifetime.json)含 49 份归档文件；精确 head 远端门禁见本批 PR。原 20 MB SPA、浏览器缓存与 WebKit/设备 GC 边界仍开放。

前批 [#641](https://github.com/bubkoo/html-to-image/pull/641) 已合入 `648443e`，其精确合入提交的主分支 CI 43649156211 / CodeQL 43649156200 均通过（1072 / 953 / 153）；#640 的主分支失败 43645977092 保留历史记录。#585 相对属性/行内 paint、重定向和其他独立缺陷继续推进，未发布 npm、未评论或关闭旧 PR。

## 2026-11-15 导入就绪时序与无效相对 URL

#640 已合入 `8f39d75`，但合入后主分支 CI 43645977092 在覆盖率阶段出现 Chromium supports-active 失败（1059 通过 / 1 失败 / 4 既有跳过），后续 source/package 未运行；主分支 CodeQL 43645977070 通过。原始产物中源页面前后不变、独立参考匹配原生，导出差 800 通道，并报告导入探针未就绪。该场景用时 413ms，不把它称为五秒超时，也不把 PR 检查通过当作主分支验收。

后续源码 `7206ada` 改按有效几何确认就绪：加载通知先到而几何仍为零时继续等待，两个导入已生效但缺少通知时也可确认；保持五秒期限、取消与超时保留基础策略。另修复 opaque data CSS 的相对 URL 在重放时错误借用页面 HTTP 基准、额外下载红色 paint 并覆盖原生紫色回退的问题。两类故障均有受控回归与原生对照。

同一最终 150 项，旧运行时 4 失败 / 146 通过，候选全过。完整本地 1072 coverage / 953 source / 153 构建包通过，4/4 既有跳过未增加；真实 iPhone Safari/iOS 26.6.1 的 42 项原生导入对照（84 张前后源照片）、4 项取消控制及完整冒烟 35 PASS / 2 INFO 全过，设备与服务均已结束。Safari 文件 CSS 在这些场景本来就不生效，不把此结果称为 Safari 的正向外部导入验证。817 份原始文件、合入后失败产物及 [重放方法](evidence/svg-data-relative-urls.json)已归档；远端门禁与后续合入状态见本批 PR。

Firefox/WebKit 的普通 SVG 属性/行内样式相对地址、重定向最终地址、原生合成器和受限 CSP 等仍开放，不统一改写所有 URL，也不整体关闭 #585。未发布 npm、未评论或关闭旧 PR。

## 2026-11-15 SVG data CSS 导入与取消释放

最终生产与验证源码 `37ea117` 按用户选定的当前浏览器页面保真处理 #585 的 data CSS 导入子集。Chrome 原生外部 SVG 会使用 data 导入，且受检 layer 优先级按平铺处理；构造样式表会丢掉导入，标准 layer 重放也会改变画面。现通过独立能力探针确认行为，在惰性文档解析后经现有资源加载器展开有效 data 导入，覆盖嵌套、条件、MIME、编码及循环；Firefox/WebKit 保持实际页面的文件样式行为。可选探针失败保留原有测量结果，未允许 HTTP 导入绕过资源边界。

同一最终 102 项原生/生命周期对照：旧运行时 `270ecb4` 为 28 失败 / 74 通过，候选 102 全过；另 36 项与原生 HTML CSS 对照的 layer、编码、URL token 控制全过，共 138 项。完整本地 lint/构建/类型/tarball/消费者、1060 coverage / 941 source / 153 构建包通过（4/4 既有跳过）。新增回归另抓到 data 地址内部的 url(...) 字符串和导入 CSS 的 #paint 被错误改写：原生蓝色、导出红色，差 800 通道；现按 token 处理并保留文件样式片段引用。[原始证据与重放](evidence/svg-data-imports.json)保留首轮真机取样过早、远端 GC/覆盖率失败及中间测试脚本失败，不放宽像素断言或覆盖率门槛。

同时修复 #560 相关的取消持有：私有文档全程监听取消，自定义资源回调的等待也响应取消；释放时还清空缓存文档 Promise，并阻止再次打开已释放环境。只移除 iframe、撤回回调等待修复时，Chromium/Firefox 强制 GC 仍失败；只撤回文档 Promise 清空则 5 失败 / 4 通过，完整 9 项生命周期控制全过，GC 次数仍为 3。WebKit 只验收 DOM 移除、原因及源页面一致，不宣称其原生 iframe GC 或完整 SPA 压力场景通过。

同一源码在真实 iPhone Safari/iOS 26.6.1（非模拟器）重复原有 56 项，新增 ESM/UMD 共 40 项原生截图对照（80 张前后源照片）全过，合计 96 项原生场景、136 张源照片；另 4 项取消/释放控制、完整冒烟 35 PASS / 2 INFO 全过。设备会话与服务已结束。远端门禁/合入状态以 [PR #640](https://github.com/bubkoo/html-to-image/pull/640) 的精确 head 为准。相对 paint/重定向、opaque data CSS 相对 URL、原生合成器、受限 CSP、HTTP 文件样式/字体等仍开放；#585/#560 不按整体完成处理，未发布 npm、未评论或关闭旧 PR。

前批 #639 已合入 `270ecb4`；合入后主分支 CI 43637604172 / CodeQL 43637604213 均通过，计数 943 / 824 / 150。

## 2026-11-15 外部 SVG 字体单位验收

[源码 7a436c2](https://github.com/bubkoo/html-to-image/commit/7a436c2d5736da563e318d7ed8d27962fc47c3f9) 修正已加载页面字体未进入私有测量文档，导致外部 SVG 的 `ex` 长度改用备用字体的问题。按源文档的已加载字体族，经现有资源加载器准备 data 字体；只等所需字体加载完成，再创建新的测量树，避免非渲染 symbol 保留旧字体度量。`skipFonts` 不下载字体，显式 `fontEmbedCSS` 仍优先；解码失败给诊断，调用者解析失败保留 cause。受检 head 的远端门禁与合入状态以对应 PR 检查/说明为准。

同一最终 33 项对照，旧运行时 11 失败 / 22 通过，候选 33 全过。完整本地 lint/构建/类型/tarball、943 coverage / 824 source / 150 构建包均通过，另有 4 / 4 项既有条件跳过。三引擎 loaded 20px 的真实页面全像素对照全部一致；WebKit 的 30px 和系统字体场景仍差 40 / 20 通道，独立手写 SVG 图片也有完全相同差异，因此这两项只按独立图像/几何控制验收，不算页面像素通过。[证据及重放](evidence/svg-font-units.json)保留首轮 Firefox 全套超时，未增加超时或放宽断言。

同一源码的真实 iPhone Safari/iOS 26.6.1（useSimulator:false）已重复原有 56 项原生截图对照，新增 10 项字体独立图像像素与真实源宽度控制，并通过完整冒烟 34/34（另 2 INFO）。新增 10 项不是额外的原生屏幕像素通过数，宽度另按 0.001px 量化比较。控制会话与测试服务均已结束。#638 合入后的主分支 CI 43634349894 / CodeQL 43634350021 也已通过，计数 922 / 803 / 147。

相对绘制资源/重定向、原生合成器差异、受限 CSP 等剩余边界仍开放；这不是整个 #585 完成声明。未发布 npm、未评论或关闭旧 PR。

## 2026-11-15 #637 源码门禁与真机验收

[PR #637](https://github.com/bubkoo/html-to-image/pull/637) 已合入 `5b456a1`。最终证据 head `475a4cb` 的 [CI 43632692714](https://github.com/bubkoo/html-to-image/actions/runs/43632692714)、[CodeQL 43632692697](https://github.com/bubkoo/html-to-image/actions/runs/43632692697) 和两项 Codecov 均通过；增量 87.40%、整体 86.33%，原目标 86.12% 未改。合入后 [主分支 CI 43633225813](https://github.com/bubkoo/html-to-image/actions/runs/43633225813)、[CodeQL 43633225800](https://github.com/bubkoo/html-to-image/actions/runs/43633225800) 也通过，仍为 922 / 803 / 147。验证源码/fixture 是 `56e8a22`，生产源码与构建产物仍与 `2a94455` 字节一致。

合入后的[相对绘制资源新观测](evidence/svg-relative-paint-current/replay.md)确认：Chrome 的源与导出全像素一致，Firefox/WebKit 各差 2400 通道；三引擎的源 DOM 与前后原生截图均未改变。请求路径证明原生 URL 基准不同，不能统一改为最终响应地址。该项仍未修复，本轮没有新增真机结论。

同一套最终 87 项样式/依赖对照，旧运行时为 55 失败 / 32 通过，候选 87 全过；另有 18 项资源、取消、CSP 回退、字体归属与循环引用控制，总计 105 全过。覆盖率改为真实三引擎 Istanbul 合并，固定图片旧回归仍限 Chromium；完整本地及远端为 922 coverage / 803 source / 147 构建包，已有条件跳过分别 4 / 4。真实页面 CSS 导入的 layer/supports/media、无效 URL 回退、禁用样式以及离线文档引用循环均已验证。

真实 USB iPhone Safari/iOS 26.6.1（能力报告 useSimulator:false）上，ESM / UMD 各 28 组原生源截图逐 8-bit RGBA 通道一致，共 56 项；默认字体和受限 CSP 另 4 项控制、完整冒烟 33/33 也通过。原始 16-bit sRGB 截图、源/导出 PNG、完整记录与逐文件 SHA 见 [最终证据](evidence/svg-native-style-scope.json)。已结束设备控制及测试服务，未将 UA 旧系统 token 当作真实系统版本。

CSP 禁止 Blob 时仅证明保留原有导出并给诊断，完整样式保真仍未解决；不可读匹配规则、外部文件 CSS 导入/字体、重定向及更广嵌套行为仍开放，不能关闭 #585。初次 Linux CSS 来源、300 文件大小标签及 Chromium-only 覆盖率失败均保留；原始数据完整打包，没有改变门槛。未发布 npm、未评论或关闭旧 PR。

## 2026-11-15 外部 SVG 输出规则已确认

用户已选择以当前浏览器页面实际显示作为外部 SVG 的输出标准。[决策记录](evidence/svg-native-page-contract.json)覆盖 `<use>` 的文件/主页面样式作用域、继承、依赖与重定向原生差异。后续须与同一引擎真实源页面做像素/几何对照，不能仅凭独立 SVG 文件重放一致就称保真。现有矩阵仍是失败观测，运行时修复尚未交付；下方“契约待选”属历史阶段。#636 合入后主分支 `e73c405` 的 CI 43614944731、CodeQL 43614944730 也已通过。未发布 npm、未评论或关闭旧 PR。

## 2026-11-15 最新合入结果与未完成边界

[#634](https://github.com/bubkoo/html-to-image/pull/634) 已合入 `f340ddf`，[#635](https://github.com/bubkoo/html-to-image/pull/635) 已合入 `9d2991f`。#635 最终 head `2e85b49` 的 CI 43613759043（测试合并提交 `84ec52e` 的第二父提交即该 head）、CodeQL 43613758977、Codecov patch/project 全部通过；远端与本地组合检查均为 353 coverage（另 1 跳过）、701 source（另 4 跳过）、141 构建包。真实 iPhone 精确组合源码 `3f8bbdf` 完整 31/31，最终提交只补文档/证据，输入 hash 一致。[详细记录](evidence/svg-raster-retry-cache.json)保留首轮 WebKit 连接关闭及透明输出的失败日志，随后独立及完整复核通过；初次异常根因未定。合入后主分支 CI 43614127837 / CodeQL 43614127835 也已通过；CI 校验实际 checkout 为 `9d2991f`，计数仍为 353/701/141（另 1/4/0 跳过）。

原生滚动调查保存在 [99cc2ef](https://github.com/bubkoo/html-to-image/blob/99cc2ef/docs/evidence/native-scroll-v2.json)，没有 PR、没有合入。新的 Canvas 四组控制表明：稳定 SVG 字形的末 21 通道差异在 willReadFrequently:true 时为零，但直接全局启用后首次绘制仍失败、独立解码对照也改变；运行时实验已撤回。内阴影仍差 234 通道，两项严格失败未改为通过。下方“待 #634/#635 验收”保留为历史阶段；旧 PR 未评论或关闭，npm 未发布。

### #398 本次真机交互补验

[原始记录和输入](evidence/blob-preview-device-20261115.json)：真实 iPhone 的 README helper 生成 image/png、96×60（DPR 3）红蓝像素均正确。SafariDriver 的原生 element click 与 touch actions 都返回成功，但 click 记录为零、window handles 未增加；未使用合成 click，也没有把命令返回当成可信点击通过。实际 Mac Wi-Fi 地址 10.0.0.6 的手机导航仍报告网络丢失，未修改网络或安全设置。该项仍缺可达页面上的可信打开、新标签 noopener 与清理验证，不能按完整真机验收处理。

## 2026-11-15 组合验收：#634 已合入，#635 待最终远端检查

#634 已合入 master `f340ddf`：最终文档 head `10dac15` 的 CI 43613028495、CodeQL 43613028389 通过；其运行时与已实测 30/30 的 `1626445` 一致。原源码 Codecov patch/project 通过，文档 head 已成功上传 coverage，尚未单独报告 Codecov 状态。主分支检查另行跟进。[尺寸证据](evidence/scrollbar-box-dimensions.json)明确手机悬浮滚动条与桌面占位滚动条的覆盖范围。

#635 已基于该主分支组合，源码 `3f8bbdf` 的 lint/构建/类型/tarball、353 coverage（另 1 跳过）、701 source（另 4 跳过）、141 构建包均通过；真实 USB iPhone Safari 26.6.1 完整 31/31，33 条报告已落盘。新增重试场景和尺寸场景同时保留，ESM/UMD 均运行。[原始真机报告](evidence/ios-safari-raster-retry-3f8bbdf.json)与[完整验证记录](evidence/svg-raster-retry-cache.json)已归档。首轮源码检查出现多项 WebKit 透明图后连接关闭；失败记录保留，未修改断言、延时、跳过或容差，新的独立 WebKit检查和完整三引擎检查通过，最初浏览器异常根因未确立。初始独立源码 `8c68469` 的 CI/CodeQL/Codecov 和真机 30/30 也分别归档；不冒充组合提交的远端验收。

以下“等待真机/没有手机/草稿 #634”是历史记录。最终证据 head 仍待远端检查；两项原生滚动 WebKit 严格像素失败、#398 可信点击和外部 SVG 样式语义选择仍保留边界，未关闭旧 PR，未发布 npm。

## 2026-11-14 SVG 重绘缓存修正候选

#632/#633 已合入 master；#634 的 1626445 仍为检查全绿的草稿、等待真机。原生滚动新原型保留在 [2e0fbc7 调查分支](https://github.com/bubkoo/html-to-image/blob/2e0fbc76a3123ac3572b805685b44b6d027f1c5c/docs/evidence/native-scroll-v2.json)，其两个严格 WebKit 原生像素失败没有删除，也没有并入本候选。

本候选从 master 7d8d350 独立修正 #498 相关重绘路径：同一个 SVG URL 的新 Image 可能继续使用首次不完整解码。只在额外尝试的内部图片地址中加入文档级唯一 XML 注释，令其重新解码；视觉内容、元素/选择器/片段引用、保存的 SVG 和单次默认行为不变，不重克隆源，也不增加固定等待或按两图相同提前结束。

[回归与完整检查](evidence/svg-raster-retry-cache.json)：同一最终用例旧源码 4 失败 / 8 通过，候选三引擎 12/12；包含真实字体下旧重绘仍差 243 通道的直接复现、可控解码缓存故障、默认单次/健康对照、源后续变化、SVG 裁剪与渐变引用、冻结输出及完成后的栅格复用。完整本地 coverage/source/package 为 341/665/138，另 1 项既有 GC 跳过，lint/ESM/CJS/UMD/类型/tarball 通过；构建包新场景同时运行 ESM 和 UMD。远端检查及本提交真机仍待验，不按整个 #498 或所有 Safari 白图报告已解决处理。

原始讨论重新核对：#498 仍开放；其标题关联 #461 是已关闭 Issue、#478 是已关闭 PR。#591 作者已在[原始报告](https://github.com/bubkoo/html-to-image/pull/591#issuecomment-6575677342)中说明旧 V2 187c4bc 在 iPhone 11 / iOS 26.2 的 13 项夹具、16 轮测试中默认及 2/4 次模式均完整，并自行关闭 #591。这是作者的历史实测，不是本候选的新设备验收，也不等于可沿用到 WKWebView。历史原始报告中的 osFromUserAgent 只表示 UA token，不单独证明真实系统版本。当前 USB 没有识别到 iPhone；未关闭或评论旧 PR，未发布 npm。

## 2026-11-14 补充验收：#634 真机 30/30

准确源码 `1626445` 的 PR CI 42976558545、CodeQL 42976558526 与 Codecov patch/project 均通过；真实 USB iPhone Safari 26.6.1 完整 smoke 30/30，12 种盒模型/滚动输入无跳过。[原始报告](evidence/ios-safari-scrollbar-box-1626445.json)和[逐项几何记录](evidence/ios-scrollbar-box-metrics-1626445.json)已归档。本次手机使用悬浮滚动条，stable gutter 实际占位为零；此结果证明移动端兼容，不能替代桌面占位滚动条的严格源截图对照。设备 OS 版本来自 SafariDriver capabilities（26.6.1）；UA 的 `CPU iPhone OS 18_7` 是兼容 token，不是实测系统版本。

本次仅补充文档/证据，已核对运行时、fixture、配置的 SHA256 与真机源码一致。证据提交的最终检查通过后合入 #634。下方 11 月 11 日“没有手机/待真机”是历史状态。完整原生滚动外观和两项 WebKit 像素差异仍未解决；#398 手动预览的可信点击、新标签和清理也仍待独立验证。未关闭旧 PR，未发布 npm。

## 2026-11-11 最新状态：滚动条占位尺寸候选 #634

#632 已合入 master 67b2ec2，#633 已合入 master 7d8d350；各自准确源码的真机验收已归档。#633 最终 head 1c6b184 的 PR CI 42961919142、CodeQL 42961919318、Codecov，以及 master CI 42962301112 / CodeQL 42962301137 全部通过。下方较早的“待验/未合并”文字保留为历史阶段，不代表当前状态。

继续按 #408 原关联的 #81 / #345 处理。新候选修复独立根因：CSSOM 的 content-box 尺寸已扣除滚动条占位，再复制到原生滚动容器会重复扣除。按实际外框与已解析尺寸的差额恢复占位，仅处理仍保留该空间的轴；滚动后 hidden 仍保留 stable inline gutter 的情况也覆盖。没有读取伪元素声明的 10.5px 当作实际厚度。

[尺寸证据](evidence/scrollbar-box-dimensions.json)：最终同组旧源码 12 失败 / 25 通过 / 2 特性跳过，候选 36 通过 / 3 跳过。完整本地 coverage/source/package 为 349/689/138，另 1/4/0 跳过，lint/构建/类型/tarball 均通过；HTML 格式收敛后相关构建包复验 9/9。Chromium 明确关闭测试框架默认隐藏滚动条和系统悬浮模式，旧 iframe/粘性标题内容取样改到真实内容视口内。两个 Firefox legacy 选择器不支持；Chromium both-edge gutter 的原生横向滑块差异未计为通过：Mac 44 通道、首轮 Linux CI 22 通道。库与手写 SVG 全像素相同；仅当全部原生差异都位于横向滚动条带内、手写 SVG/原生差异数也完全相同时单独跳过原生保真验收，额外几何正对照和其他内容像素仍严格验证，不放宽容差。先前称为角落差异不准确，已按 PNG 坐标修正。

[草稿 PR #634](https://github.com/bubkoo/html-to-image/pull/634) 尚待最终提交的远端和真机验收；前两轮 CI 分别暴露 Mac 通道数硬编码与误传 Chromium 专用启动选项的问题；已按差异区域核对，并仅在 Chromium 实例/项目设置选项。本地再次全过，最终提交的远端及真机仍需各自验收。目前 USB 列表没有 iPhone，Safari 不能创建可用会话，不能沿用 #632/#633 的真机报告。#398 手动页面在 USB/同 Wi-Fi 均不可达；临时外网入口也未建立（DNS 失败、Mac 安全软件拦截隧道工具），未修改安全设置。原生滚动条完整外观/滑块位置及两个 Issue 的其他布局边界仍未解决；未关闭或评论旧 PR，未发布 npm。

另一个原生滚动状态原型已归档到本机 Git 的 `b9e9d5b`，存在两个严格 WebKit 源像素失败，未进入本尺寸修正。

更新于 2026-11-11。按创建 [PR #603](https://github.com/bubkoo/html-to-image/pull/603) 前的 52 个开放 PR 编号逐一登记。`master` 已包含 V2，尚未发布 V2 到 npm。已向下节 22 个 PR 回复具体证据并关闭；无关的 #517 也已说明后关闭。其余“关闭”仍为建议动作，不能当作已完成。旧分支的补丁不能因 CI 变绿就直接合并到 V2。

## 2026-11-11 剩余 28 项的当前处置索引

本轮重新核对全部 28 个旧 PR 的原需求、head 与现行代码/测试；锁文件项复核同一 head 的既有归档。下面是当前处置路径；完整 head、来源和边界见 [审计索引](evidence/open-pr-current-audit.json)。本轮 SVG 变换修复及真实字体新验收仍以候选的真机/远端记录为准；页首跟踪旧 PR 的最新状态。表中的核心等价结论以各行注明的原应用和平台为范围。

| PR | 原需求 / 当前处置 | 主要证据 | 未覆盖或待定条件 |
| --- | --- | --- | --- |
| [#585](https://github.com/bubkoo/html-to-image/pull/585) | 克隆、资源、iOS、SVG、缓存、尺寸和性能整体提案。V2 分别处理已证实的缺陷，SVG 按当前浏览器页面保真。符合条件的静态宿主 HTTP 图案已修复。 | [静态宿主与真机](evidence/pr585-direct-pattern-paint-3997a85.json) · [样式与真机](evidence/svg-native-style-scope.json) · [资源基址配对](evidence/native-scroll-fidelity-master-2ba/2c97c67-url-bases.json) · [点击时序](evidence/pr674-webkit-click-timing-088b0a8.json) · [原生点击与 Firefox 配对](evidence/pr427-webkit-isolated-click-ce4abb9.json) | Firefox 的旧外部实例对照在基线与候选各差 800 通道。合格静态外部 <code>use</code> 的紫色回退以及对齐非矩形图案已有 iPhone ESM／UMD 真机证据。更复杂的动态实例、受限 CSP 与外部 CSS／字体组合仍有独立边界。 |
| [#581](https://github.com/bubkoo/html-to-image/pull/581) | SVG 文字应选择正确网络字体。条件字体规则与 HTTP 导入顺序的修复已随 #678 合入。 | [字形回归](../test/browser-unit/svg-font-glyphs.test.ts) · [原夹具及 HTTP 字体](evidence/pr581-original-fixture-ce4abb9.json) · [真机八项字形与两项 HTTP](evidence/iphone-usb-master-20261214.json) | 原中文字库和完整应用未复验。较早的桌面 DPR3 三项对照分别差 2／6／2 个通道。[像素对照](evidence/pr581-2310e54-offline-glyph-diagnostic.json) |
| [#577](https://github.com/bubkoo/html-to-image/pull/577) | 重复渐变需要保持原生间距。原 CSS 已在当前 Chromium／Firefox 和 Firefox 146.0.1 核验。Safari 26.5.2 的 DPR2 两组导出均保留条纹。 | [原 CSS](evidence/pr577-repeating-gradient-original.json) · [旧版 Safari](evidence/pr577-safari-2652-40deabb.json) · [Firefox 146](evidence/pr577-firefox-146-2283c5f.json) | WebKit 27.2 桌面修复已合入。真机恢复 256 灰阶，严格像素仍有差异。Safari 26.5.2 的 DPR1 待验，原 Vite／Linaria 应用缺源码和构建配置。[真机对照](evidence/native-scroll-fidelity-master-2ba/iphone-ios-composited-20261213.json) |
| [#575](https://github.com/bubkoo/html-to-image/pull/575) | SVG 后代应获得计算后的 CSS 变量值。[#500](https://github.com/bubkoo/html-to-image/issues/500) 两份原 Recharts 预览已复验，V2 主分支等价解决该配色问题。 | [原预览与 V2 对照](evidence/pr575-original-previews.json)、[三引擎回归](../test/browser-unit/svg-style.test.ts) | 对同一 `chartRef.current` 和原调用选项，实际 master `2ba87584` UMD 与 `6f6384d` ESM／UMD 的红蓝像素掩膜均与 1.11.11 正常原图一致，三份 V2 输出逐像素一致。原预览在 Chrome 158 验证，整图相对 1.11.11 仍有 7,957 个 RGBA 通道差异。 |
| [#574](https://github.com/bubkoo/html-to-image/pull/574) | 更新旧 Rollup 3.x 锁文件依赖。已被现行工具链替代，不移植旧锁。 | [maintenance-dependency-review.json](evidence/maintenance-dependency-review.json) | 只证明该旧 bump 的目的与现行安装树；不代表完整依赖安全审计 |
| [#568](https://github.com/bubkoo/html-to-image/pull/568) | srcdoc iframe 中的跨 realm 子元素不能被 instanceof 丢弃。核心等价；相关文档字体缺陷已由 #623 修复。 | [iframe-fonts.test.ts](../test/browser-unit/iframe-fonts.test.ts) | 不可读跨源 iframe、纯 JS FontFace 字节不在范围 |
| [#560](https://github.com/bubkoo/html-to-image/pull/560) | SPA 卸载视图后释放图片和字体。#677 已合入，完成序列化后释放资源，dispose 后释放内部 SVG；20 MiB 图像加字体有配对内存证明。 | [修复与 CI](https://github.com/bubkoo/html-to-image/pull/677) · [资源回归](../test/browser-unit/resource-policy.test.ts) | 原应用的卸载流程、资产和可归属的浏览器内存仍缺失。设备 iframe 的 GC 行为仍按独立对照验收。 |
| [#540](https://github.com/bubkoo/html-to-image/pull/540) | 旧锁中的 pbkdf2 3.1.2 升级。相关旧依赖已移除，不重新引入旧测试链。 | [maintenance-dependency-review.json](evidence/maintenance-dependency-review.json) | 不代表无关依赖不存在其他问题 |
| [#533](https://github.com/bubkoo/html-to-image/pull/533) | 避免等待动画帧导致后台导出卡住。Chrome 158 的同窗口后台标签页中，旧版 1.11.13 等到切回，主线的 ESM 和 UMD 均在隐藏时生成正确 PNG。 | [原生标签页回执](evidence/pr533-native-tabs-89d.json) · [三引擎控帧对照](evidence/pr533-background-frames-e7.json) | 已观察到浏览器实际暂停动画回调；原 Windows 11 的 Chromium 126 和整个通知应用未复验。 |
| [#511](https://github.com/bubkoo/html-to-image/pull/511) | 禁用字体字号缩小以保留字形和换行。#621 已移除全局取整/缩小，不新增 opt-out 开关。 | [font-metrics.test.ts](../test/browser-unit/font-metrics.test.ts) | 不外推全部原段落、字体、旧浏览器组合 |
| [#504](https://github.com/bubkoo/html-to-image/pull/504) | #619 修复异步错误回调等待。`fill`、`contain`、`cover` 的固定盒保留源页面选图，另覆盖 `none`／`scale-down` 的单一 1x 候选。Mac WebKit 静态 `contain` 已覆盖缓存预热及整设备像素滚动后的分数起点。同尺寸的纯色衬层允许局部读回透明图片叠层。 | [原生选图](evidence/pr504-responsive-selection/fixed-fill-native-6c08092.json) · [预热缓存](evidence/pr504-responsive-selection/webkit-bitmap-cache.json) · [根滚动](evidence/pr504-responsive-selection/webkit-scrolled-phase-088b0a8.json) · [透明叠层](evidence/pr504-transparent-top-d3a5a03.json) | `sizes=auto` 的两张图在克隆回调中读数相同，实际内在宽度为 20.125／20.875px。整设备像素的绝对偏移和裁切已通过。百分比定位、分数裁切及复杂衬层仍有独立边界。`fill` 已有四项离线和两项 HTTP/CORS 真机对照，`contain`／`cover` 选图待真机。[真机](evidence/iphone-usb-master-20261214.json) · [时序与内在尺寸](evidence/pr504-responsive-selection/auto-sizing-capture-hooks.json) |
| [#499](https://github.com/bubkoo/html-to-image/pull/499) | 读取现代 SVG use href。核心等价，#627 补齐空 href 优先级等边界。 | [svg-use.test.ts](../test/browser-unit/svg-use.test.ts) | 复杂外部样式/重定向语义仍按独立 SVG 边界处理 |
| [#498](https://github.com/bubkoo/html-to-image/pull/498) | Safari 图片初次绘制缺失，提出多次延时重绘。保留显式 stabilizationAttempts，拒绝按图片数写入共享重绘计数。 | [renderer.test.ts](../test/spec/renderer.test.ts) | 原应用的可运行 DOM、图像/字体字节、设备与复现步骤缺失；不宣称固定等待能解决全部 #461/#556/#569 |
| [#482](https://github.com/bubkoo/html-to-image/pull/482) | 字体/图片嵌入出错后继续。不采用无条件吞错；保留诊断/占位与用户错误拒绝。 | [image-errors.test.ts](../test/browser-unit/image-errors.test.ts) | 资源解析器或用户回调失败必须可见；不把缺失内容当无条件成功 |
| [#473](https://github.com/bubkoo/html-to-image/pull/473) | #629 优化样式复制，#671 修复缩放透明边，#675 修复窄轴缩放。原分片及新的区域绘制路径已有原生和内存对照。 | [历史执行](evidence/pr473-historical-controls.json) · [区域像素与分配](evidence/pr473-platform-regions-bd74405.json) | WebKit 源组裁剪让原纯色输入的两次裁区读取零差且中间分配有界。复杂的 40×20000 历史输入仍有接缝或色带错位。三引擎纯色区域已取得原生像素对照，旧滤镜原型在 Chromium 和 Firefox 的复杂 HTML 源上仍有差异。[滤镜及分配对照](evidence/pr473-inline-feimage-d3a5a03.json) |
| [#451](https://github.com/bubkoo/html-to-image/pull/451) | #617 修复原始帧尺寸，真实 iPhone 的 `contain` 对照通过。Mac WebKit DPR2 的对齐方角包含根与视频偏移相消、实时流帧及 `none`／`scale-down`。macOS Firefox 157 的圆角、回调定位和近等比 `contain` 已通过桌面原生对照。 | [源码回归](../test/browser-unit/video.test.ts) · [WebKit 回执](evidence/pr451-paused-native-video-dpr2.json) · [画幅和定位对照](evidence/pr451-webkit-intrinsic-fit-9d12381.json) · [Firefox 回执](evidence/pr451-firefox-paused-frame.json) | 真实 iPhone 已复验彩色暂停帧与海报，未对齐的绝对边缘及圆角合成仍有差异。同帧 VideoFrame 仍有分数圆角差异。去掉重复顶夹后，未对齐方角仅在诊断的重复绘制中对齐原生。[同帧边缘对照](evidence/pr451-native-edges-939be63.json) 旧的右下裁片 WebKit 对照在直接 Canvas 读取时已有 9,560 个 RGB 通道差 1。[Canvas 对照](evidence/video-crop-canvas-step-c9.json) |
| [#443](https://github.com/bubkoo/html-to-image/pull/443) | 不同 URL 需要不同 RequestInit。以 resources.resolve 替代第二套生成器 API。 | [resource-policy.test.ts](../test/browser-unit/resource-policy.test.ts) | 受控私有 Cookie 图片与公开图/字体双源已验证；原业务 URL/登录及完整 fixture 未取得，resolver 自行管理请求选项和 signal |
| [#442](https://github.com/bubkoo/html-to-image/pull/442) | 图片与公开字体的凭据配置不同，并报告 iOS 空白。URL/kind resolver 覆盖混合凭据核心需求；原 iOS 故障保留条件。 | [resource-policy.test.ts](../test/browser-unit/resource-policy.test.ts) | 原私有资源 URL、CORS 响应、凭据和完整故障 fixture 未验；include 不是所有 iOS 请求的统一要求 |
| [#430](https://github.com/bubkoo/html-to-image/pull/430) | 缓存进行中的请求避免短时间重复加载。核心等价；#622 另消除 WebKit 副本的额外原生请求。 | [resource-policy.test.ts](../test/browser-unit/resource-policy.test.ts) | 缓存限单次捕获，不承诺跨捕获响应永不变化 |
| [#427](https://github.com/bubkoo/html-to-image/pull/427) | 导出外部 SVG use。#627 已覆盖基础引用、传递属性依赖及重定向，#671 和 `bdd3533` 修复异基址 iframe 的静态绘制和相对 `fill`／`stroke` 继承。#674 补齐经过核验的桌面 WebKit 无效点击时序，独立同源 HTTP 图案的单项和多项指针事件均有实际对照。 | [外部依赖测试](../test/browser-unit/svg-dependencies.test.ts) · [继承绘制](evidence/pr427-inherited-paint-bd74405.json) · [点击时序](evidence/pr674-webkit-click-timing-088b0a8.json) · [多事件图案](evidence/pr427-webkit-isolated-event-list-fe57365.json) | 同文件静态继承和合格同源跨文件绝对图案已有真机证据。Firefox 同一文档中的外部 `<use>` 实例可因创建历史显示不同画面。页面脚本仍缺源实例的实时绘制或激活历史。[实例接口对照](evidence/pr427-firefox-instance-api-7a45939.json) |
| [#409](https://github.com/bubkoo/html-to-image/pull/409) | 固定输出尺寸可用 `pixelRatio: 1`。三引擎复验与原应用合入的 CommonJS 补丁尺寸等价。#618 修复零值和 NaN。 | [应用尺寸实测](evidence/native-rendering-followup-f504f7e.json) · [尺寸回归](../test/browser-unit/dimensions.test.ts) | 旧截图的逻辑高度仍需原设备和输入。旧补丁和 V2 的颜色存在差异。 |
| [#408](https://github.com/bubkoo/html-to-image/pull/408) | 保留可见滚动内容。#630、#631、#633 与 #676 已覆盖滚动和原始 Firefox 行内布局。Chromium 和 Mac WebKit 的双侧视口已在受测布局中恢复，Mac WebKit 单侧视口在双轴占用和仅纵轴占用时也已复验。 | [三引擎与构建包](evidence/positioned-scroll.json) · [Chromium 双侧](evidence/pr408-body-propagated-double-gutter-e7.json) · [WebKit LTR](evidence/pr408-webkit-gutter-088b0a8.json) · [WebKit RTL](evidence/pr408-webkit-rtl-gutter-8d6eb19.json) · [WebKit 单侧](evidence/pr408-webkit-single-gutter-ce4abb9.json) · [WebKit 仅纵轴](evidence/pr408-webkit-vertical-gutter-eae49c4.json) · [WebKit 留槽复验](evidence/pr408-webkit-double-vertical-viewport-d5fc4a0.json) · [WebKit 仅横轴](evidence/pr408-webkit-horizontal-only-viewport-272b310.json) | Mac WebKit 无横向滚动范围时已覆盖单侧与双侧，根与正文方向相反也通过。同向文档仅横轴占用时，单侧与双侧设置均有原生对照。本轮已有纯横和双轴的自然混向原生对照，活动滑块仍需原生绘制信号。两组按压的公开读数与导出相同，原生窗口的活动滑块差 4,260 通道。捕获时缺少滑块原生状态。[原生窗口对照](evidence/pr408-webkit-native-thumb-state-89d.json) |
| [#407](https://github.com/bubkoo/html-to-image/pull/407) | 把额外 CSS 放进输出副本。使用 onClone 插入 style 的现有原语，不新增 extraStyleContent。 | [scrollbar-extension-probes.json](evidence/scrollbar-extension-probes.json) | 自定义 CSS 注入不等于源原生滚动条外观/位置已保留 |
| [#401](https://github.com/bubkoo/html-to-image/pull/401) | 应调用并等待 decode，而不是覆盖方法。核心等价；保留可用图片 decode 拒绝不悬挂的边界。 | [renderer.test.ts](../test/spec/renderer.test.ts) | 图片可解码不等于所有 WebKit foreignObject 首绘问题已解决 |
| [#400](https://github.com/bubkoo/html-to-image/pull/400) | 允许配置 fetch cache:no-cache。已有 fetchRequestInit.cache，不新增 cacheDisable。 | [resource-policy.test.ts](../test/browser-unit/resource-policy.test.ts) | 真实请求/重新验证指令已验；不强制假定默认 HTTP 缓存会命中 |
| [#398](https://github.com/bubkoo/html-to-image/pull/398) | 通过现有 `toBlob` 生成可清理的 PNG 预览。三引擎与物理 iPhone 的可信点击、新标签及清理均有对照。 | [桌面交互](evidence/blob-preview-browser-checks.json)、[真机验收](evidence/ios-integrated-acceptance.json) | 真机证据对应 UMD `9c090fc2…`，包含可信打开、实际图片和撤销同一 URL。原 PR 已关闭且未合并。 |
| [#393](https://github.com/bubkoo/html-to-image/pull/393) | 支持 SVG use href 属性。核心等价，现代/旧命名空间及优先级有回归。 | [svg-use.test.ts](../test/browser-unit/svg-use.test.ts) | 同 #499 的属性级结论，不扩大为全部外部 SVG 样式兼容 |
| [#376](https://github.com/bubkoo/html-to-image/pull/376) | 允许额外伪元素，尤其非标准滚动条。不把通用伪元素列表等同于滚动条完成；继续原生外观验证。 | [scrollbar-extension-probes.json](evidence/scrollbar-extension-probes.json) | 按 #345 保留源轨道/滑块外观和位置的明确要求验证；非标准伪元素有引擎差异 |

下文较早的分组/候选计数是历史记录；与本表冲突时，以本表链接的已验证范围和后续完成报告为准。外部 SVG 的当前实例、原生滚动条和真机缺口见各行及最新验收。#398 的有界真机交互和 #633 的合入证据见上表。

## 2026-11-11 fixed 滚动源页面对照（#408 / #345 / #594）

独立原生截图发现早期 transformed-fixed + sticky 测试的期望有误：滚动 50px 后 fixed 已在 -50px，源顶部为绿色，旧导出和测试却期待蓝色。三个引擎均复现，不能继续把旧测试通过当页面保真证据。[独立原生 PNG、计数与范围](evidence/fixed-scroll.json)和[重放](evidence/fixed-scroll-replay.md)已归档。

候选使用源浏览器 offsetParent 区分当前容器、其他祖先或视口。纵向块流内有 fixed 后代时复用伪元素流偏移，避免把普通包装层变成新的 fixed 包含块；只给随当前容器滚动的 fixed 调整 inset，保留已有变换。直接横向/斜向 fixed 同样按实际关系处理。30 个输入覆盖 CSS 建立包含块的多种方式、sticky 两种顺序、普通/混合/深层/嵌套 fixed、已有变换、bottom/auto/right/RTL 和源 important。最终输入在基线 72 失败、18 通过，原生源对照全通过；候选 90 通过。完整 lint/构建/类型/tarball、264 覆盖率、434 源码（另 1 项既有 GC 跳过）及 126 构建包检查通过；源码 `aba8ed5` 的最终 30 输入分别经 ESM/UMD，真实 iPhone Safari 完整 26/26 通过，[最终报告](evidence/ios-safari-fixed-options-aba8ed5.json)已归档。独立原生源像素对照来自相同运行时代码的 c3b2d09；#631 已合入 master（132c38d），PR/主分支 CI、CodeQL 与 PR Codecov 均通过。

横向/斜向的深层 fixed 包装组合、已有 inline before 与绝对定位回退、任意捕获根偏移、其他未测布局及滚动条外观仍保留边界；不按整个 #408/#345 已解决处理。

## 2026-11-11 长期目标基线

后续进展：尺寸修复已随 [#618](https://github.com/bubkoo/html-to-image/pull/618) 合入 `master`（`319da08`），CI、CodeQL 和 Codecov patch/project 全部通过。图片异步错误回调修复已随 [#619](https://github.com/bubkoo/html-to-image/pull/619) 合入 `master`（`de9136c`），PR 与主分支 CI、CodeQL、PR Codecov patch/project 通过；组合真机验收为 15/15，报告对应源码 `841908f`，见 [发布验收记录](v2-release-readiness.md)。旧 #409/#504 的完整应用场景仍保留各自边界，npm 不发布。

GitHub 实时查询剩余 28 个开放旧 PR：#577、#504、#585、#430、#581、#473、#482、#575、#393、#499、#427、#401、#451、#511、#568、#540、#560、#498、#533、#376、#408、#409、#574、#443、#442、#400、#407、#398。后续新增 PR 单独登记，不混入这份基线。

[#624](https://github.com/bubkoo/html-to-image/pull/624) 已合入 master（`8bddd81`）：Blob 预览示例与旧依赖结论已归档；PR CI/CodeQL 和主分支 CI/CodeQL 均通过。#398 真机新标签交互仍按证据保留未完成状态。

本轮新增的仓库自动化缺陷已由 #620 合入 `master`：标题规则补齐 `assignees: []`，支持重新打开 PR 后重验。#619 在相同关键词标题下重新运行标签任务成功；该问题与图片运行时代码分开修复。

逐项核对原始需求、V2 行为和回归证据，给出已等价解决、可复现缺陷修复、设计取舍或具体外部阻塞的结论。修复须先失败后通过，并完成三引擎、实际构建包和远端检查；涉及 iOS 行为时验证真机。保留未发布 npm 的边界；部分覆盖不作完整解决。

- **#409：尺寸契约已核对，独立边界修复随 #618 合入。** 原补丁在已设置像素尺寸后又把画布属性改回 CSS 尺寸，会覆盖 `pixelRatio`；不直接移植。V2 已分开设置 CSS 尺寸与像素缓冲区。核对中发现 `width`/`height` 的 `||` 回退吞掉显式 `0` 和 `NaN`，本分支改为仅对未指定尺寸使用源尺寸，副本样式也保留零值。三引擎修复前各 4 项尺寸回归失败、修复后通过，另有 1×/2× 源码和 2× UMD 像素验证。原关联项目缺精确设备信息，不把这一独立边界修复等同于复现其全部故障。
- **#408：部分覆盖，保留。** 当前已覆盖纵横滚动、已有变换、嵌套滚动及限定的 fixed/sticky 组合；混合直接文本、行内和复杂定位仍有限制。关联 #345 同时要求自定义滚动条外观，当前裁剪/隐藏滚动条不等于保留外观，不能宣称 #345 全部解决。
- **#427/#499/#393、#575/#577/#581：已有实现已随 #603 合入主分支。** 下文“待本分支 CI”是历史状态；这些旧 PR 仍开放，后续按各自完整 fixture 和剩余边界决定处置。

候选 `8103b7b` 本地完整检查：覆盖率回归 172/172、三引擎源码 159/159、实际压缩包 ESM/CJS/UMD/类型通过。新增冒烟项后构建包 69/69，真实 iPhone Safari 14/14，通过报告见 [发布验收记录](v2-release-readiness.md)。首轮定向运行还出现一次 WebKit 1× 像素透明，后续定向和完整运行未复现；尺寸回退修复不能作为该时序现象已解决的证据。

## 2026-11-11 资源策略复核

- **#430 / #429：V2 已按单次捕获缓存进行中的 Promise。** 同 URL 的两张图片和 CSS 背景只发一次库请求，同一冻结快照输出 PNG/像素不重新获取。复核同时发现 WebKit 在活动文档中改写脱离页面的副本会额外发送 3 次原生图片请求；修复已随 [#622](https://github.com/bubkoo/html-to-image/pull/622) 合入 `master`（`c742a11`），改用无窗口的私有文档，回归要求额外请求为 0。CSS 相对 URL 的锚点解析在 WebKit 产生不同缓存键，改用 URL 解析后同一资源只加载一次。SVG href.baseVal 在 WebKit 只更新旧 xlink 属性、留下有效的相对 href，现显式写入副本属性；现代和旧属性都验证冻结 SVG 与默认单次绘制像素。
- **#560：不恢复全局缓存及手动清空接口。** 每次捕获独立；服务端红→蓝→绿的变化分别被同一 renderer 的新捕获及旧 facade 的新调用读取。`capture.dispose()` / `renderer.dispose()` 后拒绝复用。证据针对资源请求复用范围和释放后的 API 状态，不等于浏览器 HTTP 缓存已清空、强制 GC 或原 SPA 内存压力已复测。
- **#400：已有 `fetchRequestInit: { cache: 'no-cache' }`，无需新增 `cacheDisable`。** 可缓存 HTTP fixture 改变内容后，三个引擎均须发出带重新验证指令的新请求并得到蓝色像素；默认请求是否缓存由浏览器决定，不强制假定会命中缓存。冻结的调用选项保持不变。
- **#443 / #503：已有 `resources.resolve` 可按 URL 返回 Blob，`undefined` 使用正常 fetch。** 实际双源 fixture 验证带 cookie 的私有图片与省略凭据的公开图片/字体同时正确，负面对照全局 include 因 wildcard CORS 失败。不新增旧补丁的第二套 RequestInit 生成器；resolver 自行负责请求选项、状态检查和 signal。
- **#442 / #361：受控的混合凭据需求可由上述 resolver 满足；保留原 iOS 故障边界。** include 不是所有 iOS 资源的统一要求，cacheBust 也不是凭据方案。原应用的资源 URL、CORS 响应和可运行 fixture 缺失，不能按该 Issue 的全部空白问题已解决关闭。

本候选本地完整检查通过：覆盖率回归 190/190、三引擎源码 213/213、构建包 105/105，以及 lint、构建、测试类型和隔离 tarball 的 ESM/CJS/UMD/双版本 TypeScript 消费检查。源码 `5cbf99d` 真实 iPhone Safari 完整 20/20 通过，[原始报告](evidence/ios-safari-resource-policy-5cbf99d.json)已归档；#622 的 CI、CodeQL、Codecov patch/project 及主分支 CI/CodeQL 全部通过。

本候选也修正同源 iframe 适配器过宽的 catch：仅访问不可读文档时回退，用户克隆回调抛错必须原样拒绝。修复前三个引擎均吞掉该错误，修复后回归核对同一 Error 对象。副本 `ownerDocument.defaultView` 现在为 null，迁移约定和创建新节点的方法已写入 README。

## 2026-11-11 iframe 字体复核（#568）

已随 [#623](https://github.com/bubkoo/html-to-image/pull/623) 合入 `master`（`a360c43`）。最终源码 `f4ab94e` 真机 21/21、本地 204/255/111，PR CI、CodeQL、Codecov patch/project 和主分支 CI/CodeQL 均通过；下述初版与首轮失败记录是历史对照。

V2 的 Element 遍历及 #616 已解决直接捕获外部 realm 节点时跳过后代的问题，本候选继续保留原始 `srcdoc` 验证，并增加实际几何字体和像素。发现独立缺陷：捕获 iframe 本身或它的祖先时，克隆已包含 frame body，字体收集却只查外层文档；不同文档同名字体也会在扁平副本中互相覆盖。

候选按副本来源文档收集字体与相对地址，附加文档的字体只在副本中改为各自名字；源 DOM、普通和 adopted 样式表不变。支持嵌套 iframe、body 内字体规则、含逗号/撇号的家族名、重复捕获的字体 CSS、普通名称的显式覆盖、变换新增字体和 local-only 来源；过滤掉的 iframe 不下载它的同名字体。旧 #568 的字符串类型补丁不移植。

以 #623 前的主分支 `c742a11` 回放初版 39 项定向测试，三个引擎各 8 项失败（共 24 项）；修复后三引擎 39/39、本地覆盖率 203/203、源码 252/252、构建 ESM/UMD 111/111 通过。实际 tarball 的 ESM/CJS/UMD/双版本 TypeScript、lint、构建、浏览器测试类型也通过；源码 `036f1db` 真实 iPhone Safari 21/21 通过，[原始报告](evidence/ios-safari-iframe-fonts-036f1db.json)已归档；该初版的资源计数失败及最终修复见下节。复用含 iframe 的 fontEmbedCSS 要保留同一捕获子树及 frame 文档，导航或替换后重新收集。跨源不可读 iframe、纯 JavaScript FontFace 字节和同一文档内不同 ShadowRoot 的同名字体隔离不在此结论内。

### #623 远端复检补充

首轮 [CI](https://github.com/bubkoo/html-to-image/actions/runs/42904242209) 的字体回归通过，但 WebKit 资源用例记录了多余请求。本地追踪发现：同一 capture 的背景先使用绝对地址，新插入图片随后处于 `about:blank` 文档，保留相对地址，形成两个缓存键。现在捕获流程显式持有私有文档直到序列化，不给地址加猜测性回退，也不放宽请求计数。去掉该持有的 12 轮/三引擎对照为 2/36 失败；恢复后 36/36，通过期间 clone base URI 也必须保持不变。

同时补齐显式字体 CSS 的语义边界：注释里出现生成的字体名不能当作有效 face，三个引擎在初版各 1 项失败。现通过 CSSOM 读取实际声明后再选择文档别名，42/42 字体定向检查与上面的资源对照合计 78/78 通过；最终本地完整检查已通过：覆盖率 204/204、三引擎源码 255/255、构建包 111/111，以及 lint、构建、类型与 tarball 消费检查；最终源码 `f4ab94e` 真实 iPhone Safari 21/21 通过，[原始报告](evidence/ios-safari-document-ownership-f4ab94e.json)已归档；最终 PR 与主分支 CI/CodeQL、PR Codecov 两项检查均已通过。早期 `036f1db` 的真机 21/21 是该候选及其七种字体场景的记录，不能代替此补充的最终验收。

## 2026-11-11 文档与旧依赖补丁复核

| PR | 结论 | 可复核证据与边界 |
| --- | --- | --- |
| [#398](https://github.com/bubkoo/html-to-image/pull/398) | 原需求是通过 Blob 快速预览，实际 API 是单数 toBlob。README 新增生成预览链接、由用户点击打开新标签页、返回清理函数的例子；处理 null Blob、noopener 和显式 revoke，不新增 toBlobs API。 | 从 README 原样提取 helper，使用当前构建 ESM 在 Chrome/Firefox/WebKit 检查 PNG MIME、尺寸、红/蓝像素、opener 为空，以及关闭预览后清理链接、旧地址 fetch 拒绝。[浏览器记录](evidence/blob-preview-browser-checks.json)包含 helper hash。真实 iPhone 已生成并读取正确的 96×60 PNG；自动点击未产生 DOM 事件，新标签页交互及其后清理仍待一次手动点击，不计作真机全流程通过。 |
| [#540](https://github.com/bubkoo/html-to-image/pull/540) | 已由工具链迁移取代，无需移植旧锁文件。 | 原 PR 仅改 pnpm-lock，将 pbkdf2 3.1.2 升到 3.1.3。迁移提交 e32e74c 移除了相关旧依赖；当前 lock 不含 pbkdf2，完整安装树也没有此包。不能为合并旧 bump 而重新引入已移除的测试链。 |
| [#574](https://github.com/bubkoo/html-to-image/pull/574) | 当前 Rollup 4.67.4 已覆盖旧 bump 的目的，无需退回 3.x 锁文件。 | 原 PR 仅将锁文件中的 3.12.0 升到 3.30.0；官方 [DOM clobbering 公告](https://github.com/rollup/rollup/security/advisories/GHSA-gcx4-mw62-g8wm) 的 4.x 修复版为 4.22.4，[目录逃逸公告](https://github.com/rollup/rollup/security/advisories/GHSA-mw96-cpmx-2vgc) 为 4.59.0。当前安装树仅有 4.67.4；生成 UMD 的 IMG/SCRIPT currentScript 分支及隔离临时目录中的越界输出拒绝均实测通过。[依赖记录](evidence/maintenance-dependency-review.json)保存版本、lock hash、原 PR head 与行为结果；这不是整棵依赖树的安全审计。 |

## 2026-11-11 源文档持有复核（#560）

已随 [#625](https://github.com/bubkoo/html-to-image/pull/625) 合入 master（`6b6bf2a`）。PR 与主分支 CI/CodeQL、PR Codecov patch/project 均通过；合入源码与真机候选一致。

本轮另复现了与全局资源缓存不同的引用问题：保留已 dispose 的快照对象时，延迟绘制函数仍持有源 ownerDocument；Chromium 中移除 iframe 后请求 GC，文档仍可经 WeakRef 读取，丢弃快照才消失。候选改由库所在 document 创建 canvas，并将任务释放函数绑定在捕获调用环境之外，避免 Firefox 通过内联释放回调间接保留源节点。

最终定向回归在旧源码上 11 项全部失败，候选 11 项通过、1 项有界跳过：三引擎均验证独立源文档可回收、延迟绘制和已 dispose 快照，以及移除 iframe 后 canvas 的所属文档、像素和独立副本；Chromium/Firefox 另验证 iframe 文档可回收。WebKit 的无捕获 iframe 对照仍保留原生文档，因此不对它作该项 GC 承诺。本地完整检查 208/266/114、构建、类型及 tarball 均通过（源码另有 1 项上述有界跳过）；[定向证据](evidence/capture-source-lifetime.json)已归档。源码 `6c7de81` 真实 iPhone Safari 22/22 通过（ESM/UMD 输出，不声称真机 GC），[原始报告](evidence/ios-safari-capture-lifetime-6c7de81.json)已归档；远端检查已通过；不等于原 SPA 的完整内存压力场景已复测。

## 2026-11-11 自定义样式与伪元素复核（#376 / #407）

#407 的附加 CSS 可由已有 onClone 在副本中插入 style 完成，不增加重复的 extraStyleContent 接口。#376 的非标准伪元素列表原补丁可用逐节点扩展复现，但不能把通用 CSS 注入等同于原生滚动条的完整截图：早期 a360c43 上的原 HTML/CSS 结构在 Chromium/WebKit 未滚动时可经注入显示红黑滚动条，scrollTop=50 后仍因 cloneScrollState 的隐藏/位移路径消失；Firefox 不支持那组 WebKit 专有规则。该测量是原序列化逻辑在 V2 hook 中的适配，不是历史分支完整构建回放。[早期测量及重放输入](evidence/scrollbar-extension-probes.json)已归档。复核原帖后确认：外观、尺寸和位置已经是明确需求；撤回早先的范围选择，按 #345 继续验证。

复核另发现独立的既有缺陷：默认 ::before/::after 背景图只进入生成的样式规则，资源阶段只读取行内 style，三个引擎输出红色底色。候选从无窗口解析文档的 CSSOM 读取规则背景/遮罩，复用现有嵌入流程；直接 URL、分组规则、变换新增遮罩、相对地址和缓存复用有真实 HTTP 回归，旧源码六项全部失败。@import 保留而不加载/展开，font-face 保留原策略，非 CSS style 块与生成内容中的 URL 字面文本不会被当成图片。本地 210/272/117（源码另有 1 项既有 GC 跳过）、lint/构建/类型/tarball 已通过，[证据](evidence/pseudo-style-resources.json)已归档；源码 `58de76f` 真实 iPhone Safari 23/23 通过，[原始报告](evidence/ios-safari-pseudo-resources-58de76f.json)已归档；#626 已合入 master（fd28e2c），PR/主分支 CI、CodeQL 与 PR Codecov 均通过。

#473 的 usePageCss 不能仅凭更小体积替代计算样式：在当前 V2 hook 注入的受控对照中，@media(min-width:1px) 在 Firefox/WebKit 的 SVG 图像输出不生效，改为 all 后生效；这不是 #473 整体替代实现的运行结论。其分页函数先解码完整 SVG，再对宽度缩放、对高度分片，仍需分别度量 CSS 体积、完整图像解码和输出内存，不能声称已解决大 DOM 性能。

## 2026-11-11 SVG 引用依赖复核（#585 / #427 / #499 / #393）

复核 #585 的外部 SVG 需求时，确认当前代码只复制被引用节点，漏掉旁边的渐变、裁剪、遮罩和其他符号。候选按原文档/ShadowRoot 建立依赖图，递归导入属性与行内样式中的引用；外部文档各自分配副本 ID，处理循环和重叠子树，复用单次捕获的资源加载器。相对 image/feImage 地址保留资源文档及 xml:base 的解析基准。SVG use 无片段时选择文档根元素，与 [SVG 2 use 规则](https://www.w3.org/TR/SVG2/struct.html#UseElement)一致。

另修复现代 href 的空值被旧 xlink:href 覆盖、无 href 图片误请求当前页面，以及被筛掉的内部定义又被补回的问题。原始 DOM 不变；本地依赖仍走既有克隆回调。三引擎最终定向 42 项在旧源码上 29 项失败、13 项通过，候选全部通过。WebKit 蓝色的微小原生偏差及特殊编码 ID 均与同引擎独立 SVG 对照精确比较，没有放宽像素容差。[依赖证据](evidence/svg-reference-dependencies.json)记录范围和源文件 hash，本地完整检查 220/302/120（源码另 1 项既有 GC 跳过）、lint/构建/类型/tarball 均通过；源码 `180ff94` 真实 iPhone Safari **24/24 通过**，[原始报告](evidence/ios-safari-svg-dependencies-180ff94.json)已归档；#627 已合入 master（545ff83），PR/主分支 CI、CodeQL 与 PR Codecov 两项均通过。

这不是 #585 的整体移植：外部兄弟样式表/字体、变换阶段新增引用及重定向后的基准 URL 尚未建立证据；其 live reflow、三态 filter、调用者缓存和通用 iOS 重绘方案仍分别核对。不能因此关闭整个 #585，也不能把 #498 的延时重绘视为通用根因修复。

### 外部 SVG 样式：实际页面与独立图片对照的边界

后续使用真实 HTTP external use 的页面截图重新核对，发现先前“独立 SVG 图片应为绿色/蓝色”的对照不足以证明各引擎页面截图一致。相同输入含两个外部图标、页面内黄色 !important 规则和独立黄色参照块：Chromium 原生为绿/蓝/黄，Firefox 为黄/黄/黄，WebKit 为绿/黑/黄；当前 master 导出三个引擎均为黄/黄/黄。去掉页面内规则后，Chromium 原生仍为绿/蓝/黄、导出为绿/黑/黄；Firefox/WebKit 的原生与导出都是绿/黑/黄。原生 iPhone Safari 在有/无页面规则两种状态都为绿/黑/黄，截图字节相同。

[15 组完整像素记录](evidence/svg-styles-native-matrix.json)、[真机截图](evidence/ios-safari-svg-style-source.png)和[重放方法](evidence/svg-styles-native-replay.md)已保存。这些是差异观测，不是修复通过数。作用域样式原型能按文件产生绿/蓝，但与 Firefox/WebKit 的八组实际页面对照不一致，未合入。已明确提出决策：忠实保留各浏览器当前页面，或统一按外部 SVG 文件样式还原；该阶段尚未收到选择；现已确认当前页面保真，样式后续见 #637。独立的 SVG 引用依赖修复 #627 保持已有验证范围，#585 仍未整体解决。

## 2026-11-11 大页面与样式复制复核（#473 / #585）

本轮实际打包并运行 #473 原 head `0b677d5`，没有改历史源码。三引擎均把 17000×20 输出缩为 16384×19；40×20000 则分成 40×16384 与 40×3616，首尾红/绿/蓝标记正确，drawImage 的输入仍是完整 40×20000 图片。这证明了特定纵向分片行为，没有建立源图片解码或总内存的上界。[历史执行记录](evidence/pr473-historical-controls.json)保存输入、源码与构建 hash。原分支的简单 @media(min-width:1px) 案例在三引擎都为绿色；先前 V2 hook 的失败不能当作该历史实现失败。两者的 style 所在位置不同，尚未用单变量实验确定原因。

401 节点、40×8000 的简单 CSS 样例中，原页面 CSS 方案的 SVG 为 13602 字节，当前 V2 为约 2.38–2.87MB；四次 PNG 运行、去掉首个样本后的中位数分别为 4–6ms 和 150–265ms。这是单一受控样例的描述性测量，不是大 DOM 压力测试，也不能把更小样式表等同于任意页面保真。usePageCss、字体/ShadowRoot/iframe 的作用域以及完整图像解码仍需分别处理，不整体移植旧分支的全局 Document 或选项修改。

继续定位 V2 的复制成本时，发现每一个样式属性都会对普通节点调用跨 realm iframe 类型识别。候选先检查属性是否为 display、值是否为 inline，再执行类型识别，保留原复制顺序和 CSSOM 写入。相同构建器、同一 401 节点输入、六次交替运行的配对对照中，捕获中位数 Chromium 202.8→141.6ms、Firefox 135→122ms、WebKit 150→138ms，三个引擎 SVG **字节完全相同**且源 DOM 不变。[性能证据](evidence/style-copy-performance.json)记录全部样本；这是前后耗时对照，不伪造新增的功能失败计数。批量 CSS 写入的实验只有约 2% 捕获收益，且未保持字节相同，已撤回。

本地 lint/构建/类型/tarball、覆盖率 220、源码 302（另 1 项既有 GC 跳过）、构建包 120 全部通过。源码 `c2f78c1` 真实 iPhone 的配对捕获中位数 135→124ms、SVG 字节一致；构建 ESM/UMD 完整 24/24 通过，[配对记录](evidence/ios-style-copy-paired.json)与[冒烟报告](evidence/ios-safari-style-copy-c2f78c1.json)已归档；[#629](https://github.com/bubkoo/html-to-image/pull/629) 已合入 master（`b9f2dfd`），PR/主分支 CI、CodeQL 与 PR Codecov 均通过；SVG 体积和大页面内存问题没有因此解决，#473/#585 不按整体完成处理。[重放与范围](evidence/style-copy-performance-replay.md)说明两个不同的对照实验。

## 已有对应实现：已回复并关闭的 22 个旧 PR

| PR | 对应结果与回复边界 |
| --- | --- |
| [#602](https://github.com/bubkoo/html-to-image/pull/602) | Issue #601 的重复 `Content-Type` 已在 V2 共用 Blob 转换入口独立修复，并有真实 HTTP 响应头、图片和背景图的三引擎测试；原 Android MAUI WebView 未复测。 |
| [#599](https://github.com/bubkoo/html-to-image/pull/599) | XML 非法控制字符的输出清理已有回归；原 Edge 环境未复测。 |
| [#598](https://github.com/bubkoo/html-to-image/pull/598), [#597](https://github.com/bubkoo/html-to-image/pull/597), [#595](https://github.com/bubkoo/html-to-image/pull/595) | V2 已独立实现逐节点样式选择、逐节点克隆回调和单次捕获的样式隔离；均有行为和构建包验证。 |
| [#596](https://github.com/bubkoo/html-to-image/pull/596), [#580](https://github.com/bubkoo/html-to-image/pull/580) | 本地片段保留及同文档绝对 `clip-path` URL 已分别覆盖；不同文档 URL 的行为也有断言。 |
| [#592](https://github.com/bubkoo/html-to-image/pull/592), [#589](https://github.com/bubkoo/html-to-image/pull/589) | data URL 解码等待和解码拒绝后不悬挂已有回归；原完整 fixture 与 iPhone 内存压力场景未复测。 |
| [#590](https://github.com/bubkoo/html-to-image/pull/590), [#550](https://github.com/bubkoo/html-to-image/pull/550) | `toBlob` 已传递 MIME 和质量，包含 `quality: 0` 的测试。 |
| [#583](https://github.com/bubkoo/html-to-image/pull/583), [#521](https://github.com/bubkoo/html-to-image/pull/521) | SVG 后代递归克隆与 `filter` 已有回归；ReactFlow 原项目未复测。 |
| [#576](https://github.com/bubkoo/html-to-image/pull/576), [#551](https://github.com/bubkoo/html-to-image/pull/551) | 同源 iframe 的 body 仅克隆一次已有回归；跨域 iframe 不在范围内。 |
| [#563](https://github.com/bubkoo/html-to-image/pull/563), [#380](https://github.com/bubkoo/html-to-image/pull/380) | 构建后的 ESM 导入及 npm 压缩包消费测试已覆盖路径扩展名问题；正式 npm 发布尚待验证。 |
| [#526](https://github.com/bubkoo/html-to-image/pull/526), [#397](https://github.com/bubkoo/html-to-image/pull/397) | README 的像素数据示例和公开 `Options` 类型已在 V2；核对贡献者原文后回复。 |
| [#514](https://github.com/bubkoo/html-to-image/pull/514), [#507](https://github.com/bubkoo/html-to-image/pull/507) | 字体规则遍历支持分组规则，`font-family` 通过 CSS 属性读取；三引擎 SVG 字体属性测试补充了使用路径。 |
| [#518](https://github.com/bubkoo/html-to-image/pull/518) | 当前构建与类型检查通过。关闭前还需逐项比对该 PR 的具体类型修改，避免把“能编译”误当成完全等价。 |

上述已有 V2 修复与测试的详细对应关系见 [v2-issue-pr-tracker.md](v2-issue-pr-tracker.md)。回复用“在 `master` 中独立解决”，不要写成“合并了你的 PR”。

## 本轮补齐：待本分支 CI 通过后回复

| PR | 处理 |
| --- | --- |
| [#427](https://github.com/bubkoo/html-to-image/pull/427), [#499](https://github.com/bubkoo/html-to-image/pull/499), [#393](https://github.com/bubkoo/html-to-image/pull/393) | V2 原来只读取 `xlink:href` 并把整个引用当 CSS 选择器，无法处理现代 `href`、特殊字符 ID 和外部 SVG。`codex/open-pr-triage` 现从原文档复制本地符号，外部符号经统一资源加载器导入，再将**副本**引用改为本地 ID；加入源码和构建 ESM 的像素回归。外部符号依赖外部样式、字体或其他定义的复杂 sprite 尚未验证。 |
| [#575](https://github.com/bubkoo/html-to-image/pull/575), [#577](https://github.com/bubkoo/html-to-image/pull/577), [#581](https://github.com/bubkoo/html-to-image/pull/581) | V2 当前实现已通过新增 Chromium、Firefox、WebKit 回归：SVG 后代的 CSS 变量、重复渐变的多个周期、SVG `font-family` 属性选中的字体文件。无需移植旧补丁；原 PR 的完整 fixture 尚未运行。 |

## 部分覆盖：保留讨论，不按完整修复关闭

2026-11-11 字体路径复核（#511 / #415）：

- 原字号缩小来自历史 #270 对 #132 末词换行的绕过。当前三引擎都把 `20.75px` 改成 `19.9px`，可见的第二行消失，13.75px 文字也出现像素位移；每个引擎修复前各 5 项失败。已随 [#621](https://github.com/bubkoo/html-to-image/pull/621) 合入 `master`（`9a0be4f`），移除全局取整/缩小，默认保留源计算字号；V2 不增加 `skipFontSizeShrink` 开关。
- 受控字体的 auto/normal/none 字距、8.75/13.75/20.75px、1×/2× 输出及 #132 的原始 flex 结构均有回归。当前三引擎移除字号改写后通过，不改写源 `font-kerning`。原帖没有完整段落 fixture 或可靠环境信息，不能宣称全部字体、旧浏览器和应用组合已复测。

2026-11-11 图片路径复核：

- **#504：发现新的异步错误处理回归。** V2 已等待图片解码并保留 `decode` 方法，但调用 `onImageErrorHandler` 后未等待其返回值，导致异步恢复前冻结快照、回调拒绝被忽略。修复已随 #619 合入并等待回调 Promise；三引擎修复前各 2 项失败、修复后恢复后的绿色像素和原始异常传播通过，源图片不变。原 PR 的整体重构与完整应用 fixture 未移植。
- **#482：不采用无条件吞掉错误的方案。** V2 有资源诊断、占位图和图片错误回调；资源解析器异常、用户回调异常与未处理图片错误仍须拒绝捕获，避免把缺失内容当成成功快照。异步图片回调的遗漏按上项独立修复。
- **#401：当前解码等待路径已有覆盖。** `renderer.test.ts` 验证延迟 `decode()` 不被提前完成、不替换原方法，以及可用图像的 decode 拒绝不悬挂；构建包和真实设备另有 canvas/大图像素。尚未以原项目 fixture 证明全部问题解决。
- **#533 / #502：V2 不再等待动画帧。** `renderer.test.ts` 令 `requestAnimationFrame` 抛错后仍能导出；不新增旧 PR 的等待开关。此断言只证明内部路径不依赖动画帧，不保证浏览器后台标签页不会被系统挂起。

| PR | 剩余问题 |
| --- | --- |
| [#591](https://github.com/bubkoo/html-to-image/pull/591) | V2 有可选的多次栅格化，并在真实 iPhone 16 Pro Safari 验证过首帧透明、重绘成功；它不是 PR 的“两次相同才停止”算法。原帖的全部图像组合及其他 iOS 场景尚未证明。 |
| [#568](https://github.com/bubkoo/html-to-image/pull/568) | 原跨 realm 遍历需求已等价覆盖；另外发现的文档字体及生命周期缺陷已随 #623 合入。最终 `f4ab94e` 真机 21/21、字体定向 42/42、完整本地和远端检查通过，见上方记录；不外推至不可读跨源 iframe 或纯 JS FontFace 字节。 |
| [#451](https://github.com/bubkoo/html-to-image/pull/451) | [PR #617](https://github.com/bubkoo/html-to-image/pull/617) 复现了视频原始比例 960×540、显示区域 240×160 且 `object-fit: contain` 时的拉伸：修复前顶部留白变成视频画面。按视频原始宽高截取帧后，三引擎源码与构建 UMD 均导出正确的顶部留白与中心画面。原 PR 的截图页面、其他 `object-fit` 组合及高分辨率视频的资源成本尚未复测。 |

## 待复现和设计：拆成小问题处理，每个修复补回归

| 优先级 | PR | 下一步 |
| --- | --- | --- |
| 高 | [#409](https://github.com/bubkoo/html-to-image/pull/409), [#408](https://github.com/bubkoo/html-to-image/pull/408) | #409 的 CSS/像素尺寸分离已验证，零值/NaN 修复已随 #618 合入，见上方基线；#408 为部分滚动覆盖，自定义滚动条外观及复杂布局仍需独立复现。 |
| 高 | [#498](https://github.com/bubkoo/html-to-image/pull/498), [#442](https://github.com/bubkoo/html-to-image/pull/442), [#585](https://github.com/bubkoo/html-to-image/pull/585) | 用原 fixture 分离 iOS 资源获取和首次空白等根因；#585 是大范围替代实现，不整体移植。真实 iOS 回归需重新测目标场景。 |
| 中 | [#401](https://github.com/bubkoo/html-to-image/pull/401), [#482](https://github.com/bubkoo/html-to-image/pull/482), [#504](https://github.com/bubkoo/html-to-image/pull/504), [#533](https://github.com/bubkoo/html-to-image/pull/533) | 对照 V2 的图片加载、解码和资源错误路径；先构造能失败的用例，避免重复修复或吞掉用户回调错误。 |
| 中 | [#560](https://github.com/bubkoo/html-to-image/pull/560), [#430](https://github.com/bubkoo/html-to-image/pull/430), [#400](https://github.com/bubkoo/html-to-image/pull/400), [#443](https://github.com/bubkoo/html-to-image/pull/443) | 已有逐项结论与真实 HTTP fixture，见资源策略复核；已随 #622 合入；本地 190/213/105、真机 20/20、PR CI/CodeQL/Codecov 和主分支 CI/CodeQL 通过。 |
| 中 | [#511](https://github.com/bubkoo/html-to-image/pull/511), [#376](https://github.com/bubkoo/html-to-image/pull/376), [#407](https://github.com/bubkoo/html-to-image/pull/407), [#473](https://github.com/bubkoo/html-to-image/pull/473) | #511 的字号缩小修复已随 #621 合入 master，真机 16/16，见字体复核；其余继续评估伪元素注入、附加 CSS 和大页面分片的实际输出语义及资源成本。 |
| 低 | [#398](https://github.com/bubkoo/html-to-image/pull/398) | README 已有新预览示例，桌面三引擎通过；真机 PNG 生成/读取通过，新标签交互等待手动点击，见文档复核。 |

## 维护与无关内容

| PR | 处理 |
| --- | --- |
| [#574](https://github.com/bubkoo/html-to-image/pull/574), [#540](https://github.com/bubkoo/html-to-image/pull/540) | 已核对原改动、当前 lock/安装树和官方公告，两项旧锁文件 bump 均被现行工具链取代；见上方依赖记录，不直接移植旧锁文件。 |
| [#517](https://github.com/bubkoo/html-to-image/pull/517) | Reservation 页面与 DOM 转图片库无关；已说明范围后关闭。 |

以下为 #603 前的历史分组，并非本次 28 项目标的当前完成度。

历史合计：22 个已有对应实现、6 个本轮补齐、3 个部分覆盖、18 个待复现或设计、2 个依赖维护、1 个无关内容，共 52 个。

## 2026-11-11 混合文字滚动修复（#408 / #345 / #594）

此前包含直接文本或行内子元素时直接回退，导出丢失 scrollTop，源视口绿色而截图为红色。候选对正向纵向滚动、horizontal-tb 的块级容器，用副本 ::before 的流偏移表达滚动量；不包裹、不重排真实子节点。已有块级 ::before 保留内容，仅调整顶边距；空伪元素的 1px 高度防止与后续负边距合并。私有规则位于 SVG 外层最先声明的层，其 important 优先级依据 [CSS Cascade 5](https://www.w3.org/TR/css-cascade-5/#layer-order)，避免源 ID 或分层 important 规则覆盖偏移。

14 种共享输入覆盖直接/换行文字、padding/border、首块负边距、结构选择器和分层 important、已有 before/after、sticky、变换包含块中的直接 fixed、嵌套、RTL 纵向、纯行内元素和同源 iframe。三引擎均先截取浏览器实际源页面作为像素对照，再核对捕获像素和源不变；最终输入在旧源码 42/42 失败，源对照无失败，候选 42/42 通过。完整 lint/构建/类型/tarball、234 覆盖率、344 源码（另 1 项既有 GC 跳过）及 123 构建包检查通过。[证据与范围](evidence/mixed-scroll.json)已归档，源码 `42e8012` 真实 iPhone Safari 完整 25/25 通过（新增 14 场景分别经 ESM/UMD 验证），[原始报告](evidence/ios-safari-mixed-scroll-42e8012.json)已归档；[#630](https://github.com/bubkoo/html-to-image/pull/630) 已合入 master（7169372），PR/主分支 CI、CodeQL 与 PR Codecov 全部通过。

横向/斜向混合文字、竖排、已有 inline before、绝对定位组合、其他 fixed 包含块及原生滚动条外观仍有边界；#408/#345 不按全部完成处理。

另对 #451 在 `b9f2dfd` 做了独立真实 iPhone 验证：960×540 视频暂停在 0 秒，240×160 object-fit:contain；默认 1 次与稳定化 3 次输出均保留上下紫色留白和中心视频像素，源不变。[原始记录](evidence/ios-video-aspect-b9f2dfd.json)及[输入](evidence/ios-video-aspect-input.html.txt)已归档。使用明确 video/mp4 MIME 的 Blob；最初静态 HTTP 输入在捕获前即不被设备支持，不能算库的回归。没有验证流媒体、CORS、播放时序、高 DPR 输出或所有适配组合。

## 2026-11-11 SVG 变换阶段与真实字体验收

本候选把 SVG 引用解析从克隆阶段移到资源阶段，并让 iframe 子树服从外层变换。新增/改向引用现在在 onClone/插件之后发现，移除的引用不先发起库请求；主源树节点回调仍在变换前，辅助局部定义的回调在资源导入时运行，README 已说明。基线 30 失败 / 6 通过，候选 36 通过；[阶段证据](evidence/transformed-svg-resources.json)区分共享场景与内部 cloneNode 兼容对照。

#581/#534 的六种入口/设置已补有效字体与像素：未经修改的发布源码 v1.11.13 默认 15 失败 / 3 通过，手动嵌入 18 通过；当前 V2 18 通过，含直接 SVG 根、负对照和实际源截图。没有新增字体运行时改写。[字体证据](evidence/svg-font-glyphs.json)与[重放](evidence/svg-resource-evidence-replay.md)已归档。

#585 的重定向/相对 paint [最终原生矩阵](evidence/svg-redirect-native-matrix.json)使用独立地址与源截图先后对照，纯色 external use 和黄色块验证源图有效。Chrome/真机 Safari 的相对 paint 为白底，Firefox/桌面 WebKit 为绿色；库输出为重定向红、直连绿。源全图像素保持不变，未合入统一最终 URL 的运行时改动，契约现已确定为当前页面保真，该重定向/相对 paint 修复仍未完成。

当前本地构建、类型、tarball、构建包 132 通过；最终全量 coverage/source 为 282/488（另 1 项既有 GC 跳过），字体 MIME 观察修正后再验三引擎源码 18、ESM/UMD 包 3 均通过。真机和远端待验；不关闭旧 PR，不发布 npm。


### 横向 fixed 初版（由下方二维 flex 扩展取代）

#408/#345 剩余边界复现：单行横向 flex 中，给普通包装子元素加 transform 会改变深层 fixed 的定位参照。最终 12 输入 × 三引擎的源截图控制全部有效，旧源码 33 项失败 / 3 项通过。候选用保持外部主轴尺寸的相反侧边距表达位移，仅调整原参照为当前滚动容器的 fixed/absolute inset；没有新增包含块。加原有 fixed 用例定向 126 通过，完整/真机/远端状态见[证据](evidence/horizontal-fixed-scroll.json)。对角、自动侧边距、多行 flex、匿名文本及 sticky 等仍不在此结论内，不作为整个旧 PR 完成。


## 当前验收缺口复核

GitHub 重新核对的 28 个旧 PR 均仍开放，head 与已读版本一致，索引文件均存在。#443 的受控双源 Cookie/公开资源测试已经通过；缺少的是原业务 URL/登录与完整应用 fixture，二者不能混写为“凭据对照未验”。

#632 的 CI/CodeQL/Codecov、#633 的 CI/Codecov 已通过，二者仍待当前真机验收；#633 转向 master 后还需 CodeQL。[具体缺口及验收条件](v2-issue-pr-tracker.md#当前验收缺口复核)集中记录真机、SVG 输出和滚动条范围，原始 head/证据复核见[审计索引](evidence/open-pr-current-audit.json)。


## 二维 flex 定位后代扩展候选

#633 的初版只修横向单行，但同一“普通项目新增 transform 改变 fixed/absolute 包含块”的根因仍存在于斜向、纵向、列布局和换行。现按两个滚动轴分别施加和为零的一对物理边距，保持项目外部尺寸和 flex 行分配，不新增包含块；定位后代仍按原 offsetParent 调整 inset。

最终同一 34 输入 × 三引擎：原父版本 4d1bd59 为 90 失败 / 12 通过，初版 7d66cb4 仍有 57 失败 / 45 通过，原生源控制均有效；候选的 102 项逐一比较完整 40×40 图像的 6400 个 RGBA 通道，全部相同，含原有 fixed 对照定向 192 通过。本地完整 coverage/source/package 为 316/590/135，另 1 项既有 GC skip，lint/构建/类型/tarball 均通过。[证据](evidence/horizontal-fixed-scroll.json)明确区分 b4d8d23 的历史横向 PNG 与本次完整源像素测试。

该候选支持 horizontal-tb 下 flex 的行/列/反向/换行/RTL、center/baseline 对齐及 absolute-only；非 flex、位移轴未解析 auto 边距、匿名文本/contents/生成项目、sticky、竖排、任意捕获根偏移和原生滚动条仍保留边界。新的远端检查和真实 iPhone 结果待验，不能沿用上一版通过数；#632/#633 未合并，不发布 npm。


## 普通块流与定位参照扩展候选

#633 继续处理普通块布局：沿用不会折叠的 before 纵向流偏移，组合横向相反边距，移动实际流盒及受支持 block before/after；定位后代按原 offsetParent 处理，真实子节点不包装、不重排。库插入的伪元素样式节点不作为内容流盒。新增 WeakSet 记录已克隆源元素，源映射清理和 dispose 一并清理，保留文档生命周期约束。

最终 55 输入 × 三引擎，165 个完整 40×40 原生源/导出图在 6400 个 RGBA 通道上零容差相同。恢复 clone-scroll.ts/task.ts 的原始父版本 4d1bd59 为 141 失败 / 24 通过，恢复上一 flex 候选 f3f997e 为 51 失败 / 114 通过；源控制全部有效，只接受完整 165 项、无浏览器未处理错误的运行。含旧 fixed/mixed 对照定向 297 通过，完整 coverage/source/package 为 337/653/135，另 1 项既有 GC skip，lint/构建/类型/tarball 均通过。[当前证据](evidence/positioned-scroll.json)与[重放](evidence/horizontal-fixed-scroll-replay.md)已更新；旧 horizontal JSON 明确标记 f3f997e 历史范围。

全量检查保留未克隆 absolute 包含块的原回退：捕获树外原点尚未重建，不能直接套当前容器偏移。水平匿名文本/inline/contents/float/sticky、未解析 auto 边距、部分伪元素、竖排、其他捕获根坐标和原生滚动条仍未完整覆盖。

[不滚动渐变观察](evidence/gradient-native-precision.json)另外验证：WebKit 源页面及原生计算样式往返为 [0,128,0,255]，库和完全手写 foreignObject 都为 [0,128,1,255]，最大通道差 1；Chrome/Firefox 为零。定位标记改为实色硬边界，仍严格比较全部像素；没有把渐变记为逐字节相同或实现通用校正。该观察探针是独立归档，不进入 CI 回归计数。

本版最新 PR head 的远端检查和真机待验；Mac 尚未识别原 USB iPhone，不沿用旧 26/26。#632/#633 未合并，不关闭旧 PR，不发布 npm。


## 2026-11-11 重连后的准确提交真机验收

#632 的准确 head 4d1bd59 重建后，真实 USB iPhone Safari（iOS 18.7、Safari 26.6.1、DPR 3、非模拟器）完整 28/28 通过；六种 SVG 字体入口的实际源截图、自动/显式红色字形、skipFonts 白色负对照及源不变控制全部通过。[原始报告](evidence/ios-safari-svg-transforms-4d1bd59.json)与[字体源截图](evidence/ios-native-font-4d1bd59.json)已归档。PR CI/CodeQL/Codecov 通过，#632 已合入 master 67b2ec2。

#633 的准确 head 9584645 重建后，真机完整 29/29 通过；另先截 55 种实际源元素，再捕获，每个 40×40 图像的 6400 个 RGBA 通道零容差一致，源 DOM/滚动不变。[原始报告](evidence/ios-safari-positioned-scroll-9584645.json)、[55 种源截图](evidence/ios-native-positioned-9584645.json)与[重放](evidence/ios-native-source-replay.py.txt)已归档。Safari 元素截图可能包含裁剪外的变换后代，因此按 DPR 裁取源视口；整张溢出图缩小造成的早期源控制失败不计入通过数。重放到新主分支后源码/fixture 字节一致，真机记录保留原始 revision；最终主分支目标的远端检查及合入状态另行记录。

#398 自动 USB 页面可生成 96×60 PNG，但退出自动化后，手动 Safari 无法访问 USB 和同一 Wi-Fi 地址。可信点击、新标签和清理仍待网络可达后验收，未用合成点击替代。

原需求复核：#408 关联 [#81](https://github.com/bubkoo/html-to-image/issues/81) 与 [#345](https://github.com/bubkoo/html-to-image/issues/345)。#81 的关闭来自 stale 机器人，不等于修复；当时访问原 sandbox API 为 HTTP403、预览为 HTTP400。随后取得的原页与逐像素回放见[最新记录](evidence/pr81-original-scroll-preview.json)。#345 已明确要求颜色、尺寸、轨道/滑块外观和位置，撤回此前要求用户缩减范围的选择。现有部分布局修复不等于两个 Issue 整体解决。
