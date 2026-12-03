# V2 Issue / PR 回应台账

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

更新于 2026-11-11。用途是准备后续 Issue 和 PR 回复；已合并与后续修复候选应按各行证据分别核对。V2 已通过 [PR #600](https://github.com/bubkoo/html-to-image/pull/600) 合并到 `master`，尚未发布 V2 到 npm，不能把合并等同于发布。测试与修复项的完整对应关系见 [v2-regressions.md](v2-regressions.md)；开放 PR 的逐项处理建议见 [open-pr-triage.md](open-pr-triage.md)。

“本地覆盖”只表示所列场景有对应回归并通过验证；“部分覆盖”表示不能按原帖的全部范围宣称解决。后续修复候选须合并后才能称为 `master` 已修复。回复前应重新核对主分支代码、测试结果和远端 CI。

[PR #600](https://github.com/bubkoo/html-to-image/pull/600) 已在 2026-11-02 用 rebase 方式合并，保留 V2 的 `BREAKING CHANGE` 记录。首次 `pull_request` CI 对包含 `ebe06a2` 的测试合并提交运行，因下拉框固定参考图的 Linux 字体差异失败；修复后在 [run 40830985559](https://github.com/bubkoo/html-to-image/actions/runs/40830985559) 完整通过 PR head 校验、Karma、三浏览器行为、构建产物与 Codecov 上传。最终 PR head `ba99c76` 的三浏览器 CI、CodeQL 和 Codecov 也通过；`pull_request` 校验确认测试合并提交的第二父提交是 PR head。

| 对应讨论 | 原问题与根因 | 当前分支已做的事 | 证据和回复边界 |
| --- | --- | --- | --- |
| [PR #376](https://github.com/bubkoo/html-to-image/pull/376) / [PR #407](https://github.com/bubkoo/html-to-image/pull/407) | 需要自定义伪元素及附加 CSS；默认伪元素的背景图也被漏过资源阶段。 | 附加 CSS 使用现有 onClone；候选补齐 CSS 样式规则内背景/遮罩直接 URL 的嵌入，不新增重复选项。 | **独立缺陷候选**：旧源码六项像素回归失败、候选六项通过，本地 210/272/117 与构建/类型/tarball 通过；grouped/relative URL、去重与源不变控制；import 不展开、字体策略不改；源码 `58de76f` 真实 iPhone Safari 23/23 通过；#626 已合入 master，PR/主分支 CI、CodeQL 与 PR Codecov 均通过。原生滚动条外观与滑块位置仍待实际源对照验证，不能称 #345 全部修复。 |
| [PR #585](https://github.com/bubkoo/html-to-image/pull/585) 的 SVG 子集 / [PR #427](https://github.com/bubkoo/html-to-image/pull/427) / [PR #499](https://github.com/bubkoo/html-to-image/pull/499) / [PR #393](https://github.com/bubkoo/html-to-image/pull/393) | 引用符号的兄弟依赖丢失，跨文档 ID 混淆；空 modern href 错误激活 legacy，筛选后的定义被重新导入。 | #627 已递归补齐属性/行内样式引用，按源文档分配外部 ID，复用资源缓存；补齐 image/feImage、相对资源地址和无片段 use。 | **独立缺陷已合入 #627**：旧源码 29/42 失败，候选三引擎 42/42 通过；真实 HTTP 的嵌套/循环/重叠引用、相对图片、冻结快照与源不变控制。本地完整 220/302/120、lint/构建/类型/tarball 通过（源码另 1 项既有 GC 跳过），源码 `180ff94` 真机 24/24 通过；#627 已合入 master，PR/主分支 CI、CodeQL 与 PR Codecov 通过，见 svg-reference-dependencies.json。外部样式表/字体及 #585 其他设计不作完整解决声明。 |
| #585 外部 SVG 样式后续核对 | 独立 SVG 图片不等于当前浏览器页面；文件与主页面规则存在引擎差异。 | 用户已选当前页面保真；#637 按实际作用域计算样式、冻结规则并隔离资源加载。 | **#637 源码验收通过**：28 组原生场景，105 定向，922/803/147 完整检查；真机 56 截图对照、4 控制、33/33 冒烟，源码 CI/CodeQL/Codecov 通过。见 [证据](evidence/svg-native-style-scope.json)。最终证据 HEAD 合入前核验；受限 CSP 完整保真、外部文件 CSS/字体、重定向等仍开放。 |
| [PR #473](https://github.com/bubkoo/html-to-image/pull/473) / #585 的样式复制性能 | 页面 CSS 和逐节点计算样式的体积/开销不同；原分片仍先解码完整图片。V2 还把 iframe 类型识别放在每个无关属性前重复执行。 | 实际运行原 head，归档 17000px 宽缩放、20000px 高分片及媒体查询行为；候选仅调整类型判断条件顺序。 | **独立性能修复已合入 #629**：配对 401 节点样例的捕获中位数降低约 8%–30%，三引擎完整 SVG 字节一致，源码/构建包完整检查通过；源码 `c2f78c1` 真机配对 135→124ms 且 SVG 字节相同、构建包完整 24/24 通过，PR/主分支 CI、CodeQL 与 PR Codecov 均通过，合并 b9f2dfd。历史页面 CSS 模式在该样例确有体积与耗时收益；任意页面保真、完整解码和内存上界仍未证明，见 style-copy-performance.json / pr473-historical-controls.json。 |
| [PR #398](https://github.com/bubkoo/html-to-image/pull/398) | 需要用 Blob 快速查看导出结果；原例无 URL 释放，标题 toBlobs 与实际单数 API 不符。 | README 用现有 toBlob 生成可点击的 PNG 链接，返回删除链接及 revokeObjectURL 的清理函数；null Blob 拒绝。 | **已补齐所列交互缺口**：原样 helper 桌面三引擎通过；[已保存的整合 UMD 真机子集](evidence/ios-integrated-acceptance.json)含可信点击、红蓝 PNG 新标签、返回原页和同 URL 撤销。限默认 160×80 PNG 与记录设备；没有独立 opener runtime/revoke 后 fetch 探针，不扩大为完整 iOS 套件。原 PR closed/unmerged，未执行状态修改。 |
| [PR #540](https://github.com/bubkoo/html-to-image/pull/540) | 旧 pnpm lock 的 pbkdf2 3.1.2 → 3.1.3。 | 现有 Vitest 工具链已移除该依赖，无需移植旧 lock。 | **已由现有工具链取代**：移除提交 e32e74c；当前 lock 无 pbkdf2、完整安装树无此包，见 maintenance-dependency-review.json。 |
| [PR #574](https://github.com/bubkoo/html-to-image/pull/574) | 旧 lock 的 Rollup 3.12.0 → 3.30.0。 | 现有工具链仅安装 Rollup 4.67.4，高于两个官方公告对应的 4.x 修复版本，不改依赖锁文件。 | **已由现有工具链取代**：官方范围、lock hash、安装树及 currentScript IMG/SCRIPT 生成代码、越界输出拒绝结果见 maintenance-dependency-review.json；不宣称全依赖安全。 |
| [PR #430](https://github.com/bubkoo/html-to-image/pull/430) / [Issue #429](https://github.com/bubkoo/html-to-image/issues/429) | 并行资源不能只缓存完成结果；WebKit 副本原生加载还会绕过缓存。 | V2 的 capture 内 Promise 缓存已存在；已随 #622 合入 master，改用私有无窗口文档，统一嵌入相对图片 URL。 | **已合入 #622，真机 20/20**：真实 HTTP 下 WebKit 修复前多 3 次原生请求，修复后为 0；重复图片、CSS 背景和冻结输出共用一次请求；新增节点及 iframe HTML/SVG 相对地址保留像素且不修改源。 |
| [PR #560](https://github.com/bubkoo/html-to-image/pull/560) | 长期全局图片/字体缓存影响 SPA 资源生命周期。 | 无全局响应缓存；每次 capture 独立，显式 dispose 释放库引用并阻止复用。 | **资源契约已复核；源文档修复已合入 #625**：HTTP 内容红→蓝→绿在新捕获中更新、释放后拒绝复用。进一步复现快照的源文档及释放回调环境持有；候选在旧源码 11 项失败、修复后 11 项通过，三引擎独立文档 GC 和输出覆盖，WebKit 原生 iframe GC 保留对照边界。本地 208/266/114（源码另 1 项有界跳过）、构建/类型/tarball 已过，源码 `6c7de81` 真机输出 22/22 通过（不声称原生 GC），PR/主分支 CI、CodeQL 和 PR Codecov 均通过，不宣称原 SPA 内存压力已复现。 |
| [PR #400](https://github.com/bubkoo/html-to-image/pull/400) | 请求需要控制浏览器 HTTP 缓存。 | 使用现有 fetchRequestInit.cache，无需 cacheDisable。 | **已有契约复核**：cache:no-cache 的真实新 GET、重新验证指令和蓝色像素；不依赖浏览器默认缓存命中，冻结选项不变。 |
| [PR #443](https://github.com/bubkoo/html-to-image/pull/443) / [Issue #503](https://github.com/bubkoo/html-to-image/issues/503) | 不同 URL 需要不同凭据与请求配置。 | resources.resolve 返回 Blob 或 undefined 回退正常 fetch；resolver 管理自己的选项、状态检查和 signal。 | **已有契约复核**：双源私有 cookie 图片、无凭据公开图片/字体像素和实际请求凭据；全局 include 为失败对照。无需并行的 RequestInit 生成器 API。 |
| [PR #442](https://github.com/bubkoo/html-to-image/pull/442) / [Issue #361](https://github.com/bubkoo/html-to-image/issues/361) | 字体与图片可能需要不同凭据，原帖还报告 iOS 空白。 | 上述 URL/kind resolver 支持受控混合凭据；不把 include/cacheBust 当通用 iOS 修复。 | **部分覆盖**：受控混合凭据 fixture 可验证；原应用 URL/CORS/完整 fixture 缺失，全部空白问题仍未证明解决。 |
| 资源复核中新发现的 iframe 错误吞掉问题 | 同源 iframe body 克隆位于宽 catch 内，用户回调错误触发静默回退。 | 仅捕获访问不可读文档的错误，递归克隆和回调失败原样传播。 | **已合入 #622**：三引擎修复前均吞掉 callback Error，修复后核对同一 Error 对象；源 URL 保持不变。 |
| [PR #511](https://github.com/bubkoo/html-to-image/pull/511) / [Issue #415](https://github.com/bubkoo/html-to-image/issues/415) | 计算字号被 `floor(...) - 0.1` 改写，小数字号显著缩小，文本换行和字形位置偏离源页面；历史 #270 曾用此法绕过 #132 的末词换行。 | 已随 #621 合入 master，保留源计算字号，不增加字号缩小开关，不改写源字距设置。 | **已合入 #621，真实 iPhone 16/16**：三引擎修复前各 5 项失败；修复后验证 20.75px 的默认/全局/逐节点选择、第二行红色像素、13.75px 字形位置、不同字距/字号/像素比、源不变及 #132 的 flex 结构。构建 ESM/UMD 使用本仓库原创 1.1 KB 字体做相同像素验证。原帖完整段落和旧平台未提供可运行 fixture，不能按全部环境已解决关闭。 |
| [PR #409](https://github.com/bubkoo/html-to-image/pull/409) 尺寸核对 | 原补丁把画布像素属性设回 CSS 尺寸，覆盖 `pixelRatio`。核对 V2 时发现独立边界缺陷：`width`/`height` 的 `||` 回退吞掉显式 `0` 和 `NaN`。 | 本分支只对未指定尺寸使用源尺寸，克隆样式保留显式零值；保留已有有限非负尺寸校验和零尺寸 SVG/栅格化语义。 | **修复候选**：三引擎在修复前各 4 项失败，修复后源码验证零尺寸 SVG、副本样式、栅格化拒绝、NaN 在克隆前拒绝及源尺寸不变；另验证 1×/2× CSS/像素尺寸、实际 UMD 的 2× 末端像素。ESM 冒烟页新增同组验收。原关联项目缺精确设备信息，不把独立边界修复等同于复现其全部故障。 |
| [PR #408](https://github.com/bubkoo/html-to-image/pull/408) / [Issue #345](https://github.com/bubkoo/html-to-image/issues/345) | PR 尝试平移子节点并隐藏滚动条；Issue 同时要求自定义滚动条的颜色和宽度。 | V2 的可见滚动视口已有下方 #594 的限定覆盖；未实现滚动条外观的独立复制。 | **部分覆盖**：隐藏滚动条不能等同于保留外观；混合直接文本、行内及复杂定位仍有边界，#345 不按完整修复处理。 |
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

原 28 个旧 PR 的原需求、实现和证据见[当前处置表](open-pr-triage.md#2026-11-25-剩余-28-项的当前处置索引)及[机器可读索引](evidence/open-pr-current-audit.json)。该表已校正 #632/#633 合入和 #398 真实交互的后续进展；[本次状态回读](evidence/triage-index-state-readback-20261125.json)仅涉及三项，不冒充重新核查全部 28 个 head 或历史 CI。没有关闭或评论旧贡献者 PR。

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
| [Issue #542](https://github.com/bubkoo/html-to-image/issues/542) / [Issue #536](https://github.com/bubkoo/html-to-image/issues/536) | [PR #607](https://github.com/bubkoo/html-to-image/pull/607)、[PR #609](https://github.com/bubkoo/html-to-image/pull/609) 与 [PR #610](https://github.com/bubkoo/html-to-image/pull/610) 已合入 `master`：去掉继承变量的重复序列化，按单次捕获缓存同级子节点重复读取的父变量值；20 个子节点的父值读取从 21 次降到每次不超过 2 次。三引擎复现 Promise 微任务克隆使主线程连续停顿，默认按 16 ms 时间片让出；本机 2000 节点合成场景的最长停顿约从 0.8–1.0 秒降到 0.19–0.24 秒。[SVG 编码基准](v2-performance.md#svg-url-编码边界)测得同场景产生约 12–14 MB XML；改用 Base64 只缩短 data URL 约 3–4%，不足以作为冻结问题的根因修复。资源与 SVG 序列化仍有长任务；实际大 DOM 冻结缺少同场景复现，仍不能宣称解决，npm 尚未发布。 |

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

原需求复核：#408 关联 [#81](https://github.com/bubkoo/html-to-image/issues/81) 与 [#345](https://github.com/bubkoo/html-to-image/issues/345)。#81 的关闭来自 stale 机器人，不等于修复；其原 sandbox API 为 HTTP403、预览为 HTTP400。#345 已明确要求颜色、尺寸、轨道/滑块外观和位置，撤回此前要求用户缩减范围的选择。现有部分布局修复不等于两个 Issue 整体解决。
