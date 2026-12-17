"""Build a walkable V0.7 miniature from 1–10 reviewed V0.6 or V0.7 memory cards."""
import math
import sys

sys.dont_write_bytecode = True
import build_v06 as base

ROOT = base.ASSETS / "v07"
# Surface dimensions are also consumed by the browser navigation module.
ROOMS = {
    "studio": ("木工台", "bench", "lamp", "tools"),
    "lab": ("实验台", "console", "scope", "monitor"),
    "photo": ("显影台", "darkroom", "camera", "prints"),
    "cat": ("橘猫的窝", "sofa", "basket", "cat"),
    "school": ("讲台", "desk", "bell", "board"),
    "library": ("借阅台", "reading", "books", "shelves"),
    "post": ("邮务柜台", "mail", "letters", "mailboxes"),
    "music": ("琴键", "piano", "notes", "records"),
    "home": ("餐桌", "table", "lamp", "portraits"),
    "keepsake": ("纪念柜", "display", "keepsake", "portraits"),
    "greenhouse": ("育苗台", "potting", "seed", "plants")
}
OUTSIDE = {"court": (2.46,1.76), "pier": (2.18,1.39), "beacon": (1.39,1.39),
           "garden": (2.15,1.62)}


def pt(x,z):
    return [round(x,3),round(z,3)]


def salt(text):
    value=2166136261
    for char in text:
        value=((value ^ ord(char))*16777619) & 0xffffffff
    return value


def geometry(topology,cards):
    n=len(cards)
    # Vary the angle using the dominant memory rather than the user's identity.
    seed=salt(max(cards,key=lambda c:c["weight"])["motif"])
    angle=((seed%25)-12)*math.pi/180
    if n==1:
        nodes=[[0,1.5]]
    elif n==2:
        nodes=[[-3.74,1.6],[3.7,-.44]]
    elif topology=="chain":
        # Winding shoreline, with a different number of columns for longer trips.
        if n<=4:
            nodes=[[-5.8,4.7],[-2.6,-1.1],[3.85,3.7],[5.85,-3.55]][:n]
        else:
            cols=3 if n<=9 else 4
            rows=math.ceil(n/cols)
            nodes=[]
            for i in range(n):
                row,col=divmod(i,cols)
                x=(col-(cols-1)/2)*6.36*(-1 if row%2 else 1)
                z=((rows-1)/2-row)*6.44+(.62 if col%2 else -.62)
                nodes.append(pt(x,z))
    else:
        hub=topology=="hub"
        nodes=[[0,.65]] if hub else []
        count=n-int(hub)
        # Leave a north-facing courtyard behind the central stop in a spoke layout.
        for i in range(count):
            if hub:
                a=math.radians(-135+270*i/max(1,count-1))+angle*.4
                r=max(6.4,1.22*count)
            else:
                a=math.tau*i/count+angle+(.79 if topology=="loop" else 0)
                r=max(5.85,n*.97)
            nodes.append(pt(r*math.sin(a),.48+r*.91*math.cos(a)))
    edges=[(0 if topology=="hub" else j-1,j) for j in range(1,n)]
    if topology=="loop" and n>2:
        edges.append((n-1,0))
    sites=[]
    for i,(x,z) in enumerate(nodes):
        valid=[]
        for r in (1.85,2.32,2.84,3.32):
            for k in range(-18,18):
                a=k*math.pi/18
                q=pt(x+r*math.sin(a),z-r*math.cos(a))
                door=pt(q[0],q[1]+1.63)
                if any(math.dist(q,s)<4.12 for s in sites):
                    continue
                if any(base.distance(q,nodes[l],nodes[h])<1.81 for l,h in edges):
                    continue
                if any(math.dist(q,p)<1.8 for p in nodes):
                    continue
                # Prefer a short entry path from the junction, with minimal detours.
                score=math.dist(door,(x,z))+.23*math.hypot(*q)+.02*abs(k)
                valid.append((score,q))
        base.require(valid,"no free building site")
        sites.append(min(valid)[1])
    return nodes,edges,sites


def room(motif):
    title,desk,object_type,wall=ROOMS[motif]
    # Fixtures are full footprints. The player always spawns inside the open threshold.
    return dict(title=title, object=object_type, wall=wall, width=7.6, depth=6,
                entry=[0,2.33], target=[0,.07],
                fixtures=[[desk,0,-.96,2.65,1.01],["cabinet",-2.91,-1.34,.98,2.52],
                          ["cabinet",2.91,-1.34,.98,2.52],["pot",-2.92,1.84,.69,.69],
                          ["stool",2.45,1.57,.9,.72]])


