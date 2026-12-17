"""Validate My V0.2 world data and bundle a standalone HTML world."""

import argparse
import base64
import json
import re
from pathlib import Path

import build_v01 as v01


RUNTIME = v01.RUNTIME.with_name('v02')
TEMPLATE = RUNTIME / 'shell.html.in'
SCENE_FIELDS = ('tiles', 'obstacles', 'terrain_masks', 'occluders', 'effects', 'paths')
FRAME_FIELDS = ('x', 'y', 'width', 'height')
RUNTIME_FILES = {
    '/*__MY_CSS__*/': RUNTIME / 'game.css',
    '/*__MY_LOGIC__*/': v01.RUNTIME / 'logic.js',
    '/*__MY_GEOMETRY__*/': RUNTIME / 'geometry.js',
    '/*__MY_VISUAL__*/': RUNTIME / 'visual.js',
    '/*__MY_INTERACTION__*/': RUNTIME / 'interaction.js',
}


def positive(value, location):
    v01.number(value, location)
    v01.require(value > 0, location, 'expected a positive number')


def rectangle(frame, location, bounds):
    x, y, width, height = (frame[key] for key in FRAME_FIELDS)
    v01.point([x, y], location, bounds)
    positive(width, f'{location}.width')
    positive(height, f'{location}.height')
    right, bottom = x + width, y + height
    v01.require(x < right <= bounds[0], f'{location}.width', 'expected a frame within the world')
    v01.require(y < bottom <= bounds[1], f'{location}.height', 'expected a frame within the world')
    return x, y, right, bottom


def shape_polygon(shape, location, bounds):
    v01.fields(shape, location, ('type',), (*FRAME_FIELDS, 'points'))
    kind = shape['type']
    v01.require(kind in ('rect', 'polygon'), f'{location}.type', 'expected rect or polygon')
    if kind == 'rect':
        v01.fields(shape, location, ('type', *FRAME_FIELDS))
        left, top, right, bottom = rectangle(shape, location, bounds)
        return [[left, top], [right, top], [right, bottom], [left, bottom]]

    v01.fields(shape, location, ('type', 'points'))
    v01.polygon(shape['points'], f'{location}.points', bounds)
    return shape['points']


def validate_world(world):
    v01.fields(world, 'world', (*v01.WORLD_FIELDS, *SCENE_FIELDS))
    v01.require(world['schema_version'] == '0.2', 'schema_version', 'expected the string "0.2"')

    # The shared fields keep the V0.1 contract. V0.2 asset keys are validated below.
    shared = {key: world[key] for key in v01.WORLD_FIELDS}
    v01.validate_world(dict(shared, schema_version='0.1', assets={}))

    assets = world['assets']
    v01.require(isinstance(assets, dict), 'assets', 'expected an object')
    for name, asset in assets.items():
        location = f'assets.{name}'
        v01.text(name, location)
        v01.fields(asset, location, ('path', 'source'))
        v01.text(asset['path'], f'{location}.path')
        v01.require(asset['source'] in ('generated', 'procedural', 'licensed'),
                    f'{location}.source', 'expected generated, procedural or licensed')

    size = world['world_size']
    bounds = (size['width'], size['height'])
    frames = {}
    for tile, location in v01.records(world, 'tiles', ('asset', *FRAME_FIELDS)):
        v01.text(tile['asset'], f'{location}.asset')
        v01.require(tile['asset'] in assets, f'{location}.asset', 'unknown referenced asset')
        frames[tile['id']] = rectangle(tile, location, bounds)

    spawn = world['spawn_point']
    for collection in ('obstacles', 'terrain_masks'):
        for entry, location in v01.records(world, collection, ('kind', 'shape')):
            v01.text(entry['kind'], f'{location}.kind')
            outline = shape_polygon(entry['shape'], f'{location}.shape', bounds)
            v01.require(not v01.contains(outline, spawn), 'spawn_point', f'inside {location}')

    for occluder, location in v01.records(world, 'occluders', ('tile_id', 'polygon', 'foot_y')):
        tile_id = occluder['tile_id']
        v01.text(tile_id, f'{location}.tile_id')
        v01.require(tile_id in frames, f'{location}.tile_id', 'unknown referenced tile')
        outline = occluder['polygon']
        v01.polygon(outline, f'{location}.polygon', bounds)
        left, top, right, bottom = frames[tile_id]
        v01.require(all(left <= x <= right and top <= y <= bottom for x, y in outline),
                    f'{location}.polygon', 'expected a polygon within the referenced tile')
        foot_y = occluder['foot_y']
        v01.number(foot_y, f'{location}.foot_y')
        v01.require(0 <= foot_y <= bounds[1], f'{location}.foot_y', 'expected a depth within the world')

    for effect, location in v01.records(world, 'effects', ('kind', 'point', 'radius')):
        v01.require(effect['kind'] in ('water', 'smoke', 'foliage'),
                    f'{location}.kind', 'expected water, smoke or foliage')
        v01.point(effect['point'], f'{location}.point', bounds)
        positive(effect['radius'], f'{location}.radius')

    for path, location in v01.records(world, 'paths', ('kind', 'points', 'width')):
        v01.require(path['kind'] in ('trail', 'bridge'), f'{location}.kind', 'expected trail or bridge')
        points = path['points']
        for point, point_location in v01.indexed(points, f'{location}.points'):
            v01.point(point, point_location, bounds)
        v01.require(len(points) >= 2, f'{location}.points', 'expected at least two points')
        positive(path['width'], f'{location}.width')


