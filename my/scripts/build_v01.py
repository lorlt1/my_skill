"""Validate My V0.1 world data and bundle a standalone HTML world."""

import argparse
import base64
import json
import math
import re
import sys
from pathlib import Path, PureWindowsPath
from tempfile import NamedTemporaryFile


RUNTIME = Path(__file__).resolve().parents[1] / 'assets' / 'v01'
TEMPLATE = RUNTIME / 'shell.html.in'
STYLES = (
    'pixel-world', 'storybook-world', 'miniature-world', 'future-world',
    'nature-world', 'paper-world', 'ancient-world', 'dreamscape-world',
)
KINDS = ('memory', 'future', 'fiction')
IMAGE_MIME = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp'}
MIB = 1024 * 1024
WORLD_LIMIT = MIB
IMAGE_LIMIT = 16 * MIB
WORLD_FIELDS = (
    'schema_version', 'world_id', 'world_name', 'theme', 'style', 'world_size',
    'spawn_point', 'terrain', 'regions', 'landmarks', 'walkable_areas',
    'collision_areas', 'interaction_points', 'memories', 'collectibles', 'assets',
)
RUNTIME_FILES = {
    '/*__MY_CSS__*/': 'game.css',
    '/*__MY_LOGIC__*/': 'logic.js',
    '/*__MY_VISUAL__*/': 'visual.js',
    '/*__MY_INTERACTION__*/': 'interaction.js',
}


def require(condition, location, message):
    if not condition:
        raise ValueError(f'{location}: {message}')


def fields(value, location, required, optional=()):
    require(isinstance(value, dict), location, 'expected an object')
    missing = set(required) - value.keys()
    unknown = value.keys() - set(required) - set(optional)
    require(not missing, location, f'missing fields: {", ".join(sorted(missing))}')
    require(not unknown, location, f'unknown fields: {", ".join(sorted(unknown))}')


def text(value, location):
    require(isinstance(value, str) and bool(value.strip()), location, 'expected nonempty text')
    try:
        value.encode('utf-8')
    except UnicodeEncodeError as error:
        raise ValueError(f'{location}: invalid Unicode text') from error


def number(value, location):
    limit = sys.float_info.max
    require(type(value) in (int, float) and -limit <= value <= limit,
            location, 'expected a finite number')


def indexed(value, location):
    require(isinstance(value, list), location, 'expected an array')
    for index, item in enumerate(value):
        yield item, f'{location}[{index}]'


def records(world, name, required, optional=()):
    seen = set()
    for record, location in indexed(world[name], name):
        fields(record, location, ('id', *required), optional)
        identity = record['id']
        text(identity, f'{location}.id')
        require(identity not in seen, f'{location}.id', 'duplicate ID')
        seen.add(identity)
        yield record, location


def point(value, location, bounds):
    require(isinstance(value, list) and len(value) == 2, location, 'expected [x, y]')
    for axis, coordinate, bound in zip(('x', 'y'), value, bounds):
        axis_location = f'{location}.{axis}'
        number(coordinate, axis_location)
        require(0 <= coordinate <= bound, axis_location, 'coordinate is outside the world')


def polygon(value, location, bounds):
    require(isinstance(value, list) and len(value) >= 3, location, 'expected at least three vertices')
    for vertex, vertex_location in indexed(value, location):
        point(vertex, vertex_location, bounds)
    x0, y0, x1, y1 = bounding_box(value)
    width = x1 - x0
    height = y1 - y0
    require(width > 0 and height > 0, location, 'polygon has no area')
    vertices = [((x - x0) / width, (y - y0) / height) for x, y in value]
    area_twice = sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in edges(vertices))
    require(area_twice != 0, location, 'polygon has no signed area')


def edges(vertices):
    return zip(vertices, (*vertices[1:], vertices[0]))


def bounding_box(vertices):
    xs, ys = zip(*vertices)
    return min(xs), min(ys), max(xs), max(ys)


