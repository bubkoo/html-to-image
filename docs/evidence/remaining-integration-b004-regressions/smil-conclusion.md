已确认真实缺口；现有资格域不足以安全自动修复，未改生产或原0像素断言。

原URL的Mac Firefox157首轮原生before/after均为蓝/红/绿，60×20全RGBA变化0；导出第一格红，差800通道。CI的Firefox UMD同一项也是蓝→红800且sourceUnchanged=true。后续同原URI轮次稳定红→红0。两种状态的global A capability都为externalConstantFillSet=true，其余policy也相同。冻结SVG说明失配的直接来源：目标原fill已指私有B，测量生成的inline!important却指A红pattern，因SMIL安全guard没有解除而覆盖B。

| 条件 | 已核实 | 未证明或实际不同 |
| --- | --- | --- |
| 生产版本 | ad502/source ca9，所有本地诊断tracked clean；82d6独立保留 | CI是tested merge73e5而非ad502本身；src相同，选择的trace未保存UMD原始body，不能声称UMD逐字节等同本机 |
| 原A/B | CI原生image与后续库fetch均200、无重定向，474B/268B字节哈希相同并等于checkout；红轮B同字节route亦核哈希 | Mac蓝首轮没装网络body记录器，不能声称当轮wire headers已与红轮逐字节核对 |
| 原fixture/HTML | authored fixture12408B SHAbe06c055…；HTML147B SHA289347cf…；原URI蓝/红均用真实source HTML与子realm原ESM导入、父source API | 本机通过Vite，CI包通过独立静态server，wire HTML可能含Vite注入；有界新URI配对已标不同输入，不当作同输入修复证据 |
| DOM/几何 | 仍是原constant B scene，子viewport60×80、native根60×20；同轮源DOM和native前后均保持 | 跨轮随机root/use IDs、Vitest session/测试iframe URI不同；没有保存完整sourceDOM原字符串，不能声称跨轮DOM同hash |
| API/引擎 | 本机蓝/红均parent source API、Firefox157 MacIntel；CI parent UMD API/Firefox157 Linux，child未注API | 本机私有配置的观察器不同；CI套用Desktop Firefox Windows UA，非本机Mac UA。exact历史launch argv/binary SHA未在本地诊断记录，只有同一现有配置/安装来源 |
| 时序/网络 | CI native A完成22:14:17.937651Z，B完成.942864Z；首次截图调用.942662–.951652Z、第二次18.142193–.150925Z。B确由source iframe原生image加载，非只有库fetch | HTTP完成不等于可查询的SMIL实例活动值；Mac红轮A完成23ms、首读27ms、后读181ms，无SVG load/begin事件传播，不能把缺事件当ready |

A SHA256：062ec58d09a060605be4c38dba20bf5f8bdfc33a931f3581805f9ce055f65722。
B SHA256：1d59522f9478f05a32a8b22e6e04f8106f1e14cd19909b0995f6d9b5806b680b。

公开信号目前不足：base/URI/同源/namespace/几何/静态A/B结构与global A probe不能区分两种活动状态；红与蓝都是painted，既有elementFromPoint填充存在性控制也不提供颜色。资源timing只证传输，既有SVG事件在红轮不可观测。需要的具体缺失条件是：本次源use实例中目标rect的实际animated fill，或与它等价且经蓝/红两轮证明的公开可观测状态。

锁定Firefox源码进一步限定了直接读取路径：SVGUseElement.cpp386–387创建Closed shadow；对应WebIDL20–21未暴露instanceRoot/animatedInstanceRoot。只据这些已知接口，不能读取本次源实例的内部rect。不能把旧SVG2 TR的open只读shadow表述当成Firefox157已实现能力。

- https://raw.githubusercontent.com/mozilla-firefox/firefox/fdd757a2e09c9471cddf383e64e631e4ce178499/dom/svg/SVGUseElement.cpp#L375-L387
- https://raw.githubusercontent.com/mozilla-firefox/firefox/fdd757a2e09c9471cddf383e64e631e4ce178499/dom/webidl/SVGUseElement.webidl#L10-L24

最短安全结论：现有Safari27.2限定域之外，Firefox的外部A sibling set + B内部0s set组合没有资格作“静态native保真”承诺。单扩B的UA门仍会被A=true guard拒绝；若再强行丢掉computed red而改走B蓝，存在把现有红轮改错的风险，尚未实施或验证这种候选。global A probe true不能决定本次该选哪种。不能以此改0阈值、重试颜色或新增等待冒充修复。

可审设计边界：保留未资格组合的旧回退并明确记录#585该项尚未自动保真；需要用户当前状态时，可复用现有resources.resolve/onClone由作者提供已经静态化的A/B快照（这是显式输入选择，不宣称自动捕获）。若继续自动支持，先取得上述本次instance状态信号并用已保留的稳定蓝/红两种记录资格；目前没有可cherry-pick的可靠生产修复，不建议再随机采样。root可据此决定产品取舍，原800保留。

原证据：mac-baseline.json、native-before-after-receipt.json、mac-event-timeline.json、mac-original-uri.json、ci-blue-network-receipt.json；全部在此目录。诊断只完成数据收集，报告中的test pass不是该保真断言通过。所有自有浏览器/server均已关闭；无远端dispatch、无手机或网络配置操作。
