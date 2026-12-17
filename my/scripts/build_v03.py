"""Validate and package an offline My Alive World, including V0.2 input."""

import argparse
import base64
import json
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True
import build_v02 as prior

base = prior.v01
RUNTIME = prior.RUNTIME.with_name('v03')
LOCAL = ('environment_effects', 'light_sources', 'ambient_audio', 'terrain_materials', 'entities', 'npc_behaviors')
GLOBAL = ('time_cycle', 'weather_profiles', 'interiors', 'scene_transitions')
MODEL = (*base.WORLD_FIELDS, *prior.SCENE_FIELDS)
WEATHERS = ('clear', 'cloud', 'rain', 'fog')
PERIODS = ('day', 'night', 'all', 'dawn', 'dusk')


def enum(value, options, field):
    base.require(value in options, field, f'expected one of {", ".join(options)}')


def ranged(value, low, high, location):
    base.number(value, location)
    base.require(low <= value <= high, location, f'expected a value from {low} to {high}')


def optional(item, key, call, *args):
    if key in item:
        call(item[key], *args)


def models(world, local=False):
    optional_fields = LOCAL if local else (*LOCAL, *GLOBAL)
    required = tuple(key for key in MODEL if key != 'assets') if local else MODEL
    base.fields(world, 'scene' if local else 'world', required, (*optional_fields, 'assets') if local else optional_fields)
    enum(world['schema_version'], ('0.2', '0.3'), 'schema_version')
    return {**{key: world[key] for key in MODEL if key != 'assets'},
            **{key: world.get(key, []) for key in LOCAL}}


def validate_scene(world, assets, inherited_behaviors=()):
    prior.validate_world({key: world[key] for key in MODEL if key != 'assets'} | {'schema_version': '0.2', 'assets': assets})
    bounds = world['world_size']['width'], world['world_size']['height']
    footprint = list(world['collision_areas'])
    for key in ('obstacles', 'terrain_masks'):
        footprint.extend(prior.shape_polygon(item['shape'], item['id'], bounds) for item in world[key])

    def ground(point, name):
        base.point(point, name, bounds)
        base.require(any(base.contains(area, point) for area in world['walkable_areas']) and
                     not any(base.contains(area, point) for area in footprint), name, 'expected a walkable position')

    for item, p in base.records(world, 'environment_effects', ('kind', 'point', 'radius'), ('density', 'speed', 'period', 'weather')):
        enum(item['kind'], ('waves','spray','river','waterfall','smoke','foliage','leaves','birds','butterflies','fireflies','reflection','lamp'), f'{p}.kind')
        base.point(item['point'], f'{p}.point', bounds)
        ranged(item['radius'], 1, 1200, f'{p}.radius')
        optional(item, 'density', ranged, 0, 100, f'{p}.density')
        optional(item, 'speed', ranged, 0, 10, f'{p}.speed')
        optional(item, 'period', enum, PERIODS, f'{p}.period')
        if 'weather' in item:
            for name, loc in base.indexed(item['weather'], f'{p}.weather'):
                enum(name, WEATHERS, loc)
    for item, p in base.records(world, 'light_sources', ('kind', 'point', 'radius', 'color', 'intensity')):
        enum(item['kind'], ('window','street','fire'), f'{p}.kind')
        base.point(item['point'], f'{p}.point', bounds)
        ranged(item['radius'], 1, 900, f'{p}.radius')
        ranged(item['intensity'], 0, 1, f'{p}.intensity')
        base.require(isinstance(item['color'], str) and re.fullmatch(r'#[0-9a-fA-F]{6}', item['color']), f'{p}.color', 'expected a hex color')
    for item, p in base.records(world, 'ambient_audio', ('kind',), ('point','radius','gain','period')):
        enum(item['kind'], ('ocean','wind','rain','birds','room'), f'{p}.kind')
        optional(item, 'point', base.point, f'{p}.point', bounds)
        optional(item, 'radius', ranged, 1, 5000, f'{p}.radius')
        optional(item, 'gain', ranged, 0, 1, f'{p}.gain')
        optional(item, 'period', enum, PERIODS, f'{p}.period')
    for item, p in base.records(world, 'terrain_materials', ('material', 'area')):
        enum(item['material'], ('wood','grass','stone','sand'), f'{p}.material')
        base.polygon(item['area'], f'{p}.area', bounds)
    behavior_ids = set(inherited_behaviors)
    for item, p in base.records(world, 'npc_behaviors', ('mode',), ('speed','radius','route','night')):
        behavior_ids.add(item['id'])
        enum(item['mode'], ('idle','wander','route'), f'{p}.mode')
        optional(item, 'speed', ranged, 0, 180, f'{p}.speed')
        optional(item, 'radius', ranged, 1, 1200, f'{p}.radius')
        optional(item, 'night', enum, ('idle','sleep','same'), f'{p}.night')
        if item['mode'] == 'route':
            base.require(isinstance(item.get('route'), list) and len(item['route']) > 1, f'{p}.route', 'route mode needs at least two points')
        for point, loc in base.indexed(item.get('route', []), f'{p}.route'):
            ground(point, loc)
    for item, p in base.records(world, 'entities', ('kind','point','name'), ('behavior_id','dialogue')):
        enum(item['kind'], ('person','pet','animal','bird'), f'{p}.kind')
        base.text(item['name'], f'{p}.name')
        ground(item['point'], f'{p}.point')
        if 'behavior_id' in item:
            base.text(item['behavior_id'], f'{p}.behavior_id')
            base.require(item['behavior_id'] in behavior_ids, f'{p}.behavior_id', 'unknown behavior')
        if 'dialogue' in item:
            base.fields(item['dialogue'], f'{p}.dialogue', (), ('day','night'))
            for label, value in item['dialogue'].items():
                base.text(value, f'{p}.dialogue.{label}')
    return ground, behavior_ids


