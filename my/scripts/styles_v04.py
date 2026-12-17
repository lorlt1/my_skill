"""Select and load one V0.4 presentation profile."""

import argparse
import json
import re
from pathlib import Path

RUNTIME = Path(__file__).resolve().parents[1] / 'assets' / 'v04'
STYLES = {
    'pixel-world': ('pixel', 'pixel world', '像素', '像素风'),
    'storybook-world': ('storybook', 'storybook world', '绘本', '童话', '童话手绘', '水粉插画'),
    'miniature-world': ('miniature', 'miniature world', '微缩', '微缩模型', '桌面沙盘'),
    'future-world': ('future', 'future world', '未来科幻', '未来感', '太空站', '科幻风'),
    'nature-world': ('nature', 'nature world', '自然岛屿', '红树林', '海岛生态'),
    'paper-world': ('paper', 'paper world', '纸艺', '纸艺拼贴', '剪纸风', '折纸风'),
    'ancient-world': ('ancient', 'ancient world', '古风', '古风山海', '青绿山水', '水墨古风'),
    'dreamscape-world': ('dreamscape', 'dreamscape world', '超现实梦境', '梦境风', '梦核', '超现实主义'),
}


def normalized(text):
    return ' '.join(text.casefold().split())


def get(style_id):
    if style_id not in STYLES:
        raise ValueError(f'unknown style {style_id!r}')
    profile = json.loads((RUNTIME / 'profiles' / f'{style_id}.json').read_text(encoding='utf-8'))
    required = {'style_id', 'palette', 'projection', 'character_scale', 'movement_animation',
                'texture_rules', 'lighting_profile', 'environment_profile', 'ui_theme', 'audio_profile',
                'asset_generation_rules', 'status'}
    if profile['style_id'] != style_id or not required <= profile.keys():
        raise ValueError(f'incomplete style profile {style_id}')
    return profile


def choose(explicit='', preference='', theme=''):
    if explicit:
        word = normalized(explicit)
        for style_id, aliases in STYLES.items():
            if word == style_id or word in aliases:
                return style_id
        raise ValueError(f'unknown requested style {explicit!r}')
    for text in (preference, theme):
        phrase = normalized(text)
        scores = {}
        for style_id, aliases in STYLES.items():
            cues = (style_id, *aliases)
            scores[style_id] = sum(1 for cue in cues if re.search(
                rf'(?<![a-z]){re.escape(cue)}(?![a-z])' if cue.isascii() else re.escape(cue), phrase))
        ordered = sorted(scores, key=scores.get, reverse=True)
        if scores[ordered[0]] > scores[ordered[1]]:
            return ordered[0]
        if any(scores.values()):
            break
    return 'pixel-world'


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--style', default='')
    args.add_argument('--preference', default='')
    args.add_argument('--theme', default='')
    args.add_argument('--list', action='store_true')
    query = args.parse_args()
    try:
        result = list(STYLES) if query.list else get(choose(query.style, query.preference, query.theme))
        print(json.dumps(result, ensure_ascii=False, indent=2))
    except ValueError as error:
        args.error(str(error))