def decorate(w,seed):
    # Commit scenic props to the plan so graphics and collision footprints stay paired.
    sea=w["terrain"]=="coast"
    props=[]
    def accept(x,z,r):
        if math.hypot(x,z)>w["radius"]-r-.46:
            return False
        for p in w["places"]:
            if math.dist((x,z),p["at"])<(1.56 if sea else 2.06)+r or math.dist((x,z),p["stop"])<1.12+r:
                return False
            if math.dist((x,z),p["junction"])<1.02+r:
                return False
        if any(base.distance((x,z),a,b)<1.04+r for a,b in w["roads"]):
            return False
        if sea and not any(math.dist((x,z),c)<size-r-.23 for c,size in w["islands"]):
            return False
        return all(math.dist((x,z),q["at"])>r+q["r"]+.4 for q in props)
    def add(kind,x,z,r,h):
        if accept(x,z,r):
            props.append(dict(model=kind,at=pt(x,z),r=r,h=round(h,2)))
            return True
        return False
    for p in w["places"]:
        x,z=p["at"]
        for s in (-1,1):
            if add("lamp",x+1.48*s,z+1.54,.12,1.86):
                break
    def rand():
        nonlocal seed
        seed=(1664525*seed+1013904223)&0xffffffff
        return seed/4294967296
    if not sea:
        for i in range(15):
            a=(i-7)*.152
            r=w["radius"]-1.52
            add("peak" if w["terrain"]=="ridge" else "fir",r*math.sin(a),-r*math.cos(a),
                .93 if w["terrain"]=="ridge" else .27,2.75+2*rand())
    kinds=["bench","stones","fir","maple","fir","hedge","maple","fence","flowers"]
    if w["terrain"]=="grove":
        kinds[3]="fir"
    for i in range(650):
        a=rand()*math.tau
        d=math.sqrt(rand())*w["radius"]
        x,z=pt(d*math.cos(a),d*math.sin(a))
        kind=kinds[i%len(kinds)]
        if sea:
            kind=["palm","stones","flowers"][i%3]
            cx,cz=w["places"][i%len(w["places"])]["at"]
            x,z=pt(cx+2.01*math.sin(a),cz+.22+2.01*math.cos(a))
        rad={"bench":.77,"hedge":.65,"fence":.87,"stones":.45,"flowers":.32}.get(kind,.23)
        add(kind,x,z,rad,(1.26+rand()*1.78)*(.77 if z>2 else 1))
        if len(props)>=int(w["radius"]*6.6):
            break
    return props


def design(data):
    base.require(data.get("schema_version") in ("0.6","0.7"),"expected 0.6 or 0.7")
    plan=base.design(dict(data,schema_version="0.6"),geometry,10)
    w=plan["scene"]
    plan["schema_version"]=w["schema_version"]="0.7"
    places=w["places"]
    seed=salt(w["world_id"]+"-"+w["terrain"])
    roads=[[places[i]["stop"],places[j]["stop"]] for i,j in w["paths"]]
    w.update(seed=seed,roads=roads,islands=[],bridge_width=1.48)
    radius=8.2
    for p in places:
        x,z=p["at"]
        p["junction"]=p["stop"]
        p["stop"]=pt(x,z+1.63)
        p["footprint"]=list(OUTSIDE.get(p["motif"],(2.04,1.89)))
        p["variant"]=salt(p["id"]+p["motif"])%4
        if p["motif"] in ROOMS:
            p["room"]=room(p["motif"])
        radius=max(radius, math.hypot(x,z+.32)+3.18, math.hypot(*p["junction"])+2.08)
        if w["terrain"]=="coast":
            w["islands"].extend([[pt(x,z+.3),2.67],[p["junction"],1.46]])
        if math.dist(p["junction"],p["stop"])>.42:
            # Bend the entry walk around a wall when the junction is behind the shop.
            jx,jz=p["junction"]
            if jz<z+1.33:
                u=x+(1.73 if jx>x else -1.73)
                roads.extend([[p["junction"],pt(u,jz)],[pt(u,jz),pt(u,z+1.63)],[pt(u,z+1.63),p["stop"]]])
            else:
                roads.append([p["junction"],p["stop"]])
    w["radius"]=math.ceil(radius*2)/2
    w["props"]=decorate(w,seed)
    return plan


def render(worlds):
    payload=base.dump(worlds).replace("<",r"\u003c")
    shell=(ROOT/"scene.html.in").read_text(encoding="utf-8")
    code="\n".join((base.ASSETS/path).read_text(encoding="utf-8") for path in (
        "v07/renderer.js","v07/physics.js","v07/landscape.js","v07/buildings.js",
        "v07/rooms.js","v07/explore.js"))
    return shell.replace("/*RUNTIME*/",code).replace("/*WORLDS*/",payload)


if __name__=="__main__":
    base.main(design,render,__doc__)
