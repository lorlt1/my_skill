"""Package My world data and its runtime as one local HTML file."""

import argparse
import base64
import json
import math
from pathlib import Path

ASSETS = Path(__file__).resolve().parents[1] / 'assets'
SOLID = '#~RHW'
FACING = ('up', 'down', 'left', 'right')


def require(condition, message):
    if not condition:
        raise ValueError(message)


def validate_playable(world):
    def text(value):
        return isinstance(value, str) and bool(value.strip())

    require(all(text(world.get(key)) for key in ('id', 'title', 'subtitle')), 'Add an id, title and subtitle.')
    scenes, items = world['scenes'], world.get('items')
    require(isinstance(scenes, dict) and scenes and isinstance(items, dict), 'Add scenes and an items object.')
    positions, entities = {}, {}
    for name, scene in scenes.items():
        require(isinstance(scene, dict) and text(scene.get('name')), f'{name}: add a scene name.')
        rows = scene.get('tiles')
        require(isinstance(rows, list) and 3 <= len(rows) <= 64 and all(text(row) for row in rows), f'{name}: invalid map rows.')
        require(3 <= len(rows[0]) <= 64 and all(len(row) == len(rows[0]) and set(row) <= set('#~RHW.:pgfr') for row in rows), f'{name}: map must be rectangular and use supported tiles.')
        require(isinstance(scene.get('entities'), list), f'{name}: add an entities list.')
        positions[name] = {(x, y) for y, row in enumerate(rows) for x, tile in enumerate(row) if tile not in SOLID}
        for entity in scene['entities']:
            require(isinstance(entity, dict) and all(text(entity.get(k)) for k in ('id', 'name', 'sprite')), f'{name}: entity needs id, name, and sprite.')
            point = (entity.get('x'), entity.get('y'))
            identity = entity['id']
            require(identity not in entities and identity != 'bag' and all(type(axis) is int for axis in point) and point in positions[name], f'{identity}: duplicate id or blocked entity position.')
            entities[identity] = (name, entity)
            positions[name].remove(point)

    def safe_position(position):
        return (isinstance(position, dict) and text(position.get('scene'))
                and position.get('face') in FACING
                and type(position.get('x')) is int and type(position.get('y')) is int
                and (position['x'], position['y']) in positions.get(position['scene'], set()))

    require(safe_position(world.get('start')), 'Spawn must be an unoccupied walkable point with a valid facing direction.')
    for identity, item in items.items():
        require(isinstance(item, dict) and text(item.get('name')) and text(item.get('start')), f'{identity}: add an item name and initial location.')
        locations = item.get('locations')
        require(isinstance(locations, list) and all(text(loc) and (loc == 'bag' or loc in entities) for loc in locations) and item['start'] in locations, f'{identity}: invalid item locations.')

    for identity, (name, entity) in entities.items():
        x, y = entity['x'], entity['y']
        require(any(point in positions[name] for point in ((x-1,y), (x+1,y), (x,y-1), (x,y+1))), f'{identity}: entity is surrounded by obstacles.')
        if 'portal' in entity:
            require(safe_position(entity['portal']), f'{identity}: portal must lead to an unoccupied walkable tile.')
        if 'daily' in entity:
            require(isinstance(entity['daily'], list) and entity['daily'] and all(map(text, entity['daily'])), f'{identity}: add at least one daily display.')
        actions = entity.get('actions', [])
        require(isinstance(actions, list), f'{identity}: actions must be a list.')
        for action in actions:
            require(isinstance(action, dict) and all(text(action.get(key)) for key in ('item', 'label', 'from', 'message')), f'{identity}: invalid action.')
            item = items.get(action['item'])
            require(item and action['from'] in item['locations'] and ('to' not in action or action['to'] in item['locations']), f'{identity}: action uses an invalid item location.')


def validate(world):
    if not isinstance(world, dict):
        raise ValueError('World data must be a JSON object.')
    for field in ('title', 'subtitle'):
        if not isinstance(world.get(field), str) or not world[field].strip():
            raise ValueError(f'{field} must be nonempty text.')
    width, height = world.get('width'), world.get('height')
    if any(type(size) is not int or not 1 <= size <= 4096 for size in (width, height)):
        raise ValueError('width and height must be integers between 1 and 4096.')

    def number(value):
        return type(value) in (int, float) and math.isfinite(value)

    def point(value):
        return (isinstance(value, list) and len(value) == 2
                and all(number(axis) for axis in value)
                and 0 <= value[0] <= width and 0 <= value[1] <= height)

    radius = world.get('trailRadius')
    if not number(radius) or radius <= 0:
        raise ValueError('trailRadius must be a positive number.')
    if 'speed' in world and (not number(world['speed']) or world['speed'] <= 0):
        raise ValueError('speed must be a positive number.')
    route = world.get('route')
    if (not isinstance(route, list) or len(route) < 2 or not all(map(point, route))
            or any(a == b for a, b in zip(route, route[1:]))):
        raise ValueError('route needs at least two in-bounds points with no consecutive duplicates.')
    places = world.get('places')
    if not isinstance(places, list) or not places:
        raise ValueError('Add at least one interactive place.')
    ids = set()
    for place in places:
        if not isinstance(place, dict) or not all(
            isinstance(place.get(field), str) and place[field].strip()
            for field in ('id', 'name', 'memory')
        ):
            raise ValueError('Each place needs an id, name and memory.')
        if place['id'] in ids or not point(place.get('point')) or place['point'] not in route:
            raise ValueError(f"Place {place['id']} needs a unique id and a point on a route vertex.")
        ids.add(place['id'])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('data', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--art', type=Path, help='Optional local PNG, JPEG or WebP scene.')
    args = parser.parse_args()
    sources = (args.data, args.art, ASSETS/'world.html', ASSETS/'playable-world.html', ASSETS/'engine.js')
    if args.output.resolve() in {file.resolve() for file in sources if file}:
        parser.error('Choose a separate output path.')
    try:
        world = json.loads(args.data.read_text(encoding='utf-8-sig'))
        playable = isinstance(world, dict) and 'scenes' in world
        if playable:
            validate_playable(world)
            require(not args.art, 'Tile worlds use their tile and object data for artwork.')
        else:
            validate(world)
        world.pop('art', None)
        if args.art:
            mime = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp'}
            extension = args.art.suffix.lower()
            if extension not in mime:
                raise ValueError('Use PNG, JPEG or WebP art.')
            encoded = base64.b64encode(args.art.read_bytes()).decode('ascii')
            world['art'] = f'data:{mime[extension]};base64,{encoded}'
        data = json.dumps(world, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
        template = ASSETS / ('playable-world.html' if playable else 'world.html')
        html = template.read_text(encoding='utf-8')
        marker = 'id="world-data">null</script>'
        if marker not in html:
            raise ValueError('The HTML template is missing its world data slot.')
        safe_data = data.replace('<', '\\u003c')
        html = html.replace(marker, f'id="world-data">{safe_data}</script>', 1)
        if playable:
            engine = (ASSETS/'engine.js').read_text(encoding='utf-8')
            require('/*__MY_ENGINE__*/' in html, 'The playable template is missing its engine slot.')
            html = html.replace('/*__MY_ENGINE__*/', engine, 1)
        args.output.write_text(html, encoding='utf-8')
    except (OSError, ValueError) as error:
        parser.error(str(error))


if __name__ == '__main__':
    main()
