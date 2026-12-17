# My V0.1 世界数据

每个世界的 `world.json` 定义玩法与文字内容。背景图和可选角色图放在同一目录或其子目录。打包器读取 JSON 和图片，生成一个可直接用浏览器打开的离线 HTML 文件。

## 字段

下表列出的顶层字段均为必填。文本须包含至少一个非空白字符。对象只接受已定义的字段，JSON 对象内的键须唯一。数组可为空，`walkable_areas` 至少包含一个多边形。

| 字段 | 类型与约束 |
| --- | --- |
| `schema_version` | 字符串 `"0.1"`。 |
| `world_id` | 小写 ASCII 字母、数字及分隔用的单连字符，例如 `tidepost` 或 `canal-town`。同一世界的后续打包沿用此 ID。 |
| `world_name` | 显示在游戏界面的世界名。 |
| `theme` | 描述美术主题及世界设定的文本。 |
| `style` | 下方列表中的样式标识。 |
| `world_size` | `{ "width": 数值, "height": 数值 }`，两个数均须有限且大于零。默认设计尺寸为 `1000 × 667`。 |
| `spawn_point` | 玩家起点 `[x, y]`。须在可行走区域内且避开碰撞区及其边界。 |
| `terrain` | `{ "description": 文本 }`，描述道路、水域、高地等地形。 |
| `regions` | 区域数组，每项为 `{ "id", "name", "description", "area", "kind" }`。`area` 为多边形，`kind` 为内容分类。 |
| `landmarks` | 地标数组，每项为 `{ "id", "name", "point", "description" }`。`point` 为坐标 `[x, y]`。 |
| `walkable_areas` | 多边形数组。任一可行走多边形内及其边界上的点可供移动，碰撞区优先。 |
| `collision_areas` | 多边形数组。用来划出房屋、护栏等障碍物。 |
| `interaction_points` | 交互点数组，每项包括 `id`、`landmark_id`、`point`、`radius`，可选 `memory_id` 与 `collectible_id`。 |
| `memories` | 内容卡片数组，每项为 `{ "id", "title", "text", "kind" }`。 |
| `collectibles` | 收藏品数组，每项为 `{ "id", "name", "description" }`。 |
| `assets` | 可填 `background` 与 `player`，两者均使用 `{ "path", "source" }`。缺少 `background` 时由运行时绘制地貌。 |

`style` 的可选值为 `pixel-world`、`storybook-world`、`miniature-world`、`future-world`、`nature-world`、`paper-world`、`ancient-world`、`dreamscape-world`。

`kind` 的可选值为 `memory`（有来源的回忆）、`future`（向往或未来设想）、`fiction`（虚构或象征场景）。区域与内容卡片分别标注。例子中的虚构片段使用 `fiction`。

## 坐标、移动与交互

- 坐标原点在左上角，`x` 向右递增，`y` 向下递增。坐标及半径使用世界单位。坐标值须有限，允许小数，范围分别为 `0 ≤ x ≤ width` 与 `0 ≤ y ≤ height`。
- 多边形由三个或以上沿边界顺序排列的顶点组成，有非零有向面积。末尾会自动连回首点。沿背景中的道路或遮挡物勾画不自交的边界。
- 每个集合内的 `id` 须唯一。不同集合可以使用同一个 `id`。交互点 `landmark_id` 须命中一个地标。填写 `memory_id` 或 `collectible_id` 时，所引用的条目须存在。没有对应内容时省略该字段。
- `point` 是交互距离的中心，`radius` 须为有限正数。地标可位于障碍物内，例如房屋的中心。将交互点设在可接近的门口一侧，让玩家到交互点的路径避开障碍，并给出生点周围留出足够的通行空间。在浏览器里从出生点实际走到每个可触发的位置。

## 资源与打包

- `path` 是相对于 `world.json` 实际所在目录的本地路径，例如 `images/canal.webp`。支持 PNG、JPEG 和 WebP，文件扩展名须匹配内容签名。解析符号链接后，文件也须位于世界目录内。
- `source` 的可选值为 `generated`（生成式图像）、`procedural`（程序绘制）或 `licensed`（已获准使用的图像）。角色图建议使用带透明背景的 PNG 或 WebP。
- `world.json` 使用 UTF-8，大小上限为 1 MiB。每张图片大小上限为 16 MiB。HTML 内嵌图片、游戏代码和展示数据，资源的原始路径仅用于打包。

在项目目录运行以下命令。图片路径按世界目录解析，与命令运行目录无关。

```powershell
python .agents/skills/my/scripts/build_v01.py path/world.json --validate-only
python .agents/skills/my/scripts/build_v01.py path/world.json "My World.html"
```

## 完整示例

将下列内容保存为 `world.json`，并在相同目录提供 `canal.webp`。画面左侧的运河街可行走，茶铺主体设有碰撞区，柜台入口处可打开内容卡片并收取纸船。

```json
{
  "schema_version": "0.1",
  "world_id": "canal-town",
  "world_name": "河岸街",
  "theme": "下雨的午后，河岸茶铺把一只纸船放在窗台上。",
  "style": "paper-world",
  "world_size": { "width": 1000, "height": 667 },
  "spawn_point": [160, 420],
  "terrain": { "description": "沿河铺着石板路，老茶铺与河岸并排。" },
  "regions": [
    {
      "id": "quay", "name": "石板街", "description": "雨水沿缝隙流向河道。",
      "area": [[80, 260], [890, 260], [890, 565], [80, 565]], "kind": "fiction"
    }
  ],
  "landmarks": [
    { "id": "tea-room", "name": "老茶铺", "point": [530, 350], "description": "玻璃上凝着雨雾。" }
  ],
  "walkable_areas": [[[80, 260], [890, 260], [890, 565], [80, 565]]],
  "collision_areas": [[[475, 290], [590, 290], [590, 400], [475, 400]]],
  "interaction_points": [
    {
      "id": "counter", "landmark_id": "tea-room", "point": [530, 425], "radius": 34,
      "memory_id": "paper-boat-note", "collectible_id": "paper-boat"
    }
  ],
  "memories": [
    { "id": "paper-boat-note", "title": "搁浅", "text": "翻过杯垫，背面有一份折纸船的图解。", "kind": "fiction" }
  ],
  "collectibles": [
    { "id": "paper-boat", "name": "纸船", "description": "用旧茶单折成，船身有一点茶渍。" }
  ],
  "assets": { "background": { "path": "canal.webp", "source": "generated" } }
}
```
