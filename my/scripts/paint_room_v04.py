"""Draw the optional compact workshop interior used by My's style samples.

The room plan remains in world.json. Pillow is only needed to create this art.
"""

import argparse
import random
import sys
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw

sys.dont_write_bytecode = True
from styles_v04 import get


def mix(a, b, weight):
    return tuple(round(x * (1 - weight) + y * weight) for x, y in zip(a, b))


def paint(style_id, output):
    style = get(style_id)
    palette = style['palette']
    dark = ImageColor.getrgb(palette['ink'])
    cloth = ImageColor.getrgb(palette['cloth'])
    detail = ImageColor.getrgb(palette['detail'])
    light = ImageColor.getrgb(palette['accent'])
    material = style['texture_rules']['material']
    ivory = (242, 226, 201)
    floor = mix(cloth, ivory, .32)
    pen = mix(dark, floor, .35)
    image = Image.new('RGB', (960, 640), dark)
    draw = ImageDraw.Draw(image)
    rng = random.Random(style_id)

    draw.rectangle((65, 145, 895, 605), fill=floor)
    draw.rectangle((65, 20, 895, 145), fill=mix(cloth, dark, .26))
    draw.rectangle((65, 146, 895, 158), fill=pen)

    if material in ('pixel', 'plaster'):
        for y in range(169, 603, 21 if material == 'pixel' else 41):
            tone = mix(floor, detail, rng.uniform(0, .24))
            h = 19 if material == 'pixel' else 39
            draw.rectangle((66, y, 894, min(604,y+h)), fill=tone)
            for x in range(rng.randint(75, 225), 894, 150):
                draw.line((x,y,x,y+h), fill=mix(tone,dark,.25), width=2)
        if material == 'plaster':
            draw.rectangle((72, 166, 888, 598), outline=light, width=8)
    elif material == 'alloy':
        for y in range(170, 603, 66):
            for x in range(71, 893, 103):
                right, bottom = min(x+99,892),min(y+62,601)
                draw.polygon([(x,y+4),(x+4,y),(right,y),(right,bottom-4),(right-4,bottom),(x,bottom)],fill=mix(floor,dark,rng.random()*.27))
                draw.line((x+12,y+7,right-11,y+7), fill=light if x in (380,483) else pen,width=2)
    elif material == 'fiber':
        for index in range(5):
            x,y=72+12*index,164+13*index
            tone=mix(floor,detail,index*.095)
            draw.polygon([(x+3,y),(888-x+72,y+6),(895-index*9,594-index*4),(x,602-index*6)],fill=tone,outline=pen)
    elif material in ('wash','ink','pearl'):
        for index in range(11):
            inset=index*16
            color=mix(floor,detail if material=='pearl' else ivory,.035*index)
            draw.ellipse((92+inset,169+inset//2,870-inset,600-inset//3),fill=color,outline=None)
        if material=='ink':
            for x in range(84,895,38):
                draw.line((x,161,x-12,598),fill=mix(floor,dark,.11),width=1)
        if material=='pearl':
            draw.arc((268,185,702,593),195,355,fill=light,width=4)
            draw.arc((290,222,674,563),10,160,fill=ivory,width=2)
    else:
        for y in range(184,602,44):
            for x in range(73,874,50):
                tone=mix(floor,light,rng.uniform(.03,.3))
                draw.line((x,y,x+40,y+9),fill=tone,width=4)

    # Flush floor details keep the walking plane legible with or without a rug.
    if material in ('pixel', 'wash', 'ink', 'fiber'):
        rugs = {
            'pixel': (218,368,741,521), 'wash': (281,388,689,542),
            'ink': (356,351,603,558), 'fiber': (263,380,701,536),
        }
        x0,y0,x1,y1 = rugs[material]
        cloth_fill=mix(detail,floor,.55)
        draw.rounded_rectangle(rugs[material],radius=13 if material=='wash' else 2,
                               fill=cloth_fill,outline=mix(cloth_fill,dark,.48),width=4)
        draw.rectangle((x0+9,y0+9,x1-9,y1-9),outline=mix(light,floor,.72),width=2)
        for x in range(x0+29,x1-21,45):
            y=(y0+y1)//2
            size=rng.randrange(5,14)
            draw.polygon([(x,y-size),(x+size,y),(x,y+size),(x-size,y)],
                         fill=mix(light,cloth_fill,.48),outline=mix(detail,dark,.23))
        for x in range(x0+5,x1-3,8):
            draw.line((x,y0-5,x+2,y0+1),fill=pen)
            draw.line((x,y1-1,x-2,y1+5),fill=pen)

    for _ in range(1600):
        x,y=rng.randrange(67,894),rng.randrange(163,598)
        color=mix(image.getpixel((x,y)),dark if rng.random()<.5 else ivory,.12)
        draw.line((x,y,min(893,x+rng.randrange(1,5)),y),fill=color)

    for x in (174,480,786):
        pane=mix(light,ivory,.32)
        if material in ('wash','ink','pearl'):
            draw.rounded_rectangle((x-54,37,x+54,127),radius=32,fill=pen,outline=dark,width=4)
            draw.rounded_rectangle((x-45,45,x+45,118),radius=25,fill=pane)
        else:
            draw.rectangle((x-51,38,x+51,126),fill=pen,outline=dark,width=4)
            draw.rectangle((x-42,47,x+42,117),fill=pane)
        draw.line((x,50,x,113),fill=pen,width=4)
        draw.line((x-40,81,x+40,81),fill=pen,width=3)

    for x in (312,650):
        if material=='alloy':
            draw.rounded_rectangle((x-43,49,x+43,124),radius=7,fill=pen,outline=light,width=3)
            for y in range(61,111,11):
                draw.line((x-29,y,x+rng.randint(5,28),y),fill=mix(light,dark,.24),width=2)
        elif material in ('ink','wash','fiber'):
            draw.rectangle((x-25,37,x+25,123),fill=ivory,outline=pen,width=2)
            draw.line((x-29,38,x+28,38),fill=detail,width=4)
            draw.line((x-29,122,x+28,122),fill=detail,width=4)
            draw.polygon([(x,57),(x+14,77),(x+1,95),(x-14,77)],fill=detail,outline=pen)
            draw.line((x,61,x+1,103,x-7,110),fill=pen,width=1)
        elif material=='pearl':
            draw.arc((x-38,32,x+38,118),195,510,fill=light,width=5)
            draw.ellipse((x-16,53,x+16,87),fill=mix(light,ivory,.46),outline=pen,width=2)
        else:
            draw.rectangle((x-62,62,x+62,122),fill=pen,outline=dark,width=3)
            for offset in range(-50,53,14):
                height=rng.randint(21,45)
                draw.rectangle((x+offset,115-height,x+offset+8,114),fill=mix(detail,light,rng.random()*.5))
            draw.rectangle((x-64,114,x+64,126),fill=detail,outline=dark,width=2)

    draw.rectangle((68,597,414,636),fill=pen,outline=dark,width=3)
    draw.rectangle((546,597,892,636),fill=pen,outline=dark,width=3)
    draw.polygon([(414,583),(546,583),(549,639),(411,639)],fill=mix(detail,floor,.55),outline=pen)
    for x in (416,541):
        draw.rectangle((x,568,x+7,636),fill=detail,outline=dark,width=2)

    for x in (134,600):
        draw.rectangle((x+9,258,x+225,316),fill=mix(floor,dark,.45))
        draw.rectangle((x,236,x+212,300),fill=pen,outline=dark,width=3)
        if material in ('alloy','pearl'):
            for offset in (27,90,153):
                draw.polygon([(x+offset,254),(x+offset+42,250),(x+offset+45,278),(x+offset+3,282)],
                             fill=mix(cloth,floor,.39),outline=light)
        elif material in ('fiber','ink'):
            for offset in range(26,195,28):
                draw.line((x+offset,252,x+offset,292),fill=mix(detail,pen,.37),width=2)
        else:
            for offset in (19,82,145):
                draw.rectangle((x+offset,253,x+offset+49,289),fill=mix(detail,pen,.61),outline=dark,width=2)
                draw.ellipse((x+offset+20,263,x+offset+28,269),fill=light)
        draw.polygon([(x,234),(x+10,204),(x+223,204),(x+213,241)],fill=detail,outline=dark)
        for xx in (x+15,x+195):
            draw.rectangle((xx,251,xx+11,307),fill=pen,outline=dark,width=3)
        draw.rectangle((x+43,214,x+104,233),fill=ivory,outline=pen,width=2)
        for row in range(216,231,5):
            draw.line((x+48,row,x+99,row),fill=mix(pen,ivory,.65),width=1)
        draw.polygon([(x+147,208),(x+175,221),(x+152,233),(x+126,222)],fill=light,outline=pen)
        draw.line((x+150,208,x+152,233),fill=pen,width=2)

    Path(output).parent.mkdir(parents=True, exist_ok=True)
    image.save(output, quality=89)


if __name__ == '__main__':
    command = argparse.ArgumentParser(description=__doc__)
    command.add_argument('style')
    command.add_argument('output', type=Path)
    args = command.parse_args()
    paint(args.style, args.output)
