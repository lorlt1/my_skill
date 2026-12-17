# My V0.6 · 从授权记忆到可探索的世界草图

## 分工和边界

由宿主 Agent 理解自然语言、选择资料、核对授权和改写内容。Python 3.10+ 离线脚本负责主题评分、空间配置、来源追踪、检查和构建。脚本不读取用户账号、对话记录或本机其他文件。无需图像服务。

收到「生成我的世界」时，先按照 memory-analysis.md 限定范围。没有获准使用的素材，只问一件想放进世界的事。只有用户要求样例时才使用虚构案例。不要默认将本项目里的开发样本当作用户资料。

## 先写 memory.json

1. 选一条能讲清楚的主线，把属于同一地点、事件或物件的片段合并，一章使用 1 至 6 张卡。超出时先安排主题最相关的章节，告知省略范围。按事件顺序排列，区分事实、习惯、兴趣、关系、未来愿望、艺术想象。不主动推断情绪或真人对白。
2. 仅在授权的本地目录写入必要信息。用无身份含义的短 ID 引用来源，保留用户能辨认的可公开细节。真实资料的 fictional 必须是 false。只有确认能出现在交付页面的片段才写 share 为 true。排除材料连原文也不要存。对分享标题、ID、映射名、动作和正文全部做隐私复核。脚本的联系方式检查只能发现部分风险。
3. 根据动作和记忆间的关系设计空间。往返日常用 loop，按时间推进的旅程用 chain，围绕同一个家的经历用 hub，围院漫步用 court。只有在素材支持时指定 route，并在 route_reason 写出依据。默认由主题选路。不要按职业直接决定地形。
4. 每个地点设计一个能从画面认出的物件和一个动作。优先给出 motif、name、action、reason，特别是多义、否定、非中文或陌生题材。未提供 motif 时使用中文关键词计数、首次出现的位置和通用亭子兜底。自动结果应由 Agent 检查。动作文字和模型效果保持一致，例如浇水触发花开，灯塔触发扫光。用昵称代替真实人名，愿望永远标注为未来。

最小虚构示例

```json
{
  "schema_version":"0.6",
  "world_id":"lamp-chapter",
  "fictional":true,
  "title":"灯还亮着",
  "memories":[
    {"id":"lamp","source":"excerpt-01","share":true,"kind":"experience",
     "importance":5,"time":"傍晚","caption":"最后一片木板透出了光，我的第一盏灯做好了。",
     "motif":"studio","name":"木灯工坊","action":"点灯","reason":"用木工桌和点灯动作还原第一次试灯。"}
  ]
}
```

- world_id、id、source 仅使用 1 至 64 位英文字母、数字、短横线和下划线。不同故事给不同 world_id，延续同一故事时保留地点 id。title 最多 32 字。可选 landscape 为 ridge、coast、grove、courtyard。设置时检查是否有授权依据。
- kind 为 experience、interest、habit、relationship、goal 或 invention。importance 为 1 至 5 的整数，默认 3。caption 最多 320 字，name、action 各最多 14 字。time、emotion、reason 各最多 120 字，缺乏依据时省略。
- motif 支持 studio、court、lab、pier、beacon、photo、cat、school、garden、greenhouse、library、post、music、home、keepsake。部分母题共用小屋和点亮特效。不要承诺完整室内、自由行走、所有动作的独立模拟或任意 3D 资产。建筑形式、向导和动作属于创作性表达。

## 构建和复核

以下命令以 Skill 目录为基准，输入文件名必须是 memory.json。每个世界使用自己的新目录。重建会更新该目录中的同名输出。排除已有记忆时，先确认使用最新生成版本，不再分享旧版。

- Quick / Custom 运行 `python scripts/build_v06.py <目录>/memory.json`，得到 world-plan.json、world.json、MyWorld.html。Custom 优先满足用户明确的美术风格与范围。
- Deep 先加 `--plan-only`。用计划解释主题、来源、路线和虚构部分，确认前不生成成品。修订时改卡片并重新生成计划，确认后用 `--approved-plan`。来源或计划变动会中止。
- 仅校验加 `--validate-only`。示例对照时可传多个 memory.json，末尾追加 `--gallery <目标>.html`，仅用于全部为虚构的测试样本。
- 逐项核对 world-plan.json 的 trace、evidence、time_source 与原卡片，检查愿望和隐私边界。world.json 为可公开场景，渲染时只需要这些数据。页面不嵌入私有来源、设计理由或情绪字段。不要把 memory.json 和 world-plan.json 当作默认分享文件。
- 单独打开 MyWorld.html，点地标沿路移动，检查画面、手记、愿望标签和重开存档。箭头键可旋转和缩放，E 访问下一站，H 隐藏界面。浏览器需支持 WebGL，存档依赖本地存储。向用户交付 HTML，并说明草图模式的限制。
