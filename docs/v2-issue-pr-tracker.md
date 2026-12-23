# V2 Issue / PR 回应台账

## 2026-12-23 原应用复验请求

#391 与 #542 已在原帖补充 2.3.3 正式包对照，等待 Windows Firefox 的页面、响应和导出参数，以及 Chrome 138 的性能记录。#687 收到 Pixel 6 与 iPhone 11 复测，剩余耗时集中在克隆阶段。#687、#519 和 #294 的对照已补到原帖，分别等待两台真机的配置对照、原 SVG 与导出时机、可用图片和失败请求记录。 #311、#348、#556 的复验结果已补到原帖，等待 Obsidian 挂载后导出、原 Safari 解码后下载，以及 iPhone 两层图片与分享前 PNG 的对照。 #463、#569、#339 的对照已补到原帖，等待原宽高比与 PDFTron 样式、Hydrogen 的 Canvas 读回，以及 CardGradient 样式和失败 PNG。 #414、#565、#378 的 Base64、连接器填充与祖先缩放对照已记录。[回帖与复测记录](open-pr-triage.md#2026-12-23-原应用复验请求)

## 2026-12-23 V2.3.3 发布与正式包验收

2.3.3 已自动发布到 npm `latest`。#391 的原组合背景用例由 478,030 个色通道差异归零，较大合成位图的默认重绘边界已记录。#542 的 Chrome 138 对照中 SVG 体积减少 71%，三引擎和 Chrome 138 的像素与 JPEG 字节保持一致。两个原场景继续等待复现资料。[正式包结果及剩余待办](open-pr-triage.md#2026-12-23-v233-发布与正式包验收)

## 2026-12-23 桌面 Safari 背景与伪元素样式

#391 的桌面 WebKit 背景漏绘用例及合成 JPEG／PNG 对照已复验。#542 的伪元素声明合组已验证局部变量和原生滚动路径。两条原场景继续等待原应用资料。[复验与恢复条件](open-pr-triage.md#2026-12-23-桌面-safari-背景与伪元素样式)

## 2026-12-22 原帖复验请求

#536 已请原作者用 2.3.2 复测原 Windows Firefox／Angular 应用的画面和停顿。#374 已请求完整导出循环和失败时的请求记录。#555 已请求报错 SVG 片段及对应 DOM/CSS。三项保持开放。[回帖与正式包复验](open-pr-triage.md#2026-12-22-原帖复验请求)

## 2026-12-22 V2.3.2 发布与大 DOM 复验

2.3.2 已自动发布并核对正式包。#536 三引擎复验通过，Firefox 回调最长间隔在两种构建中均下降，原 Windows Firefox／Angular 场景保持开放。#374 与 #555 收录新增复验及恢复条件。[正式包复验与待办](open-pr-triage.md#2026-12-22-v232-发布与大-dom-复验)

## 2026-12-22 V2.3.1 发布与多边形复验

2.3.1 自动发布验收通过。#486 已用正式包在三引擎核对多边形边缘、透明输出与资源换色，Google Maps 原场景仍待输入。#536 收录资源步骤时间片修复，#320 收录按实际目标视口排版的已验证用法。[正式包复验与待办](open-pr-triage.md#2026-12-22-v231-发布与多边形复验)

## 2026-12-22 V2.3.0 发布与字体原帖复验

`d6d7fe4` 的远端 CI 第 2 轮通过，自动发布的 2.3.0 已从 npm 官方注册表核对。#439 用正式包在三引擎复验，显式等待和裁切后为 550×130，原始启动调用仍复现，因此保持开放。#486 收录实色多边形边缘修复，#383 与 #481 收录新增复验及恢复条件。[发布及复验记录](open-pr-triage.md#2026-12-22-v230-发布与字体原帖复验)

## 2026-12-22 文字裁切与字体就绪

#378 已完成三引擎五种 DPR 的裁切对照，祖先变换与文字栅格仍待复验。#439 新增等待源文档字体布局的选项，原例已验证字体就绪与显式取整的效果。#524、#571 已请原作者补能复现的最小页面。[复验记录与恢复条件](open-pr-triage.md#2026-12-22-文字裁切与字体就绪)

## 2026-12-22 V2.2.5 原帖继续复验

#432 已用正式 2.2.5 在 Linux x86-64 的 Firefox 117.0 通过，ESM 与 UMD 首次和第二次下载的虚线边框一致，GitHub 已回读为完成关闭。#378、#439、#524、#571 的复验结果与恢复条件已更新。剩余 69 个开放 Issue、4 个 PR 和 6 条专项验收。[本轮原帖复验](open-pr-triage.md#2026-12-22-v225-原帖继续复验)

## 2026-12-22 V2.2.5 发布与验收

三项源码修复随 npm 2.2.5 发布。#481 的页面背景、#432 的 Firefox 117 首次 SVG 背景绘制及 #317 的 WebKit 文字渐变已用正式 ESM／UMD 复验。本轮共推进 9 个 Issue，开放清单仍有 70 个 Issue、4 个 PR 和 6 条专项验收。各项结果和继续验收的条件见开放台账。[发布与验收](open-pr-triage.md#2026-12-22-v225-发布与验收)

## 2026-12-22 首次背景绘制、文字渐变与字体复用

- #432 按原帖重放，Firefox 117 的首次导出恢复 SVG 虚线边框。Linux 正式包验收通过后已关闭，Safari 评论中的用例仍待原页面和浏览器版本。
- #317 修复 WebKit 文字渐变的默认描边复制，Canvas 对照归零。Firefox 仍需能绘制原 CSS 的图像路径，内联 SVG 渐变文字已复验。
- #429 已确认字体请求的单次去重及多次导出复用路径。多次导出可共用一次字体请求，原应用的调用记录待补。

