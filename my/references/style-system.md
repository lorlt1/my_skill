# My V0.4 风格索引

生成模式决定产出规模和是否需要概念确认，风格决定构图、美术素材、人物、界面和环境表现。用户指定的风格优先，其次参考明确的审美偏好和世界主题。线索模糊时选 Pixel World。Deep 在概念稿中说明风格建议，Custom 可以提供授权参考图。

| `style` | 风格规范 |
| --- | --- |
| `pixel-world` | [Pixel World · 高精细像素 RPG](styles/pixel-world.md) |
| `storybook-world` | [Storybook World · 童话手绘](styles/storybook-world.md) |
| `miniature-world` | [Miniature World · 微缩模型](styles/miniature-world.md) |
| `future-world` | [Future World · 未来科幻](styles/future-world.md) |
| `nature-world` | [Nature World · 自然岛屿](styles/nature-world.md) |
| `paper-world` | [Paper World · 纸艺拼贴](styles/paper-world.md) |
| `ancient-world` | [Ancient World · 古风山海](styles/ancient-world.md) |
| `dreamscape-world` | [Dreamscape World · 超现实梦境](styles/dreamscape-world.md) |

先阅读对应的一篇规范。`assets/v04/profiles/<style>.json` 给出精确渲染配置，`status` 标记当前验收级别。`scripts/styles_v04.py --style` 支持显式选择，也可用 `--preference`、`--theme` 得到确定性的基线建议。生成时填写现有世界数据的 `style` 字段，室内沿用同一风格 ID。

投影参数指导素材构图，运动始终发生在同一平面坐标上。先量出可走地面、门和关键物件接近点，再制图并核对实际轮廓。若手绘桥、屋檐或科幻层间关系与碰撞冲突，调整构图和遮挡层。各风格的推荐声音是共享合成音效的混音系数，声音仍由用户交互启用。

用 `scripts/build_v04.py` 把当前世界与单份选中配置嵌入 HTML。优先生成当前世界所需的几张图。可用 `scripts/paint_room_v04.py <style> <output.webp>` 生成一个 960×640 的紧凑工作间作为室内原型，其中后壁从 y=145 开始接地、桌区位于 x=134–346、600–812 和 y=236–307，南门在 x=414–546。最终交付前重新检查脚点、遮挡、互动半径和代入该世界的环境叙事。
