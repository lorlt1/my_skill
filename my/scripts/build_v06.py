"""My 0.6. Translate approved memory cards to an auditable plan and a playable sketch."""
import argparse
import json
import math
import re
from pathlib import Path

ASSETS = Path(__file__).resolve().parents[1] / "assets"
# Word matches are a fallback for agents that have not supplied a visual motif.
# Each row gives signals, default public name, verb and effect.
MOTIFS = {
    "studio": ("设计|木片|手工|陶艺|工作室|模型|工艺", "手作工坊", "点灯", "light"),
    "court": ("球场|篮球|篮板|投篮|扣篮", "球场", "投篮", "basket"),
    "lab": ("实验室|装置|人工智能|编程|代码|机器人", "实验室", "启动装置", "light"),
    "pier": ("渡船|码头|渡口|出海|船长", "渡口", "升旗", "flag"),
    "beacon": ("灯塔|海雾|航标", "灯塔", "点亮信标", "beam"),
    "photo": ("摄影|暗房|拍照|底片|相机|镜头", "照相馆", "显影", "flash"),
    "cat": ("猫", "伙伴小屋", "打招呼", "companion"),
    "school": ("小学|教书|授课|讲台|学校|课本", "学校", "敲钟", "bell"),
    "garden": ("菜园|浇水|花圃|向日葵|园艺|种花", "花园", "浇水", "bloom"),
    "greenhouse": ("温室|种子|育苗", "温室", "播种", "bloom"),
    "library": ("图书馆|旧书|书架|阅读|读书|借阅", "书屋", "翻书", "pages"),
    "post": ("信封|邮局|信件|明信片|寄给", "邮所", "投信", "flag"),
    "music": ("钢琴|吉他|音乐|乐队|大提琴|唱歌", "琴房", "弹奏", "music"),
    "home": ("家里|厨房|家人|故乡|晚饭", "小屋", "点亮窗灯", "light"),
    "keepsake": ("", "回忆亭", "查看纪念物", "light"),
}
THEMES = {
    "ridge": ("山城校园", "loop", "沿坡道串起反复往返的学习和生活地点", "石阶", "校园值日生",
              "山城|校园|研究生|大学|设计学院", {"studio", "lab", "court"}),
    "coast": ("海港群岛", "chain", "用栈桥串联旅途中的停靠点", "木栈桥", "渡口看守",
              "海边|海岛|海雾|海港|渡船|码头|海岸", {"pier", "beacon", "photo"}),
    "grove": ("森林村庄", "hub", "从最重要的地点向周围的日常活动延伸", "林间小径", "花园看护人",
              "山村|山区|森林|林间|乡村|植物|菜园", {"school", "garden", "greenhouse"}),
    "courtyard": ("记忆庭院", "court", "让不同片段围绕同一个院子展开", "碎石路", "庭院管理员",
                  "", set()),
}
KINDS = {"experience", "interest", "habit", "relationship", "goal", "invention"}
CONTACT = re.compile(r"@|https?://|(?:\d[ -]?){8,}|(?:住址|身份证|手机号|密码|门牌号|微信号)\s*[:：]|[路街巷]\d+号", re.I)
ID = re.compile(r"[a-zA-Z0-9_-]{1,64}")


def require(ok, message):
    if not ok:
        raise ValueError(message)


def public(value, limit, key):
    require(isinstance(value, str) and 0 < len(value.strip()) <= limit, "invalid " + key)
    require(not CONTACT.search(value), "review sensitive content in " + key)
    return value.strip()


def parse(data, limit=6):
    require(isinstance(data, dict) and data.get("schema_version") == "0.6", "expected version 0.6")
    require(isinstance(data.get("fictional"), bool), "mark fictional explicitly")
    require(isinstance(data.get("world_id"), str) and ID.fullmatch(data["world_id"]), "invalid world_id")
    public(data.get("title"), 32, "title")
    public(data["world_id"], 64, "world_id")
    records = data.get("memories")
    require(isinstance(records, list), "expected memories")
    cards, ids = [], set()
    for raw in records:
        require(isinstance(raw, dict), "invalid card")
        if raw.get("share") is not True:
            continue
        uid = raw.get("id")
        require(isinstance(uid, str) and ID.fullmatch(uid) and uid not in ids, "invalid or duplicate id")
        ids.add(uid)
        source = raw.get("source")
        require(isinstance(source, str) and ID.fullmatch(source), "use an opaque source ID")
        public(uid, 64, "card id")
        kind, weight = raw.get("kind"), raw.get("importance", 3)
        require(kind in KINDS and type(weight) is int and 1 <= weight <= 5, "invalid kind or importance")
        text = public(raw.get("caption"), 320, "caption")
        motif = raw.get("motif")
        if motif is None:
            matches = [(len(re.findall(pattern, text)), -first.start() if (first := re.search(pattern, text)) else -1000, key)
                       for key, (pattern, *_) in MOTIFS.items() if pattern]
            count, _, motif = max(matches)
            if not count:
                motif = "keepsake"
        require(motif in MOTIFS, "unknown motif")
        _, name, action, effect = MOTIFS[motif]
        card = dict(id=uid, source=source, kind=kind, weight=weight, caption=text,
                    motif=motif, effect=effect,
                    name=public(raw.get("name", name), 14, "name"),
                    action=public(raw.get("action", action), 14, "action"))
        for key in ("time", "emotion", "reason"):
            if key in raw:
                card[key] = public(raw[key], 120, key)
        cards.append(card)
    require(1 <= len(cards) <= limit, f"choose 1 to {limit} approved memories for this chapter")
    return cards


