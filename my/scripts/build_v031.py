"""Build or audit a polished My world using the existing V0.3 packager."""

import argparse
import json
import math
import sys
from pathlib import Path

sys.dont_write_bytecode = True
import build_v03 as prior

base = prior.base
RUNTIME = prior.RUNTIME.with_name('v031')
EXTRAS = ('solid_art', 'collision_probes', 'props', 'seam_mode', 'actions')
ACTIONS = ('read', 'collect', 'talk', 'sit', 'rest', 'pet', 'enter', 'observe')


def distance_to_edge(point, a, b):
    dx, dy = b[0]-a[0], b[1]-a[1]
    square = dx*dx + dy*dy
    if not square:
        return math.dist(point, a)
    fraction = max(0, min(1, ((point[0]-a[0])*dx + (point[1]-a[1])*dy)/square))
    return math.dist(point, (a[0]+dx*fraction, a[1]+dy*fraction))


def compile_scene(source, portals):
    source = {**dict.fromkeys(('solid_art', 'collision_probes', 'props', 'actions'), []), **source}
    scene = {key: value for key, value in source.items() if key not in EXTRAS}
    bounds = scene['world_size']['width'], scene['world_size']['height']
    base.require(source.get('seam_mode', 'blend') in ('blend', 'continuous'), 'seam_mode', 'expected blend or continuous')
    generated = []
    for item, p in base.records(source, 'solid_art', ('kind',), ('shape', 'line', 'width')):
        prior.enum(item['kind'], ('fence', 'rock', 'tree', 'building', 'furniture'), f'{p}.kind')
        if 'shape' in item:
            base.require('line' not in item and 'width' not in item, p, 'use shape or line with width')
            generated.append({key: item[key] for key in ('id', 'kind', 'shape')})
            continue
        line = item.get('line', [])
        base.require(isinstance(line, list) and len(line) >= 2, f'{p}.line', 'expected at least two points')
        prior.ranged(item.get('width'), 2, 96, f'{p}.width')
        for point, label in base.indexed(line, f'{p}.line'):
            base.point(point, label, bounds)
        half = item['width'] / 2
        for index, ((ax, ay), (bx, by)) in enumerate(zip(line, line[1:])):
            length = math.hypot(bx - ax, by - ay)
            base.require(length >= 1, f'{p}.line', 'points must be distinct')
            ux, uy = (bx - ax) * half / length, (by - ay) * half / length
            # Extended caps join adjacent segments without a diagonal pinhole.
            points = [[ax-ux-uy, ay-uy+ux], [bx+ux-uy, by+uy+ux],
                      [bx+ux+uy, by+uy-ux], [ax-ux+uy, ay-uy-ux]]
            generated.append({'id': f"{item['id']}-seg-{index}", 'kind': item['kind'],
                              'shape': {'type': 'polygon', 'points': points}})
    scene['obstacles'] = [*scene['obstacles'], *generated]

    geometry = [*scene['collision_areas']]
    geometry.extend(prior.prior.shape_polygon(row['shape'], row['id'], bounds)
                    for name in ('obstacles', 'terrain_masks') for row in scene[name])

    def clear(point):
        # Match the eight foot offsets from the shared runtime.
        for dx, dy in [(0, 0), (5, 0), (-5, 0), (0, 5), (0, -5), (3.54, 3.54),
                       (-3.54, 3.54), (3.54, -3.54), (-3.54, -3.54)]:
            offset = [point[0] + dx, point[1] + dy]
            if not any(base.contains(area, offset) for area in scene['walkable_areas']):
                return False
        return (5 <= point[0] <= bounds[0]-5 and 5 <= point[1] <= bounds[1]-5 and
                not any(base.contains(area, point) or any(distance_to_edge(point, a, area[(i + 1) % len(area)]) <= 5
                        for i, a in enumerate(area)) for area in geometry))

    for probe, p in base.records(source, 'collision_probes', ('point', 'expect')):
        base.point(probe['point'], f'{p}.point', bounds)
        prior.enum(probe['expect'], ('blocked', 'clear'), f'{p}.expect')
        if probe['expect'] == 'blocked':
            actual = any(base.contains(area, probe['point']) for area in geometry)
        else:
            actual = clear(probe['point'])
        base.require(actual, p, f"sample should be {probe['expect']}")

    point_ids = {spot['id'] for spot in scene['interaction_points']}
    linked = set()
    props = []
    for obj, p in base.records(source, 'props', ('name', 'description', 'kind'), ('spot_id', 'point', 'radius')):
        for field in ('name', 'description'):
            base.text(obj[field], f'{p}.{field}')
        prior.enum(obj['kind'], ('letter', 'tool', 'book', 'sample'), f'{p}.kind')
        if 'spot_id' in obj:
            ref = obj['spot_id']
            base.require(isinstance(ref, str) and ref in point_ids and ref not in linked, f'{p}.spot_id', 'expected a unique existing spot')
            base.require('point' not in obj and 'radius' not in obj, p, 'linked props use their spot coordinates')
            linked.add(ref)
        else:
            base.point(obj.get('point'), f'{p}.point', bounds)
            prior.ranged(obj.get('radius'), 12, 120, f'{p}.radius')
            base.require(clear(obj['point']), f'{p}.point', 'expected walkable space with foot clearance')
        props.append(obj)

    references = {'spot_id': point_ids, 'entity_id': {entry['id'] for entry in scene.get('entities', [])},
                  'transition_id': {entry['id'] for entry in portals}}
    entities = {entry['id']: entry for entry in scene.get('entities', [])}
    collectible_ids = {entry['id'] for entry in scene['collectibles']}
    required = {'pet': 'entity_id', 'talk': 'entity_id', 'enter': 'transition_id'}
    collected = set()
    actions = []
    base.require(clear(scene['spawn_point']), 'spawn_point', 'expected foot clearance')
    for obj, p in base.records(source, 'actions', ('type', 'name'),
                               ('point', 'radius', 'text', 'spot_id', 'entity_id', 'transition_id', 'collectible_id')):
        kind = obj['type']
        prior.enum(kind, ACTIONS, f'{p}.type')
        base.text(obj['name'], f'{p}.name')
        prior.optional(obj, 'text', base.text, f'{p}.text')
        prior.optional(obj, 'radius', prior.ranged, 12, 120, f'{p}.radius')
        ref = required.get(kind) or ('spot_id' if kind == 'read' and 'spot_id' in obj else None)
        base.require(all(field not in obj or field == ref for field in references), p, 'reference is invalid for the action type')
        if ref:
            base.require(isinstance(obj.get(ref), str) and obj[ref] in references[ref], f'{p}.{ref}', 'unknown reference in this scene')
            base.require('point' not in obj, p, 'linked actions take their position from the reference')
        else:
            base.point(obj.get('point'), f'{p}.point', bounds)
            base.require(clear(obj['point']), f'{p}.point', 'expected walkable space with foot clearance')
        if kind == 'pet':
            base.require(entities[obj['entity_id']]['kind'] == 'pet', f'{p}.entity_id', 'expected a pet')
        if kind == 'talk':
            base.require(bool(obj.get('text') or any(entities[obj['entity_id']].get('dialogue', {}).values())), p, 'talk needs dialogue')
        if kind == 'collect':
            collectible = obj.get('collectible_id')
            base.require(isinstance(collectible, str) and collectible in collectible_ids and collectible not in collected,
                         f'{p}.collectible_id', 'expected a unique collectible in the same scene')
            collected.add(collectible)
        else:
            base.require('collectible_id' not in obj, p, 'only collect can reference a collectible')
        if kind == 'read' and not ref:
            base.require(bool(obj.get('text')), p, 'read needs a spot reference or text')
        actions.append(obj)
    if actions:
        linked = {spot.get('collectible_id') for spot in scene['interaction_points']}
        base.require(collectible_ids <= collected | linked, 'collectibles', 'every collectible needs a pickup or legacy discovery')
    return scene, {'props': props, 'seam_mode': source.get('seam_mode', 'blend'), 'actions': actions}


