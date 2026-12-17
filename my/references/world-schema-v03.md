# V0.3 世界数据

V0.3.1 沿用这份数据版本，新增交互行为、可独立拾取的收藏、碰撞校图和接缝控制。参见 [V0.3.1 数据扩展](quality-polish.md)。

以 [V0.2 基础字段](world-schema-v02.md) 描述地形、瓦片、碰撞、脚点、人物遮挡、记忆与收藏品。V0.3 在根 `world` 上加场景和氛围字段。所有新增字段都可省略，旧的 `schema_version: "0.2"` 文件可由打包器直接读取。新世界写 `schema_version: "0.3"`。坐标为对应场景左上角起算的像素，时间使用秒与 24 小时制。记录带唯一 `id`，作用点须在场景尺寸内。具体区间和字段名由 `scripts/build_v03.py` 检查。

| 字段 | 记录与解释 |
| --- | --- |
| `environment_effects[]` | `id, kind, point, radius`，可含 `density`（0–100）、`speed`（0–10）、`period`、`weather`（天气 ID 数组）。类型为 `waves, spray, river, waterfall, smoke, foliage, leaves, birds, butterflies, fireflies, reflection, lamp`。配置在实际水流、烟囱、树冠和灯具附近。 |
| `time_cycle` | 根对象，可含 `seconds`（默认 1200）、`start_hour`（默认 12）、`enabled`（默认 true）、`speed`（默认 1）。 |
| `weather_profiles[]` | 根记录，`id` 支持 `clear, cloud, rain, fog`，另有 `weight`（自动抽取权重）、`seconds: [min,max]`（持续时间）、`intensity`（0–1）。省略时自动天气为晴，手动仍可切换。 |
| `light_sources[]` | `id, kind, point, radius, color, intensity`。类型为 `window, street, fire`，颜色用六位十六进制，强度 0–1。 |
| `ambient_audio[]` | `id, kind`，可含 `point, radius, gain, period`。类型为 `ocean, wind, rain, birds, room`。省略 `point` 时为场景环境音，提供 `point` 时使用距离衰减。音源由引擎合成。 |
| `terrain_materials[]` | `id, material, area`。`area` 是多边形，材质为 `wood, grass, stone, sand`。重叠时用范围更具体的表面来布置脚步区，验收房间和道路的边缘。 |
| `entities[]` | `id, kind, name, point`，可含 `behavior_id`、`dialogue: {day, night}`。类型为 `person, pet, animal, bird`。提供对白的角色可交谈。 |
| `npc_behaviors[]` | `id, mode`，可含 `speed, radius, route, night`。模式为 `idle, wander, route`。固定路线至少两点。夜间模式为 `idle, sleep, same`。室内可引用根行为或定义房间专用行为。 |
| `interiors[]` | 根记录，`id, name, world`。嵌套 `world` 包含独立的 V0.2 场景字段和本地氛围、灯光、音频、材质、实体、行为。其资源 ID 引用根 `assets`，建议把室内素材文件也放在根 `world.json` 旁。 |
| `scene_transitions[]` | 根记录，`id, name, from_scene, to_scene, point, arrival, radius`。室外保留 ID `outside`。`point` 属于出发场景，`arrival` 属于目标场景，二者需可走。分别定义进入和返回方向。每间房都须从室外可到达并能返回。 |

`period` 支持 `all, dawn, day, dusk, night`。室内沿用世界时钟，但屏蔽户外雨雾画面与户外雨声。角色、门前站位和路线需要足部碰撞余量。打包器检查定义点处于可步行地形，交付前需验证路线段、接缝、房间地板、出入口、家具遮挡和雨水作用范围。各场景拥有独立的收藏与手记条目。室外世界 ID 足够稳定时，同一浏览器来源内可继承旧版进度。

## 示例数据

- [潮汐邮局](../../../../v0.3/Tidepost/world.json) 包含海岸潮线、两间室内、近岸音效和随日夜变化的居民。
- [林隙观测簿](../../../../v0.3/ForestLog/world.json) 包含溪流瀑布、林缘生物、森林天气和观测站室内。