def normalize(original):
    world = models(original)
    world['schema_version'] = '0.3'
    assets = original['assets']
    outside, behaviors = validate_scene(world, assets)
    world['assets'] = assets
    clock = original.get('time_cycle', {})
    base.fields(clock, 'time_cycle', (), ('seconds','start_hour','enabled','speed'))
    optional(clock, 'seconds', ranged, 30, 86400, 'time_cycle.seconds')
    optional(clock, 'start_hour', ranged, 0, 24, 'time_cycle.start_hour')
    optional(clock, 'speed', ranged, .1, 60, 'time_cycle.speed')
    base.require(type(clock.get('enabled', True)) is bool, 'time_cycle.enabled', 'expected boolean')
    world['time_cycle'] = clock
    world['weather_profiles'] = original.get('weather_profiles', [])
    for item, p in base.records(world, 'weather_profiles', ('weight','seconds','intensity')):
        enum(item['id'], WEATHERS, f'{p}.id')
        ranged(item['weight'], 0, 100, f'{p}.weight')
        ranged(item['intensity'], 0, 1, f'{p}.intensity')
        span = item['seconds']
        base.require(isinstance(span, list) and len(span) == 2, f'{p}.seconds', 'expected [min,max]')
        ranged(span[0], 1, 3600, f'{p}.seconds.min')
        ranged(span[1], span[0], 3600, f'{p}.seconds.max')
    world['interiors'] = original.get('interiors', [])
    regions = {'outside': outside}
    interiors = []
    for item, p in base.records(world, 'interiors', ('name','world')):
        base.text(item['name'], f'{p}.name')
        base.require(item['id'] != 'outside', f'{p}.id', 'reserved scene id')
        local = models(item['world'], local=True)
        regions[item['id']], _ = validate_scene(local, assets, behaviors)
        interiors.append({'id': item['id'], 'name': item['name'], 'world': local})
    world['interiors'] = interiors
    world['scene_transitions'] = original.get('scene_transitions', [])
    outgoing = {id: set() for id in regions}
    incoming = {id: set() for id in regions}
    for item, p in base.records(world, 'scene_transitions', ('from_scene','to_scene','point','arrival','radius','name')):
        for key in ('from_scene','to_scene','name'):
            base.text(item[key], f'{p}.{key}')
        base.require(item['from_scene'] in regions and item['to_scene'] in regions and item['from_scene'] != item['to_scene'], p, 'expected two distinct scene references')
        regions[item['from_scene']](item['point'], f'{p}.point')
        regions[item['to_scene']](item['arrival'], f'{p}.arrival')
        ranged(item['radius'], 1, 160, f'{p}.radius')
        outgoing[item['from_scene']].add(item['to_scene'])
        incoming[item['to_scene']].add(item['from_scene'])

    def reachable(graph):
        seen = {'outside'}
        pending = ['outside']
        while pending:
            next_nodes = graph[pending.pop()] - seen
            seen.update(next_nodes)
            pending.extend(next_nodes)
        return seen

    for graph, detail in ((outgoing, 'cannot enter'), (incoming, 'cannot return from')):
        missing = regions.keys() - reachable(graph)
        base.require(not missing, 'scene_transitions', f'{detail} {", ".join(sorted(missing))}')
    return world


def package(world, sources):
    public = dict(world, assets={name: {'source': item['source']} for name, item in world['assets'].items()})
    binary = {name: f'data:{mime};base64,{base64.b64encode(data).decode("ascii")}' for name, (_, mime, data) in sources.items()}
    template = (RUNTIME / 'shell.html.in').read_text(encoding='utf-8')
    components = {'LOGIC': base.RUNTIME / 'logic.js', 'GEOMETRY': prior.RUNTIME / 'geometry.js'}
    components.update({name.upper(): RUNTIME / f'{name}.js' for name in ('visual','scenes','environment','audio','interaction')})
    slots = {'__MY_WORLD_DATA__': base.safe_json(public), '__MY_EMBEDDED_ASSETS__': base.safe_json(binary),
             '/*__MY_CSS__*/': (prior.RUNTIME / 'game.css').read_text(encoding='utf-8') + '\n' + (RUNTIME / 'alive.css').read_text(encoding='utf-8')}
    slots.update({f'/*__MY_{name}__*/': path.read_text(encoding='utf-8') for name, path in components.items()})
    base.require(all(template.count(slot) == 1 for slot in slots), 'shell.html.in', 'missing or duplicated bundle slot')
    return re.sub('|'.join(map(re.escape, slots)), lambda match: slots[match.group()], template)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('world', type=Path)
    parser.add_argument('output', type=Path, nargs='?')
    parser.add_argument('--validate-only', action='store_true')
    args = parser.parse_args()
    if args.validate_only == bool(args.output):
        parser.error('provide an output or --validate-only')
    try:
        source = args.world.resolve()
        raw = base.read_limited(source, base.WORLD_LIMIT, 'world.json').decode('utf-8-sig')
        world = normalize(json.loads(raw, object_pairs_hook=base.unique_fields))
        assets = {name: base.load_asset(source.parent, item['path'], name) for name, item in world['assets'].items()}
        if args.output:
            locked = {source, *(row[0] for row in assets.values())}
            target = args.output.resolve()
            base.require(target not in locked and not target.is_relative_to(RUNTIME.parent.resolve()), 'output', 'output cannot overwrite a source asset')
            base.write_html(args.output, package(world, assets))
    except (OSError, ValueError, RuntimeError, KeyError, TypeError) as error:
        parser.error(str(error))


if __name__ == '__main__':
    main()
