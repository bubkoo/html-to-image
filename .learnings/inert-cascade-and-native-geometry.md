## [LRN-20261129-001] knowledge_gap

**Logged**: 2026-11-29
**Priority**: high
**Status**: pending
**Area**: rendering

### Summary
被动XML能解析CSSOM，不等于能计算最终级联；新增可选几何读取也必须处理合法HTML命名属性对原生方法的遮蔽。

### Details
三引擎active正控正确，inert XML的STYLE.sheet均可解析。Chromium computed为空，Firefox385项却只有默认值，WebKit433项只有inline值，均不能证明STYLE!important最终生效。computed.length非零不可作为cascade就绪条件。

分栏首次独立完整检查1336/1217/174全绿后，非fragment FORM内input name=getClientRects对照仍发现三引擎新TypeError，baseline均原生零差；新metadata方法被HTMLForm的LegacyOverrideBuiltIns遮蔽。parentElement和getRootNode同样可被遮蔽，前者还可能形成FORM→INPUT→FORM循环。最终候选在调用时解析caller-realm原生描述符，不缓存source-realm函数；45项定向通过。不能用增加tag排除来掩盖。

补充用例曾因原生截图的caret隐藏操作令hidden input新增style空属性，三项sourceUnchanged断言失败。独立native-only控制与beforeNative/afterNative/afterCapture分段记录确认来源后，fixture预置等价display:none，保留完整不变断言。原失败记录不覆盖。dce7635完整源码检查另有Firefox外部SVG原生参考不一致，不能借首次完整绿色宣称该候选全绿。

后续受控依赖时序证明外层SVG后备矩形的BBox正值不代表内层SVG已消费，纯原生页面在库捕获前也会随内层响应从green变yellow。ea16708仅增加已知内嵌CSS依赖的native use就绪控制，完整本地与准确head远端1345/1226/192通过；原期限、帧数和断言未改。旧失败未记录精确网络时序，不能倒推其唯一原因，更不表示加载中页面冻结已修。

CSS source native winner的12场同步adopted-sheet marker只证明机制能力：等值声明、layer和media可区分，源DOM/原CSS及adopted引用恢复。CSP、transition、副作用、跨realm尚未验，不可当生产可用。

### Suggested Action
保留active/style-important正控；验证具体属性和值而非对象非空。可选metadata对未知方法/错误父链应停止推断，不把旧成功变error或循环。用户已确定仅换颜色类仍去掉旧24px，直接16px仍保留，不能按class变动粗暴恢复全部旧margin。

### Metadata
- Source: investigation
- Pattern-Key: rendering.inert-cascade-and-optional-native-geometry
- Related Files: src/clone-fragments.ts, src/root-layout.ts

### Context Maintenance
- Scope: Playwright1.64.1 desktop Chromium156/Firefox157/WebKit27.2
- Authority: fixed native/baseline/candidate browser records
- Revalidation: final-cascade measurement, geometry helper or source-rule planning changes
- Validation: metadata45/45; dce original source failure retained; controlled readiness repair and exact ea head1345/1226/192 pass
- Last-Validated: 2026-11-29
- Evidence: gc-runner output/playwright/inert-final-cssom-20261129/results.json; fragmented-block-size-20261129/form-before-guard/results.json; svg-style-cancellation output/playwright/root-margin-cascade-marker-20261129/assessment.json; docs/evidence/svg-nested-readiness-ea16708/assessment.json; docs/evidence/svg-nested-readiness-ea16708-remote/summary.json