[复验数字与恢复条件](open-pr-triage.md#2026-12-22-首次背景绘制文字渐变与字体复用) · [结构化台账](evidence/open-pr-current-audit.json)

## 2026-12-22 页面背景与进度条

- #481 的 body 背景与前景透明度已拆开绘制。原样式用等价图片验证，Chromium 和 Firefox 与原生截图逐通道一致。WebKit 仍需核对缩放采样，原帖 JPEG 也待取得。
- #470 的原页面插槽和页脚已用 2.2.4 复验。显式 CSS 进度条在三个引擎的页面和导出中一致，Firefox 和 WebKit 的原生进度条仍需可验证的导出路径。

[三引擎对照与自定义进度条用法](open-pr-triage.md#2026-12-22-页面背景与进度条) · [结构化台账](evidence/open-pr-current-audit.json)

## 2026-12-22 V2.2.2 文本导出复验

GitHub 回读仍有 70 个开放 Issue、4 个 PR、6 条专项验收。

- #378 的 Firefox DPR2 原例已区分分数原点和尺寸取整。显式保留原点和裁切尺寸后，三个原例的字形差归零。继续跟踪默认导出的裁切语义。
- #439 的两项变量字体设置在字体就绪后均与原页一致。首次导出仍可能使用备用字体布局。继续跟踪捕获时机，README 已补充等待字体的用法。

测试方法、可用选项及恢复条件见 [V2.2.2 文本导出复验](open-pr-triage.md#2026-12-22-v222-文本导出复验)。

## 2026-12-21 开放条目复验

当前开放 77 个 Issue、4 个 PR，6 条验收项按各自恢复条件跟踪。[2.0.5 验收与问题处置](open-pr-triage.md#2026-12-21-v205-发布与验收) · [待办索引](evidence/open-pr-current-audit.json)

## 2026-12-20 阶段暂停与恢复条件

当前保留 6 条验收项。逐项见[阻塞原因与恢复条件](open-pr-triage.md#2026-12-20-阶段暂停与恢复条件)及[结构化台账](evidence/open-pr-current-audit.json)。

## 2026-12-19 #685 自动缩放诊断

当前仍有 6 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #685 为完整 Canvas 自动缩小新增公开诊断契约：`capture.diagnostics` 与 `onEvent` 同步收到 `canvas-auto-scaled` 警告，记录请求位图尺寸与实际位图尺寸；`skipAutoScale`、CSS 尺寸和既有像素路径保持不变。三引擎源码与正式 ESM／UMD 构建包验证、完整本地检查及[远端 CI 50494576377](https://github.com/bubkoo/html-to-image/actions/runs/50494576377) 通过，不改变大图栅格的浏览器上限。

## 2026-12-17 #473 与 #659 生产修复

当前仍有 6 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #473 的公开区域接口与冻结像素复制已合入 `master`。三引擎源码 18 项、正式 ESM／UMD 构建包 6 项、本地完整覆盖率 3675 项通过；Linux WebKit 的独立 Canvas 读回按当前测试门禁允许最大 5 级单通道差，macOS WebKit、Chromium、Firefox 为 0。任意复杂大图仍受完整栅格和浏览器画布上限约束。
- #659 的 iOS DPR3 分数固定子节点生产折算已闭环。`85e552f` 只在合格 iOS DPR3、同尺寸、带克隆回调的路径记录分数固定节点，并将同一映射表挂到 `fixedHooks.fractional`；纯平移矩阵也不再被默认中心 `transform-origin` 拒绝。真实 iPhone Safari 27.2 DPR3 目标样本的可见视口参考由基线 65,475 个通道差降为新 ESM/UMD 0 差，元素截图相位差单列为 306。本地覆盖率 3,684 项、源码 3,565 项、构建包 1,379 项及类型/lint/包烟测通过；[远端 CI 50247199215](https://github.com/bubkoo/html-to-image/actions/runs/50247199215) 对 `20a0887` 的完整流程通过。[真机回执](evidence/pr659-iphone-fractional-fold-c12b38d-raw.tar.gz)
- #504 的零位置 `background-repeat: no-repeat` 本地径向图片衬底与 `repeat` 等价，`f69eeae` 已放开该合格情形并保留非零偏移/多图层回退；三引擎源码 73 项、桌面 WebKit 正式 ESM／UMD DPR2 包测试 2 项通过。
- #585／#427 的外部 SVG 剩余边界（动态实例、文件样式组合、其他 CSS 变换、非布局网格坐标、iPhone 分数起点）暂未找到可稳定复现且可由公开 DOM/CSSOM 判定的缺陷；下一步需要具体失败 fixture 或 Safari 原生绘制／落格信号。
- #376／#407／#408 的多阴影、活动滑块和视口配对需要浏览器原生部件状态或等价采样信号；公开 CSSOM 无法稳定区分，不能通过猜测性修改或放宽断言推进。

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
- #585／#427 的合格 Mac WebKit DPR2 静态 SVG 补齐布局网格内的分数宽高，24 项原生 ESM／UMD 对照均归零。[回放及回归](evidence/pr585-off-grid-svg-child-size-680051c-raw.tar.gz)
- #504 的 Mac WebKit DPR2 静态 HTTP PNG 在图像起点对齐时支持合格纵向分数裁边。两种源尺寸的旧 ESM／UMD 分别差 764 和 2,401 个通道，新构建均归零。分数起点和横向分数裁边仍需验证。[原生像素和 HTTP 回放](evidence/pr504-fractional-clip-680051c-raw.tar.gz)
- #473 在 Chromium 对齐了八个跨原生分块的渐变接缝。另定位了 Chromium 的画布尺寸分界和 Firefox 长 SVG 的文字阴影异常。一般混合内容的逐通道输出和中间分配上界仍待核验。[分片回放与对照](evidence/pr473-native-gradient-phase-680051c-raw.tar.gz)
- #659 的两个嵌套定位用例仍待真机。Mac 未枚举到 USB iPhone，SafariDriver 未建立会话。

## 2026-12-15 整点视口与 CI 复验

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #585／#427 的 Mac WebKit DPR2 合格整点父视口保留独立子平移。外部图案能力开关、白黑底及两种构建的八组原生对照均归零。[前后对照](evidence/pr585-zero-phase-svg-viewport-7f42173-raw.tar.gz)
- #345 的模拟平台回归显式控制指针，已通过 Linux 覆盖率测试。新增行为对照覆盖作者样式不适用、样式表不可读和私有画布失败时的回退。[指针与 Linux 记录](evidence/pr345-linux-pointer-7f42173-raw.tar.gz) · [回退用例](evidence/pr345-renderer-fallback-coverage-e56ca2a-raw.tar.gz)

## 2026-12-15 分数视口中的 SVG 子平移

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #585／#427 的 Mac WebKit DPR2 分数父视口可表达静态 SVG 子元素的独立平移。图案能力开关、白黑底和两种构建的 16 组原生对照均归零。整点父视口或子尺寸偏离设备网格的负控保持既有栅格。[两版回归与原生对照](evidence/pr585-independent-child-phase-4e33649-raw.tar.gz)

## 2026-12-15 显式滚动滑块与嵌套固定锚点

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #345／#408 的 Mac Chromium 156 DPR1 静态显式最小滑块，从 8、6 和 8 个像素通道差异归零，覆盖前景遮挡和 6.5px 圆角。动画、状态式规则、其他平台及轨道阴影仍有独立边界。[原生与公开导出](evidence/pr345-native-thumb-canvas-a20933c-raw.tar.gz)
- #659 内外固定锚点混排候选已完成三引擎源码和 ESM／UMD 验证。两组桌面原生对照归零，真机验收待完成。[验证回执](evidence/pr659-nested-fixed-anchor-64b1ca3-raw.tar.gz)

## 2026-12-15 图片百分比定位

当前有 7 条验收待办，见[待办索引](evidence/open-pr-current-audit.json)。

- #504 的 Mac WebKit DPR2 静态 PNG 缩小现可处理落在整设备像素网格的百分比定位。官方用例的 ESM／UMD 各从 1,259 个差异通道归零。三组实际原生对照、原资源重取和非对齐负控均已复验。[前后对照与回归](evidence/pr504-aligned-percent-position-64b1ca3-raw.tar.gz)
- #504 的分数裁边负控已确认，百分比与等价像素坐标的原生结果一致。现有私有 SVG 在相邻裁切样例共同的前六行已差 719 个通道，仍需确定实际源裁窗和采样位置。[原始对照](evidence/pr504-fractional-clip-sample-a20933c-raw.tar.gz)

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

- #451 为 Mac Safari 27.2 DPR1 的暂停 URL 视频在原帧内生成整数原像素裁片。左上、居中、右下和算出整数源起点的分数百分比均与原生逐通道一致。正式构建包的旧 ESM／UMD 在右下对照各差 2,175 个通道。新位图使用只读 Canvas 的裁片，公开 SVG 保留完整帧。缩放、分数源起点、父级变换和海报继续沿用原路径。[构建包与像素回执](evidence/pr451-native-integer-crop-c43cdc2-raw.tar.gz)
- #427／#585 的 Safari 27.2 跨文件 use 通过隔离探针核验直接资源、同文件嵌套和缺失片段正负控。只有受测的同源静态引用和有效的否定绘制结论才采用原生回退。真机上旧 UMD 的 39,600 个通道差异归零，资源解析器覆盖有效且原错误原因保留。[原生与资源对照](evidence/pr427-cross-file-paint-fee9924-raw.tar.gz)
- #427／#585 的桌面 WebKit 中，跨文件嵌套在 HTTP 和 Blob 组合下都留空。真实 iPhone 的 HTTPS 最外层实例保留绿色底层，内层资源作为直接引用时显示蓝色。隔离探针的同文件叶和直接资源正控有效，load 事件缺少可区分的就绪语义。[真机与桌面回放](evidence/pr427-cross-file-transport-c43cdc2-raw.tar.gz) · [隔离探针回放](evidence/pr427-nested-ready-c43cdc2-raw.tar.gz)
- #427／#585 的外部 SVG 同文件引用按实际的嵌套 use 上下文测量。回归覆盖同符号的兄弟实例、祖先变量及多跳 currentColor，三桌面引擎旧源码各差 1,400 个通道。真实 iPhone 在可信 HTTPS 页上通过同源 Blob 复验，旧 UMD 的 18,000 个通道差异在新 UMD 与模块图归零。WebKit 跨文件和已记录的动态源实例仍有差异。[三引擎与真机回执](evidence/pr427-nested-contexts-3d58166-raw.tar.gz)
- #345／#408 用公开几何预测出 11 组 Chromium 原生滑块外框。纯色轨道和显式最小长度的圆弧合成归零，阴影轨道仍差 51 个通道。公开输入相同的自动最小长度仍随引擎内部开关变化。[公开几何与原生合成](evidence/pr345-public-thumb-f3363b4-raw.tar.gz)
- #473 的 WebGL2 区域上传保持小图控制像素。Chromium 在 64×64 目标尺寸下仍出现随整张 SVG 变化的渲染内存分配，超过 8,192px 的源高会提前拒绝。WebKit 在历史分片还改变 alpha，Firefox 的同源裁片可通过解预乘合成到参考。[逐通道及分配回放](evidence/pr473-webgl-regions-f3363b4-raw.tar.gz)
- #451 的 Mac WebKit 27.2 对照区分了取帧与最终 Canvas。两个 DPR1 原像素裁片仅改取帧即归零。DPR3 桌面 contain 必须同时使用只读取帧和最终只读 Canvas。仍需验证彩色真机边缘和路径适用条件。[两阶段同帧复验](evidence/pr451-frame-copy-f3363b4-raw.tar.gz)

## 2026-12-15 原生状态复验

- #451 的已选纯音频 URL 在旧源码和构建上因固有尺寸 0×0 而编码出空数据地址。`cb54898` 保留无海报、已加载媒体的 CSS 盒。真机 Safari 27.2、DPR3 上，修复后的两种构建均与 192×132 的原生背景和边框逐通道一致。音频流 `srcObject` 和海报按各自的原生绘制边界处理。[源码与真机回执](evidence/video-audio-and-https-pattern-18a1c80.json) · [原生媒体对照](evidence/pr451-audio-only-native-423da13-raw.tar.gz) · [音频流反例](evidence/pr451-audio-stream-423da13-raw.tar.gz)
- #585／#427 在 iPhone Safari 的可信 HTTPS 页面复现静态宿主图案错用绿色的问题。相同安全上下文里，同源资源和 Blob 的纯色实例有效，两种直接图案都使用真实回退。`fd34d29` 恢复紫色，10,800 个通道差异归零。三桌面引擎的真实 HTTPS 对照及既有资源响应规则均通过。[真机和桌面 HTTPS 回放](evidence/pr585-trusted-https-18a1c80-raw.tar.gz)
- #345 在 Chromium 的五组纯色静态轨道中，给定原生吸附外框的圆弧可以逐通道匹配。带阴影的原组合仍有 45 个通道差异。继续修复需要可靠获取吸附几何，并保留原轨道和滑块合成。[圆角与轨道回执](evidence/pr345-rounded-primitives-423da13-raw.tar.gz)
- #504 在 WebKit 27.2 的同一个 HTTP 候选上验证了三个公开读取接口。Resource Timing 在旧槽变化时记录相同，VideoFrame 的展示尺寸仍取整数，CSSImageValue 无所选密度。当前图片仍需要独立的旧分数密度信号。[公开信号对照](evidence/pr504-density-signals-423da13-raw.tar.gz)
- #473 把 WebKit 的分片差异缩小到上缘是否包含 CSS 渐变盒起点。两次保持 40×20000 布局、40×138 解码及相同分片。包含起点时零差，上缘下移 1px 时差 4,679 个通道。去掉圆角、阴影和透明度仍能复现渐变差异。仍需跨引擎保持绘制坐标，并实测逐位图分配。[精确复跑材料](evidence/pr473-composition-a895ab2-raw.tar.gz)
- #504 在 Mac WebKit 的两个有效 `41w` HTTP 源上，以定向后图像的 1×1 裁片核验原始坐标。裁片和边缘读数均一致，原生对照证明旧密度不同。正常重取同一 PNG 后，两个倍率的公开输出仍不同。23 项回执涵盖透明边、APNG、EXIF 与尺寸变化。[原生密度与资源重取回执](evidence/pr504-http-auto-crops-a895ab2-raw.tar.gz)
- #585／#427 的三桌面引擎在真实 HTTPS 和 HTTP 上验证了宿主图案的正负对照。HTTPS 页均报告安全上下文，同源 HTTPS 与 Blob 的绿色图案均绘出，原页像素稳定。真实 iPhone 的 HTTPS 结果见本节 `fd34d29` 对照。[桌面与 USB 回放夹具](evidence/pr585-https-native-a895ab2-raw.tar.gz)
- Firefox SVG 来源的回收诊断可对应原三次调用、测试 iframe 与子进程 GC／CC 完成时间。Mac 上两种运行各通过四项，观察版取得 12 个完整配对。`a895ab2` 的 Linux 参考探针完整通过源码和覆盖率，SVG 来源的失败未再出现。归因仍需失败同次的目标进程回执。[本机回执](evidence/firefox-svg-owner-collections-a895ab2.json) · [Linux 参考诊断](https://github.com/bubkoo/html-to-image/actions/runs/49491989482) · [诊断流程](../scripts/css-animation-gc-witness/README.md#svg-owner-collection-timing)
- #451 在真实 iPhone 上复验彩色 `contain`、对齐方角和圆角、分数起点方角和圆角。`7d5dc97` 的 ESM／UMD 十项输出均与 `98d24f8` 逐通道相同，原生截图稳定。边缘和帧采样仍与原生存在差异。另一组带海报的同一 HTTP 视频在 `currentSrc` 已选、`readyState=0`、宽高为零时，两次导出都报图片加载失败。原生首帧未到，画面从黄色海报切到背景。两次公开状态和 Canvas 读数相同。[真机像素和异常对照](evidence/pr451-iphone-native-video-7d5dc97.json)
- #585／#427 的 `76d2cfa` 依据浏览器实际能力导出宿主静态矩形上带明确回退值的同源 HTTP `fill`。真实 iPhone 恢复原生紫色，1,200 个通道差异归零。自定义 Blob 输出及 resolver 原始异常原因均保持一致。三桌面引擎真实 HTTP 正负对照零差。外部 `<use>` 的绝对引用仍有 1,200 个通道差异，独立 HTTP 和 Blob 载体仍缺等效的资源身份和源实例绘制状态。[三引擎与物理设备对照](evidence/pr585-direct-pattern-paint-3997a85.json)
- #659 的真机 ESM／UMD 各六项均与 `98d24f8` 输出逐通道相同。八项与对应的原生参考零差。两种 SVG 内写法在两种构建包均保留 `24px / 16px`，每项仍有 31,976 个通道的既有参考差异。树外 fixed 同值回调的独立边界见下文。[真机配对回执](evidence/root659-iphone-insets-3997a85.json)
- #504 复现 `sizes=auto` 与 `object-fit:none` 的 HTTP 选图差异。同 URL 响应换色后，原页面及解码位图保留旧图，导出仍取备用图。只改 APNG 首帧 alpha 会使现有固有尺寸探针失效，同时原生和当前位图不变。同一 renderer 两次默认捕获复验了 HTTP 重取。无需显式策略，原页保持旧图时，导出仍可使用更新的 HTTP 响应。[真实 HTTP 请求与像素回执](evidence/pr504-http-auto-none-formats-98d24f8-raw.tar.gz)
- #473 的 Chromium／WebKit 进程对照中，固定 256×512 分片在三档源高共 36 次逐通道吻合。显式绘制整图 Canvas 的正控随尺寸抬升进程最高水位。进程指标无法归因到单张中间位图，复杂 DOM 接缝仍有独立反例。[两引擎回执与复跑材料](evidence/pr473-process-peaks-4f00455-raw.tar.gz)
- #504 的 `98d24f8` 与 `4f00455` 在真实 iPhone Safari 27.2 上复验了四组 `scale-down` 和四组 `none`。八组选择结果与像素一致，其中宽版 `scale-down` 也与直接 `src` 控制一致。[真机原始回执](evidence/pr504-auto-none-ios-98d24f8.json)
- #585／#427 的修复前真机构建在九格 HTTP 对照中有六项差异。普通相对引用和两种动画夹具的现有状态由紫色导出为红色，绝对引用及宿主直接引用由紫色导出为绿色。两版导出字节一致。HTTP 和 Blob 的同资源正控均加载，iPhone 上两种外部填充均未上色，Mac WebKit 均显示绿色。[真机与桌面能力对照](evidence/pr585-iphone-native-fill-98d24f8.json)
- `98d24f8` 首轮 Linux Firefox 的 SVG 来源回收用例中，无字体的原生来源已回收，库侧来源仍存活。有字体用例的原生对照先失败，库侧断言未执行。同一提交的第二轮源码和 1,183 项构建包通过，CodeQL 和 Codecov 通过。Mac Firefox 的 12 次目标进程 GC 和 CC 均在原断言前完成。Linux 仍需失败同次的完成回执或保留路径。[远端首轮](https://github.com/bubkoo/html-to-image/actions/runs/49480083490/attempts/1) · [远端第二轮](https://github.com/bubkoo/html-to-image/actions/runs/49480083490/attempts/2) · [Mac 目标进程对照](evidence/svg-owner-lifetime-mac-98d24f8.json)
- #504 的 Mac WebKit 固定盒在 `sizes=auto`／`object-fit:none` 下曾导出红色备用图。对静态不透明 PNG 测量实际已解码尺寸后，`dd8eab7` 保留了八组原页选图和倍率。四组实色差异归零，双色与纹理差异集中在浏览器采样。改宽后的同步调用仍可读到旧尺寸，首个绘制帧随后采用新尺寸。固定旧倍率的加宽原生盒与旧画面逐字节一致。[新旧构建和布局时序](evidence/pr504-auto-none-intrinsic-dd8eab7.json)
- #504 的正确位图分别在默认及软件 Canvas、独立 SVG 图片上重放。两个尺寸的纹理仍有内区样本差异，最少相差 4,809 和 5,013 个通道。[采样回执](evidence/pr504-auto-none-sampling-98d24f8.json)
- #473 的 HTML 布局坐标裁切保住原平涂 40×20000 的两片。历史合成输入的 WebKit 后一片恢复了全部 3,874 个非透明像素，颜色和 alpha 仍有差异。已核验解码和输出分片尺寸，浏览器内部中间分配仍待实测。[三引擎分片回执](evidence/pr473-layout-crop-4f00455.json)
- #451 用同一普通 HTTP 视频复验 41 项，原生截图在每项捕获前后均逐字节一致。三引擎在已解码状态下，初始海报与同步播放、暂停可有相同的已记录公开状态和 Canvas 帧，原生分别显示海报和帧。Mac WebKit 在 `HAVE_NOTHING` 与 `HAVE_METADATA` 也有画面不同的配对。按用户确认的页面保真规则，候选 `603ece1` 保留为诊断，继续修复需要可读取的海报显示状态。[成对数据和复跑材料](evidence/pr451-url-poster-history-603ece1.json)
- #659 在三个引擎都确认，提前归位把回调读到的 `90px / 70px` 改为 `66px / 54px`。延后归位可让纯颜色回调逐像素吻合，但显式写回原坐标的对照仍差 2,346 个通道。原生 setter 可绕过实例级拦截，同值也没有产生 mutation 记录。[原生对照](evidence/root659-fixed-hook-native-setter-4f00455.json)
- #534 评论关联的 #558 在 `4f00455` 按原报告的两条相对 `@import` 路径重放。三引擎的 ESM／UMD 正确请求两份 CSS 和相对路径下的替代字库，生成 112×48 JPEG，共 6 项。#534 的原字体和应用仍待取得。[#534 评论](https://github.com/bubkoo/html-to-image/issues/534#issuecomment-3273147572) · [#558 原路径](https://github.com/bubkoo/html-to-image/issues/558)

## 2026-12-14 主线与旧 Issue

#672、#675、#678、#680 的修复随 `eb0caa7` 进入主线。四个验收构建在真实 iPhone 上共通过 33 项。#585/#427 的外部 SVG 在先前的真机成对重放中仍有九项紫色回退差异。#581 的条件 CSS 修复已合入，原 Georgia 夹具已完成桌面复验。直接加载与 `@import` 的替代网页字体共 24 项构建包输出与原生一致。#534 的原字库和完整应用仍待取得。[字形对照](evidence/pr581-original-fixture-ce4abb9.json) · [PR 台账](open-pr-triage.md#2026-12-14-主线结果与待验收项) · [真机和合流记录](evidence/iphone-usb-master-20261214.json)

`088b0a8` 的四项离线用例已完成桌面预验。真实 iPhone Safari 仍待配对后复验。[配对回执](evidence/iphone-088b0a8-pairing-check.json)

[#502](https://github.com/bubkoo/html-to-image/issues/502) 已在 Chrome 158 的原生后台标签页复现。1.11.13 在标签页恢复可见后才出图，当前构建的 ESM 和 UMD 在隐藏时均生成正确的 PNG。[原生后台回执](evidence/pr533-native-tabs-89d.json)

## 2026-12-14 原用例和桌面渲染复验

- #504 的 Mac WebKit DPR2 图片叠层现在按不透明覆盖范围读回像素。实色根底上的裁切衬层有 20 组整图归零，有额外绘制时的矩形裁切或短衬层有 12 组覆盖区域归零。分数组在双方都落入可判定的设备像素相位，且子图位置与物体偏移对齐时，只修正完整的内部像素。三引擎源码定向 57 项及构建包 12 项通过。[新旧构建原生对照](evidence/pr504-backdrop-clips-fractional-02efbdd.json)
- #451 的原 SVG 使用同一暂停帧，经默认 Canvas 编码后保持帧内容。圆角对照的 CSS 尺寸 SVG 放大路径在 9,940 个原生不透明像素内差 25,336 个 RGB 通道。按视频局部整数边界重放可还原内区，整图的 424 个边缘通道仍需匹配原生裁切。[同帧采样与边缘回执](evidence/pr451-video-sampling-a85766a.json)
- #345 的同一冻结 SVG 作为活文档绘制时与原生零差，作为图片时圆角滑块和圆角阴影轨道分别差 54／6 个通道，方角零差。ImageBitmap 和 VideoFrame 路径在解码或读回时被浏览器拒绝。[绘制阶段与读取对照](evidence/pr345-rounded-image-api-a85766a.json)
- #504 的 Mac WebKit DPR2 局部读回覆盖同尺寸不透明衬层上的 0.5、0.65 和 0.99 整层透明度。9 组均与原生逐像素一致。短衬层、无衬层、半透明衬层和作者改写的对照保留了先前的输出。[透明度回执](evidence/pr504-picture-layer-opacity-1cb5937.json)
- #659 树外 fixed 子节点的颜色回调在三引擎各差 19,929 个通道。显式写回同值的 CSSOM 与 DOM 变更记录相同，保留显式坐标和归位的原生输出确实不同。继续推进需要可观察的作者写入信号。[树外 fixed 对照](evidence/root659-fixed-node-hook-7ad1a35.json)
- #504 的 `<picture>` 在选中 URL 唯一时，可按已选描述符保留原生固有尺寸。覆盖有多个候选的 source 与回退 IMG。源码定向 207 项和三引擎 ESM／UMD 18 个测试套件通过，iPhone 四种列表均与原生逐像素一致。[选图回执](evidence/pr504-picture-candidate-lists-e6acb91.json)
- #659 将已校验的 inset 别名分析用于平坦纯逻辑规则的克隆回调。三引擎的 12 项源码与 24 项构建包定向复验通过。真实 iPhone 的 3 项旧像素差异归零。回调改书写方向与命名层的两个回退对照保留原输出。[回调新旧对照](evidence/root659-logical-clone-hooks-66b65d4.json)
- #659 的混合 inset 在真实 iPhone Safari 27.2 完成六项对照。四项与对应原生参考逐像素一致。标准及 WebKit 前缀竖排规则只在导出 SVG 中匹配，序列化定位值与修复前相同，两张导出图也分别与旧构建逐字节一致。[真机回执](evidence/root659-iphone-writing-flow-752fb48.json)
- #345／#408 的视口 CSSOM 和实测槽宽可能完全一致，Chromium 仍可选择不同滚动条画法。声明宽度唯一匹配的对照也有 5,400 个原生通道差异。隔离同源布局探针可区分六组并逐像素还原，源状态保持一致。[视口与宽度碰撞回执](evidence/pr345-chromium-viewport-752fb48.json)

- #504 同一静态 PNG 同时作为 `src` 和 `srcset` 的候选时，导出以原页已解码的自然宽高确认实际倍率。40×48 样例保留 2x 后与三引擎 DPR2 和 iPhone DPR3 的原生截图逐像素吻合。奇数尺寸与 EXIF 转向的边缘差异也与同倍率的普通路径逐通道一致。[密度与取整对照](evidence/pr504-shared-url-density-783643f.json)
- #504 的自动尺寸 HTTP 选图通过 Mac WebKit 和真实 iPhone Safari 27.2 复验。稳定同源和获授权跨域均保留已选图。小图、404、未授权和撤回授权均保留原 `src`。桌面还验证了解析器异常和取消保留原原因。[桌面回执](evidence/pr504-http-scale-down-dc7ce19.json) · [真机回执](evidence/pr504-shared-url-density-783643f.json)
- #585／#427 已取得三组外部图案的真机 HTTP 对照。单事件、多事件和定时依赖的原生画面与导出保持相同紫色。已激活的 iPhone 外部绘制实例仍需独立原生参考。[真机 SVG 回执](evidence/pr585-iphone-http-156c0f8.json)
- #473 已知独立行边界时，可用现有 API 在序列化前裁区。原宽高示例的两片和 900 行样例的两处裁区都经三引擎验证。依赖全页几何的渐变无法等价裁切，通用分片仍需峰值分配上界。[原用例与分配回执](evidence/pr473-known-regions-dc7ce19.json)
- #504 的 `object-fit:none`／`scale-down` 普通 `img` 在候选 URL 和密度可唯一判定时，保留原页已选图及其固有尺寸。三引擎复验显式倍率、隐式 1x 和固定像素 `sizes` 的 HTTP 选图，真机复验离线倍率及作者和相同 URL 的回退。#350 的原 Next.js／Firebase 应用和 #480 的原图片响应仍缺可重放输入。[选图证据](evidence/srcset-and-retained-root-a535519.json) · [#350](https://github.com/bubkoo/html-to-image/issues/350) · [#480](https://github.com/bubkoo/html-to-image/issues/480)
- #659 复用已验证的物理边映射，在混合声明的克隆回调前清掉旧 inset。纯颜色变更、显式同值写回、逻辑边改为 9px 均与原生预期一致。真实 iPhone 的测量采用原始设备像素，比较偏移按 DPR3 换算。[回调与真机证据](evidence/srcset-and-retained-root-a535519.json)

`8fbaf0e` 的主线 CI、CodeQL 和 Codecov 均通过，补丁覆盖率为 90.19%。同一 UMD 在真实 iPhone Safari 27.2 完成内阴影和七组 inset 原生像素对照。[主线 CI](https://github.com/bubkoo/html-to-image/actions/runs/49217907503) · [真机回执](evidence/iphone-master-8fbaf0e.json)

- #451 流视频测试的 7,493 个颜色通道差异来自原生画面启动阶段。连续原生截图稳定后，两种构建包均与同一帧逐像素对齐。#427／#585 的测试也按实际时间等待 HTTP 原生资源就绪，保留逐像素断言和缺失资源的失败。[视频帧回执](evidence/pr451-stream-native-reference-3dddddc.json) · [HTTP 就绪对照](evidence/pr427-http-native-readiness-6bb05c9.json)
- #585 的外部 SVG 样式探针按实际时间等待 Blob 几何完成。延后加载的 UTF‑16 对照在 Chromium UMD 由 800 个通道差异归零，原生前后逐通道一致。Firefox 与 WebKit 的图像零差保持一致，三引擎均消除提前回退诊断。[源码、原生画面与构建回执](evidence/pr585-svg-style-probe-readiness-a58e3ef.json)
- #504 的固定 `sizes=auto`／`scale-down` 盒以原页已解码图片确认固有高度超过盒高。Mac WebKit 实色图与原生截图逐像素一致。Mac WebKit 和真机 iPhone Safari 27.2 的 41×73 纹理图均与直接 `src` 导出一致，小图和克隆回调沿用已有路径。iPhone 普通图片的 3,443 个通道栅格差异、`object-fit:none` 和 HTTP 候选仍在跟踪。[桌面回执](evidence/pr504-auto-slot-fe57365.json) · [iPhone 回执](evidence/pr504-auto-slot-iphone-8fbaf0e.json)
- #451 用同一未预裁的暂停帧作无 `src` 视频的 `poster`。Mac WebKit 的五组实时页面截图与原生视频逐像素一致，内联 SVG 中的海报也保留同帧。放进导出所用的 SVG image 后，确认加载并解码的画布首读和 457ms 后重读都与空视频一致。同 PNG 的 `img` 正常绘制，仍缺能导出原生媒体边缘的栅格路径。[海报与图像读回对照](evidence/pr451-poster-939be63.json)

`fe57365` 的远端 CI、CodeQL 和 Codecov 均通过。三引擎执行 3,344 项覆盖率测试、3,226 项源码测试和 1,056 项构建包测试，补丁覆盖率 88.63%。[主线 CI](https://github.com/bubkoo/html-to-image/actions/runs/49213305228) · [CodeQL](https://github.com/bubkoo/html-to-image/actions/runs/49213305086) · [Codecov](https://app.codecov.io/gh/bubkoo/html-to-image/commit/fe5736514152cd9decf23edd6868f74ee19dfd97)

- #427／#585 的独立同源 HTTP 图案在 Mac WebKit 27.2 支持仅等待指针事件的多个填充声明和事件列表。五次可信点击、悬停和离开对照各从 1,200 个差异通道归零。独立 SVG 文档能变色，宿主原生像素与按时间触发的蓝色对照保持一致。[事件列表回执](evidence/pr427-webkit-isolated-event-list-fe57365.json)
- #659 对别名可唯一判定的混合物理／逻辑 inset 按实际 CSSOM 顺序归零旧偏移，保留同值显式设置。三引擎的 18 项构建包像素失败通过。扩展原生对照中 21 组归零，21 组歧义、回调或改轴等回退与基线逐字节一致。[混合声明回执](evidence/root659-mixed-insets-939be63.json)
- #659 的同值混合声明在所有可能映射产生相同物理归零动作时也能消除偏移。三引擎 411 项源码与 258 项构建包测试通过，优先级有分歧的对照仍保留原结果。两个别名对照均已补验 iPhone。[同值映射回执](evidence/root659-mixed-invariant-4169f04.json)
- #659 的保留书写方向声明与原页计算值相同时，导出也能去掉固定盒旧偏移。三引擎通过 420 项源码和 276 项构建包测试，覆盖导出 SVG 中新匹配的选择器、WebKit 前缀和作者设定竖排。已补验 iPhone，并与修复前作同机对照。[书写方向与前缀回执](evidence/root659-retained-flow-79248ca.json)
- #451 的 Mac WebKit 对齐方角以同一暂停帧复验零差。13.25px 圆角时 Canvas 和 VideoFrame 单次绘制各差 424 通道。分数起点方角去掉重复顶夹后，单次绘制仍差 1,600 通道。五次诊断绘制在这组归零，仍缺原生媒体合成次数或等效路径的可验证判据。[同帧边缘回执](evidence/pr451-native-edges-939be63.json)
- #473 的原 900 节点纯色带在 WebKit 用源组裁剪的 `<feImage>` 输出两个 1024×500 裁区均零差。三块新增 VM 映射各为 2,048,000 字节。40×20000 接缝的文字、阴影、透明图仍有反例，同尺寸纯色带也会错位。Chromium 的 HTML 片段和 Firefox 的 SVG 对照均缺可读源像素。[裁区和实际分配回执](evidence/pr473-inline-feimage-d3a5a03.json)

主线 `d3a5a03` 的 Chromium、Firefox 和 WebKit 通过 3,336 项覆盖率测试、3,216 项源码测试和 1,039 项构建包测试。CodeQL 通过，Codecov 补丁覆盖率为 87.20%，项目覆盖率为 83.98%。[主线 CI](https://github.com/bubkoo/html-to-image/actions/runs/49210002087) · [CodeQL](https://github.com/bubkoo/html-to-image/actions/runs/49210002101) · [Codecov](https://app.codecov.io/gh/bubkoo/html-to-image/commit/d3a5a03c7ffe220d9d20f8b03bc2269287d2e59c)

- #659 在无克隆回调的平坦纯逻辑 inset 规则中，用同名逻辑属性归零旧偏移。横排与 `vertical-rl` 的 `upright` 在三引擎按各自原生坐标出图。18 项 ESM／UMD 对照中，基线 12 项像素失败全部通过。混合物理和逻辑声明继续走已核验的回退。[逻辑属性前后对照](evidence/root659-logical-insets-d3a5a03.json)
- #504 将背景完全透明的图片层纳入既有实色衬层判据。Mac WebKit DPR2 的 147 个通道差异归零，公开 SVG 和局部读回区域外的像素逐字节一致。衬层缺一列和整层 `opacity` 的对照保持基线输出。[透明叠层回执](evidence/pr504-transparent-top-d3a5a03.json)

- #659 的本地命名层在没有克隆回调时可以识别仍胜出的旧物理 inset，按真实层序归零。三引擎的 18 项 ESM／UMD 基线像素失败全部通过。外部或被过滤的层序、匿名层和回调读值保持原输出。[级联层和回调对照](evidence/root659-local-layers-0305c16.json)
- #504 的 Mac WebKit DPR2 对齐半透明叠层有紧邻、同矩形的不透明实色衬层时，原生图和局部读回逐像素一致。衬层不完整和其他混合背景仍有独立差异。[局部读回对照](evidence/pr504-picture-matte-0305c16.json)

`0305c16` 的三引擎源码、构建包、CodeQL 和 Codecov 均通过。新增回归逐像素对照 Windows-1252 页面的 SVG 引用及 #659 根定位的 CSSOM、媒体查询回退。#504 的图片叠层入口覆盖整数对齐、分数偏移、祖先变换和普通元素叠放。iPhone 仍待复验。[主线 CI](https://github.com/bubkoo/html-to-image/actions/runs/49206891245) · [补测记录](open-pr-triage.md#2026-12-14-原用例和桌面渲染复验)

`6fbedd8` 的主线 CI 和 CodeQL 通过。源码回归补测 #451 的流视频帧复用和资源关闭，以及 #504 的无效候选回退。Mac WebKit 的像素保真由原生画面和构建包的成对回放验证。[主线 CI 和覆盖率记录](open-pr-triage.md#2026-12-14-原用例和桌面渲染复验)

- #408 的 Mac WebKit 混向视口按根方向与实际占用恢复为 240×120。纯横轴四组反向 Flex／Grid 的 44,415／48,210 通道差归零，混向双轴另外十二组的 14,070–34,812 通道差归零。覆盖正文 auto 传播、不对称边距及正负滚动极限，作者设定和同方向控制均按原样输出。系统活动滑块仍需原生对照。[混向横轴](evidence/pr408-webkit-mixed-horizontal-9a79c14.json) · [混向双轴](evidence/pr408-webkit-mixed-both-axes-939cc84.json)
- #504 的宽度描述符在明确固定 `sizes` 等于原页所选 `w`、同 URL 密度无歧义时保留选中图。三引擎的十二项源码基线失败通过，涵盖只使用 `srcset` 与坏字节。桌面 WebKit DPR3 的导出与直接 `src` 像素相同，二者与原生均差同样 12 个通道。非单位密度仍有独立差异，iPhone 验收待进行。[固定 sizes 回执](evidence/pr504-fixed-sizes-9a79c14.json)
- #504 的固定盒 `picture` 保留唯一选中来源的密度描述符。1.5x、2x 和 3x 已完成桌面对照。WebKit 半透明图层还差 241 个通道，整图读回会改变图片之外的普通内容。[密度与读回对照](evidence/pr504-picture-density-9d12381.json)
- #504 的独立全可见 `picture` 在 Mac WebKit DPR2／3 使用与设备像素对齐的原始 PNG。六个底色和不透明度对照复用字节相同的公开 SVG，与原生逐通道一致。混合内容、分数定位和当前 iPhone 仍待验。[独立图片原生对照](evidence/pr504-isolated-picture-readback-d4c796.json)
- #504 对带 `contain: paint` 的不透明最高层在 Mac WebKit DPR2 做局部读回。交叠图片层内 241 个通道差异归零，公开 SVG 与区域外像素同基线逐字节一致。滤镜在上层、半透明或分数位置仍有差异，真机待验。[叠层原生对照](evidence/pr504-stacking-context-7a45939.json)
- #451 的 Mac WebKit DPR2 方角流视频使用同一帧生成公开 SVG 和内部位图。播放、暂停、根与视频偏移相消及捕获后流推进四组对照中，原先的 14,932–18,237 个通道差异均归零。同一原生帧的四轮源码回放逐字节一致。每组均确认两次绘制共用同一个帧对象，并在捕获后关闭。物理像素未对齐的边缘和分数圆角仍待验。[流视频回执](evidence/pr451-webkit-live-frame-9a79c14.json)
- #451 的 Mac WebKit DPR2 对齐方角视频补齐 `object-fit:none`、`scale-down` 及超出 0–100% 的定位。文件帧与流帧共五项原生差异归零。圆角和未对齐边缘保留独立验收。[画幅和定位对照](evidence/pr451-webkit-intrinsic-fit-9d12381.json)
- Firefox SVG 文档回收在 `9a79c14` 的原版、内容进程观测及等待回执对照均通过 4 项。两轮观测／等待有 24 次目标子进程完成回执，未重现旧失败。旧版本在三次直接内容进程收集后仍有两项失败，待取得失败当次的完成回执与对象引用链。[回收对照](evidence/firefox-svg-owner-ack-9a79c14.json)
- #659 的普通绝对和相对定位根归到源边框原点，保留自动尺寸和回调设置的定位。最终 SVG 的结构和缺省 inset 共同证明绝对定位根的零原点，恢复了六项 WebKit 阴影与滚动对照。[根定位修复对照](evidence/root659-positioned-root-origin-1acae28.json) · [覆盖判据源码对照](../test/browser-unit/opaque-snapshot.test.ts)
- #659 为整数坐标的直接 `fixed` 后代恢复原视口或树外包含块位置。18 项源码和 36 项构建包基线失败通过。分数像素绘制、作者重新定锚、内部与嵌套锚点以及保留样式表的级联仍需验证。[固定定位配对回执](evidence/root659-external-fixed-a537c01.json)
- #659 的保留样式表可对仍胜出的旧物理 inset 归零，保留作者胜出声明原有的权重与同值回调写入。15 项原生差异归零，24 个边界对照与基线像素一致。逻辑 inset、整份 `cssText` 替换及未知外部级联仍待验。[保留样式表配对回执](evidence/root659-retained-physical-7a45939.json)
- #345 在原生滑块矩形已知时，Chromium 的九组纯色圆角 Canvas 绘制与实时页面逐像素一致。带阴影轨道和活动状态仍需要原生绘制信号。[几何和交互对照](evidence/pr345-chromium-native-state-9d12381.json)
- #345／#408 的 Chromium 滑块悬停几何有 14px／33px 两种结果，读取的 DOM 和计算样式一致。默认最小长度也随浏览器内部设置在 20px／15px 间变化。贴图通过部分纯色对照，但会引入 RTL、渐变、纹理与阴影的差异。[原生几何与切片对照](evidence/pr345-chromium-thumb-geometry-a537c01.json)

- #408／#345 的 Mac WebKit 留槽在无横向滚动范围时按根元素方向恢复原生几何。16 组单侧和双侧原生对照逐通道一致，覆盖根与正文方向相反及正文溢出传播。活动滑块的外观仍有独立验收。[滚动视口回执](evidence/pr408-webkit-double-vertical-viewport-d5fc4a0.json)
- #408 的 Mac WebKit 同向文档在单侧 `stable` 且仅横向滚动时恢复 240×120。六组原生内容逐通道一致，并保留根与正文溢出传播及原有作者几何。[横轴回执](evidence/pr408-webkit-horizontal-only-viewport-272b310.json)
- #408 的 Mac WebKit `stable both-edges` 在仅横轴滚动且两侧实际无留槽时，也按普通视口恢复 240×120。六组同向原生对照可见内容逐通道一致。原来真正占双侧留槽的用例和作者尺寸覆盖均通过对照。原生滑块外观仍待验。[双侧设定的横轴回执](evidence/pr408-webkit-double-horizontal-c2e0806.json)
- [#500](https://github.com/bubkoo/html-to-image/issues/500) 的原 Recharts 图表在 V2 保留 CSS 变量计算色。原样例的 14 个变量换成等价字面色时，原生和 V2 分别保持逐通道一致。透明截图剩余的 16 个刻度通道可直接由 `foreignObject` 复现，另 224 个通道出现于 Canvas 读回。[绘制阶段对照](evidence/pr575-raster-120f602.json)
- #345 的 Chromium 圆角在独立 SVG 文档中逐通道一致，作为 SVG 图像时已差 54 个 RGB 通道。画布后端和分层合成对照保留了差异，需要与实时滚动条等价的图像绘制路径。[Chromium 对照](evidence/pr345-chromium-rounded-d5fc4a0.json)
- #473 的裁区大小 SVG 图案在 Chromium 纯色带上把图案缓存限制在裁区附近。64 物理像素对齐恢复 Chromium 两种偏移起点的渐变对照，WebKit 仍有差异。在历史 40×20000 的 16,384px 切缝，Chromium 和 WebKit 的带阴影裁区图案仍有像素差，通用分片仍缺三引擎的精确、有界路径。[分配与像素](evidence/pr473-nested-pattern-d5fc4a0.json) · [跨缝对照](evidence/pr473-physical-tiles-272b310.json)
- #504 单图采样在 Mac WebKit DPR1／2 已有零差对照。放回完整 SVG 树后，DPR2 双图叠放仍差 7,855 通道，Firefox 多色纹理仍有偏差。固有尺寸路径需要同时保留原采样、合成和回调选图。[密度与合成回执](evidence/pr504-sampling-d5fc4a0.json)
- #504 的固定盒 `picture` 已覆盖 `none`／`scale-down` 下原生选中的单一 1x 图，包括直接以 `img` 为捕获根、仅 `srcset` 和加载完成的懒加载图。三引擎与构建包恢复原图，回调选图和资源错误控制通过。真机待验。[原生选图与回归](evidence/pr504-unit-art-direction-120f602.json)

- #504 的 12 组嵌入密度复验表明，保留普通 `src` 会使 Firefox 与 WebKit 选择隐含 1x。只保留已选的 `srcset` 时，Chromium 四组和 Firefox DPR2 两组逐像素一致。WebKit DPR2 的 1.5x 在物理网格对齐后仍差 3 个通道，尚缺通用的原采样路径。[嵌入密度对照](evidence/pr504-embedded-descriptor-eae49c4.json)

- #427／#585 的静态外部 SVG 继承路径在 `bdd3533` 修复。异基址 iframe 的子元素沿用父元素已解析的相对 `fill`／`stroke`。12 项源码失败和 24 对构建包的原生像素差异归零，真机待复验。原 SVG 实例的回退绘制与动态 SMIL 继续跟踪。[HTTP 回执](evidence/pr427-inherited-paint-bd74405.json)
- #427／#425 的 SVG 片段含字面 `%` 时，过去整条引用因 URL 解码异常而跳过。现保留字面 `%`，有效转义只解码一次。桌面三引擎共修复 14 项原生像素差异，201 项定向源码及 6 项同时覆盖 ESM 与 UMD 的构建包测试通过。[字面百分号对照](evidence/pr427-literal-percent-fragment-a537c01.json)
- #427／#425 的非 ASCII 及无效 UTF-8 片段现按浏览器的短引用或完整 URL 语义查找定义，也保留 Firefox 导出引用里的字面 Unicode。UTF-8／Windows-1252 的 168 个原生色块对照逐像素一致，包含文件外 `<use>`、捕获范围外定义和嵌套绘制。iPhone 待验。[解码与像素回执](evidence/pr427-byte-fragments-7a45939.json)
- #427 的 Firefox 源实例在同一页中按创建历史分别保持绿、红。同 URL 的 `object` 和同源 iframe 有各自的 SVG 文档、时钟和计算填充。导出要追随源实例，仍缺现存 `<use>` 的实时图案信号。[同页实例接口对照](evidence/pr427-firefox-instance-api-7a45939.json)
- #674 的桌面 WebKit 原始点击用例也完成修复。原 `dependency-paint.click` 未启动动画，在可信点击和独立资产显式启动的对照中，源 HTTP 实例均保持原生绿色，导出由差 800 通道归零。有效的单点击在独立同源 HTTP 图案中也完成桌面 WebKit 对照，四组差异各由 800 通道归零。真实点击本地 `<use>` 能改变本地图案，外部实例有自己的绘制作用域。Firefox 两版 ESM 在同一原生绿色帧各相差 800 通道。恢复同一 `href` 后原生实例变红，公开计算样式和命中结果相同。多事件、同文件图案和 iPhone 原实例仍需复验。[Firefox 实例历史](evidence/pr427-firefox-instance-history-eae49c4.json)[点击解析对照](evidence/pr674-webkit-click-timing-088b0a8.json) · [原生点击与 Firefox 配对](evidence/pr427-webkit-isolated-click-ce4abb9.json)
- [#81](https://github.com/bubkoo/html-to-image/issues/81) 的原预览已取证。原页面在滚动 90px 时导出的第一行仍与顶部相同。冻结页在 Chromium 可信点击时的原生 PNG 与旧归档逐字节相同。主线 ESM／UMD 的纵向文本在 Chromium 零差，Firefox 和 WebKit 分别有 15、6 个通道差 1。Chromium 整图另有 72 个滚动条通道和 6,420 个按钮悬停通道的差异。两个相同外部 DOM 和 480 项计算样式的按钮，在仅一方受封闭 Shadow DOM 内作者样式影响时已有 1,500 个原生通道差异。原页只可纵向滚动。[回放与原生对照](evidence/pr81-original-scroll-preview.json)
- [#473](https://github.com/bubkoo/html-to-image/pull/473) 的 `CanvasPattern` 在 Chromium 和 Firefox 的 32 个跨缝裁区零差。原 1024×18000 案例只输出 1024×500 时，Chromium 仍分配 **73,728,000 字节**的整图像素对象。WebKit 的 16 个裁区读回触发 `SecurityError`。项目默认的三个浏览器均未暴露 HTML-in-Canvas 的 `drawElementImage` 或 `layoutSubtree`。通用分片仍需三引擎的精确、有界路径。[区域像素与分配](evidence/pr473-platform-regions-bd74405.json)
- [#504](https://github.com/bubkoo/html-to-image/pull/504) 的固定 `contain`／`cover` 盒有 36 组选图对照。Mac WebKit 的静态 `contain` 图片完整可见时，DPR2／3 页面滚动后的 8 组分数起点对照均与原生裁区一致。固定盒选图仍待 iPhone 验证。[选图和 HTTP](evidence/pr504-responsive-selection/fixed-box-contain-cover-ffd4bc8.json) · [缓存](evidence/pr504-responsive-selection/webkit-bitmap-cache.json) · [根滚动](evidence/pr504-responsive-selection/webkit-scrolled-phase-088b0a8.json)
- [#451](https://github.com/bubkoo/html-to-image/pull/451) 的 Mac WebKit DPR2 已覆盖根和视频偏移相消的方角暂停帧。两组 `cover`／`contain` 在源码、ESM 和 UMD 中共 6 项与原生逐像素一致。未对齐的绝对边缘仍差 488／130 个合成 RGB 通道。颜色量化完整区间内，第二个分数位置也有 15 个像素无法用同一覆盖率解释。分数圆角和当前 iPhone 构建仍有独立验收。[分数偏移回执](evidence/pr451-webkit-fractional-root-088b0a8.json) · [边缘合成对照](evidence/pr451-webkit-edge-compositing-ce4abb9.json) · [Firefox 回执](evidence/pr451-firefox-paused-frame.json)
- Mac 桌面 WebKit 27.2 的透明根半像素修复限定 DPR2。无圆角的两组渐变从 **241,325**、**324,520** 通道差异归零，组合构建的圆角渐变在桌面 DPR1／2 四组也归零。模拟 DPR3 的残差与主线基线一致。普通实色圆角的 628／1,267 个通道差异也已在 Mac WebKit 的 DPR1／2 读回路径归零。半透明与多个实色盒通过，滤镜、混合、图片及其他未匹配的场景沿用现有路径。[私有栅格与整图原生对照](evidence/native-raster-followup-5e81000.json)
- #345／#408 的 240×120 原生滚动条复验保留原样式与滚动位置。Chromium 圆角仍差 **54** 通道，两种视口偏好仍各差 **5,400** 通道。临时活 iframe 即使藏在新增的闭合 Shadow DOM 里，也能经作者选择器使源滚动从 **91px** 归零。下一步需要保持源状态的实际视口样式信号。[逐项回执](evidence/native-rendering-followup-f504f7e.json)
- #345／#408 的 Mac WebKit 双侧经典滚动条按实际视口导出 240×120。LTR 内容在 DPR1／2 通过原生对照，根与正文方向一致的 RTL 四组内容差异也归零。双轴均占用的单侧留槽十组可见内容与原生一致。仅纵向滚动条占用时，LTR／RTL 六组也恢复 240×120 并通过原生对照。原生窗口边缘及活动滑块仍待等价处理。[LTR 内容与窗口对照](evidence/pr408-webkit-gutter-088b0a8.json) · [RTL 原生像素对照](evidence/pr408-webkit-rtl-gutter-8d6eb19.json) · [单侧留槽回执](evidence/pr408-webkit-single-gutter-ce4abb9.json) · [仅纵轴回执](evidence/pr408-webkit-vertical-gutter-eae49c4.json)
- macOS WebKit 27.2 的默认 Canvas 解码会改变普通线性渐变颜色。读回模式使 24 组对照中的 18 组色差归零，6 组纯色保持零差。首轮主线 CI 在 Linux WebKit 复现根节点 **3,120**、嵌套节点 **2,200** 通道差异，源码和 ESM／UMD 一致。两个桌面环境共用读回路径，回归仍要求零差。[修复与像素结果](evidence/native-rendering-followup-f504f7e.json)
- #571／#577 的两组原渐变已在 Safari 26.5.2 的 DPR2 普通页面回放，导出保留重复图案。Firefox 146.0.1 的 DPR1 复现原 CSS 时，两份导出 PNG 均与原生截图逐字节一致。Safari 26.5.2 的 DPR1 待验，原 Vite／Linaria 应用缺源码和构建配置。[旧版 Safari 回执](evidence/pr577-safari-2652-40deabb.json) · [Firefox 146 回执](evidence/pr577-firefox-146-2283c5f.json)
- [#409](https://github.com/bubkoo/html-to-image/pull/409) 的固定尺寸需求已有等价调用。使用 Stackticon 合入时的 BlockLoading、StackGroup、转换函数和实际 CommonJS 补丁，三个引擎的两种视口合计 60 份 PNG 均符合尺寸预期。原 1.11.11 和 V2 默认按有效 DPR 输出，旧补丁和 V2 的 `pixelRatio: 1` 均为 **700×260**。两条固定尺寸路径各自跨 DPR 逐像素一致，路径间仍有颜色差异。原报告的截图高度仍缺当时的设备与输入。[应用合入记录](https://github.com/msdio/stackticon/pull/122) · [尺寸和像素指纹](evidence/native-rendering-followup-f504f7e.json)
- #674 的九个 HTTP 原始用例做了三引擎成对验证。紫色回退与真实图案在桌面可产生不同原生像素，同时返回相同的计算样式、包围盒及命中点。iPhone 仍需原实例的实际绘制信号。[实例归属证据](evidence/native-rendering-followup-f504f7e.json) · [命中与像素对照](evidence/pr427-inherited-paint-bd74405.json)
- 当前主线 Firefox 的原动画与 SVG 源文档回收断言通过，三组组合动画的原生对照在 ESM／UMD 均零差。WebKit 的独立六对原生与库侧 iframe 都在三次 GC 后存活。#672 真机结果覆盖留白、阴影与遮罩。[当前基线与回收证据](evidence/native-rendering-followup-f504f7e.json)
- SVG 源文档回收在 `7a45939` 的原版 Firefox 定向、完整覆盖率及回执观察中均通过目标四项。48 次 GC 和 CC 已在测试继续前匹配到目标内容进程。历史 Mac 失败仍缺同次回执，观察轮另有一次 Chromium 在首次回收前的 runner 超时。[当前回收回执](evidence/firefox-svg-owner-ack-7a45939.json)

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

更新于 2026-11-11。用途是准备后续 Issue 和 PR 回复；已合并与后续修复候选应按各行证据分别核对。V2 已通过 [PR #600](https://github.com/bubkoo/html-to-image/pull/600) 合并到 `master`，尚未发布 V2 到 npm，不能把合并等同于发布。测试与修复项的完整对应关系见 [v2-regressions.md](v2-regressions.md)；开放 PR 的逐项处理建议见 [open-pr-triage.md](open-pr-triage.md)。

“本地覆盖”只表示所列场景有对应回归并通过验证；“部分覆盖”表示不能按原帖的全部范围宣称解决。后续修复候选须合并后才能称为 `master` 已修复。回复前应重新核对主分支代码、测试结果和远端 CI。

[PR #600](https://github.com/bubkoo/html-to-image/pull/600) 已在 2026-11-02 用 rebase 方式合并，保留 V2 的 `BREAKING CHANGE` 记录。首次 `pull_request` CI 对包含 `ebe06a2` 的测试合并提交运行，因下拉框固定参考图的 Linux 字体差异失败；修复后在 [run 40830985559](https://github.com/bubkoo/html-to-image/actions/runs/40830985559) 完整通过 PR head 校验、Karma、三浏览器行为、构建产物与 Codecov 上传。最终 PR head `ba99c76` 的三浏览器 CI、CodeQL 和 Codecov 也通过；`pull_request` 校验确认测试合并提交的第二父提交是 PR head。

| 对应讨论 | 原问题与根因 | 当前分支已做的事 | 证据和回复边界 |
| --- | --- | --- | --- |
| [PR #376](https://github.com/bubkoo/html-to-image/pull/376) / [PR #407](https://github.com/bubkoo/html-to-image/pull/407) | 需要自定义伪元素及附加 CSS；默认伪元素的背景图也被漏过资源阶段。 | 附加 CSS 使用现有 onClone；候选补齐 CSS 样式规则内背景/遮罩直接 URL 的嵌入，不新增重复选项。 | **独立缺陷候选**：旧源码六项像素回归失败、候选六项通过，本地 210/272/117 与构建/类型/tarball 通过；grouped/relative URL、去重与源不变控制；import 不展开、字体策略不改；源码 `58de76f` 真实 iPhone Safari 23/23 通过；#626 已合入 master，PR/主分支 CI、CodeQL 与 PR Codecov 均通过。原生滚动条外观与滑块位置仍待实际源对照验证，不能称 #345 全部修复。 |
| [PR #585](https://github.com/bubkoo/html-to-image/pull/585) 的 SVG 子集 / [PR #427](https://github.com/bubkoo/html-to-image/pull/427) / [PR #499](https://github.com/bubkoo/html-to-image/pull/499) / [PR #393](https://github.com/bubkoo/html-to-image/pull/393) | 引用符号的兄弟依赖丢失，跨文档 ID 混淆；空 modern href 错误激活 legacy，筛选后的定义被重新导入。 | #627 已递归补齐属性/行内样式引用，按源文档分配外部 ID，复用资源缓存；补齐 image/feImage、相对资源地址和无片段 use。 | **独立缺陷已合入 #627**：旧源码 29/42 失败，候选三引擎 42/42 通过；真实 HTTP 的嵌套/循环/重叠引用、相对图片、冻结快照与源不变控制。本地完整 220/302/120、lint/构建/类型/tarball 通过（源码另 1 项既有 GC 跳过），源码 `180ff94` 真机 24/24 通过；#627 已合入 master，PR/主分支 CI、CodeQL 与 PR Codecov 通过，见 svg-reference-dependencies.json。外部样式表/字体及 #585 其他设计不作完整解决声明。 |
| #585 外部 SVG 样式后续核对 | 独立 SVG 图片不等于当前浏览器页面；文件与主页面规则存在引擎差异。 | 用户已选当前页面保真；#637 按实际作用域计算样式、冻结规则并隔离资源加载。 | **#637 源码验收通过**：28 组原生场景，105 定向，922/803/147 完整检查；真机 56 截图对照、4 控制、33/33 冒烟，源码 CI/CodeQL/Codecov 通过。见 [证据](evidence/svg-native-style-scope.json)。最终证据 HEAD 合入前核验；受限 CSP 完整保真、外部文件 CSS/字体、重定向等仍开放。 |
| [PR #473](https://github.com/bubkoo/html-to-image/pull/473) / #585 的样式复制性能 | 页面 CSS 和逐节点计算样式的体积/开销不同；原分片仍先解码完整图片。V2 还把 iframe 类型识别放在每个无关属性前重复执行。 | 实际运行原 head，归档 17000px 宽缩放、20000px 高分片及媒体查询行为；候选仅调整类型判断条件顺序。 | **独立性能修复已合入 #629**：配对 401 节点样例的捕获中位数降低约 8%–30%，三引擎完整 SVG 字节一致，源码/构建包完整检查通过；源码 `c2f78c1` 真机配对 135→124ms 且 SVG 字节相同、构建包完整 24/24 通过，PR/主分支 CI、CodeQL 与 PR Codecov 均通过，合并 b9f2dfd。历史页面 CSS 模式在该样例确有体积与耗时收益；任意页面保真、完整解码和内存上界仍未证明，见 style-copy-performance.json / pr473-historical-controls.json。 |
| [PR #398](https://github.com/bubkoo/html-to-image/pull/398) | 需要用 Blob 快速查看导出结果；原例无 URL 释放，标题 toBlobs 与实际单数 API 不符。 | README 用现有 toBlob 生成可点击的 PNG 链接，返回删除链接及 revokeObjectURL 的清理函数；null Blob 拒绝。 | **本轮文档补齐**：原样 helper 的 Chrome/Firefox/WebKit 新标签 MIME/尺寸/像素、noopener 和清理验证通过。真机 96×60 PNG 生成/读回通过；自动输入无事件，新标签及清理仍待手动点击，见浏览器证据 JSON。 |
| [PR #540](https://github.com/bubkoo/html-to-image/pull/540) | 旧 pnpm lock 的 pbkdf2 3.1.2 → 3.1.3。 | 现有 Vitest 工具链已移除该依赖，无需移植旧 lock。 | **已由现有工具链取代**：移除提交 e32e74c；当前 lock 无 pbkdf2、完整安装树无此包，见 maintenance-dependency-review.json。 |
| [PR #574](https://github.com/bubkoo/html-to-image/pull/574) | 旧 lock 的 Rollup 3.12.0 → 3.30.0。 | 现有工具链仅安装 Rollup 4.67.4，高于两个官方公告对应的 4.x 修复版本，不改依赖锁文件。 | **已由现有工具链取代**：官方范围、lock hash、安装树及 currentScript IMG/SCRIPT 生成代码、越界输出拒绝结果见 maintenance-dependency-review.json；不宣称全依赖安全。 |
| [PR #430](https://github.com/bubkoo/html-to-image/pull/430) / [Issue #429](https://github.com/bubkoo/html-to-image/issues/429) | 并行资源不能只缓存完成结果；WebKit 副本原生加载还会绕过缓存。 | V2 的 capture 内 Promise 缓存已存在；已随 #622 合入 master，改用私有无窗口文档，统一嵌入相对图片 URL。 | **已合入 #622，真机 20/20**：真实 HTTP 下 WebKit 修复前多 3 次原生请求，修复后为 0；重复图片、CSS 背景和冻结输出共用一次请求；新增节点及 iframe HTML/SVG 相对地址保留像素且不修改源。 |
| [PR #560](https://github.com/bubkoo/html-to-image/pull/560) | 长期全局图片/字体缓存影响 SPA 资源生命周期。 | 无全局响应缓存；每次 capture 独立，显式 dispose 释放库引用并阻止复用。 | **资源契约已复核；源文档修复已合入 #625**：HTTP 内容红→蓝→绿在新捕获中更新、释放后拒绝复用。进一步复现快照的源文档及释放回调环境持有；候选在旧源码 11 项失败、修复后 11 项通过，三引擎独立文档 GC 和输出覆盖，WebKit 原生 iframe GC 保留对照边界。本地 208/266/114（源码另 1 项有界跳过）、构建/类型/tarball 已过，源码 `6c7de81` 真机输出 22/22 通过（不声称原生 GC），PR/主分支 CI、CodeQL 和 PR Codecov 均通过，不宣称原 SPA 内存压力已复现。 |
| [PR #400](https://github.com/bubkoo/html-to-image/pull/400) | 请求需要控制浏览器 HTTP 缓存。 | 使用现有 fetchRequestInit.cache，无需 cacheDisable。 | **已有契约复核**：cache:no-cache 的真实新 GET、重新验证指令和蓝色像素；不依赖浏览器默认缓存命中，冻结选项不变。 |
| [PR #443](https://github.com/bubkoo/html-to-image/pull/443) / [Issue #503](https://github.com/bubkoo/html-to-image/issues/503) | 不同 URL 需要不同凭据与请求配置。 | resources.resolve 返回 Blob 或 undefined 回退正常 fetch；resolver 管理自己的选项、状态检查和 signal。 | **已有契约复核**：双源私有 cookie 图片、无凭据公开图片/字体像素和实际请求凭据；全局 include 为失败对照。无需并行的 RequestInit 生成器 API。 |
| [PR #442](https://github.com/bubkoo/html-to-image/pull/442) / [Issue #361](https://github.com/bubkoo/html-to-image/issues/361) | 字体与图片可能需要不同凭据，原帖还报告 iOS 空白。 | 上述 URL/kind resolver 支持受控混合凭据；不把 include/cacheBust 当通用 iOS 修复。 | **部分覆盖**：受控混合凭据 fixture 可验证；原应用 URL/CORS/完整 fixture 缺失，全部空白问题仍未证明解决。 |
| 资源复核中新发现的 iframe 错误吞掉问题 | 同源 iframe body 克隆位于宽 catch 内，用户回调错误触发静默回退。 | 仅捕获访问不可读文档的错误，递归克隆和回调失败原样传播。 | **已合入 #622**：三引擎修复前均吞掉 callback Error，修复后核对同一 Error 对象；源 URL 保持不变。 |
| [PR #511](https://github.com/bubkoo/html-to-image/pull/511) / [Issue #415](https://github.com/bubkoo/html-to-image/issues/415) | 计算字号被 `floor(...) - 0.1` 改写，小数字号显著缩小，文本换行和字形位置偏离源页面；历史 #270 曾用此法绕过 #132 的末词换行。 | 已随 #621 合入 master，保留源计算字号，不增加字号缩小开关，不改写源字距设置。 | **已合入 #621，真实 iPhone 16/16**：三引擎修复前各 5 项失败；修复后验证 20.75px 的默认/全局/逐节点选择、第二行红色像素、13.75px 字形位置、不同字距/字号/像素比、源不变及 #132 的 flex 结构。构建 ESM/UMD 使用本仓库原创 1.1 KB 字体做相同像素验证。原帖完整段落和旧平台未提供可运行 fixture，不能按全部环境已解决关闭。 |
| [PR #409](https://github.com/bubkoo/html-to-image/pull/409) 尺寸核对 | 原补丁把画布像素属性设回 CSS 尺寸，覆盖 `pixelRatio`。核对 V2 时发现独立边界缺陷：`width`/`height` 的 `||` 回退吞掉显式 `0` 和 `NaN`。 | 本分支只对未指定尺寸使用源尺寸，克隆样式保留显式零值；保留已有有限非负尺寸校验和零尺寸 SVG/栅格化语义。 | **修复候选**：三引擎在修复前各 4 项失败，修复后源码验证零尺寸 SVG、副本样式、栅格化拒绝、NaN 在克隆前拒绝及源尺寸不变；另验证 1×/2× CSS/像素尺寸、实际 UMD 的 2× 末端像素。ESM 冒烟页新增同组验收。原关联应用已在确定性输入下重放，当前 API 可保持固定 PNG 尺寸。原截图的不同逻辑高度和整图残差继续跟踪。[回执](evidence/native-rendering-followup-f504f7e.json) |
| [PR #408](https://github.com/bubkoo/html-to-image/pull/408) / [Issue #345](https://github.com/bubkoo/html-to-image/issues/345) | PR 尝试平移子节点并隐藏滚动条；Issue 同时要求自定义滚动条的颜色和宽度。 | V2 的可见滚动视口已有下方 #594 的限定覆盖；未实现滚动条外观的独立复制。 | **部分覆盖**。Mac WebKit 无横向滚动范围的单侧与双侧留槽已恢复。活动滑块、Chromium 圆角图像绘制和复杂布局仍有独立验收。[留槽](evidence/pr408-webkit-double-vertical-viewport-d5fc4a0.json) · [圆角](evidence/pr345-chromium-rounded-d5fc4a0.json) |
| [Issue #562](https://github.com/bubkoo/html-to-image/issues/562) | 发布的 ESM 文件保留无扩展名相对导入，浏览器原生模块和 Node ESM 无法解析。 | 源码内部使用 `.js` 导入，生成 `es/package.json`，设置 ESM/CJS 条件导出。 | **本地覆盖**：`test:package` 将实际压缩包装进临时项目，验证 ESM、CJS、UMD、类型与文件清单；`test/browser/package.test.ts` 在 Chromium、Firefox、WebKit 加载构建后的 ESM 和 UMD，并核对输出像素。正式发布后的消费场景仍待验证。 |
| [Issue #553](https://github.com/bubkoo/html-to-image/issues/553) | `toPixelData` 按 CSS 尺寸读取像素，高设备像素比时裁掉画布右侧和底部。 | 从实际画布宽高读取完整像素缓冲区；旧入口复用同一实现。 | **本地覆盖**：`renderer.test.ts` 的非 1 像素比尺寸、缓冲区长度和末端像素断言。原帖的 Mapbox/Firefox 场景未复测。 |
| [Issue #543](https://github.com/bubkoo/html-to-image/issues/543) | iframe 的 body 在特殊克隆步骤和通用子节点步骤中各复制一次。后续三浏览器像素回归发现：同源 iframe 的运行时滚动位置被遗漏；把 iframe 视口与 body 合为一个副本，又会覆盖 body 的横向布局，并使 fixed 内容相对外层视口定位。 | iframe body 完成特殊克隆后不再进入第二次子节点递归；[PR #612](https://github.com/bubkoo/html-to-image/pull/612) 已合入 `master`：将视口裁剪与 body 布局分开表达，读取 `contentWindow.scrollX/Y`，只位移 body 中的滚动内容，并把 fixed 后代锚定到 iframe 视口。 | **部分覆盖**：`renderer.test.ts` 与三引擎 `capture.test.ts` 验证内容恰好一份；纵向、横向和 fixed 像素在修复前分别出现红色、透明或错误位置，修复后三引擎显示源视口的颜色且源滚动不变；实际构建 UMD 的三引擎纵横滚动像素测试通过。新增 ESM 移动端冒烟覆盖视口偏移、fixed、纵横滚动；真实 iOS 待复测。跨域 iframe 与更复杂的滚动布局不在该结论内。 |
| [PR #568](https://github.com/bubkoo/html-to-image/pull/568) | 旧 HTMLElement 判断跨 realm 失败；V2 虽已改为 Element，捕获 iframe/祖先时仍只从外层文档收集字体，且同名家族在扁平副本中冲突。 | 候选按来源文档收集 CSS 字体、解析地址并给附加文档的副本字体独立名字；不改源样式。克隆变换新增规则也参与收集，local-only 来源保留。 | **已合入 #623**：初版旧源码定向测试 24/39 失败；修复后 39/39、覆盖率 203、源码 252、构建包 111 通过。涵盖直接内容/frame/祖先、嵌套、adopted/普通样式表、同名字体像素、引号家族名、getFontEmbedCSS 复用/显式覆盖和过滤。导航或文档边界改变后须重新收集字体 CSS；早期候选真实 iPhone Safari 21/21 通过；#623 复检另修复副本文档生命周期和注释误判，字体定向 42/42，最终源码 `f4ab94e` 真机 21/21、本地 204/255/111 通过；最终 PR 与主分支 CI/CodeQL、PR Codecov 两项检查均通过。 |
| [PR #451](https://github.com/bubkoo/html-to-image/pull/451) | 克隆视频时用 CSS 显示宽高建立画布，把不同比例的原始帧提前拉伸；随后 `object-fit` 再也无法恢复原始比例。 | [PR #617](https://github.com/bubkoo/html-to-image/pull/617) 截帧画布按 `videoWidth`/`videoHeight` 建立，让复制的 `object-fit` 样式负责显示区域的适配。移除以旧拉伸输出生成的固定图片参考，保留海报路径测试。 | **修复前失败、修复后通过**：`test/browser-unit/video.test.ts` 用真实 960×540 视频和 240×160 显示区域验证顶部紫色留白与中心画面；修复前 Chromium 顶部为视频像素 `[37,30,18,255]`，修复后三引擎均为 `[255,0,255,255]`。实际构建 UMD 的三引擎测试验证相同像素。原 PR 截图页面、其他视频比例/适配组合和高分辨率视频的嵌入体积尚未复测。 |
| V2 构建包测试来源校验 | 本机同时运行给 iPhone 用的验收服务与隔离分支测试时，Playwright 复用默认 4173 端口上的主分支服务，导致个别通过项并非来自当前分支；完整报告因保存在另一目录而失败。 | 测试服务支持指定一对相邻端口；Playwright 不再复用已有服务；完整报告须带当前检出 SHA。默认 iPhone 验收地址仍使用 4173/4174。 | **修复前失败、修复后通过**：隔离分支的完整页面先因误连主分支服务失败；现在占用默认端口会明确报错，改用 `HTML_TO_IMAGE_SMOKE_PORT=4273` 后构建包三引擎 63 项全通过，报告 SHA 与当前检出一致。 |
| V2 Shadow DOM slot 复核 | slot 没有分配节点时，浏览器应显示 fallback 子节点；克隆器只取空的 `assignedNodes()`，把 fallback 丢弃。 | [PR #613](https://github.com/bubkoo/html-to-image/pull/613) 已合入 `master`：没有分配节点时克隆 slot 的 fallback 子节点；有分配节点时仍只克隆分配内容。 | **本地覆盖**：`capture.test.ts` 在三引擎修复前得到透明像素，修复后得到绿色 fallback 像素；分配节点后得到红色像素、SVG 不含 fallback，源状态不变。构建 ESM 的三引擎冒烟测试通过；真实 iOS 对新增验收项待复测。 |
| [Issue #578](https://github.com/bubkoo/html-to-image/issues/578) | HTML 文本中的 XML 1.0 非法控制字符进入 SVG，导致后续图像加载失败。 | SVG 序列化后移除非法控制字符，不改动源 DOM 文本。 | **本地覆盖**：`renderer.test.ts` 验证含 SOH 的输出可解析，源文本保留。原帖 Edge 环境尚未复测。 |
| [Issue #570](https://github.com/bubkoo/html-to-image/issues/570) | HTML 注释可以包含 `--`，但复制到导出的 XML/SVG 后会触发解析错误。注释没有视觉内容。 | [PR #606](https://github.com/bubkoo/html-to-image/pull/606) 已合入 `master`：克隆入口跳过注释节点，保留源 DOM；不修改文本或元素内容。 | **修复前失败、修复后通过**：`xml-comments.test.ts` 在 Chromium 先得到 XML `parsererror`，修复后三浏览器源码与实际 UMD 构建包均验证 SVG 可解析、红色像素正确、源注释不变。PR 与合并后的 CI、CodeQL 通过；npm 尚未发布。 |
| [Issue #594](https://github.com/bubkoo/html-to-image/issues/594) | 嵌套滚动容器的 `scrollTop`/`scrollLeft` 是运行时状态，序列化的副本丢失可见位置。 | 在副本中表达内容位移和裁剪；保留源节点的滚动状态。直接位于顶部的 sticky 标题保留原位与绘制层级，普通内容仍按滚动量位移。[PR #611](https://github.com/bubkoo/html-to-image/pull/611) 补充直接 fixed 子元素：仅位移正常流内容，并维持 fixed 叠放顺序。[PR #615](https://github.com/bubkoo/html-to-image/pull/615) 处理 sticky 前有普通块级内容的纵向滚动：用首个正常流子元素的边距表达滚动量，让浏览器继续定位 sticky。 | **部分覆盖**：`scroll.test.ts` 验证纵向、横向、已有子元素变换和混合直接文本回退；`capture.test.ts` 在三引擎核对单层、双层、直接 sticky、RTL 负 `scrollLeft` 与直接 fixed 元素在滚动视口内外的像素和源状态。按原帖独立页面结构补的 430×320 场景、200 px 面板、滚动 200 px 后第 5–8 行与 2× 画布像素在三引擎通过。新增 sticky 后置测试修复前在 Chromium 导出蓝色 spacer，修复后三引擎验证 `top:0/8px` 的红色标题、绿色内容和源滚动不变；早期 transformed-fixed 在 sticky 前后两种 DOM 顺序中期待蓝色覆盖层，但未核对原生源像素；该期望已由本轮 fixed 源页面对照纠正，不能沿用为保真证据。构建后 ESM 的三引擎冒烟覆盖 fixed/sticky/普通内容，真实 iOS 待复验。原帖 Windows 主机、横向 sticky、混合行内内容、直接绝对定位和更深层组合尚未验证。 |
| [Issue #515](https://github.com/bubkoo/html-to-image/issues/515) / [PR #583](https://github.com/bubkoo/html-to-image/pull/583) | SVG 被整体深拷贝，`filter` 无法访问 `foreignObject` 等后代。 | SVG 后代也走可筛选的递归克隆。 | **本地覆盖**：`renderer.test.ts` 和跨浏览器新测试直接验证 `foreignObject` 后代被 `filter` 排除；尚未跑原帖的完整 SVG fixture。 |
| [PR #595](https://github.com/bubkoo/html-to-image/pull/595) | 样式属性列表缓存在全局，首次捕获的选项泄漏到后续捕获。 | 样式选择归属单次捕获；显式空数组和伪元素选择按各次选项处理。 | **本地覆盖**：`renderer.test.ts` 的并发选项、冻结选项、伪元素 CSS 回归。此分支是独立实现，不应说已合并该 PR。 |
| [PR #597](https://github.com/bubkoo/html-to-image/pull/597) / [Issue #457](https://github.com/bubkoo/html-to-image/issues/457) | 用户需要按源元素修改导出副本，又不修改可见页面。 | 新增同步 `onCloneNode(original, copy)`，在子节点和样式复制后、整份 `onClone` 前运行；V2 的 SVG 后代也逐个触发。 | **本地覆盖**：`renderer.test.ts` 验证顺序、过滤、SVG 后代、异常和源不变；`capture.test.ts` 三引擎验证像素；构建 ESM 三引擎和实际 npm 压缩包类型验证通过。此分支独立实现，不能说合并了原 PR。 |
| [PR #598](https://github.com/bubkoo/html-to-image/pull/598) | 全局 `includeStyleProperties` 无法按元素选择不同计算样式，且伪元素要跟随同一选择。 | 新增 `stylePropertiesForNode(source)`；列表、空列表、`undefined` 各有明确定义，单节点结果同时应用于该元素和伪元素。 | **本地覆盖**：`renderer.test.ts` 验证父子选择、全局列表覆盖、空列表保留 inline、伪元素、冻结数组、异常及源不变；`capture.test.ts` 三引擎验证序列化；构建 ESM 与 npm 压缩包类型通过。此分支独立实现。 |
| [PR #596](https://github.com/bubkoo/html-to-image/pull/596) | `url(#id)` 被当作可请求资源，可能错误获取当前页面并替换片段引用。 | 保留仅含片段的 CSS URL，不发起资源请求。 | **本地覆盖**：`renderer.test.ts` 的片段保留/不请求断言；绝对同文档 URL 是下方 Issue #579 的独立修复。 |
| [Issue #579](https://github.com/bubkoo/html-to-image/issues/579) | 绝对或根相对 `clip-path` URL 在复制进 data URL SVG 后仍指向源文档，裁剪定义在新 SVG 中无法按原引用使用。 | 仅当 URL 解析后与源文档的 origin、路径和查询一致且带片段时，将复制节点的属性或计算样式改为本地 `url(#id)`；源 DOM 不变。 | **CI 覆盖**：`renderer.test.ts` 验证副本属性/样式及源不变；`clip-path.test.ts` 在 Chromium、Firefox、WebKit 验证属性、内联样式和样式表来源的 SVG 内容与裁剪像素；不同文档及不同查询参数保持原引用。构建后 ESM 的三浏览器测试也验证裁剪像素；[PR #600 run 41379640499](https://github.com/bubkoo/html-to-image/actions/runs/41379640499) 全部通过。原帖完整项目 fixture 尚未复测。 |
| [Issue #601](https://github.com/bubkoo/html-to-image/issues/601) | 重复的 `Content-Type` 被浏览器合并成含逗号的 Blob MIME，`FileReader` 原样放进 data URL，导致图片和 CSS 资源无法嵌入。 | 在共用 Blob→data URL 入口取第一个媒体类型，仅修正副本的 MIME，不改响应内容。 | **本地覆盖**：`renderer.test.ts` 验证重复响应头和生成的 data URL；`capture.test.ts` 在三个引擎核对图片与 CSS 背景像素；构建后 ESM 经真实 HTTP 重复响应头在三个引擎核对响应值、SVG MIME、两个像素与源 URL。Android MAUI WebView 原场景仍需复测。 |
| [PR #589](https://github.com/bubkoo/html-to-image/pull/589) | 图片已加载但 `decode()` 拒绝时，旧 `createImage` Promise 永久悬挂。 | 将可用图片的解码拒绝视为可继续，并让异步路径有确定的完成/失败。 | **本地覆盖**：`renderer.test.ts` 验证解码拒绝后导出仍完成；iPhone 内存压力场景未复测。 |
| [PR #592](https://github.com/bubkoo/html-to-image/pull/592) | data URL 图片无需下载，但仍须等待副本加载和解码后才能可靠地参与 SVG 栅格化。 | V2 的图片嵌入路径对 data URL 同样调用 `createImage` 并等待 `decode()`，且不覆盖图片自己的 `decode` 方法。 | **本地覆盖**：`renderer.test.ts` 用受控、延迟完成的 `decode()` 验证嵌入不会提前完成，完成后原方法仍可调用；原有解码拒绝回归和构建包随机大图像素测试并行覆盖相关路径。原 PR 的完整 fixture 未移植。 |
| [PR #590](https://github.com/bubkoo/html-to-image/pull/590) | `toBlob` 丢弃调用者指定的 MIME 和质量。 | 旧入口向画布编码传递 `type`、`quality`，包括 `quality: 0`。 | **本地覆盖**：`renderer.test.ts` 验证 JPEG Blob 类型和传给浏览器的质量参数。 |
| [PR #591](https://github.com/bubkoo/html-to-image/pull/591) / [Issue #488](https://github.com/bubkoo/html-to-image/issues/488) | WebKit 首次栅格化大图可能透明；预先 `decode()` 不能证明 SVG `foreignObject` 已绘制。 | 可选 `stabilizationAttempts` 对同一冻结 SVG 重绘，默认仍为 1 次。 | **部分覆盖**：模拟首次空白的像素回归；构建产物的大图标记测试在 Chromium、Firefox、WebKit 通过；本机 Safari 26.5.2 和真实 iPhone 16 Pro Safari 的随机 800×800 PNG 首次透明、稳定化后中心像素正确。实现语义不是 PR #591 的“连续两次结果相同才停止”；SVG 图片、跨域、所有 iOS/WebKit 场景未验证。 |
| PR #600 CI 中发现的下拉框问题 | 固定 PNG 参考图受 Linux 系统字体绘制影响；旧克隆逻辑只查显式 `value` 属性，会丢失运行时选择，并无法区分重复值选项。 | 下拉框测试改查选择语义和同环境像素变化；克隆按每个源选项的实际选中状态同步。 | **CI 覆盖**：`select.test.ts` 的 3 个 fixture、运行时切换、重复值、过滤前置选项用例；[首次失败](https://github.com/bubkoo/html-to-image/actions/runs/40829694424) 后，[修复提交完整通过](https://github.com/bubkoo/html-to-image/actions/runs/40830152086)。 |


## 2026-11-11 全量处置复核与 SVG 补充

剩余 28 个旧 PR 已逐项核对当前 head、原需求、实现与证据，见 [当前处置表](open-pr-triage.md#2026-11-11-剩余-28-项的当前处置索引)及[机器可读索引](evidence/open-pr-current-audit.json)。没有关闭或评论旧 PR。

本候选修复 SVG 引用发现过早：原来在 onClone/插件之前处理，新增/改向 use 不嵌入，移除引用却先请求。现在在资源阶段处理，并把延后标志传入 iframe 克隆；局部 SVG 定义的回调在导入时运行、错误原样传播，继承样式缓存随后清理。11 种变换场景 × 三引擎在基线为 30 失败 / 3 通过、候选 33 通过；再加独立 cloneNode 兼容对照，完整定向合计为基线 30 失败 / 6 通过、候选 36 通过；见 [阶段证据](evidence/transformed-svg-resources.json)。主源树回调顺序不变，外部辅助定义的资源阶段顺序已写入 README。

#581 / #534 补齐真实字体字形与直接 SVG 根入口，旧版使用未经修改的 v1.11.13 源码对照，显式嵌入是正对照、skipFonts 是负对照；[字体证据](evidence/svg-font-glyphs.json)记录范围。这是现有 V2 能力验收，不伪装为本轮新改字体运行时代码。

#585 相对 paint 与重定向的[原生矩阵](evidence/svg-redirect-native-matrix.json)使用独立地址、先截源后导出、直连/纯色 SVG 与黄色参照。Chrome/真机 Safari 的原生相对 paint 区域为空白，Firefox/桌面 WebKit 为绿色；当前导出分别得到重定向红色和直连绿色。源完整像素在前后保持一致。它是语义差异证据，不是通过的修复回归；目标已按用户选择确定为当前浏览器页面输出；该重定向/相对 paint 的修复仍未完成。

## 2026-11-11 fixed 滚动源页面对照（#408 / #345 / #594）

独立原生截图发现早期 transformed-fixed + sticky 测试的期望有误：滚动 50px 后 fixed 已在 -50px，源顶部为绿色，旧导出和测试却期待蓝色。三个引擎均复现，不能继续把旧测试通过当页面保真证据。[独立原生 PNG、计数与范围](evidence/fixed-scroll.json)和[重放](evidence/fixed-scroll-replay.md)已归档。

候选使用源浏览器 offsetParent 区分当前容器、其他祖先或视口。纵向块流内有 fixed 后代时复用伪元素流偏移，避免把普通包装层变成新的 fixed 包含块；只给随当前容器滚动的 fixed 调整 inset，保留已有变换。直接横向/斜向 fixed 同样按实际关系处理。30 个输入覆盖 CSS 建立包含块的多种方式、sticky 两种顺序、普通/混合/深层/嵌套 fixed、已有变换、bottom/auto/right/RTL 和源 important。最终输入在基线 72 失败、18 通过，原生源对照全通过；候选 90 通过。完整 lint/构建/类型/tarball、264 覆盖率、434 源码（另 1 项既有 GC 跳过）及 126 构建包检查通过；源码 `aba8ed5` 的最终 30 输入分别经 ESM/UMD，真实 iPhone Safari 完整 26/26 通过，[最终报告](evidence/ios-safari-fixed-options-aba8ed5.json)已归档。独立原生源像素对照来自相同运行时代码的 c3b2d09；#631 已合入 master（132c38d），PR/主分支 CI、CodeQL 与 PR Codecov 均通过。

横向/斜向的深层 fixed 包装组合、已有 inline before 与绝对定位回退、任意捕获根偏移、其他未测布局及滚动条外观仍保留边界；不按整个 #408/#345 已解决处理。


## 尚不能宣称解决

| 对应讨论 | 当前边界 |
| --- | --- |
| [Issue #556](https://github.com/bubkoo/html-to-image/issues/556) / [Issue #569](https://github.com/bubkoo/html-to-image/issues/569) | iOS 下载/分享空白与笼统的 Safari 失效报告缺少同场景验证；本机 Safari 大图修复不能外推。 |
| [Issue #542](https://github.com/bubkoo/html-to-image/issues/542) / [Issue #536](https://github.com/bubkoo/html-to-image/issues/536) | [PR #607](https://github.com/bubkoo/html-to-image/pull/607)、[PR #609](https://github.com/bubkoo/html-to-image/pull/609) 与 [PR #610](https://github.com/bubkoo/html-to-image/pull/610) 已合入 `master`：去掉继承变量的重复序列化，按单次捕获缓存同级子节点重复读取的父变量值；20 个子节点的父值读取从 21 次降到每次不超过 2 次。三引擎复现 Promise 微任务克隆使主线程连续停顿，默认按 16 ms 时间片让出；本机 2000 节点合成场景的最长停顿约从 0.8–1.0 秒降到 0.19–0.24 秒。[SVG 编码基准](v2-performance.md#svg-url-编码边界)测得同场景产生约 12–14 MB XML；改用 Base64 只缩短 data URL 约 3–4%，不足以作为冻结问题的根因修复。默认时间片已随 V2 发布。资源与 SVG 序列化仍有长任务，需原大型页面和浏览器性能记录确认剩余停顿。 |

## 回复前的证据闸门

2026-11-11 图片路径候选（核对 #504/#482 时发现）：`onImageErrorHandler` 的异步返回值原本被丢弃，恢复前就冻结 SVG、拒绝值未传播。候选改为等待回调；三引擎修复前各 2 项失败，修复后验证等待受控异步恢复、绿色输出像素、原始同步/异步异常传播及源图片不变。构建 UMD 与 ESM 冒烟页增加对应路径。#482 的全局吞错方案不采用；不把本修复等同于原 PR 完整应用已复测。

- PR #600 当时的结果：旧 Chrome Headless 套件 **109 通过、0 跳过**；新浏览器行为测试 **45 通过**、构建产物测试 **30 通过**（两者均覆盖 Chromium、Firefox、WebKit）；构建、`test:package`、类型及 lint 通过。真实 iPhone 16 Pro Safari 对候选 `ba99c76` 的完整验收页 8/8 项通过，大图首次为空、稳定化后中心像素正确；[设备报告摘要](v2-release-readiness.md)保留了浏览器信息和报告 ID。Issue #601 的 Blob MIME 用例及逐节点定制用例在修复前失败，修复后旧套件、三浏览器源码及构建产物通过；[PR #600 最终 CI](https://github.com/bubkoo/html-to-image/actions/runs/41383042526)、[CodeQL v4](https://github.com/bubkoo/html-to-image/actions/runs/41383042568)、Codecov 均在 `ba99c76` 通过。此前 `foreignObject` 用例首次运行同时遇到一次既有视频对图测试失败，重跑通过，视频路径的偶发性尚未定位。Playwright WebKit 与原生 Safari/iOS 是不同验证环境。
- CI 已改用 `pull_request`，在测试前核对实际检出 SHA 和测试合并提交的第二父提交；[历史 PR #598 的 job 日志](https://github.com/bubkoo/html-to-image/actions/runs/36932597879/job/110605311820) 显示测试主分支、覆盖率却归给 PR。[PR #600 的最终工作流](https://github.com/bubkoo/html-to-image/actions/runs/41383042526) 对包含最终 PR head 的测试合并提交完整通过。合并前旧 `master` 的 `pull_request_target` 工作流也曾运行并测试旧代码；V2 的新主分支不再启用该事件。
- 旧工作流仍在上传主分支覆盖率，而 PR 工作流原先没有上传，导致 Codecov 曾报出 64.88% 的改动行覆盖率及与主分支相同的项目覆盖率。新工作流用 OIDC 上传实测报告后，Codecov 两项检查均通过，改动行覆盖率为 80.00%、项目覆盖率约 78.8%。[首次父提交校验失败](https://github.com/bubkoo/html-to-image/actions/runs/40830886954) 是因为 `actions/checkout` 默认浅克隆缺少父提交；深度 2 已在后续 CI 验证通过。
- 回复时写清“已合并到 `master`、尚未发布到 npm”，附对应测试和未覆盖场景；在实际 npm 发布及目标环境复测前，不写“已在发布版本修复”或 `Closes #...`。

## 2026-11-11 混合滚动补充

#408 / #345 / #594：直接文本或行内节点曾触发不保留 scrollTop 的回退。候选用副本伪元素表达限定纵向块布局的流偏移，不包装真实子节点；结构选择器、源 important 规则和负边距都有独立对照。14 种输入 × 三引擎在旧源码全部 42 项失败、源截图对照全通过，候选 42 项通过。完整检查 234/344/123（另 1 项既有 GC 跳过）；源码 `42e8012` 真实 iPhone Safari 完整 25/25 通过；#630 已合入 master（7169372），PR/主分支 CI、CodeQL 与 PR Codecov 全部通过，见 [证据](evidence/mixed-scroll.json)。横向/斜向混合文字、绝对定位和原生滚动条外观仍有限制，不按整个旧 PR/Issue 已解决处理。

#451：`b9f2dfd` 的真实 iPhone 暂停视频验证补齐，默认和稳定化输出均保留 object-fit:contain 的紫色留白及中心帧，源不变。输入为带正确 MIME 的 Blob，限定范围和初始输入故障见 [原始记录](evidence/ios-video-aspect-b9f2dfd.json)；不推广为 HTTP 播放/CORS 或所有适配模式验证。

#585 的其余设计取舍：保留旧 boolean filter（根不调用）及 backgroundColor；不自动改成 keep/unwrap/remove 或删除旧入口。结构变换可显式用 onClone，但不等同于原方案的 live reflow 后重新计算样式/尺寸。V2 维度仍来自显式输出值或源尺寸回退，当前不提供隐式 auto-height。跨捕获 Cache 类没有引入；保留单次资源生命周期与调用者 resolver 原语。默认完整 URL 身份、等待 decode、命名空间和实际像素缓冲区已有对应回归；通用 iOS 延时、页面 CSS 模式与批量 CSS 写入不整体移植，分别保留原场景/输出语义/性能边界。


### 横向 fixed 初版（由下方二维 flex 扩展取代）

#408/#345 剩余边界复现：单行横向 flex 中，给普通包装子元素加 transform 会改变深层 fixed 的定位参照。最终 12 输入 × 三引擎的源截图控制全部有效，旧源码 33 项失败 / 3 项通过。候选用保持外部主轴尺寸的相反侧边距表达位移，仅调整原参照为当前滚动容器的 fixed/absolute inset；没有新增包含块。加原有 fixed 用例定向 126 通过，完整/真机/远端状态见[证据](evidence/horizontal-fixed-scroll.json)。对角、自动侧边距、多行 flex、匿名文本及 sticky 等仍不在此结论内，不作为整个旧 PR 完成。


## 当前验收缺口复核

GitHub 当前的 28 个旧 PR 均仍开放，head 与逐项已读版本一致；索引内证据文件全部存在，详见[复核记录](evidence/open-pr-current-audit.json)。#443 的受控双源并非缺失测试：私有图无凭据返回 401、全局 include 访问公开跨源资源失败作为负对照；按 URL/kind 分配凭据后，实际图像/字体像素和服务端 Cookie 记录均通过，原业务登录 URL/完整应用才是未取得条件。

[#632](https://github.com/bubkoo/html-to-image/pull/632) 源码 c373dcd、受检 head 4d1bd59 的 CI/CodeQL/Codecov 已通过；[#633](https://github.com/bubkoo/html-to-image/pull/633) 源码及受检 head b4d8d23 的 CI/Codecov 已通过，294/524/135 与本地一致，另有 1 项既有 GC 跳过。#633 当前以 #632 分支为 base，仓库 CodeQL 只针对 master，转向主分支后仍需该检查；本节保留上述受检 head，后续文档提交以 PR 当前检查为准。两项均未合并、均没有当前真机通过记录，不以历史 26/26 替代。

剩余明确条件：

- 真机：#632 完整 28/28 与六种源字体控制、#633 完整 29/29 与 55 种全像素源对照已通过。#398 仍需手动网络可达后的可信点击和清理。
- SVG 输出：#585/#427 已按用户选择确定为当前浏览器实际页面；样式子集见 #637，其余原生差异仍需修复。
- 滚动条保真：#345 原帖已要求轨道/滑块外观和位置，无需另选范围；#408 还关联 #81 的段落双向滚动，现有部分覆盖不足以宣称整体完成。

以上不是目标完成声明；原应用 fixture 的具体缺失条件仍按各 PR 的边界保留，不新增未授权的关闭、评论或 npm 发布。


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