def contains(vertices, point_value):
    x0, y0, x1, y1 = bounding_box(vertices)
    x, y = point_value
    if not (x0 <= x <= x1 and y0 <= y <= y1):
        return False

    width, height = x1 - x0, y1 - y0
    px, py = (x - x0) / width, (y - y0) / height
    normalized = [((x - x0) / width, (y - y0) / height) for x, y in vertices]
    inside = False
    for (x1, y1), (x2, y2) in edges(normalized):
        horizontal = (x2 - x1) * (py - y1)
        vertical = (y2 - y1) * (px - x1)
        within_segment = min(x1, x2) <= px <= max(x1, x2) and min(y1, y2) <= py <= max(y1, y2)
        if within_segment and math.isclose(horizontal, vertical, rel_tol=1e-12):
            return True
        if (y1 > py) != (y2 > py) and (horizontal > vertical) == (y2 > y1):
            inside = not inside
    return inside


def validate_world(world):
    fields(world, 'world', WORLD_FIELDS)
    require(world['schema_version'] == '0.1', 'schema_version', 'expected the string "0.1"')
    text(world['world_id'], 'world_id')
    require(re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', world['world_id']),
            'world_id', 'expected lowercase ASCII letters, digits and single hyphens')
    text(world['world_name'], 'world_name')
    text(world['theme'], 'theme')
    require(world['style'] in STYLES, 'style', f'expected one of {", ".join(STYLES)}')

    size = world['world_size']
    fields(size, 'world_size', ('width', 'height'))
    for axis in ('width', 'height'):
        location = f'world_size.{axis}'
        number(size[axis], location)
        require(size[axis] > 0, location, 'expected a positive dimension')
    bounds = (size['width'], size['height'])
    spawn = world['spawn_point']
    point(spawn, 'spawn_point', bounds)
    fields(world['terrain'], 'terrain', ('description',))
    text(world['terrain']['description'], 'terrain.description')

    for name in ('walkable_areas', 'collision_areas'):
        for area, location in indexed(world[name], name):
            polygon(area, location, bounds)
    require(world['walkable_areas'], 'walkable_areas', 'expected at least one walkable polygon')
    require(any(contains(area, spawn) for area in world['walkable_areas']),
            'spawn_point', 'outside the walkable areas')
    require(not any(contains(area, spawn) for area in world['collision_areas']),
            'spawn_point', 'inside a collision area')

    for region, location in records(world, 'regions', ('name', 'description', 'area', 'kind')):
        text(region['name'], f'{location}.name')
        text(region['description'], f'{location}.description')
        polygon(region['area'], f'{location}.area', bounds)
        require(region['kind'] in KINDS, f'{location}.kind', 'expected memory, future or fiction')

    landmark_ids = set()
    for landmark, location in records(world, 'landmarks', ('name', 'description', 'point')):
        text(landmark['name'], f'{location}.name')
        text(landmark['description'], f'{location}.description')
        point(landmark['point'], f'{location}.point', bounds)
        landmark_ids.add(landmark['id'])

    memory_ids = set()
    for memory, location in records(world, 'memories', ('title', 'text', 'kind')):
        text(memory['title'], f'{location}.title')
        text(memory['text'], f'{location}.text')
        require(memory['kind'] in KINDS, f'{location}.kind', 'expected memory, future or fiction')
        memory_ids.add(memory['id'])

    collectible_ids = set()
    for collectible, location in records(world, 'collectibles', ('name', 'description')):
        text(collectible['name'], f'{location}.name')
        text(collectible['description'], f'{location}.description')
        collectible_ids.add(collectible['id'])

    for interaction, location in records(world, 'interaction_points', ('landmark_id', 'point', 'radius'),
                                         ('memory_id', 'collectible_id')):
        point(interaction['point'], f'{location}.point', bounds)
        number(interaction['radius'], f'{location}.radius')
        require(interaction['radius'] > 0, f'{location}.radius', 'expected a positive radius')
        for field, valid_ids in (('landmark_id', landmark_ids), ('memory_id', memory_ids),
                                 ('collectible_id', collectible_ids)):
            if field in interaction:
                field_location = f'{location}.{field}'
                text(interaction[field], field_location)
                require(interaction[field] in valid_ids, field_location, 'unknown referenced ID')

    fields(world['assets'], 'assets', (), ('background', 'player'))
    for name, asset in world['assets'].items():
        location = f'assets.{name}'
        fields(asset, location, ('path', 'source'))
        text(asset['path'], f'{location}.path')
        require(asset['source'] in ('generated', 'procedural', 'licensed'),
                f'{location}.source', 'expected generated, procedural or licensed')


