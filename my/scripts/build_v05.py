"""Build a self-contained WebGL rain-corner world, without network access."""
from pathlib import Path
import argparse
import json
import re

ASSETS = Path(__file__).resolve().parents[1] / "assets" / "v05"


def validate(data):
    def require(ok, key):
        if not ok:
            raise ValueError("invalid field: " + key)

    def check_text(obj, name, limit):
        value = obj.get(name)
        require(isinstance(value, str) and 0 < len(value.strip()) <= limit, name)

    require(isinstance(data, dict), "world")
    require(data.get("schema_version") == "0.5", "schema_version")
    require(data.get("scene") == "rain-corner", "scene")
    check_text(data, "world_id", 64)
    require(re.fullmatch(r"[a-zA-Z0-9_-]+", data["world_id"]), "world_id")
    check_text(data, "shop", 8)
    check_text(data, "world_name", 40)
    for key in ("accent", "trim", "coat", "umbrella"):
        check_text(data, key, 7)
        require(re.fullmatch("#[0-9a-fA-F]{6}", data[key]), key)
    rain = data.get("rain")
    require(type(rain) in (int, float) and 0 <= rain <= 1, "rain")
    story = data.get("story")
    require(isinstance(story, list) and len(story) == 3, "story")
    for event in story:
        require(isinstance(event, dict), "event")
        for key, limit in (("action", 16), ("title", 32), ("text", 360), ("hint", 60)):
            check_text(event, key, limit)
        require(set(event) == {"action", "title", "text", "hint"}, "story keys")
    require(set(data) == {"schema_version", "scene", "world_id", "world_name",
                          "shop", "accent", "trim", "coat", "umbrella", "rain", "story"}, "keys")


def build(data):
    validate(data)
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    shell = (ASSETS / "scene.html.in").read_text(encoding="utf-8")
    code = "\n".join((ASSETS / name).read_text(encoding="utf-8")
                     for name in ("paths.js", "renderer.js", "corner.js", "play.js"))
    return shell.replace("/*RUNTIME*/", code).replace("/*WORLD*/", raw)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("world", type=Path)
    parser.add_argument("output", type=Path, nargs="?")
    parser.add_argument("--validate-only", action="store_true")
    args = parser.parse_args()
    html = build(json.loads(args.world.read_text(encoding="utf-8-sig")))
    if not args.validate_only:
        if not args.output or args.output.suffix.lower() != ".html":
            parser.error("specify an .html output")
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(html, encoding="utf-8")
    print("OK", len(html.encode("utf-8")), "bytes")