def package(world, assets):
    public_data = dict(world, assets={name: {'source': asset['source']} for name, asset in world['assets'].items()})
    embedded = {
        name: f'data:{mime};base64,{base64.b64encode(content).decode("ascii")}'
        for name, (_, mime, content) in assets.items()
    }
    template = TEMPLATE.read_text(encoding='utf-8')
    slots = {
        '__MY_WORLD_DATA__': v01.safe_json(public_data),
        '__MY_EMBEDDED_ASSETS__': v01.safe_json(embedded),
        **{slot: path.read_text(encoding='utf-8') for slot, path in RUNTIME_FILES.items()},
    }
    for slot in slots:
        v01.require(template.count(slot) == 1, TEMPLATE.name, f'expected exactly one {slot} slot')
    pattern = '|'.join(re.escape(slot) for slot in slots)
    return re.sub(pattern, lambda match: slots[match.group()], template)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('world_json', type=Path)
    parser.add_argument('output', type=Path, nargs='?', help='path for the standalone HTML')
    parser.add_argument('--validate-only', action='store_true', help='validate world data and local images')
    args = parser.parse_args()
    if args.validate_only == (args.output is not None):
        parser.error('provide an output path or use --validate-only')

    try:
        source = args.world_json.resolve()
        raw = v01.read_limited(source, v01.WORLD_LIMIT, 'world.json')
        world = json.loads(raw.decode('utf-8-sig'), object_pairs_hook=v01.unique_fields)
        validate_world(world)
        assets = {
            name: v01.load_asset(source.parent, asset['path'], f'assets.{name}.path')
            for name, asset in world['assets'].items()
        }
        if args.validate_only:
            return

        input_paths = {source, *(path for path, _, _ in assets.values())}
        runtime_paths = (TEMPLATE, RUNTIME / 'shell.html', *RUNTIME_FILES.values(),
                         v01.TEMPLATE, v01.RUNTIME / 'shell.html',
                         *(v01.RUNTIME / name for name in v01.RUNTIME_FILES.values()))
        input_paths.update(path.resolve() for path in runtime_paths)
        v01.require(args.output.resolve() not in input_paths, 'output', 'choose a path separate from the input files')
        v01.write_html(args.output, package(world, assets))
    except (OSError, ValueError, RuntimeError) as error:
        parser.error(str(error))


if __name__ == '__main__':
    main()
