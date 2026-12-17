# My V0.2 世界数据

V0.2 的 `world.json` 保留 [V0.1 数据](world-schema.md)中的全部顶层字段。将 `schema_version` 设为字符串 `"0.2"`，按下表扩展 `assets`，再补齐六个场景数组。每个数组均可为空，`walkable_areas` 仍至少包含一个多边形。对象只接受已定义字段，JSON 对象的键和同一数组中的条目 `id` 均须唯一。

## 场景字段

| 字段 | 每项的字段和用途 |
| --- | --- |
| `tiles` | `{ "id", "asset", "x", "y", "width", "height" }`。将 `asset` 指向 `assets` 中的一个键，按给定矩形摆放整张图。数组顺序决定瓦片的绘制顺序。 |
| `obstacles` | `{ "id", "kind", "shape" }`。树干、围栏、建筑底部等实体障碍。`kind` 是非空文本，例如 `tree`、`fence`、`building`。 |
| `terrain_masks` | `{ "id", "kind", "shape" }`。水面、铁轨、陡坡等阻断通行的地形。`kind` 是非空文本，例如 `water`、`rail`、`cliff`。 |
| `occluders` | `{ "id", "tile_id", "polygon", "foot_y" }`。`tile_id` 引用 `tiles` 的条目，`polygon` 在世界坐标中圈出该瓦片内可遮住玩家的部分。玩家脚底处于 `foot_y` 上方时，该部分可绘到人物前面。 |
| `effects` | `{ "id", "kind", "point", "radius" }`。`kind` 可用 `water`、`smoke`、`foliage`，分别表示水面、烟雾和植被效果。`point` 是动画中心，`radius` 以世界单位计。 |
| `paths` | `{ "id", "kind", "points", "width" }`。`kind` 可用 `trail` 或 `bridge`，`points` 是至少两点组成的折线。`width` 以世界单位计。 |

`shape` 可用两种格式。

- 矩形 `{ "type": "rect", "x": 20, "y": 30, "width": 48, "height": 16 }`。
- 多边形 `{ "type": "polygon", "points": [[20, 30], [68, 30], [68, 46], [20, 46]] }`。

## 坐标与通行

- 原点在世界的左上角，`x` 向右、`y` 向下。坐标须为有限数，可取世界边界值。矩形左上角及右下角均须在世界内，宽、高和半径须为有限正数。效果和路径的中心点须在世界内，绘制范围可延伸至边缘。
- 多边形至少有三个沿边界顺序排列的顶点，须有非零有向面积。末尾自动连回首点。遮挡多边形的所有顶点均须位于所引用瓦片的矩形内，`foot_y` 须在 `0` 和世界高度之间。
- 玩家须位于 `walkable_areas` 内。`collision_areas`、`obstacles` 和 `terrain_masks` 都阻断通行，其边界也视为阻挡。出生点须避开所有阻挡。为玩家脚底和交互入口留出通行空间，打包后从出生点实际走到每个地点验证。
- `tiles`、`occluders`、`effects` 和 `paths` 用于绘制。设计可通行的桥时，将桥面纳入 `walkable_areas` 并在水域遮罩中留出桥面通道。

## 资源与打包

`assets` 是资源 ID 到 `{ "path", "source" }` 的对象。`background` 和 `player` 分别用作底图和角色图，均可省略。瓦片可以引用任意已定义的非空资源 ID。没有瓦片时使用 `background` 底图。没有瓦片也没有底图时使用程序绘制的地貌。

`path` 按 `world.json` 实际所在目录解析，必须指向该目录内的 PNG、JPEG 或 WebP 本地文件，文件扩展名须匹配内容签名。`source` 可用 `generated`、`procedural`、`licensed`。每张图上限 16 MiB，UTF-8 的 `world.json` 上限 1 MiB。HTML 内嵌游戏代码、用于显示的世界数据和图片，资源路径只在打包时使用。

```powershell
python .agents/skills/my/scripts/build_v02.py path/world.json --validate-only
python .agents/skills/my/scripts/build_v02.py path/world.json "My World.html"
```

## 迁移示例

以下片段可合并进 [V0.1 河岸街示例](world-schema.md#完整示例)。把 `tea-canopy.png` 同 `world.json` 放在一起。新瓦片覆盖部分街景，树冠可以遮住从树后经过的角色，树干占据碰撞范围。场景中央已有可行走的街道，路径仅沿地面绘制。

```json
{
  "schema_version": "0.2",
  "assets": {
    "background": { "path": "canal.webp", "source": "generated" },
    "tea-canopy": { "path": "tea-canopy.png", "source": "generated" }
  },
  "tiles": [
    { "id": "canal-ground", "asset": "background", "x": 0, "y": 0, "width": 1000, "height": 667 },
    { "id": "quay-tree", "asset": "tea-canopy", "x": 690, "y": 280, "width": 120, "height": 140 }
  ],
  "obstacles": [
    { "id": "trunk", "kind": "tree", "shape": { "type": "rect", "x": 740, "y": 380, "width": 15, "height": 28 } }
  ],
  "terrain_masks": [
    { "id": "canal-end", "kind": "water", "shape": { "type": "polygon", "points": [[820, 420], [1000, 420], [1000, 667], [820, 667]] } }
  ],
  "occluders": [
    { "id": "canopy", "tile_id": "quay-tree", "polygon": [[697, 294], [795, 294], [803, 359], [714, 379]], "foot_y": 408 }
  ],
  "effects": [
    { "id": "canal-ripples", "kind": "water", "point": [920, 530], "radius": 55 }
  ],
  "paths": [
    { "id": "tea-lane", "kind": "trail", "points": [[160, 420], [420, 420], [530, 425]], "width": 22 }
  ]
}
```