def choose(cards, preference=None):
    votes = {}
    for theme, (_, _, _, _, _, pattern, assets) in THEMES.items():
        votes[theme] = {}
        for c in cards:
            direct = pattern and re.search(pattern, c["caption"])
            points = (4 if direct else 0) + int(c["motif"] in assets)
            if points:
                votes[theme][c["id"]] = points * c["weight"]
    best = max(votes, key=lambda k: sum(votes[k].values()))
    if sum(votes[best].values()) < 5:
        best = "courtyard"
    if preference is not None:
        require(preference in THEMES, "unknown landscape")
        best = preference
    return best, votes


def layout(topology, n):
    """x,z are path stops, buildings get their own offset from the path."""
    if n == 1:
        return [(0, 1.3)], []
    if topology == "chain":
        # Zigzag boardwalk from the near shore to the lighthouse.
        positions = [(-4.5, 3.2), (-1.75, .1), (2.25, 2.35), (4.1, -2.0),
                     (.15, -3.5), (-4.1, -3.0)]
        if n <= 3:
            positions = [(-3.8, 2.5), (0, -1.6), (3.8, 1.65)]
        return positions[:n], [(i-1, i) for i in range(1, n)]
    hub = topology == "hub"
    count = n-int(hub)
    stops = [(0., .6)] if hub else []
    for i in range(count):
        angle = math.tau*i/count + (math.pi if hub else (.8 if topology == "loop" else 0))
        x = (4.5 if hub else 4.35)*math.sin(angle)
        z = .5 + (4.25 if hub else 3.6)*math.cos(angle)
        stops.append((round(x, 3), round(z, 3)))
    edges = [(0, i) if hub else (i-1, i) for i in range(1, n)]
    if topology == "loop" and n > 2:
        edges.append((n-1, 0))
    return stops, edges


def distance(p, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    t = min(1, max(0, ((p[0]-a[0])*dx + (p[1]-a[1])*dz)/(dx*dx+dz*dz)))
    return math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dz)


