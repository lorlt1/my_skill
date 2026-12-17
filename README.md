# My V0.8 · 重逢

> [!NOTE]
> **My 目前处于初版开发阶段。** V0.8 仅供体验和测试，部分功能尚未完成，后续版本还会调整。

[打开三个虚构世界](MyWorlds-V08.html)，使用支持 WebGL 的浏览器离线体验。旧版入口和样本继续用于回归。

## 走一遍

- 山城校园 · 点薄木工坊里的木匠或木工台。拖动木片向右、向左、再向右，选一种灯色。出门看看窗灯，去球场投一球后再找木匠。
- 海港群岛 · 升起信号旗，去照相馆拉动相纸显影。看墙上的照片，去橘猫小屋按住等猫回头。
- 森林村庄 · 照提示敲铃，再给三株幼苗浇水。去书屋对准借阅章，最后到邮所收好一封信。

WASD、方向键或摇杆移动，Shift 跑，E 互动。点地标自动前往，拖动转向，滚轮或双指缩放。Esc 先关闭面板，再按一次返回室外。H 隐藏界面。选择纪念色后才保存，关闭未完成的互动不会覆盖已有选择。

## 生成与复核

明确指定本目录的 V0.8 开发版。Agent 从用户授权的记忆里提取故事并为虚构居民写回应，见 [设计和卡片示例](my/references/encounters.md)。从 v0.8 目录使用 Python 3.10+ 和 Node.js 运行。

```powershell
python my/scripts/build_v08.py journeys/campus/memory.json journeys/harbor/memory.json journeys/forest/memory.json --gallery MyWorlds-V08.html
node my/scripts/audit_v07.cjs journeys/campus/world.json journeys/harbor/world.json journeys/forest/world.json
node --test tests/*.test.cjs
node tests/encounter-browser.cjs
```

个人世界只传一个 memory.json，不加 --gallery。只分享生成的 MyWorld.html。若用户撤回授权，清理相关引用并重新生成。旧的 HTML 仍是独立副本。

## 边界

每章至多 10 处，15 种地点共用 9 类操作，室内沿用既有房型。居民使用预写分支对白和短距离走动，游戏运行时无联网推理。浏览器仅存完成地点和选项，禁用本地存储时只能在当前页面保持进度。V0.8 与 V0.7 进度独立。浏览器脚本默认使用 Windows Edge，可设置 MY_TEST_BROWSER 指定 Chromium。窄屏测试不能代替手机真机验证。