def read_limited(path, limit, location):
    with path.open('rb') as stream:
        content = stream.read(limit + 1)
    require(len(content) <= limit, location, f'file exceeds {limit // MIB} MiB')
    return content


def unique_fields(pairs):
    result = {}
    for name, value in pairs:
        require(name not in result, 'world.json', f'duplicate JSON key {name!r}')
        result[name] = value
    return result


def load_asset(directory, raw_path, location):
    relative = PureWindowsPath(raw_path)
    require(not relative.anchor and ':' not in raw_path and all(ord(c) >= 32 for c in raw_path),
            location, 'expected a local relative path')
    candidate = directory.joinpath(*relative.parts)
    resolved = candidate.resolve()
    require(resolved.is_relative_to(directory) and resolved.is_file(),
            location, 'expected a file within the world directory')

    mime = IMAGE_MIME.get(candidate.suffix.lower())
    require(mime, location, 'expected PNG, JPEG or WebP')
    content = read_limited(resolved, IMAGE_LIMIT, location)
    signatures = {
        'image/png': content.startswith(b'\x89PNG\r\n\x1a\n') and content[12:16] == b'IHDR',
        'image/jpeg': content.startswith(b'\xff\xd8\xff'),
        'image/webp': content.startswith(b'RIFF') and content[8:12] == b'WEBP',
    }
    require(signatures[mime], location, 'file signature does not match the image extension')
    return resolved, mime, content


def safe_json(value):
    payload = json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(',', ':'))
    escapes = str.maketrans({char: f'\\u{ord(char):04x}' for char in '<>&\u2028\u2029'})
    return payload.translate(escapes)


def package(world, assets):
    public_data = dict(world, assets={name: {'source': asset['source']} for name, asset in world['assets'].items()})
    embedded = {
        name: f'data:{mime};base64,{base64.b64encode(content).decode("ascii")}'
        for name, (_, mime, content) in assets.items()
    }
    template = TEMPLATE.read_text(encoding='utf-8')
    slots = {
        '__MY_WORLD_DATA__': safe_json(public_data),
        '__MY_EMBEDDED_ASSETS__': safe_json(embedded),
        **{slot: (RUNTIME / name).read_text(encoding='utf-8') for slot, name in RUNTIME_FILES.items()},
    }
    for slot in slots:
        require(template.count(slot) == 1, TEMPLATE.name, f'expected exactly one {slot} slot')
    pattern = '|'.join(re.escape(slot) for slot in slots)
    return re.sub(pattern, lambda match: slots[match.group()], template)


def write_html(output, html):
    temporary_path = None
    try:
        with NamedTemporaryFile(mode='w', encoding='utf-8', newline='\n', suffix='.tmp',
                                dir=output.parent, delete=False) as stream:
            temporary_path = Path(stream.name)
            stream.write(html)
        temporary_path.replace(output)
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)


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
        raw = read_limited(source, WORLD_LIMIT, 'world.json')
        world = json.loads(raw.decode('utf-8-sig'), object_pairs_hook=unique_fields)
        validate_world(world)
        assets = {
            name: load_asset(source.parent, value['path'], f'assets.{name}.path')
            for name, value in world['assets'].items()
        }
        if args.validate_only:
            return

        output = args.output
        input_paths = {source, *(path for path, _, _ in assets.values())}
        input_paths.update((TEMPLATE.resolve(), (RUNTIME / 'shell.html').resolve()))
        input_paths.update((RUNTIME / name).resolve() for name in ('shell.html', *RUNTIME_FILES.values()))
        require(output.resolve() not in input_paths, 'output', 'choose a path separate from the input files')
        write_html(output, package(world, assets))
    except (OSError, ValueError, RuntimeError) as error:
        parser.error(str(error))


if __name__ == '__main__':
    main()
