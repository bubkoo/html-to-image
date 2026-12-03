# 开放 PR 处理台账

## 2026-12-04 本轮诊断收尾；交付后暂停

本轮小目标仅为纠正诊断 harness、执行已批准对照及封存证据，**产品 GC 失败和 WebKit 生产修复仍未关闭**；完成此批交付后按用户要求暂停，不开新修复。[新独立证据](evidence/css-animation-gc-onehost-20261204/summary.json)保留旧红及单独通过结果，不改原三次 GC、断言、期限或浏览器参数。

`be9e2fc` 的 one-host 诊断在 AST 解析既有 `runtime_entry` 常量时失败：**0 次测试调用、未安装观察器**，不是生产回归。其单独标准 CI 仍为 coverage **1394/6 跳过**、source **1273 通过/2 Firefox 失败/6 跳过**。旧 `2be` 两 job 的不同镜像版本仍单列，不能据旧绿红差异归因观察器。

纠正后的准确 `9eb1784` / 合并 `a8d51a4`，单独[标准 CI 47216428511](https://github.com/bubkoo/html-to-image/actions/runs/47216428511/job/144647037072)完整通过：**1394 coverage / 1275 source / 168 构建包**，前两阶段各 6 跳过。Codecov 上传成功，后续独立 patch/project 均 success；实际说明分别为 `Coverage not affected` / `No report found to compare against`，不是覆盖率提高或完整 base 比较。虽然生产 `src` 树与 b4 相同，PR663 的 test/config/模块图已加入诊断设施；**不能替代 PR661 exact b4 的红色目标闸门**。

同 head [one-host 47216428371](https://github.com/bubkoo/html-to-image/actions/runs/47216428371/job/144647036552)完成四组合，每组原 `pnpm test` 一次，均 exit1，无 harness error。coverage 均 **1394/6 跳过**；source 按未 patch/hook0、patch/hook0、未 patch/hook1、patch/hook1 顺序为 **1273/2、1272/3、1273/2、1273/2**（通过/失败，均 6 跳过）。原两项动画 GC 每组均 `nativeCollected:true/capturedCollected:false`；第二组另有 Firefox SVG fragment WeakRef 失败。8 条分阶段 primary 为 coverage 4 次 true/true、source 4 次 true/false；两次 source heap 请求均预算耗尽/no-witness、0 fxsnapshot，未取得引用根链。308 输入及 jar/三份源码逐组核对不变，三条原字节恢复 ACK 和八条 registryRemoved JSON ACK 实际存在；DevTools 与迟到句柄释放 ACK 仍 unknown。单 host 固定顺序仍有时间/顺序影响，不宣称已找到生产保留链。另存本地 hot-probe 两项通过，只是不同拓扑的独立诊断。

[#659 新日期 WebKit 108 原件](evidence/root659-auto-containment-20261204/summary.json)来自准确 375 重建，两次运行分别保留：原输出仍差 **12800 通道 /6400 像素**，仅 visible 差 **7680 通道 /3840 像素**，visible 加 containment 为 **0 通道 /0 像素**；后续单独保留 auto、只显式 containment 仍差 **12800 通道 /6400 像素**。这支持继续研究活动 paint 与隐含 containment 的关系，尚不是回调/重要规则/被跳过源的安全生产方案。旧 22 补证仍缺，未把新生成同 hash 文件当作恢复旧原件。既定边距语义不变：仅换颜色类仍去掉原 24px，显式 callback 16px 留白保留；本轮没有重做实现或新测试。

## 2026-12-04 GC 引用观察诊断草稿 #663

[独立草稿 #663](https://github.com/bubkoo/html-to-image/pull/663) 的 `2be5cde` 基于失败原 head `b4d8e74`，只增加或修改 13 份诊断文件，生产 `src` 与标准 `ci.yml` 字节不变。[静态证据与校验器](evidence/css-animation-gc-witness-2be5cde/summary.json)保留 26 项离线模拟控制、4 项 Git 身份模拟、初次 `GIT_TRACE` 扰动提交失败及后续正常 hook 成功；没有把模拟当作真实浏览器或 Linux 原生引用见证。原三份工具 SHA 保持，2 秒预算只限制等待，不能取消已启动的原生工作；这是诊断草稿，**不是生产 GC 修复**，本静态包仅含本地检查，远端结果另见下节。

## 2026-12-04 #663 固定 head 2be 的远端分列

[独立远端原件与校验器](evidence/css-animation-gc-witness-2be5cde-remote/summary.json)固定历史 `2be5cde`，实际合并 `cd85442` 的父为 `[b4d8e74,2be5cde]`、树与 head 相同。标准 [CI 47207558997](https://github.com/bubkoo/html-to-image/actions/runs/47207558997/job/144615826199) **失败**：coverage **1394 通过 / 6 跳过**；source **1273 通过 / 2 Firefox 失败 / 6 跳过**，冻结与 disposed capture 两项分别仍为 `nativeCollected:true / capturedCollected:false`。构建浏览器包、Coveralls/Codecov 上传 skipped；标准报告 ZIP 的 8 个成员已按原摘要与 CRC/SHA 校验。

独立 [diagnostic 47207559433](https://github.com/bubkoo/html-to-image/actions/runs/47207559433/job/144615830440) **通过**：coverage **1394 / 6 跳过**、source **1275 / 6 跳过**，不含完整构建浏览器包阶段。严格原字节 guard 安装及恢复 `f975f204…` 成功，30 成员 ZIP 已核；四次原 primary 均为 `true/true`，状态均 `primary-passed-no-heap-requested`，**0 heap 请求 / 0 fxsnapshot**，没有取得失败引用根链。两 job 同为 Node **24.22.3** / Ubuntu **26.04.1**，实际 image version 分别为 **20261122.9.1 / 20261129.15.1**；不同镜像与工作流不能证明观察器导致转绿。诊断绿色不清除标准红项、不等于生产修复，也不冒充后续 head 的结果。

## 2026-12-04 恢复：证据可用性与 #661 新 head

本轮恢复长期目标，先恢复文档和核对准确提交，尚未改生产代码、合并 PR 或发布 npm。[恢复记录与原始读回](evidence/resume-20261204/summary.json)区分历史原件、当前 CI 和本地定向结果；另于 **2026-12-03 21:12:17 UTC** 对[原 28 个 PR 做 fresh 元数据读回](evidence/resume-20261204/original28-readback.json)：head/state 均未变，27 open、#398 closed/unmerged，0 errors；仅刷新身份元数据，不刷新行为或 CI 验收。

旧 `gc-runner-frame-controls` 等工作树现已不存在。在指定 cleanup/worktree-backups/archived 目录及清单内未找到 `root659-auto-publication-20261129` **22 原件补证四件**，当前不能重新校验其 PNG/SVG；不据此否定当时记录，也不重造原件。`19c4d00` 的 766 个 docs blob 均仍存在，[#659 旧 990 包](evidence/root-margin-cascade-3753568/summary.json)与[动画 smoke 四件](evidence/animation-smoke-paired-20261129/summary.json)可恢复；旧 990 包不能替代缺失的 22 原件补证。

[#661](https://github.com/bubkoo/html-to-image/pull/661) 当前准确 head 为 `b4d8e74568791e76045f9f0542d3abd0bd2444c9`，base `877c476`，共 13 文件，仍为 open/draft。它在 `bef750d` 上仅增加两份测试文件的 12 项合同场景（三引擎 36 实例），生产 `src` 树逐字节相同。实际测试合并 `12c5ac7c03fb6ce2b5daa2ee7f584015153a4f5a` 的父为 `[877c476,b4d8e74]`、树 `37240c61…` 与 head 相同，原 checkout 日志及 API 均已核对。

[CI 46725877838 / job 142923581757](https://github.com/bubkoo/html-to-image/actions/runs/46725877838/job/142923581757) **失败**：coverage **1394 通过 / 6 跳过**；source **1273 通过 / 2 失败 / 6 跳过**。两项均为 Firefox `css-animation-lifetime.test.ts` 的原三次 GC 后断言：冻结 capture 与已 dispose 但仍持有 capture 的控制各自报告 `nativeCollected:true / capturedCollected:false`。后续构建浏览器包、Coveralls/Codecov 上传均 skipped，仅失败浏览器报告上传成功；本 head 未取得 Codecov verdict，head-filtered API 未见 CodeQL run。不能借旧 bef 的绿色 CI 或覆盖率结果清除此红项。

本地 Node 24 定向原两文件 Firefox **6/6 通过，4.95s**，原 log 没有独立 receipt，只按明确命令和日志记录。随后完整 `pnpm test` 实际 **1393 通过 / 1 WebKit 失败 / 6 跳过**，`svg-fragment-lifetime.test.ts:44` 的原 WeakRef 仍存在；因 `&&`，source 未在该默认命令执行。另显式执行原 source 一次，终态 **1274 通过 / 1 Firefox 失败 / 6 跳过**：`svg-style-source-lifetime.test.ts:78` 的 `collectGarbage` 在选择真实 Vitest iframe 时 1000ms 超时，未到 WeakRef 判定。这些失败类别分开保留，两次全组均为准确 b4d8、295 输入不变；定向绿色不是全组验收，当前构建浏览器包尚未本地执行。

另有一次独立 Node 24 Firefox reference probe **4/4 通过，3.03s**，原 295 输入不变；其参数化 helper/source locals、完整属性列表和原生读取拓扑不同于原测试，只证明这四项严格控制本次未复现，**不否定远端 Linux 两项红色断言**，也不据未捕获的 `console.warn` JSON 补造字段值。

## 2026-11-29 动画快照生产草稿 #661

[草稿 #661](https://github.com/bubkoo/html-to-image/pull/661) 的 `bef750d` 基于 #650 的准确 `877c476`，修改六份生产文件和五份测试文件。修复源 CSSAnimation 被克隆后从头播放的有限情形：单实例、完整显式线性 replace translateX(px) 端点、一次 normal 迭代、活动区间数字时间及已确认的平坦样式。回调前只记录基本值，最终序列化时才检查并在未暴露的新文档副本安装私有规则；保留源 STYLE/LINK 的文字和 URI。未知 CSS、激活新动画、多动画及隐藏 customized-built-in 身份等沿用旧路径，不声称一般动画已完整支持。

[534份本地原件及独立复验](evidence/css-animation-snapshot-bef750d/summary.json)保留所有中间失败。原33场从12项精确到33项精确，新增九场从3项精确到9项精确；相同48项正式测试从27失败/19通过/2跳过到46通过/2跳过。最终完整 lint、构建、消费者及类型检查通过；coverage **1358通过/6跳过**、source **1239通过/6跳过**。六跳过包括四项旧跳过及两项新增 WebKit 移除 iframe 生命周期控制，不能称三引擎回收通过。最终本地完整构建包仍为 **166通过/2失败**：Firefox、WebKit 完整手机预览页各一次90秒超时；新增六组动画包测试均通过。294输入与135产物身份已核对。较早42场中间候选只保留校验值和PNG/SVG，未保留该中间UMD；最终bef及原877的UMD保留，不冒称旧中间包可重放。

[准确提交 CI 46264098844](https://github.com/bubkoo/html-to-image/actions/runs/46264098844)完整通过：**1358 coverage /1239 source /168构建包**，前两阶段各六跳过。测试合并 `c709595` 的父为 `[877c476,bef750d]`，树与head相同。[远端原件及复验](evidence/css-animation-snapshot-bef750d-remote/summary.json)核对身份、日志和上传ZIP。CI中的Codecov上传步骤成功后，独立检查已给出两项失败：patch **75.55%（目标88.59%）**、project **86.30%（相对877下降2.29%）**。所以PR检查尚未全绿，仍须处理实际未覆盖分支；本堆叠分支没有当前head的CodeQL执行结果。

[独立手机预览页诊断](evidence/animation-smoke-paired-20261129/summary.json)在Firefox/WebKit各执行877与bef一次，四场通过。其ESM基线是按877重建，UMD与原冻结字节相同；诊断添加Promise观察及资源路由，调度上下文不同。它只表明本轮未重现旧超时，不能改写原166/2、宣称环境原因或性能提升。

[离线真机验证材料身份](evidence/css-animation-snapshot-offline-20261129.json)已静态检查，尚无本候选设备验收；未操作手机、电脑网络、旧贡献者PR状态或npm发布。#585的其他资源、字体与渲染边界仍开放。

## 2026-11-29 动画快照的有限机制证明

[238份原件与独立复验](evidence/animation-cascade-mirror-20261129/summary.json)使用冻结UMD `9c090fc2`：原33场同输入从基线12通过/21失败到候选33项像素精确；新增九项候选也精确，涵盖重要源规则后新重要delay、native duration2000后回调duration2000及回调重写相同源CSS1000文本。最后一组实际native Animation对象未更换、effect仍2000，不能仅凭写入动作猜测时序被重置。源STYLE/LINK内容及URI保持原字节。

首次42调度只有39场完成，另三场参考脚本在活动列表中取不到已越过end的旧对象，候选尚未执行。原失败保留；独立supplemental只修已知句柄seek/query顺序并补这三场，不重跑39场。校验器重算84份成功栅格输出，不把它写成单次42全绿。另三引擎身份控制证明同名的element/before/after效果可由真实 `target/pseudoElement` getter区分；仅覆盖当前同realm能力，不是源iframe回收验收。

这仍是有限selector、单实例、完整replace-transform端点和数字时间的output原型，包含回调前seed，不是生产分支、完整检查或远端CI通过。静态审查发现新激活的none/不同规则不能无条件映射为旧snapshot；style属性选择器、all、层级及MutationObserver也须处理。生产方案改为回调前只记基本值、原序列化时点完整preflight，未知沿用原路径；成功时在未暴露的inert SVG副本安装私有规则。该接入及MO控制尚待实际实现验证，不能借原型绿色授予生产验收。

## 2026-11-29 双作者伪元素滚动修复草稿 #660

[草稿 #660](https://github.com/bubkoo/html-to-image/pull/660) 的 `b1b94c7` 基于 #651 `a2caa9d`，仅改四文件。作者同时使用before/after时，旧回退把绝对定位伪元素当流内补偿点，内容错移50px并隐藏原生滚动条。候选在已实测的普通light DOM、无变换、水平LTR、整数几何域重用既有块作为原生snap目标；私有规则不修改目标/竞争目标的style、class或DOM身份，私类只从库实际生成的伪元素STYLE确认。未知回调、重设尺寸及其他域仍保留原回退，不称整个 #345 完成。

[1171份原件及独立复验](evidence/native-scroll-existing-b1b94c7/assessment.json)保留原生条/作者伪元素、样式身份回归和全部旧失败。最终新增15项在coverage/source均通过，30项ESM/UMD包在最终完整210项中全部通过；最终完整结果仍为 **coverage 1616通过/39失败/45既有跳过，源码1503通过/33失败/45既有跳过，包201通过/7失败/2既有跳过**。包的七红为四次Firefox启动180秒超时（未进入主体）、一次外SVG页Running超时（原因未定）及两组WebKit严格原生像素差异。原运行自然结束，实际SIGINT为零，未以重跑替换；304输入与147构建产物稳定，正常hooks完成。另从该提交工作树逐SHA复核304项。早期candidate附件中48份实际是before残留副本，归档逐SHA标明，不冒充独立after图；最终通过用例也并非每项都保存配对capture PNG。

[准确head的CI 46251577416](https://github.com/bubkoo/html-to-image/actions/runs/46251577416) **失败**：coverage **1654通过/1失败/45既有跳过**，新增15项全通过。唯一失败为Chromium156原生字形，实际214通道差、首差异通道37为capture255/native231；后续显式源码、完整包与覆盖率上传未执行。本机Firefox启动失败未在此CI出现，不能据此追溯唯一原因。[20份远端原件与复验](evidence/native-scroll-existing-b1b94c7-remote/summary.json)核对合并 `87714f6` 的父 `[a2caa9d,b1b94c7]`、相同树、ZIP摘要/CRC/13成员及真实PNG差异。opaque replay归零只是诊断，未改默认Canvas或把它称为API修复。未合并、发布npm、操作手机或修改电脑网络。

## 2026-11-29 外边距级联修复草稿 #659

[草稿 #659](https://github.com/bubkoo/html-to-image/pull/659) 的 `3753568` 基于 #658 `ea16708`，独立修改10文件。普通水平块根节点及已确认首部折叠链在用户回调前去掉原页面留白；回调明确设置的16px、0px及新激活规则继续保留。仅切换颜色类而原24px规则不变时仍去掉24px。保留的平坦重要声明以基本值记录原匹配关系，由输出CSS自身处理优先级，不读取脱离页面的虚假computed结果，也不新增Image/Canvas或改写LINK地址。层叠层、样式属性选择器等不支持域仍明确保留原行为，不算修复。

[990份原件与独立复验](evidence/root-margin-cascade-3753568/summary.json)保留所有中间失败、修正及缺图边界：原141场同输入从63通过/78失败到140通过/1失败；最终新增210场为209通过/1失败，其中六项只验证unknown域保持原输出，不是期望像素修复。完整源码 **1435通过/1失败/4既有跳过**，coverage **1554通过/1失败/4既有跳过**；最终字节ESM/UMD定向36包全通过，构建、lint、类型与tarball消费者通过。较早完整228包属于前一字节版本，未借为最终完整包验收。独立校验重算238对真实PNG及606文件PNG/102内嵌PNG；87项native组未保存配对capture PNG，不以自动viewport图补作对照。

[准确head的CI 46248802852](https://github.com/bubkoo/html-to-image/actions/runs/46248802852) **失败**，实际coverage同为1554通过/1失败/4跳过，唯一失败为WebKit `content-visibility:auto` 的12800通道差异。后续显式源码、完整构建包及覆盖率上传未执行；不称远端验收完成。[21份远端原件及复验](evidence/root-margin-cascade-3753568-remote/summary.json)核对测试合并 `7ed5b8c` 的父 `[ea16708,3753568]`、树与head一致，并校验ZIP摘要/CRC/六成员。草稿未合并，长期目标继续，未发布npm或改动电脑网络。

## 2026-11-29 原生绘制上下文的否定对照

本机另18场实际API对照只改私有 `drawImage` 的三/五参数形式：自然图像尺寸与目标尺寸逐项相同，文字仍差264通道、阴影仍差234通道；Chromium/Firefox保持零差，公开副本与惰性绘制合同保持。该差异不是本机剩余像素问题的修复方向；仅DPR1固定输入，不推广到缩放/DPR2或远端Linux。[108份原件与36张PNG复验](evidence/private-raster-overload-20261129/assessment.json)。

实际 API 的私有栅格 Canvas 改用 `alpha:false / willReadFrequently:true` 后，固定三引擎18场中 Chromium/Firefox仍精确，WebKit文字差异仅从264降为246通道、阴影仍差234通道，不能作为修复。公开 `toCanvas()` 仍经原有独立副本返回，18场清空后alpha均为0、复制像素零差；`toSvg()` 未提前绘制。这只证明该固定不透明输入中的公开副本合同，未实现通用不透明度判别，也未修改生产代码。fractional对照使用DPR1，不作为原DPR2边界的通过证据。[109份原件、36张PNG及独立复验](evidence/private-raster-context-20261129/assessment.json)保留上述限制。

## 2026-11-29 恢复推进：嵌套 SVG 就绪条件

长期目标已恢复。#658新head `ea16708` 在 `dce7635` 上仅增加13行测试夹具依赖控制，生产源码树、135份构建产物、package与lock均不变。外层SVG有绿色后备矩形，故原BBox正值不能证明内层 `file-media-active.svg#icon` 到达；该内层文件只有内嵌CSS，并不存在另一个外部CSS请求。受控HTTP响应与纯原生对照证实：旧截图可在内层响应pending时完成，库捕获之前页面自身也会从green变yellow。不能据此追溯断定旧失败的唯一原因。

[226份原件与逐成员校验](evidence/svg-nested-readiness-ea16708/assessment.json)保留原两个harness超时、native-only事件、固定六场对照和旧源码失败。相同250ms网络输入下，旧条件C/FF分别差1200/800通道、WK为0；新条件等实际native依赖use的BBox就绪，三引擎均为0。原60次BBox检查、两帧、期限、颜色、GC和断言不变，控制在finally清理；不以服务器finish代替浏览器消费，也不声称解决一般加载中页面的冻结语义。

新head完整本地 **1345 coverage / 1226 source / 192包通过**，两个单元阶段各4项既有跳过；292输入与提交一致。[CI 46240719373](https://github.com/bubkoo/html-to-image/actions/runs/46240719373)已成功，实际日志同样为 **1345 / 1226 / 192**，两个单元阶段各4跳过。[新head独立远端回执](evidence/svg-nested-readiness-ea16708-remote/summary.json)核对合并 `1c197be` 的父 `[877c476,ea16708]`、树与head一致，以及原ZIP摘要/CRC/全部14成员；不借旧head绿色。Codecov只确认上传排队成功，保存的回读没有patch/project外部结论；CodeQL因堆叠目标分支过滤未调度。其余路径继续推进：原141项根外边距及新级联控制全部保留，WebKit内部呈现生命周期另按引擎证据处理，不重开已否决的decoder等待方案。

## 2026-11-29 分栏尺寸独立修复 #658

[草稿 #658](https://github.com/bubkoo/html-to-image/pull/658) 的 `dce7635` 仅在 #650 `877c476` 上修改五文件，不包含根外边距或WebKit自动可见性实验。Firefox分栏块的computed高度可能只有首片段28px，原内容40px因此丢失960个蓝像素；候选仅在有实证的零垂直边框/内边距、水平、无变换、light DOM普通后代块域恢复片段总高度，并保持用户回调和选中样式合同。其他域保留原处理，不算已修。

[248份原始证据与校验入口](evidence/fragmented-block-size-dce7635/assessment.json)保留固定36项 **30通过/6失败→36通过**，最终兼容矩阵 **45/45**，以及表单命名字段遮蔽几何方法/父链的实际回归与原生截图自身style空属性副作用。最终完整检查：lint/构建/类型/消费者通过，coverage **1345通过、4既有跳过**，源码 **1225通过、1失败、4既有跳过**，ESM/UMD包 **192通过、零跳过**；292份输入与提交完全一致。唯一源码失败是Firefox外部SVG原生图与参考图不一致，捕获已执行且有800通道差，未排除与本改动的关联；不以旧完整绿色覆盖最终红色，也没有重跑替换。

[准确head的CI 46238928961](https://github.com/bubkoo/html-to-image/actions/runs/46238928961)成功：实际日志为 **1345 coverage / 1226 source / 192包通过**，两个单元阶段各四项既有跳过。合并测试 `fc23f10` 的父为 `[877c476,dce7635]`，树 `ea2fba8` 与head一致。[23份远端原件及独立复验](evidence/fragmented-block-size-dce7635-remote/summary.json)核对原ZIP摘要、CRC和全部14成员。Codecov仅确认上传排队成功，回读没有patch/project外部结论；CodeQL因目标分支过滤未调度。远端成功不抵销本地源码失败，也未证明该失败原因。原141项根布局实验仍保留8项失败，本独立补丁不代表其已整体验收。

本轮完成分栏修复草稿和证据收束后，按用户“完成小目标后先暂停一下”暂停后续阶段；根外边距胜出声明来源与WebKit自动可见性仍待继续。未使用手机或修改电脑网络设置。

## 2026-11-29 外边距语义补充

用户确认：回调只切换颜色类、原24px外边距规则没有变化时，导出仍去掉原24px；回调主动设置的16px留白继续保留。因此不能把class变化当作恢复全部源外边距的依据。已有新16px规则被回调激活的行为也须保留，胜出声明来源仍是后续实现条件，当前未将important实验接入生产。

## 2026-11-29 恢复执行与当前基线

用户已恢复长期目标。[本次只读远端回读](evidence/goal-resume-20261129.json)覆盖原28个PR：head和状态均未变化，27个仍open，#398仍closed/unmerged。#650保持`877c476`、#651保持`a2caa9d`、#657保持`0353842`；本次没有评论、关闭、合并或发布操作。此回读只更新远端身份与状态，不重授旧CI或行为验收。

根外边距实验`b39036e`仍保留完整141项及8项失败。当前在独立`codex/root-layout-origin-650`分支将修复移到#650基线，重新执行固定输入的before/candidate、构建和包回归；不会删除未解用例或排除失败来换绿色。另两路分别处理important样式与columns/content-visibility实际差异。保留用户主动16px留白规则，尚未声称新基线完整验收。

## 2026-11-25 根外边距小目标收尾后暂停

实验分支 `codex/root-layout-origin` 的[源码提交 `b39036e`](https://github.com/bubkoo/html-to-image/commit/b39036e8247c92136dae68b96cec9a63732372f5) 基于整合版 `2f5b369`。候选在用户 `onCloneNode`、`style`、`onClone` 之前处理普通水平块布局带入的根外边距与已确认的首部折叠链，保留回调主动设置的 16px 留白及变换。计划只保存弱键和基本值，不增加 Image/Canvas 预测量；采用普通样式优先级，不在回调后猜测声明来源或提高优先级。特殊元素内部布局、未处理轴的声明及选中样式均有独立控制。

最终固定三引擎 **141 项：133 通过、8 失败**；其中原 13 个默认场景 × 三引擎 **39/39**，18 个用户意图场景 × 三引擎 **54/54**，后者核对整幅透明度及独立白底原生图像。仍失败的是 `important-root` / `important-child` 各三项、Firefox `columns` 一项及 WebKit `content-visibility:auto` 一项；不将它们跳过或改阈值计为成功。原 93 项同输入对照为基线 34 通过/59 失败、首候选 82 通过/11 失败，包含后来修正的 fieldset 新回归；不同规模矩阵的总数不能直接相减当修复数。

[固定输入、原始日志、保留图像及复验入口](evidence/root-layout-candidate-b39036e/summary.json)保持每阶段失败和证据缺口。最终类型、相关源码/测试 lint 和格式检查通过。尚未完成本候选的完整构建/源码/构建包与远端 CI 验收，未创建 PR，也未抽取到 #650 独立基线；不称整个根布局问题或 #585 已完成。本次按用户“完成小目标后先暂停”的要求保存代码和证据后暂停，未使用手机或修改电脑网络。

## 2026-11-25 外部 SVG 地址探测的两项否决

临时设置私有 XML 的 `xml:base` 后读取变量，并未让浏览器的实际 `baseURI` 切到 SVG 文件；九场最终 computed 地址和错误像素均未改善。这不能证明已经建立文件环境后又被浏览器丢弃。另一组六场查询参数 clip 探针全部未满足预声明的阳性/就绪条件，Chromium 无查询页面还发出一次真实额外 HTTP；空查询 `?` 与没有查询的页面也并非同一完整地址。WebKit 撤销后两项 fetch 仅观测到 headers 200，没有读取 body，不称仍能读取内容或完整撤销成功。[47 份原件和独立复验](evidence/svg-url-rejections-20261125/summary.json)均保留，未修正输入补跑。

目前 loader 仍保存最终响应地址，缺失的是 computed 冻结前胜出声明及变量 URL token 的来源；同一 Chromium SVG 的直接声明和继承变量实际使用不同基址。上述探针未提供安全有效的判别，不能用文件/页面样式参与标志替代，也不把只增加来源字段称为行为修复。该子项继续标记未解决。

## 2026-11-25 根原点测量的能力与默认 API 边界

SVGImage 原生样式处理指令可在不增加元素或重写源属性的情况下生成测量轮廓。当前 `9c090fc2…` 的 39 场固定矩阵中，**36 场坐标与独立 XML 对照相同、校正后原生 RGBA 零差**；负外边距三场及另外六场轮廓遮挡负控均为 unknown，没有坐标零回退或生成输出。早期 15 场实际使用旧 `40b6a68f…`，此前部分输入说明误标成当前版本；原件保持不变，摘要已明确纠正，不能充作当前版本验收。

三引擎九场 PI 样式、十八场调用方 CSP 及十二场有限资源攻击控制通过，攻击资源服务器请求为零；这只覆盖固定输入。`margin-trim: block-start inline-start` 的九场均不支持该精确值，其他值没有据此被否定。[722 份原件、314 张 PNG 和独立复验](evidence/svgimage-pi-origin-20261125/summary.json)保留全部边界。

该测量还需要 Image/Canvas，不能直接加入当前承诺惰性绘制的 `toSvg` 默认路径；零尺寸、显式变换和已有绘制次数合同也必须保留，因此未作为生产修复提交。用户已明确根外边距修复应**保留 `style/onClone` 主动设置的 16px 留白**；后续纯 DOM 候选在用户回调前处理原页面带入的偏移，仍须自身完整回归和准确提交的远端检查。未进行本轮真机验证或修改电脑网络。

## 2026-11-25 #657 依赖整合后的准确检查

[草稿 #657](https://github.com/bubkoo/html-to-image/pull/657) 已普通整合 #650 的 `877c476`，新 head `0353842` 的父为 `[8fb282c,877c476]`，目标分支为 `codex/document-property-lifetime`。生产源码树严格等于该父，相对它只有九份诊断文件；相对旧 master 的生产变化属于 #650，不能继续称独立 master 补丁。新增 context 只保存原本已计算的原生/owner/probe 标量，不额外读取源对象、修改回收命令、次数、断言、跳过或原测试期限。

[新树 102 份本地原件](evidence/gc-failure-diagnostics-650-0353842/summary.json)独立核对全部阶段的 299 输入、完整 lint/构建/类型/消费者、**1300 coverage / 1181 source**（各四项既有跳过）及 **162 构建浏览器包、零跳过**。最终 Node 八项和两场浏览器控制均绑定当前 M 字节：成功时零诊断，故意强持有仍按原 false 失败，六次原回收外另有一次明确标注的诊断快照；context、ACK、after 观测和清理逐项核验。

[CI 45524225763](https://github.com/bubkoo/html-to-image/actions/runs/45524225763) 已成功，实际日志同样为 **1300 / 1181 / 162**，不是借父版或本地计数。[76 份远端原件](evidence/gc-failure-diagnostics-650-remote-0353842/summary.json)验证测试合并 `6f270dc` 的父 `[877c476,0353842]`、树 `6706b7a` 与 head 相同，以及原 ZIP 的 CRC/全部八成员摘要。Codecov 上传成功与外部 **patch / project 两项 success**分别核对。当前 head 的 CodeQL 因目标分支过滤未调度，不沿用旧 `8fb282c` 的 CodeQL 绿色。

旧 master head 的三项 Firefox 失败、原 WebKit 诊断前后变化和全部中间版本边界仍独立保存。本次通过只验证当前依赖组合和诊断行为，不据此认定旧失败的唯一根因或 #560 整体完成。PR 保持未合并草稿；未发布 npm、未使用手机或修改电脑网络设置。

## 2026-11-25 独立回收失败诊断 #657

[草稿 #657](https://github.com/bubkoo/html-to-image/pull/657) 的首个 head `8fb282c` 基于 master `f8d1c4b`，只改九份测试/诊断文件，生产源码、package 和 lock 相同。它在原回收判定失败后保存 before/heap/after，固定原布尔和断言；成功路径不发快照命令。WebKit 原生 Heap 能力按当前固定 Playwright 检测，其他引擎明确 unsupported；共享两秒预算与 session 所有权防止诊断掩盖原失败。after 只表示诊断 await 之后，只有明确 ACK 才确认快照完成；预算耗尽可能只有 unknown，不能称诊断完整。

[本地 296 份原件与独立复验](evidence/gc-failure-diagnostics-local-8fb282c/summary.json)保存 coverage **1234**、source **1115**（各四项既有跳过）、构建浏览器包 **162**通过，以及最终两场控制：一场成功不采快照，一场故意强持有仍按原判定失败。原三次回收在两场中共调用六次，另有一次明确标注的诊断快照。首轮 build/消费者等检查早于四份纯诊断字段的最终修改，最终默认/包流程的 293 输入匹配最终九文件；归档不把中间 Node 八项控制冒充最终接口。原始错误 include 合并曾带入 40 文件并捕获真实 WebKit 失败，原 false 在诊断后目标才释放；后来的 heap 没有 marker 不能恢复原持有链，更不证明问题已修。

[准确合并提交 `57ab218` 的远端回执](evidence/gc-failure-diagnostics-remote-8fb282c/summary.json)核对父 `[f8d1c4b,8fb282c]`、树与 head 相同。[CI 45522024628](https://github.com/bubkoo/html-to-image/actions/runs/45522024628)是 **coverage 1234 通过 / source 1112 通过、3 Firefox 回收失败、4 跳过**；构建浏览器包、Codecov、Coveralls 均 skipped，报告上传成功。CodeQL 45522024385 通过。三份新记录都保留 owner 的原 false、before/after alive=true、unsupported、无 heap，不能借本地绿色或 WebKit 能力解释 Firefox 持有链。原 annotation 同时有 native=true/owner=false 与 native=false/owner=false，分组 AssertionError 不足以可靠绑定 probed 参数；新摘要纠正了旧 assessment 的武断映射而不修改原件。

旧 head、CI 红色及九文件证据保持不变；另在本地核对与 #650 文档生命周期修复的依赖，新合并树尚待自身完整检查和远端验收。未改回收次数、原断言或测试期限，未使用手机、未修改电脑网络设置、未合并 master。

## 2026-11-25 来源与动画的两项反例

外部 SVG 的新固定矩阵否定了按样式策略统一选择测量文档基址的方案。Chromium 同一个 SVG 中，直接属性/行内 URL 的原生结果来自页面基址，继承变量中的 URL 却来自文件基址；现有 `file/page` 样式参与标志不能替代 URL 来源判断。候选把 Chromium 的差异从 **1200 增至 7200 通道**，新增六列错误；Firefox **8400→8400**、WebKit **12000→12000**，没有改善。精确属性选择器、绝对地址、重定向、xml:base 等控制与完整失败均保留。[90 份原件、六组原生截图对照及独立重算](evidence/svg-measurement-base-20261125/summary.json)没有修改生产代码；后续必须保留胜出声明及变量中 URL token 的来源，不能从最终绝对地址反猜。

无脚本的简单动画相位方案同样未通过：三引擎 33 场有效数值时间用例中 **21 通过、12 失败**。两个回调模式的六场本来与原生零差，候选却把应为 15px 的位移变成 10px、各新增 400 通道差；`updateTiming` 与 `setKeyframes` 也分别错 400/800 通道。[189 份原件和 106 张 PNG 的独立复验](evidence/animation-css-phase-20261125/summary.json)同时保留两个百分比时间拒绝场景，以及一场 Firefox unsupported 后误继续的无效 harness 记录；后三场不混入 33 场计数。源码/URI 未变，不把基本正例通过称为完整动画修复。

## 2026-11-25 XML 样式就绪条件

同一 Firefox 文档在 DOM 字节不变时，确实出现同步样式为空、根尺寸 0，随后原生 ResizeObserver 正尺寸通知到达、样式有效的变化；固定五场中四场观察到此变化。强制等待 observer 的旧协议仍令 Chromium 在样式已有效时超时，没有输出 SVG。[旧八场与 15 份独立 PNG 复验](evidence/native-xml-resize-ready-20261125.json)保留原失败，不用延长 guard 或重复运行替代解释。

新条件协议只在同步样式无效时等待原生通知，**三引擎 × 四类场景共 12/12 精确像素一致**：普通动画、高优先级伪元素/data LINK、URI 身份、回调修改负延迟。11 场直接采样；唯一 Firefox 同文档空样式转有效后采样，observer 明确 disconnect。六场非空 LINK 的地址逐字保留；另一个未挂载负控在原 2.5 秒 guard 后清理、没有 SVG。无 rAF、Animation.ready、轮询、失败重试或空样式回退。[原始输入、完整消息和独立 PNG 复验](evidence/native-xml-conditional-ready-20261125.json)仅验证新协议，未修改生产实现，不称动画修复前后验收或通用安全证明。

## 2026-11-25 调用方安全策略兼容性

新增 **三引擎 × 三种页面策略的九场固定控制**：当前 UMD `9c090fc2…` 静态导出全部得到 800 个红像素；新 nonce/srcdoc/XML 测量仅三场不限制脚本的页面成功。`script-src 'none'` 和另一 nonce 的六场均被继承策略阻止，原 2.5 秒 guard 到期。新 meta 不能放宽调用方已有策略，[浏览器错误、当前 API PNG 与清理原件](evidence/xml-inherited-csp-20261125.json)已封存。因此即使条件采样的 12 场通过，也否决直接接入默认导出流程；原无脚本同源 Blob 路线的 HTTP 逃逸反例同样保留。当前 449 运行时、测试及产物输入逐项未变；未操作手机或修改电脑网络设置，动画缺陷仍待生产修复。

## 2026-11-25 动画方案的 URI 回归与 XML 等待定位

重编码样式资源的动画候选已停用，未提交为修复。三引擎固定对照中，原生截图和默认导出均为 **800 个红像素、零差**；只把 LINK 的 data URI 换为内容完全相同的另一种合法编码，导出就变成 **800 个蓝像素、1600 通道差**。原 `link[href="原URI"]` 属性选择器观察到身份变化，源 DOM/动画状态保持不变且 HTTP0。[24 份原件与独立 PNG/字节复验](evidence/data-css-uri-identity-20261125.json)证明“保留 data scheme/内容”不足以保真；此控制使用根 UMD `9c090fc2…`，不冒充独立动画分支的前后修复验收。

原 XML 探针的 Chromium/WebKit guard 已有具体定位：字体、图片、load、XML 类型和源校验均完成，分别卡在第二次/第一次离屏 rAF。保留原攻击 SVG、原 2.5 秒 guard、fresh nonce，改用独立同步布局协议后三引擎完成相同有界安全正负控：Goodfont loaded1、Badfont 拒绝、data 图 4×4、HTTP marker0/攻击脚本0、调用方状态未变，所有 frame/浏览器/服务器清理。[新阶段/导航原件](evidence/xml-phase-security-diagnostic-20261125.json)不回写旧 guard，也不否认旧动画 x49/x7 反例。后续保持 URI 的 native XML 动画采样原型尚在验证，未接入生产或宣称通用安全、完整修复。

## 2026-11-25 CSS 动画重启缺陷与 XML 测量负例

当前根运行时 UMD `9c090fc2…` 的纯色、无文字/资源对照确认了一个新快照缺陷：源 CSS 动画已由 Web Animations API 暂停在 500ms、当前位移 10px，但子树内保留的 `@keyframes` 在 SVGImage 中重新从初态呈现。三引擎各默认导出及冻结 capture 共 **6 份输出均差 800 通道**；外置关键帧、纯 JS 动画和 CSS paused/负 delay 的 **18 份控制输出零差**。12 场源 DOM/CSSOM/动画状态前后相同，449 输入不变。[原始 PNG、SVG、运行脚本及独立像素复验](evidence/animation-root-before-20261125.json)只证明当前根代码修复前状态；独立修复分支尚在处理伪元素及高优先级规则，不称已修复或 #585 整体完成。

根原点测量另尝试受控父 realm、nonce 脚本及 opaque data XML 子 frame。Firefox 的真实 XML/受限资源控制通过，但可信测量脚本自身令 `:has(script)` 的坐标从 SVGImage 的 x7 变为 x49；仅删除脚本自身可修复静态选择器控制，保留源动画后仍是 XML x49 / SVGImage 初帧 x7。Chromium/WebKit 未在原 2.5 秒 guard 内完成正控，HTTP0 仍为 unknown，且原 driver 没采 frame navigation，不补造记录。[13 项原始 payload 及索引](evidence/nonce-data-xml-negative-20261125.json)独立保留；未运行旧39场或当前 UMD 的坐标集成，未接入生产、未改电脑网络或使用手机。

## 2026-11-25 独立修复、当前整合检查与远端结果

取消原因修复已直接基于 master 拆为[草稿 #654](https://github.com/bubkoo/html-to-image/pull/654)，head `b652860`。SVG 环境的同测试固定对照为 **60 失败 / 33 通过 → 93 通过**；公开 API 与图片解码另一个独立基线为 **48 失败 / 36 通过 → 84 通过**，不能合并两组失败数。修复保留 `null`、`false`、`0`、空字符串等取消原因的身份，并覆盖待决操作和晚到解码。完整本地检查在最终纯格式修改之前为 **1411 coverage / 1292 source / 162 包**通过（各 4 项既有跳过）；格式修改后仅复核 AST/产物边界、84 新例及 40 项已有渲染例，不冒称重复完整检查。[207 份固定输入与失败前后证据](evidence/cancellation-reasons-master.json)已独立封存。我们自己的旧堆叠 #652 已于 **2026-11-24 21:32:30 UTC 关闭、未合并**，由 #654 取代；`3c0ec09` 分支及原失败记录仍保留，关闭不代表回收失败已解决。

#654 的[准确 head CI](https://github.com/bubkoo/html-to-image/actions/runs/45489531716)为 **1411 coverage 通过 / source 1291 通过、1 WebKit 失败、4 跳过**；失败是 `svg-fragment-lifetime.test.ts:44` 的源文档 WeakRef 仍存在，图片断言、包测试和 Codecov 未执行。CodeQL 通过。[远端两项独立修复原始回执](evidence/master-independent-fixes-remote.json)保留实际合并测试的父提交和树身份。静态[SVG 所有权复核](evidence/svg-fragment-owner-b652.json)没有找到最终结果显式强持有源文档的路径，但这不证明实际回收，也不把旧[纯 HTML 案例](evidence/html-capture-owner-3c0ec09.json)的早退路径套用于 SVG。

[草稿 #653](https://github.com/bubkoo/html-to-image/pull/653) 的 `5b074c4` 只更新两个开发依赖声明及必要锁图，显式 pnpm 依赖图使用 minimatch 11.0.9；npm 11.21.1 自带的 10.2.5 副本仍在受影响范围，不称整机零漏洞，也不增加强制覆盖。[CI 45488840651](https://github.com/bubkoo/html-to-image/actions/runs/45488840651)为 **1234 coverage 通过 / source 1113 通过、2 Firefox 失败、4 跳过**：`font=false, opened=true` 原生参考先通过、held 失败；`font=true, opened=true` 原生参考先失败，held 未执行。包和 Codecov 未执行，CodeQL 通过；本地通过不能替代这次远端失败。

[草稿 #655](https://github.com/bubkoo/html-to-image/pull/655) 的 `5fcd839` 修正 GC 命令等待目标 iframe 的方式。实际 Vitest provider 的对照证明：缺失命名 runner 时，旧等待可能选中先到的无关 frame；候选明确等待 `data-vitest` runner，并在原单次 GC 前释放 frame handle。没有增加回收次数、重试、超时或跳过，也不据此反推旧失败的唯一原因。[CI 45491737937](https://github.com/bubkoo/html-to-image/actions/runs/45491737937)仍为 **1234 coverage 通过 / source 1112 通过、3 Firefox 回收失败、4 跳过**，包和 Codecov 未执行；CodeQL 通过。[准确 head 远端证据](evidence/gc-runner-frame-controls-remote.json)明确保留 owner/native 负对照差异。

#650 仅整合该 runner 工具后的新 head `877c476`，21 个运行时文件逐字节不变。本地默认流程曾为 **1299 通过 / 1 Firefox 原生截图准备超时 / 4 跳过**，发生在库导出之前；独立 source **1181 通过 / 4 跳过**、包 **162 通过**，[原始本地失败](evidence/document-property-lifetime-runner-recheck.json)保留。[新 head CI 45496161113](https://github.com/bubkoo/html-to-image/actions/runs/45496161113)实际为 **1300 coverage / 1181 source / 162 包通过**（各 4 项既有跳过），CodeQL 通过；[新旧 head 与合并树回执](evidence/document-property-lifetime-877-remote.json)独立核验。旧 `25e8381` 本来也绿，不叙述成旧红到新绿；#650 保持未合并草稿，不宣称普遍稳定或整项完成。

主工作区 `854fa0a` 已整合取消、开发依赖和 runner 工具，仍保留 #651 的严格原生绘制失败。默认 **1638 通过 / 2 WebKit 失败 / 45 跳过**；独立源码 **1519 通过 / 2 失败 / 45 跳过**；构建包 **176 通过 / 2 原生滚动组失败 / 2 不支持**。447→449 输入只增加两份 runner helper、修改其配置，生产与生成文件 hash 不变；此前 **1636/4** 到此次 **1638/2** 是两次运行观察，不作严格因果归因。[601 成员整合证据](evidence/integrated-current-checks-20261125.json)保留四轮失败与准确截图来源。严格字形、内阴影及 DPR2 分数坐标边界没有放宽。

#651 的 `b921bf7` 因父分支更新产生冲突，没有 CI/CodeQL 测试运行；旧合并 ref 属于 `6c130b8`，不能当成本轮。新 `a2caa9d` 普通合入 #650 的 `877c476`，只保留已有两项配置导入，整棵树与第一父 `3c53fba` 相同、449 输入未变，PR 已恢复可合并。[CI 45501931582](https://github.com/bubkoo/html-to-image/actions/runs/45501931582)准确测试合并父 `[877c476,a2caa9d]`，coverage **1639 通过 / 1 Chromium 字形失败 / 45 跳过**；源码后半段、包及 Codecov 未执行，堆叠 base 未调度 CodeQL。这轮不是回收或 FrameDetached 失败。尺寸标签的“diff 超过 20000 行”另列为标签自动化失败，不当成 CI 断言。[本轮冲突与远端原始记录](evidence/native-scroll-a2-remote.json)单独保存，后续运行回执置于证据分支，#651 的已测源码 head 保持 `a2caa9d`。

尺寸标签的执行支撑缺陷已拆为[草稿 #656](https://github.com/bubkoo/html-to-image/pull/656)，基于 master `f8d1c4b`，head `172b95e`。旧 action 在排除锁文件前读取整份 diff，超过 20000 行即失败；候选完整分页读取文件 metadata，保留当前忽略、重命名和六档阈值，读失败、数据不完整或 head/base 变化时不写标签。去掉无需使用的 checkout，app-token 配置不变。[精确脚本 47 项验证及实际 128 文件只读数据](evidence/pr-size-pagination.json)通过，实际标签写入为零。[准确 head 远端回执](evidence/pr-size-pagination-remote.json)核验 CI 45504036605、CodeQL 45504036411 成功，coverage **1234**、source **1115**（各 4 项既有跳过）、包 **162**通过。此 PR 没有改应用源码、package 或 lock，不能用本轮绿色解释或推翻 #653/#654/#655 的原生/held 失败。新版 `pull_request_target` 尚未进入事件的 base 分支，旧标签流程的成功不作为新版已执行或已部署证据；#651 的严格像素失败仍保留。

四小时等待后，于 **2026-11-24 22:23:42–22:24:56 UTC** 在锁屏 iPhone 的镜像中完成当前整合 UMD 真机子集：**14/14** 取消原因身份、真实已加载字体/移除源 iframe 后输出、默认 160×80 PNG 的 **6400 红 / 6400 蓝像素**均通过。原生指针点击 `_blank` / `noopener` 链接后新标签页显示红蓝图片；返回原页再点击清理，两次事件均 `isTrusted:true` 且激活有效，activeURL 为空、自有 frame/renderer/snapshot 为零，记录实际撤销同一 Blob URL。没有另做 revoke 后 fetch 探针。[手机原始 JSON、仅自有页面截图及指纹](evidence/ios-integrated-acceptance.json)绑定 HTML `204f0f43…`、UMD `9c090fc2…` 和全部 449 输入。字体控制显式使用 3 次稳定化，不扩大为默认首帧、设备 GC、ESM/完整套件或原生像素保真；也不将混合整合版子集称为独立 #654 分支完整验收。

长地址逐键输入排队后已退出重连，改用[三引擎核验的 247 字入口](evidence/ios-offline-bootstrap.json)加载[冻结页](evidence/ios-offline.html)。手机需要一次公开 GitHub HTTPS 加载，不称全会话零网络；没有完整手机网络跟踪。仅关闭自建验证标签页，选回原用户标签；Mac 剪贴板、输入法恢复，私有备份删除，镜像已退出。#398 的可信点击/新页/清理缺口现已补齐，原 PR 仍 closed/unmerged，未执行旧 PR 状态或评论操作。未改电脑网络配置、未发布 npm。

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

另一个原生滚动状态原型保留在 codex/native-scroll-snapshot 的 b9e9d5b，存在两个严格 WebKit 源像素失败，未进入本尺寸修正。

更新于 2026-11-11。按创建 [PR #603](https://github.com/bubkoo/html-to-image/pull/603) 前的 52 个开放 PR 编号逐一登记。`master` 已包含 V2，尚未发布 V2 到 npm。已向下节 22 个 PR 回复具体证据并关闭；无关的 #517 也已说明后关闭。其余“关闭”仍为建议动作，不能当作已完成。旧分支的补丁不能因 CI 变绿就直接合并到 V2。

## 2026-11-25 剩余 28 项的当前处置索引

此索引合并后续验收进展；下方按日期保留的旧记录仍是当时状态。#632/#633 的合并状态及原 #398 的关闭未合并状态已[重新只读回读](evidence/triage-index-state-readback-20261125.json)。这次回读没有重跑历史 CI 或使用手机。

本轮重新核对全部 28 个旧 PR 的原需求、head 与现行代码/测试；锁文件项复核同一 head 的既有归档。下面是当前处置路径；完整 head、来源和边界见 [审计索引](evidence/open-pr-current-audit.json)。本轮 SVG 变换修复及真实字体新验收仍以候选的真机/远端记录为准；旧 PR 未被评论或关闭。“核心等价”不代表所有原应用或旧平台都已复测。

| PR | 原需求 / 当前处置 | 主要证据 | 未覆盖或待定条件 |
| --- | --- | --- | --- |
| [#585](https://github.com/bubkoo/html-to-image/pull/585) | 克隆、资源、iOS、SVG、缓存、尺寸和性能整体提案，按独立缺陷处理。#637 的样式子集已过源码与真机门禁。 | [样式证据](evidence/svg-native-style-scope.json)、[变换资源](evidence/transformed-svg-resources.json) | 用户已选当前浏览器页面保真；受限 CSP、不可读规则、文件 CSS/字体、重定向与更广嵌套仍开放，不整体移植原提案。 |
| [#581](https://github.com/bubkoo/html-to-image/pull/581) | SVG text 的 font-family 属性应选择并嵌入真实网络字体。核心等价，补齐真实字形验证。 | [svg-font-glyphs.test.ts](../test/browser-unit/svg-font-glyphs.test.ts) | 含直接 SVG 根入口；原中文字库字节、完整原应用及旧平台未整体复测；不移植附带工具链/参考图改动 |
| [#577](https://github.com/bubkoo/html-to-image/pull/577) | repeating-linear-gradient 经样式序列化仍重复。核心等价。 | [svg-style.test.ts](../test/browser-unit/svg-style.test.ts) | 当前回归核对多个实际色块；不把原补丁 cssText 字符串断言当全部视觉证明 |
| [#575](https://github.com/bubkoo/html-to-image/pull/575) | SVG 后代应获得计算后的 CSS 变量值。核心等价。 | [svg-style.test.ts](../test/browser-unit/svg-style.test.ts) | 原 Recharts/MUI sandbox 未整体验收；本次网页工具未能访问该链接，若需同项目验收需可导出源码/样式 |
| [#574](https://github.com/bubkoo/html-to-image/pull/574) | 更新旧 Rollup 3.x 锁文件依赖。已被现行工具链替代，不移植旧锁。 | [maintenance-dependency-review.json](evidence/maintenance-dependency-review.json) | 只证明该旧 bump 的目的与现行安装树；不代表完整依赖安全审计 |
| [#568](https://github.com/bubkoo/html-to-image/pull/568) | srcdoc iframe 中的跨 realm 子元素不能被 instanceof 丢弃。核心等价；相关文档字体缺陷已由 #623 修复。 | [iframe-fonts.test.ts](../test/browser-unit/iframe-fonts.test.ts) | 不可读跨源 iframe、纯 JS FontFace 字节不在范围 |
| [#560](https://github.com/bubkoo/html-to-image/pull/560) | SPA 不应被模块全局缓存无限持有图片/字体。使用 capture/renderer 生命周期替代全局 clearCache；#625 修复文档持有。 | [resource-policy.test.ts](../test/browser-unit/resource-policy.test.ts) | 不宣称浏览器 HTTP 缓存被清空、强制 GC 或原 20 MB SPA 内存压力已复现 |
| [#540](https://github.com/bubkoo/html-to-image/pull/540) | 旧锁中的 pbkdf2 3.1.2 升级。相关旧依赖已移除，不重新引入旧测试链。 | [maintenance-dependency-review.json](evidence/maintenance-dependency-review.json) | 不代表无关依赖不存在其他问题 |
| [#533](https://github.com/bubkoo/html-to-image/pull/533) | 后台导出不应强制等待 requestAnimationFrame。已有路径不等待 RAF，不增加重复等待开关。 | [renderer.test.ts](../test/spec/renderer.test.ts) | 只证明库内路径；不保证浏览器或系统不暂停后台页面 |
| [#511](https://github.com/bubkoo/html-to-image/pull/511) | 禁用字体字号缩小以保留字形和换行。#621 已移除全局取整/缩小，不新增 opt-out 开关。 | [font-metrics.test.ts](../test/browser-unit/font-metrics.test.ts) | 不外推全部原段落、字体、旧浏览器组合 |
| [#504](https://github.com/bubkoo/html-to-image/pull/504) | 图片解码、SVG/HTML 图片处理、异步错误恢复。保留 V2 独立实现；#619 已补齐异步错误回调等待。 | [image-errors.test.ts](../test/browser-unit/image-errors.test.ts) | 不按整体重构已移植或所有原应用图片问题已解决处理 |
| [#499](https://github.com/bubkoo/html-to-image/pull/499) | 读取现代 SVG use href。核心等价，#627 补齐空 href 优先级等边界。 | [svg-use.test.ts](../test/browser-unit/svg-use.test.ts) | 复杂外部样式/重定向语义仍按独立 SVG 边界处理 |
| [#498](https://github.com/bubkoo/html-to-image/pull/498) | Safari 图片初次绘制缺失，提出多次延时重绘。保留显式 stabilizationAttempts，拒绝按图片数写入共享重绘计数。 | [renderer.test.ts](../test/spec/renderer.test.ts) | 原应用的可运行 DOM、图像/字体字节、设备与复现步骤缺失；不宣称固定等待能解决全部 #461/#556/#569 |
| [#482](https://github.com/bubkoo/html-to-image/pull/482) | 字体/图片嵌入出错后继续。不采用无条件吞错；保留诊断/占位与用户错误拒绝。 | [image-errors.test.ts](../test/browser-unit/image-errors.test.ts) | 资源解析器或用户回调失败必须可见；不把缺失内容当无条件成功 |
| [#473](https://github.com/bubkoo/html-to-image/pull/473) | usePageCss、大页面输出分片与性能。原 head 已实测；#629 仅解决明确的复制开销，不整体移植。 | [pr473-historical-controls.json](evidence/pr473-historical-controls.json) | 页面 CSS 模式/新分页 API 未实现；原实现先解码整图且宽度被缩放，缺少大 DOM 样本及内存/尺寸目标 |
| [#451](https://github.com/bubkoo/html-to-image/pull/451) | 视频原始比例与显示区域比例不同导致变形。#617 独立修复原始帧尺寸，真实 iPhone contain 对照通过。 | [video.test.ts](../test/browser-unit/video.test.ts) | 未复测全部 object-fit、流媒体/CORS、播放时序及高 DPR 成本 |
| [#443](https://github.com/bubkoo/html-to-image/pull/443) | 不同 URL 需要不同 RequestInit。以 resources.resolve 替代第二套生成器 API。 | [resource-policy.test.ts](../test/browser-unit/resource-policy.test.ts) | 受控私有 Cookie 图片与公开图/字体双源已验证；原业务 URL/登录及完整 fixture 未取得，resolver 自行管理请求选项和 signal |
| [#442](https://github.com/bubkoo/html-to-image/pull/442) | 图片与公开字体的凭据配置不同，并报告 iOS 空白。URL/kind resolver 覆盖混合凭据核心需求；原 iOS 故障保留条件。 | [resource-policy.test.ts](../test/browser-unit/resource-policy.test.ts) | 原私有资源 URL、CORS 响应、凭据和完整故障 fixture 未验；include 不是所有 iOS 请求的统一要求 |
| [#430](https://github.com/bubkoo/html-to-image/pull/430) | 缓存进行中的请求避免短时间重复加载。核心等价；#622 另消除 WebKit 副本的额外原生请求。 | [resource-policy.test.ts](../test/browser-unit/resource-policy.test.ts) | 缓存限单次捕获，不承诺跨捕获响应永不变化 |
| [#427](https://github.com/bubkoo/html-to-image/pull/427) | 外部 SVG use 的引用可以导出。基础与传递属性依赖已由 #627 覆盖；变换阶段修复 #632 已合入。 | [svg-dependencies.test.ts](../test/browser-unit/svg-dependencies.test.ts)、[变换资源验收](evidence/transformed-svg-resources.json) | 已确定跟随当前浏览器页面；外部 CSS/字体及 attribute/inline 相对 paint 的来源与重定向仍开放，不按任意 sprite 已完成 |
| [#409](https://github.com/bubkoo/html-to-image/pull/409) | CSS 尺寸、canvasWidth/Height、pixelRatio 输出一致。#618 修复零值/NaN；不采用重设 canvas 属性破坏 DPR 的旧补丁。 | [dimensions.test.ts](../test/browser-unit/dimensions.test.ts) | 原个人项目设备/完整 fixture 未复验；不是任意超大画布的保证 |
| [#408](https://github.com/bubkoo/html-to-image/pull/408) | 保留可见滚动位置。#630/#631/#633 已合入；#633 的二维 flex 与受支持块流 fixed/absolute 已完成 55 输入真机原生像素对照及准确 head 的远端门禁。 | [positioned-scroll.json](evidence/positioned-scroll.json)、[真机原生对照](evidence/ios-native-positioned-9584645.json) | 捕获树外 absolute 坐标、水平文本/inline/contents/float/sticky、auto 边距/部分伪元素、竖排仍有边界；原生滚动条候选 #651 未合并且严格像素门禁失败，不称整项完成 |
| [#407](https://github.com/bubkoo/html-to-image/pull/407) | 把额外 CSS 放进输出副本。使用 onClone 插入 style 的现有原语，不新增 extraStyleContent。 | [scrollbar-extension-probes.json](evidence/scrollbar-extension-probes.json) | 自定义 CSS 注入不等于源原生滚动条外观/位置已保留 |
| [#401](https://github.com/bubkoo/html-to-image/pull/401) | 应调用并等待 decode，而不是覆盖方法。核心等价；保留可用图片 decode 拒绝不悬挂的边界。 | [renderer.test.ts](../test/spec/renderer.test.ts) | 图片可解码不等于所有 WebKit foreignObject 首绘问题已解决 |
| [#400](https://github.com/bubkoo/html-to-image/pull/400) | 允许配置 fetch cache:no-cache。已有 fetchRequestInit.cache，不新增 cacheDisable。 | [resource-policy.test.ts](../test/browser-unit/resource-policy.test.ts) | 真实请求/重新验证指令已验；不强制假定默认 HTTP 缓存会命中 |
| [#398](https://github.com/bubkoo/html-to-image/pull/398) | Blob PNG 在新标签页预览。README helper 与三引擎交互已验；锁屏 iPhone 镜像中的可信点击、新 PNG 标签及返回清理已补齐。保留单数 toBlob API。 | [桌面交互](evidence/blob-preview-browser-checks.json)、[已完成的真机子集](evidence/ios-integrated-acceptance.json) | 真机范围限整合 UMD、默认 160×80 PNG 和记录设备；没有另做 opener runtime 或 revoke 后 fetch 探针，不扩大为完整 iOS 套件 |
| [#393](https://github.com/bubkoo/html-to-image/pull/393) | 支持 SVG use href 属性。核心等价，现代/旧命名空间及优先级有回归。 | [svg-use.test.ts](../test/browser-unit/svg-use.test.ts) | 同 #499 的属性级结论，不扩大为全部外部 SVG 样式兼容 |
| [#376](https://github.com/bubkoo/html-to-image/pull/376) | 允许额外伪元素，尤其非标准滚动条。不把通用伪元素列表等同于滚动条完成；继续原生外观验证。 | [scrollbar-extension-probes.json](evidence/scrollbar-extension-probes.json) | 按 #345 保留源轨道/滑块外观和位置的明确要求验证；非标准伪元素有引擎差异 |

下文较早的分组/候选计数是历史记录；与本表冲突时，以本表链接的已验证范围和后续完成报告为准。外部 SVG 输出语义、原生滚动条保真及真机 Blob 链接物理点击仍保留明确待定条件，不因表中编号齐全就当作长期目标已完成。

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

原需求复核：#408 关联 [#81](https://github.com/bubkoo/html-to-image/issues/81) 与 [#345](https://github.com/bubkoo/html-to-image/issues/345)。#81 的关闭来自 stale 机器人，不等于修复；其原 sandbox API 为 HTTP403、预览为 HTTP400。#345 已明确要求颜色、尺寸、轨道/滑块外观和位置，撤回此前要求用户缩减范围的选择。现有部分布局修复不等于两个 Issue 整体解决。