def offsets():
    for r in (1.48, 1.85, 2.22, 2.35):
        for i in range(36):
            angle = math.radians((i+1)//2 * (10 if i%2 else -10))
            yield r*math.sin(angle), -r*math.cos(angle)


def site(stops, edges, sites, i):
    # Prefer a facade facing the initial camera, without blocking a path.
    x, z = stops[i]
    for dx, dz in offsets():
        pos = (round(x+dx, 3), round(z+dz, 3))
        if max(map(abs, pos)) > 5.4 or any(math.dist(pos, s) < 2.45 for s in sites):
            continue
        if any(distance(pos, stops[a], stops[b]) < 1.26 for a,b in edges):
            continue
        return pos
    raise ValueError("no clear site for landmark " + str(i))


def design(data, geometry=None, limit=6):
    cards = parse(data, limit)
    theme, votes = choose(cards, data.get("landscape"))
    label, topology, reason, surface, resident, *_ = THEMES[theme]
    # A specific relationship between episodes can override the landscape default.
    if "route" in data:
        topology = data["route"]
        require(topology in {"loop", "chain", "hub", "court"}, "unknown route")
        reason = public(data.get("route_reason"), 120, "route_reason")
    if topology == "hub":
        cards.sort(key=lambda c: (c["kind"] == "goal", -c["weight"]))
    else:
        cards.sort(key=lambda c: c["kind"] == "goal")
    if geometry:
        stops, edges, chosen = geometry(topology, cards)
    else:
        stops, edges = layout(topology, len(cards))
    sites, places, rationale = [], [], []
    for i, c in enumerate(cards):
        pos = chosen[i] if geometry else site(stops, edges, sites, i)
        sites.append(pos)
        item = {key:c[key] for key in ("id","name","kind","caption","action","motif","effect")}
        places.append(dict(item, stop=list(stops[i]), at=list(pos)))
        rationale.append(dict(landmark=c["id"], sources=[c["source"]],
                              reason=c.get("reason", "以"+MOTIFS[c["motif"]][1]+"表现「"+c["caption"]+"」"),
                              interpretation="future" if c["kind"] == "goal" else "symbol"))
    main = max(cards, key=lambda c:c["weight"])
    if len(cards) == 1:
        reason = "围绕一个片段建立单独的停靠点"
    elif len(cards) == 2:
        reason = "在两处记忆之间建立直接通路"
    light = next((c for c in cards if "time" in c), main)
    time = light.get("time", "晴日")
    hour = "dusk" if re.search("晚|夕|夜|日落", time) else "morning" if re.search("清晨|早|黎明", time) else "day"
    world = dict(schema_version="0.6", world_id=data["world_id"], title=data["title"],
                 fictional=data["fictional"], terrain=theme, landscape=label,
                 daylight=hour, resident=resident, surface=surface,
                 places=places, paths=[list(pair) for pair in edges], spawn=0)
    return dict(schema_version="0.6", theme=label, motif=main["name"], mood=main.get("emotion"),
                relationship=data.get("route_reason") if "route" in data else None,
                route_sources=[c["id"] for c in cards],
                atmosphere={"light":hour, "time":light.get("time"), "guide":resident},
                layout=topology if len(cards)>2 else "single" if len(cards)==1 else "pair",
                design_reason=reason, selection="custom" if data.get("landscape") else "weighted signals",
                evidence=votes, primary=main["id"], time_source=light["id"] if "time" in light else None,
                invented=["resident", "architecture", "interaction", "landscape"],
                trace=rationale, scene=world)


def compile_scene(plan, data, planner=design):
    # Recheck against the authorised inputs. Stale plans must not reintroduce removed cards.
    require(plan == planner(data), "memory or plan changed, regenerate and review the plan")
    world = plan["scene"]
    reachable = {world["spawn"]}
    for _ in world["places"]:
        for a, b in world["paths"]:
            if a in reachable or b in reachable:
                reachable.update([a,b])
    require(len(reachable) == len(world["places"]), "disconnected world")
    return world


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, indent=2, allow_nan=False)+"\n"


def render(worlds):
    payload = dump(worlds).replace("<", r"\u003c")
    shell = (ASSETS/"v06/scene.html.in").read_text(encoding="utf-8")
    code = "\n".join((ASSETS/name).read_text(encoding="utf-8")
                     for name in ("v05/renderer.js", "v06/models.js", "v06/explore.js"))
    return shell.replace("/*RUNTIME*/", code).replace("/*WORLDS*/", payload)


def save(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8", newline="\n")


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def main(planner=design, renderer=render, description=__doc__):
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("memory", type=Path, nargs="+")
    parser.add_argument("--gallery", type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--plan-only", action="store_true")
    mode.add_argument("--approved-plan", action="store_true")
    mode.add_argument("--validate-only", action="store_true")
    args = parser.parse_args()
    worlds, jobs, ids = [], [], set()
    try:
        for src in args.memory:
            require(src.name == "memory.json", "use a separate memory.json per folder")
            data = read(src)
            require(isinstance(data, dict) and data.get("world_id") not in ids, "invalid or duplicate world_id")
            ids.add(data.get("world_id"))
            folder = src.parent
            plan_path = folder/"world-plan.json"
            plan = read(plan_path) if args.approved_plan else planner(data)
            world = compile_scene(plan, data, planner)
            worlds.append(world)
            if not args.approved_plan:
                jobs.append((plan_path, dump(plan)))
            if not args.plan_only:
                jobs.extend([(folder/"world.json",dump(world)), (folder/"MyWorld.html",renderer([world]))])
        if args.gallery:
            require(not args.plan_only and args.gallery.suffix.lower()==".html", "gallery needs HTML output")
            require(all(w["fictional"] for w in worlds), "gallery accepts only fictional samples")
            require(args.gallery.resolve() not in {p.resolve() for p,_ in jobs}, "use a separate gallery filename")
            jobs.append((args.gallery, renderer(worlds)))
        if not args.validate_only:
            for path, text in jobs:
                save(path, text)
        print("OK", len(worlds), "world(s)")
    except (OSError, TypeError, ValueError, AttributeError, KeyError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
