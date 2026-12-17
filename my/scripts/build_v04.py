"""Build one styled, offline V0.4 My World HTML from the existing world schema."""

import argparse
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
import build_v031 as prior
from styles_v04 import RUNTIME, get

base = prior.base


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('world', type=Path)
    cli.add_argument('output', nargs='?', type=Path)
    cli.add_argument('--validate-only', action='store_true')
    args = cli.parse_args()
    if args.validate_only == bool(args.output):
        cli.error('provide an output or --validate-only')
    try:
        source = args.world.resolve()
        original = json.loads(base.read_limited(source, base.WORLD_LIMIT, 'world.json').decode('utf-8-sig'), object_pairs_hook=base.unique_fields)
        world = prior.normalize(original)
        profile = get(world['style'])
        for room in world['interiors']:
            base.require(room['world']['style'] == profile['style_id'], room['id'], 'interior style must match the world style')
        assets = {name: base.load_asset(source.parent, item['path'], name) for name, item in world['assets'].items()}
        if args.output:
            target = args.output.resolve()
            locked = {source, *(row[0] for row in assets.values())}
            base.require(target not in locked and not target.is_relative_to(RUNTIME.parent.resolve()), 'output', 'output cannot overwrite a source asset')
            javascript = f'const MyStyleProfile = {base.safe_json(profile)};\n' + (RUNTIME / 'style.js').read_text(encoding='utf-8')
            css = (RUNTIME / 'style.css').read_text(encoding='utf-8')
            base.write_html(target, prior.package(world, assets, javascript, css))
    except (OSError, ValueError, RuntimeError, KeyError, TypeError) as error:
        cli.error(str(error))


if __name__ == '__main__':
    main()
