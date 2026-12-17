"""Build a standalone V0.8 world with interactive memories and original residents."""
import sys
sys.dont_write_bytecode = True
import build_v07 as walk

base = walk.base
# role, mechanic, instructions, final designs, first encounter, completion, next visit
ACTIONS = {
    "studio": ("木匠 阿禾", "polish", "沿木纹来回打磨，直到木片透光", "琥珀灯|月白灯",
               "摸摸这条木纹。顺着它磨，光就能透过来。", "灯罩做好了。我也替门口留了一盏。", "上次那盏灯还亮着，木纹像一圈圈小山。"),
    "photo": ("暗房师 小满", "develop", "拖动相纸，让影像从暗房里浮出来", "暖调相纸|冷调相纸",
              "把相纸慢慢送进显影液，看看留下了什么。", "这一张洗好了，我把它挂上了墙。", "相纸已经干了。今天再看，你先看到了什么？"),
    "court": ("球友 阿南", "aim", "光点进入浅色区时出手", "橘红球|海蓝球",
              "篮板上的小方框，看见了吗？", "好球！球落地的声音传到了街角。", "球我给你留着，今天还投一个吗？"),
    "lab": ("实验员 星野", "tune", "把两道波形调到重合", "暖光信号|蓝光信号",
            "转一转旋钮，看看哪一道波形能对上。", "信号接上了，指示灯开始闪了。", "我保留了那次调试的信号。"),
    "pier": ("船工 阿汀", "raise", "把绳索拉到底，升起信号旗", "珊瑚旗|晴空旗",
             "风来了，正好试试这面旗。", "岸上也看得见这面旗了。", "你看，旗子告诉我们风往哪儿吹。"),
    "beacon": ("守塔人 老岬", "aim", "当光束扫过小船时按下快门", "金色光束|冰蓝光束",
               "船快进港了，等光扫过船身。", "看，船身亮起来了。", "这盏灯还亮着你选的颜色。"),
    "cat": ("邻居 阿柚", "wait", "按住不动，等橘猫慢慢回头", "红色项圈|蓝色项圈",
            "嘘，先别出声。它很好奇。", "它愿意靠近了，给它挑个项圈吧。", "它又来窗边等你了。"),
    "school": ("值日生 小枝", "rhythm", "按提示敲三次铃", "铜铃|银铃",
               "试试这段短短的铃声。", "铃声响过，教室安静下来了。", "还记得铃声最后落在哪个音上吗？"),
    "garden": ("园丁 阿青", "water", "给三株幼苗各浇一次水", "杏色花|蓝色花",
               "别落下最边上那株，它刚刚发芽。", "花开了，给这排花挑一种颜色吧。", "今天风小，可以坐下来看看花。"),
    "greenhouse": ("育苗员 小葵", "water", "依次点亮三个种植格，让种子发芽", "金色花苗|蓝色花苗",
                   "这里有三个空花盆，想一起试种吗？", "小芽都冒头了，挑一种想看见的花吧。", "上次试种的花苗还在窗台上。"),
    "library": ("馆员 小页", "stamp", "把书签移到虚线框里，盖下借阅章", "朱红印|靛蓝印",
                "借阅卡在书页里，盖章的位置已经留好了。", "这个印记会留在书里。", "那一页我一直替你夹着。"),
    "post": ("邮差 小秋", "stamp", "把邮票移到虚线框里，盖戳封存", "枫叶戳|海浪戳",
             "把这一封放进我们的小邮局吧。", "信已收进这里的信箱。", "上次的邮戳还在柜台上。"),
    "music": ("调音师 阿弦", "rhythm", "照着提示弹出四个音", "夕照音符|晨雾音符",
              "先从三个琴键里找第一个音。", "这段旋律，刚好够走过一条街。", "琴还开着，想再试一次吗？"),
    "home": ("邻居 小麦", "raise", "拉开窗帘，给餐桌留一道光", "暖橙窗灯|月白窗灯",
             "拉开窗帘，看看桌上有什么。", "光正好落在桌子中央。", "这张桌子，还是原来的位置。"),
    "keepsake": ("保管员 小屿", "polish", "来回擦拭纪念盒，露出里面的图案", "金色徽记|蓝色徽记",
                 "轻一点，图案就藏在灰尘下面。", "终于能看清这个印记了。", "纪念盒还放在原来的架子上。"),
}
assert ACTIONS.keys() == walk.ROOMS.keys() | walk.OUTSIDE.keys()


def design(data):
    base.require(data.get("schema_version") in ("0.6", "0.7", "0.8"), "expected 0.6, 0.7 or 0.8")
    plan = walk.design(dict(data, schema_version="0.7"))
    world = plan["scene"]
    world["schema_version"] = plan["schema_version"] = "0.8"
    cards = {c["id"]: c for c in data["memories"] if c.get("share") is True}
    plan["invented"].extend(["resident_dialogue", "souvenir"])
    for p in world["places"]:
        role, mode, prompt, options, hello, reply, again = ACTIONS[p["motif"]]
        encounter = dict(role=role, mechanic=mode, prompt=prompt, options=options.split("|"),
                         hello=hello, reply=reply, again=again)
        card = cards[p["id"]]
        # Only approved dialogue fields may flow to the page. No private prompt or raw source.
        custom = card.get("dialogue", {})
        base.require(isinstance(custom, dict) and set(custom) <= {"hello","reply","again"}, "invalid dialogue")
        for key, value in custom.items():
            encounter[key] = base.public(value, 72, key)
        echo = card.get("echo")
        if echo is not None:
            base.require(isinstance(echo, dict) and isinstance(echo.get("from"), str), "invalid echo")
            base.require(echo["from"] != p["id"], "echo cannot refer to itself")
            # A revoked or missing source must remove the entire cross-place reference.
            if echo["from"] in cards:
                encounter["echo"] = {"from":echo["from"], "line":base.public(echo.get("line"), 48, "echo")}
        p["encounter"] = encounter
        if "room" in p:
            p["room"]["fixtures"].append(["resident", -1.79, -.76, .52, .5])
    return plan


def render(worlds):
    payload = base.dump(worlds).replace("<", r"\u003c")
    shell = (base.ASSETS/"v08/scene.html.in").read_text(encoding="utf-8")
    code = "\n".join((base.ASSETS/path).read_text(encoding="utf-8") for path in (
        "v07/renderer.js","v07/physics.js","v07/landscape.js","v07/buildings.js",
        "v07/rooms.js","v08/residents.js","v08/actions.js","v08/explore.js"))
    return shell.replace("/*RUNTIME*/", code).replace("/*WORLDS*/", payload)


if __name__ == "__main__":
    base.main(design, render, __doc__)