def normalize(original):
    portals = original.get('scene_transitions', [])
    def scene_portals(id):
        return [portal for portal in portals if portal.get('from_scene') == id]

    outside, exterior = compile_scene(original, scene_portals('outside'))
    rooms = {}
    outside['interiors'] = []
    for room in original.get('interiors', []):
        scene, extras = compile_scene(room['world'], scene_portals(room['id']))
        outside['interiors'].append({**room, 'world': scene})
        rooms[room['id']] = extras
    model = prior.normalize(outside)
    model.update(exterior)
    for room in model['interiors']:
        room['world'].update(rooms[room['id']])
    return model


def package(world, assets, extra_js='', extra_css=''):
    css = (RUNTIME / 'polish.css').read_text(encoding='utf-8') + '\n' + extra_css
    js = '\n'.join((RUNTIME / name).read_text(encoding='utf-8') for name in ('polish.js', 'navigation.js', 'actions.js'))
    bundle = prior.package(world, assets).replace('</style>', f'\n{css}\n</style>', 1)
    controller = (prior.RUNTIME / 'interaction.js').read_text(encoding='utf-8')
    anchor = f'<script>{controller}</script>'
    base.require(bundle.count(anchor) == 1, 'bundle', 'expected one interaction script')
    return bundle.replace(anchor, f'<script>{js}\n{extra_js}</script>\n{anchor}', 1)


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
        world = normalize(original)
        assets = {name: base.load_asset(source.parent, item['path'], name) for name, item in world['assets'].items()}
        if args.output:
            locked = {source, *(row[0] for row in assets.values())}
            target = args.output.resolve()
            base.require(target not in locked and not target.is_relative_to(RUNTIME.parent.resolve()), 'output', 'output cannot overwrite a source asset')
            base.write_html(target, package(world, assets))
    except (OSError, ValueError, RuntimeError, KeyError, TypeError) as error:
        cli.error(str(error))


if __name__ == '__main__':
    main()
