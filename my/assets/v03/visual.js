'use strict';

const MyVisual = (() => {
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const ease = value => {
    const t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const palette = {
    outline: '#222939', hair: '#754846', hat: '#eed0a2', band: '#ae765f',
    face: '#f1baa2', coat: '#de9b5d', light: '#f2c67c', bag: '#5e7e7f', shoe: '#35394b'
  };

  function loadImage(source) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('内嵌素材无法解码。'));
      image.src = source;
    });
  }

  function trace(ctx, points, closed) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let index = 1; index < points.length; index++) ctx.lineTo(...points[index]);
    if (closed) ctx.closePath();
  }

  function bounds(points, margin = 0) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const [x, y] of points) {
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
    return { x: left - margin, y: top - margin, width: right - left + margin * 2, height: bottom - top + margin * 2 };
  }

  function intersects(a, b) {
    return a.x < b.x + b.width && b.x < a.x + a.width &&
      a.y < b.y + b.height && b.y < a.y + a.height;
  }

  function circleBounds([x, y], radius) {
    return { x: x - radius, y: y - radius, width: radius * 2, height: radius * 2 };
  }

  function terrainFallback(world) {
    const surface = document.createElement('canvas');
    const { width, height } = world.world_size;
    const scale = Math.min(1, 1800 / Math.max(width, height));
    surface.width = Math.max(1, Math.round(width * scale));
    surface.height = Math.max(1, Math.round(height * scale));
    const ctx = surface.getContext('2d');
    ctx.scale(scale, scale);
    const ground = ctx.createLinearGradient(0, 0, width, height);
    ground.addColorStop(0, '#304d55');
    ground.addColorStop(.55, '#5f7065');
    ground.addColorStop(1, '#3b5450');
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, width, height);
    for (const area of world.walkable_areas) {
      trace(ctx, area, true);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#31534c';
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.fillStyle = '#bbac7f';
      ctx.fill();
    }
    let seed = 829;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let index = 0; index < surface.width * surface.height / 42; index++) {
      ctx.fillStyle = index % 2 ? '#fae1a528' : '#112e3729';
      ctx.fillRect(Math.floor(random() * width), Math.floor(random() * height), 2 + random() * 6, 1 + random() * 3);
    }
    for (const area of world.collision_areas) {
      trace(ctx, area, true);
      ctx.fillStyle = '#547063';
      ctx.fill();
      ctx.strokeStyle = '#88a07c';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (const [index, { point: [x, y] }] of world.landmarks.entries()) {
      const w = 34 + index % 3 * 8, h = 27 + index % 3 * 7;
      ctx.fillStyle = '#263d3b99';
      ctx.fillRect(x - w / 2 + 4, y - h + 8, w, h);
      ctx.fillStyle = '#c5a47a';
      ctx.fillRect(x - w / 2, y - h + 9, w, h - 9);
      const roof = index % 2 ? ['#3e6666', '#58817a', '#799486'] : ['#68484e', '#885958', '#aa7467'];
      for (let row = 0; row < 4; row++) {
        const inset = (3 - row) * 3;
        ctx.fillStyle = roof[row % 3];
        ctx.fillRect(x - w / 2 - 3 + inset, y - h - 7 + row * 5, w + 6 - inset * 2, 6);
      }
      ctx.fillStyle = '#f1c17d';
      ctx.fillRect(x - w / 4, y - 13, 5, 6);
      ctx.fillStyle = '#4d5152';
      ctx.fillRect(x + 1, y - 12, 7, 12);
    }
    return surface;
  }

  function sprite(ctx, facing, stride, custom) {
    if (custom) {
      ctx.drawImage(custom, -11, -24, 22, 24);
      return;
    }
    const pixel = (x, y, width, height, name) => {
      ctx.fillStyle = palette[name];
      ctx.fillRect(x, y, width, height);
    };
    const sideways = facing === 'left' || facing === 'right';
    const profile = facing === 'left' ? -1 : 1;
    const bob = stride ? -1 : 0;
    pixel(-6, -5, 5, stride === -1 ? 4 : 5, 'outline');
    pixel(1, -5, 5, stride === 1 ? 4 : 5, 'outline');
    pixel(-5, -4, 4, stride === -1 ? 2 : 3, 'shoe');
    pixel(1, -4, 4, stride === 1 ? 2 : 3, 'shoe');
    ctx.save();
    ctx.translate(0, bob);
    pixel(-7, -14, 14, 10, 'outline');
    pixel(-5, -13, 10, 8, 'coat');
    pixel(-3, -12, 6, 3, 'light');
    pixel(-5, -10, 3, 4, 'band');
    pixel(3, -10, 2, 4, 'band');
    if (facing === 'up') {
      pixel(-5, -12, 10, 7, 'outline');
      pixel(-4, -11, 8, 5, 'bag');
    } else if (sideways) {
      pixel(profile < 0 ? 3 : -7, -11, 4, 6, 'outline');
      pixel(profile < 0 ? 4 : -6, -10, 2, 4, 'bag');
    }
    pixel(-5, -22, 10, 11, 'outline');
    pixel(-4, -22, 8, 5, 'hat');
    pixel(-7, -19, 14, 3, 'hat');
    pixel(-7, -17, 14, 1, 'band');
    pixel(-4, -16, 8, 5, facing === 'up' ? 'hair' : 'face');
    if (sideways) {
      pixel(profile * 4 - (profile < 0 ? 1 : 0), -14, 1, 2, 'face');
      pixel(profile < 0 ? -3 : 2, -15, 1, 2, 'outline');
    } else if (facing !== 'up') {
      pixel(-2, -15, 1, 1, 'outline');
      pixel(2, -15, 1, 1, 'outline');
    }
    ctx.restore();
  }

  function prepareRoute(route, ground) {
    const segments = [];
    const step = clamp(route.width / 5, 4, 12);
    let phase = step / 2, distance = 0;
    for (let index = 1; index < route.points.length; index++) {
      const from = route.points[index - 1], to = route.points[index];
      const [ax, ay] = from, [bx, by] = to;
      const length = Math.hypot(bx - ax, by - ay);
      if (!length) continue;
      const dx = (bx - ax) / length, dy = (by - ay) / length;
      segments.push({ ax, ay, dx, dy, length, phase, distance, box: bounds([from, to], route.width / 2 + 5) });
      phase = (phase - length % step + step) % step;
      distance += length;
    }
    const result = { ...route, step, segments, distance, box: bounds(route.points, route.width / 2 + 5) };
    if (route.kind === 'bridge' || !distance) return result;
    const radius = clamp(route.width * .22, 3, 14);
    return { ...result, chunk: clamp(route.width / 12, 1, 3) * 48, cache: new Map(),
      colors: [sampleGround(route.points[0], radius, ground), sampleGround(route.points.at(-1), radius, ground)] };
  }

  function drawBridge(ctx, route, viewport) {
    const { points, width, step, segments } = route;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    trace(ctx, points, false);
    ctx.strokeStyle = '#332b29';
    ctx.lineWidth = width + 4;
    ctx.stroke();
    ctx.strokeStyle = '#b0895d';
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.strokeStyle = '#946747';
    ctx.lineWidth = width * .78;
    ctx.stroke();
    const { x: left, y: top } = viewport;
    const right = left + viewport.width, bottom = top + viewport.height;
    for (const { ax, ay, dx, dy, length, phase, box } of segments) {
      if (!intersects(box, viewport)) continue;
      const along = (x, y) => (x - ax) * dx + (y - ay) * dy;
      const start = along(dx < 0 ? right : left, dy < 0 ? bottom : top) - width;
      const end = Math.min(length, along(dx < 0 ? left : right, dy < 0 ? top : bottom) + width);
      const first = Math.max(0, Math.ceil((start - phase) / step));
      const count = Math.min(1024, Math.ceil((end - phase) / step) - first);
      for (let offset = 0; offset < count; offset++) {
        const index = first + offset;
        const distance = phase + index * step;
        const x = ax + dx * distance, y = ay + dy * distance;
        const half = width * .47;
        ctx.beginPath();
        ctx.moveTo(x - dy * half, y + dx * half);
        ctx.lineTo(x + dy * half, y - dx * half);
        ctx.strokeStyle = '#49372fbd';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#e0ae70';
        ctx.fillRect(Math.round(x - dy * half), Math.round(y + dx * half), 2, 2);
      }
    }
  }

  function grit(x, y) {
    let value = Math.imul(x, 19583723) ^ Math.imul(y, 941083987);
    value = Math.imul(value ^ value >>> 15, 1597334677);
    return ((value ^ value >>> 13) >>> 0) / 4294967296;
  }

  function trailChunk(route, x, y) {
    const unit = route.chunk / 48;
    const patch = { x, y, width: route.chunk, height: route.chunk };
    const segments = route.segments.filter(segment => intersects(segment.box, patch));
    if (!segments.length) return null;
    const { image, ctx } = makeSurface(48, 48);
    const raster = ctx.createImageData(48, 48);
    const [startColor, endColor] = route.colors;
    const fadeLength = Math.min(route.width * .95, route.distance * .44);
    const column = Math.round(x / unit), row = Math.round(y / unit);
    for (let py = 0; py < 48; py++) for (let px = 0; px < 48; px++) {
      const wx = x + (px + .5) * unit, wy = y + (py + .5) * unit;
      let closest = Infinity, along = 0;
      for (const { ax, ay, dx, dy, length, distance } of segments) {
        const projection = clamp((wx - ax) * dx + (wy - ay) * dy, 0, length);
        const ex = wx - ax - dx * projection, ey = wy - ay - dy * projection;
        const squared = ex * ex + ey * ey;
        if (squared >= closest) continue;
        closest = squared;
        along = distance + projection;
      }
      const fade = ease(Math.min(along, route.distance - along) / fadeLength);
      if (!fade) continue;
      const fine = grit(column + px, row + py);
      const coarse = grit((column + px) >> 2, (row + py) >> 2);
      const edge = route.width * (.28 + fade * .19 + (fine - .5) * .12 + (coarse - .5) * .15);
      const coverage = ease((edge - Math.sqrt(closest)) / Math.max(2, route.width * .19) + .35);
      if (!coverage) continue;
      const t = along / route.distance;
      const variation = (fine - .5) * 25 + (coarse - .5) * 20;
      const index = (py * 48 + px) * 4;
      for (let channel = 0; channel < 3; channel++) {
        raster.data[index + channel] = startColor[channel] * (1 - t) + endColor[channel] * t + variation;
      }
      raster.data[index + 3] = 245 * coverage * fade * (.88 + fine * .12);
    }
    ctx.putImageData(raster, 0, 0);
    return { ...patch, image };
  }

  function drawTrail(ctx, route, viewport, snap) {
    if (!route.chunk) return;
    const { chunk, cache, box } = route;
    const startX = Math.floor(Math.max(viewport.x, box.x) / chunk);
    const startY = Math.floor(Math.max(viewport.y, box.y) / chunk);
    const columns = Math.ceil(Math.min(viewport.x + viewport.width, box.x + box.width) / chunk) - startX;
    const rows = Math.ceil(Math.min(viewport.y + viewport.height, box.y + box.height) / chunk) - startY;
    for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
      const ix = startX + column, iy = startY + row;
      const key = `${ix},${iy}`;
      if (!cache.has(key)) {
        if (cache.size >= 96) cache.delete(cache.keys().next().value);
        cache.set(key, trailChunk(route, ix * chunk, iy * chunk));
      }
      const patch = cache.get(key);
      if (patch) drawTile(ctx, patch, snap);
    }
  }

  function drawEffect(ctx, effect, time, index) {
    const [x, y] = effect.point;
    const { radius, kind } = effect;
    const clock = time / 1000 + index * .91;
    const unit = clamp(radius / 16, 1, 4);
    for (let particle = 0; particle < 5; particle++) {
      const phase = (clock * .4 + particle * .23) % 1;
      const dx = Math.sin(particle * 3.27 + phase * 1.5);
      const wave = Math.sin(phase * Math.PI);
      if (kind === 'water') {
        ctx.globalAlpha = wave * .45;
        ctx.fillStyle = particle % 2 ? '#d5f3e6' : '#9edcd6';
        ctx.fillRect(Math.round(x + dx * radius * .72), Math.round(y + (particle - 2) * radius * .35), (2 + wave * 4) * unit, unit);
      } else if (kind === 'smoke') {
        ctx.globalAlpha = wave * .35;
        ctx.fillStyle = particle % 2 ? '#eee3d1' : '#ede3cf';
        const px = Math.round(x + dx * radius * phase * .3);
        const py = Math.round(y - phase * radius * 1.5);
        ctx.fillRect(px, py, (2 + phase * 3) * unit, unit * 2);
        ctx.fillRect(px + unit, py - unit, (2 + phase * 2) * unit, unit);
      } else if (kind === 'foliage') {
        ctx.globalAlpha = wave * .58;
        ctx.fillStyle = particle % 2 ? '#a9b772' : '#e5cf87';
        const px = Math.round(x + dx * radius * .65 + phase * radius * .25);
        const py = Math.round(y + Math.cos(particle * 2.38) * radius * .7 + phase * radius * .22);
        ctx.fillRect(px, py, 2 * unit, unit);
        ctx.fillRect(px + unit, py + unit, 2 * unit, unit);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawSpot(ctx, spot, state, active, time, animate, index) {
    const pulse = animate ? (Math.sin(time / 420 + index) * .5 + .5) * 1.6 : 0;
    const seen = state.seen.includes(spot.memory_id) || state.collected.includes(spot.collectible_id);
    ctx.save();
    ctx.translate(...spot.point);
    ctx.strokeStyle = active ? '#ffe7ad' : seen ? '#bdd0bfbb' : '#fae2a8';
    ctx.lineWidth = active ? 2 : 1.25;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8 + pulse, 3.5 + pulse / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (spot.kind && typeof MyPolish !== 'undefined' && (active || !seen)) {
      MyPolish.icon(ctx,spot.kind,0,-17,active);
    } else if (active || !seen) {
      const lift = active ? 17 : 12;
      ctx.fillStyle = '#18262c';
      ctx.fillRect(-4, -lift - 4, 8, 8);
      ctx.fillStyle = active ? '#fff2c4' : '#efd19b';
      trace(ctx, [[0, -lift - 4], [4, -lift], [0, -lift + 4], [-4, -lift]], true);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDoor(ctx, door, active) {
    ctx.save();
    ctx.translate(...door.point);
    ctx.fillStyle = '#18262c';
    ctx.fillRect(-7, -23, 14, 18);
    ctx.fillStyle = active ? '#c1ffdf' : '#72d0c0';
    ctx.fillRect(-5, -21, 10, 2);
    ctx.fillRect(-5, -19, 2, 11);
    ctx.fillRect(3, -19, 2, 11);
    ctx.fillRect(-5, -8, 10, 2);
    ctx.fillRect(0, -14, 2, 2);
    ctx.strokeStyle = active ? '#c1ffdf' : '#72d0c0bd';
    ctx.lineWidth = active ? 2 : 1.25;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function makeSurface(width, height) {
    const image = document.createElement('canvas');
    image.width = width;
    image.height = height;
    const ctx = image.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    return { image, ctx };
  }

  function drawPatch({ image, ctx }, patch, source) {
    if (!intersects(patch, source)) return;
    const left = Math.max(patch.x, source.x), top = Math.max(patch.y, source.y);
    const width = Math.min(patch.x + patch.width, source.x + source.width) - left;
    const height = Math.min(patch.y + patch.height, source.y + source.height) - top;
    const sx = source.image.width / source.width, sy = source.image.height / source.height;
    const dx = image.width / patch.width, dy = image.height / patch.height;
    ctx.drawImage(source.image, (left - source.x) * sx, (top - source.y) * sy, width * sx, height * sy,
      (left - patch.x) * dx, (top - patch.y) * dy, width * dx, height * dy);
  }

  function sampleGround([x, y], radius, layers) {
    const surface = makeSurface(11, 11);
    const patch = { x: x - radius, y: y - radius, width: radius * 2, height: radius * 2 };
    for (const layer of layers) drawPatch(surface, patch, layer);
    const { data } = surface.ctx.getImageData(0, 0, 11, 11);
    const colors = [[], [], []];
    for (let index = 0; index < data.length; index += 4) if (data[index + 3] > 224) {
      for (let channel = 0; channel < 3; channel++) colors[channel].push(data[index + channel]);
    }
    const dust = [182, 145, 105];
    return colors.map((values, channel) => {
      values.sort((a, b) => a - b);
      return values.length ? values[Math.floor(values.length / 2)] * .9 + dust[channel] * .1 : dust[channel];
    });
  }

  function prepareSeams(tiles) {
    const seams = [];
    // Horizontal passes sample the vertical passes at four-tile junctions.
    for (const vertical of [true, false]) {
      for (const a of tiles) for (const b of tiles) {
        const aligned = vertical ? a.x + a.width === b.x && a.y === b.y && a.height === b.height
          : a.y + a.height === b.y && a.x === b.x && a.width === b.width;
        if (!aligned) continue;
        const polish=typeof MyPolish==='undefined'?null:MyPolish;
        const half = Math.min(polish?84:48, Math.floor((vertical ? Math.min(a.width, b.width) : Math.min(a.height, b.height)) / 2));
        const patch = vertical ? { x: b.x - half, y: b.y, width: half * 2, height: b.height }
          : { x: b.x, y: b.y - half, width: b.width, height: half * 2 };
        if (half < 1 || tiles.some(tile => tile !== a && tile !== b && intersects(tile, patch))) continue;
        const across = Math.round(half) * 2;
        const along = Math.max(1, Math.min(4096, Math.round(vertical ? patch.height : patch.width)));
        const surface = makeSurface(vertical ? across : along, vertical ? along : across);
        const { image, ctx } = surface;
        drawPatch(surface, patch, a);
        drawPatch(surface, patch, b);
        for (const seam of seams) drawPatch(surface, patch, seam);
        const raster = ctx.getImageData(0, 0, image.width, image.height);
        const original = new Uint8ClampedArray(raster.data);
        // Leave partially transparent artwork to normal tile compositing.
        if (original.some((value, index) => index % 4 === 3 && value !== 255)) continue;
        const weights = Array.from({ length: across }, (_, index) => .5 * ease(1 - Math.abs((index + .5) / across * 2 - 1)));
        if (polish && half>=4) polish.toneJoin(raster.data, original, vertical, across, along, ease);
        else for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
          const offset = (y * image.width + x) * 4;
          const opposite = vertical ? (y * image.width + image.width - 1 - x) * 4
            : ((image.height - 1 - y) * image.width + x) * 4;
          const weight = weights[vertical ? x : y];
          for (let channel = 0; channel < 3; channel++) {
            raster.data[offset + channel] = original[offset + channel] * (1 - weight) + original[opposite + channel] * weight;
          }
        }
        ctx.putImageData(raster, 0, 0);
        seams.push({ ...patch, image });
      }
    }
    return seams;
  }

  function drawTile(ctx, tile, snap) {
    const { x, y, width, height, image } = tile;
    const left = snap.x(x), top = snap.y(y);
    const right = snap.x(x + width), bottom = snap.y(y + height);
    if (left < right && top < bottom) ctx.drawImage(image, left, top, right - left, bottom - top);
  }

  function drawForeground(ctx, occluder, playerBox, viewport, tiles, seams, snap) {
    const { tile, polygon } = occluder;
    ctx.save();
    ctx.beginPath();
    ctx.rect(playerBox.x, playerBox.y, playerBox.width, playerBox.height);
    ctx.clip();
    trace(ctx, polygon, true);
    ctx.clip();
    // A later tile supplies the visible artwork along any overlapping edge.
    for (let index = tile.index + 1; index < tiles.length; index++) {
      const next = tiles[index];
      if (!intersects(playerBox, next) || !intersects(occluder.box, next)) continue;
      const left = Math.max(viewport.x, snap.x(next.x)), top = Math.max(viewport.y, snap.y(next.y));
      const right = Math.min(viewport.x + viewport.width, snap.x(next.x + next.width));
      const bottom = Math.min(viewport.y + viewport.height, snap.y(next.y + next.height));
      if (left >= right || top >= bottom) continue;
      ctx.beginPath();
      ctx.rect(viewport.x, viewport.y, viewport.width, viewport.height);
      ctx.rect(left, top, right - left, bottom - top);
      ctx.clip('evenodd');
    }
    drawTile(ctx, tile, snap);
    for (const seam of seams) if (intersects(seam, playerBox)) drawTile(ctx, seam, snap);
    ctx.restore();
  }

  function debugGeometry(world, occluders) {
    const shapes = [];
    const polygon = (points, color, label) => shapes.push({ points, box: bounds(points), color, label });
    for (const area of world.walkable_areas) polygon(area, '#b0ed90', '可通行');
    for (const area of world.collision_areas) polygon(area, '#ff8d86', '碰撞');
    for (const { id, shape, kind } of (world.terrain_masks ?? [])) {
      const points = shape.type === 'rect' ? rectangle(shape) : shape.points;
      polygon(points, '#83d7f6', `${kind} · ${id}`);
    }
    for (const { id, shape, kind } of (world.obstacles ?? [])) {
      const points = shape.type === 'rect' ? rectangle(shape) : shape.points;
      polygon(points, '#ff9a8c', `${kind} · ${id}`);
    }
    for (const { id, polygon: points, foot_y } of occluders) {
      polygon(points, '#dec4ff', `遮挡 · ${id} · y=${foot_y}`);
    }
    return shapes;
  }

  function rectangle({ x, y, width, height }) {
    return [[x, y], [x + width, y], [x + width, y + height], [x, y + height]];
  }

  function drawDebug(ctx, shapes, spots, viewport, state) {
    const { scale } = viewport;
    ctx.save();
    ctx.lineWidth = 1 / scale;
    ctx.font = `${11 / scale}px monospace`;
    ctx.textBaseline = 'bottom';
    const label = (text, x, y) => {
      ctx.strokeStyle = '#141e25';
      ctx.lineWidth = 3 / scale;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = '#f4eee0';
      ctx.fillText(text, x, y);
      ctx.lineWidth = 1 / scale;
    };
    for (const shape of shapes) {
      if (!intersects(shape.box, viewport)) continue;
      trace(ctx, shape.points, true);
      ctx.fillStyle = `${shape.color}28`;
      ctx.fill();
      ctx.strokeStyle = shape.color;
      ctx.stroke();
      label(shape.label, ...shape.points[0]);
    }
    ctx.setLineDash([4 / scale, 3 / scale]);
    for (const spot of spots) {
      if (!intersects(circleBounds(spot.point, spot.radius), viewport)) continue;
      ctx.strokeStyle = '#ffe684';
      ctx.beginPath();
      ctx.arc(...spot.point, spot.radius, 0, Math.PI * 2);
      ctx.stroke();
      label(spot.id, spot.point[0] + 8, spot.point[1] - 4);
    }
    ctx.setLineDash([]);
    ctx.fillStyle = '#fff';
    ctx.fillRect(state.x - 2 / scale, state.y - 2 / scale, 4 / scale, 4 / scale);
    const coordinates = `x ${state.x.toFixed(1)}  y ${state.y.toFixed(1)}`;
    const labelX = Math.min(state.x + 14 / scale, viewport.x + viewport.width - (ctx.measureText(coordinates).width + 8 / scale));
    const labelY = Math.max(state.y - 9 / scale, viewport.y + 15 / scale);
    label(coordinates, labelX, labelY);
    ctx.restore();
  }

  async function create(canvas, world, assets) {
    const ctx = canvas.getContext('2d');
    const { width, height } = world.world_size;
    const definitions = world.tiles ?? [];
    const assetKeys = new Set(definitions.map(tile => tile.asset));
    if (Object.hasOwn(assets, 'player')) assetKeys.add('player');
    if (!definitions.length && Object.hasOwn(assets, 'background')) assetKeys.add('background');
    const images = new Map(await Promise.all([...assetKeys].map(async key => {
      if (!Object.hasOwn(assets, key)) throw new Error(`缺少地图素材：${key}`);
      return [key, await loadImage(assets[key])];
    })));
    const tiles = definitions.map((tile, index) => ({ ...tile, index, image: images.get(tile.asset) }));
    if (!tiles.length) tiles.push({ x: 0, y: 0, width, height, image: images.get('background') ?? terrainFallback(world) });
    const tileById = new Map(tiles.map(tile => [tile.id, tile]));
    const seams = world.seam_mode === 'continuous' ? [] : prepareSeams(tiles);
    const ground = [...tiles, ...seams];
    const occluders = (world.occluders ?? [])
      .map(item => ({ ...item, tile: tileById.get(item.tile_id), box: bounds(item.polygon) }))
      .sort((a, b) => a.foot_y - b.foot_y);
    const routes = (world.paths ?? []).map(route => prepareRoute(route, ground));
    const effects = (world.effects ?? []).map(effect => ({ ...effect, box: circleBounds(effect.point, effect.radius * 1.8) }));
    const polish=typeof MyPolish==='undefined'?null:MyPolish;
    const selectedStyle=typeof MyStyle==='undefined'?null:MyStyle;
    const paintedActors=selectedStyle?.usesPaintedActors;
    const objects=new Map((world.props??[]).filter(item=>item.spot_id).map(item=>[item.spot_id,item]));
    const spots = [...world.interaction_points.map(spot=>({...spot,kind:objects.get(spot.id)?.kind})),
      ...(world.props??[]).filter(item=>!item.spot_id)];
    const debugShapes = debugGeometry(world, occluders);
    const player = images.get('player');
    const environmentPainter = typeof MyEnvironment === 'undefined' ? null : MyEnvironment.createPainter();
    const view = { w: 1, h: 1, x: 0, y: 0, scale: 1, ratio: 1 };
    let lastTime = null;
    let walkStart = null;

    function resize() {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(globalThis.devicePixelRatio || 1, 2);
      const w = Math.max(1, box.width), h = Math.max(1, box.height);
      if (w === view.w && h === view.h && ratio === view.ratio && canvas.width === Math.round(w * ratio) && canvas.height === Math.round(h * ratio)) return;
      Object.assign(view, { w, h, ratio });
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      lastTime = null;
    }

    function getViewport() {
      return { x: view.x, y: view.y, width: view.w / view.scale, height: view.h / view.scale, scale: view.scale };
    }

    function moveCamera(state, zoom, time, reduced) {
      const span = clamp(620 + (view.w - 560) * 1.21, 620, 1420);
      const cameraSpan=selectedStyle?.profile.projection.camera_span??1;
      view.scale = Math.max(view.w / (span*cameraSpan) * zoom, view.w / width, view.h / height);
      const viewport = getViewport();
      const dt = lastTime === null ? 0 : clamp(time - lastTime, 0, 80);
      const step = lastTime === null || reduced ? 1 : 1 - Math.exp(-dt / 115);
      const follow = (previous, position, size, limit) => {
        const extent = limit - size;
        if (extent <= 0) return extent / 2;
        const target = clamp(position - size / 2, 0, extent);
        const next = previous + (target - previous) * step;
        return Math.abs(target - next) < .01 ? target : clamp(next, 0, extent);
      };
      view.x = follow(view.x, state.x, viewport.width, width);
      view.y = follow(view.y, state.y, viewport.height, height);
      lastTime = time;
    }

    function paint(state, zoom, facing, walking, time, near, reduced, options = {}) {
      const environment = typeof options.environment?.frame === 'function'
        ? options.environment.frame(world) : options.environment;
      const animate = !reduced && options.animations !== false && environment?.animations !== false;
      moveCamera(state, zoom, time, reduced);
      const viewport = getViewport();
      ctx.setTransform(view.ratio, 0, 0, view.ratio, 0, 0);
      ctx.fillStyle = '#121f26';
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.save();
      ctx.scale(view.scale, view.scale);
      ctx.translate(-view.x, -view.y);
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.clip();
      ctx.imageSmoothingEnabled = selectedStyle?.profile.texture_rules.sampling==='linear';
      // Snap shared tile edges to the same device pixel, keeping the camera and hit tests continuous.
      const deviceScale = view.scale * view.ratio;
      const snapAt = (value, origin) => origin + Math.round((value - origin) * deviceScale) / deviceScale;
      const snap = { x: value => snapAt(value, view.x), y: value => snapAt(value, view.y) };
      for (const tile of ground) if (intersects(tile, viewport)) drawTile(ctx, tile, snap);
      for (const route of routes) if (intersects(route.box, viewport)) {
        if (route.kind === 'bridge') drawBridge(ctx, route, viewport);
        else drawTrail(ctx, route, viewport, snap);
      }
      if (animate) for (const [index, effect] of effects.entries()) {
        if (intersects(effect.box, viewport)) drawEffect(ctx, effect, time, index);
      }
      if (environment) environmentPainter?.drawGround(ctx, viewport, environment, !animate);
      const spriteScale = selectedStyle?.profile.character_scale ?? polish?.humanScale ?? clamp(view.scale * 1.6, .92, 2) / view.scale;
      const x = snap.x(state.x), y = snap.y(state.y);
      const spriteTop=paintedActors?37:(polish?32:25);
      const spriteHalf=paintedActors?14:12;
      const playerBox = { x:x-spriteHalf*spriteScale, y:y-spriteTop*spriteScale, width:2*spriteHalf*spriteScale,height:(spriteTop+4)*spriteScale };
      const drawEntities = phase => {
        if (typeof options.drawEntities !== 'function') return;
        ctx.save();
        options.drawEntities(ctx, viewport, phase, state.y, time, !animate);
        ctx.restore();
      };
      drawEntities('back');
      if (walking && animate) walkStart ??= time;
      else walkStart = null;
      if (intersects(playerBox, viewport)) {
        const stride = walkStart === null ? 0 : [1, 0, -1, 0][Math.floor((time - walkStart) / 100) % 4];
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(spriteScale, spriteScale);
        if(paintedActors && !player) {
          if(state.pose) ctx.scale(1,.78);
          const elapsed=(time-walkStart)*(options.running?1.48:1);
          const step=walkStart===null?0:[0,1,0,-1][Math.floor(elapsed/selectedStyle.profile.movement_animation.step_ms)%4];
          selectedStyle.actor(ctx,facing,step);
        } else if(polish && !player) {
          polish.shadow(ctx,true);
          if(state.pose) {ctx.translate(0,1);ctx.scale(1,.76);}
          else if(animate&&!walking) ctx.translate(0,Math.floor(time/540)%2 ? -.6 : 0);
          polish.sprite(ctx,facing,walkStart===null?0:polish.phase((time-walkStart)*(options.running?1.48:1)));
        } else {
        ctx.fillStyle = '#17242a42';
        ctx.beginPath();
        ctx.ellipse(0, -.2, 8.5, 3.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#17242a5c';
        ctx.beginPath();
        ctx.ellipse(0, -.4, 5.7, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
        sprite(ctx, facing, stride, player);
        }
        ctx.restore();
      }
      drawEntities('front');
      const visibleOccluders = occluders.filter(occluder => occluder.tile && intersects(occluder.box, viewport));
      if (visibleOccluders.length) {
        const masks = [{ box: playerBox, footY: state.y }];
        for (const entity of options.entities ?? []) {
          if (!Number.isFinite(entity.x) || !Number.isFinite(entity.y)) continue;
          const short = entity.kind === 'animal' || entity.kind === 'pet' || entity.kind === 'bird';
          const height = (short ? (polish?22:15) : spriteTop) * spriteScale;
          const box = { x: entity.x - spriteHalf * spriteScale, y: entity.y - height,
            width: 2 * spriteHalf * spriteScale, height: height + 4 * spriteScale };
          if (intersects(box, viewport)) masks.push({ box, footY: entity.y });
        }
        for (const occluder of visibleOccluders) for (const { box, footY } of masks) {
          if (footY < occluder.foot_y && intersects(occluder.box, box)) {
            drawForeground(ctx, occluder, box, viewport, tiles, seams, snap);
          }
        }
      }
      if (environment) environmentPainter?.drawAtmosphere(ctx, viewport, environment, !animate);
      if (!options.clean) {
        const destination=options.route?.at(-1);
        if(destination&&intersects(circleBounds(destination,14),viewport)) {
          ctx.strokeStyle='#faf0c49c';ctx.lineWidth=1.5;
          ctx.beginPath();ctx.ellipse(destination[0],destination[1],10,5,0,0,Math.PI*2);ctx.stroke();
        }
        for (const [index, spot] of spots.entries()) {
          const active = near?.id === spot.id;
          if (intersects(circleBounds(spot.point, 25), viewport)) drawSpot(ctx, spot, state, active, time, animate, index);
        }
        for (const door of options.doors ?? []) {
          const active = options.availableDoors?.has(door.id) ?? (near?.id === door.id && (!near.kind || near.kind === 'transition'));
          if (intersects(circleBounds(door.point, 25), viewport)) drawDoor(ctx, door, active);
        }
        if(polish && typeof MyActions!=='undefined') for(const [index,item] of (options.actionMarks??[]).entries()) {
          if(intersects(circleBounds(item.point,25),viewport)) {
            drawSpot(ctx,{...item,kind:MyActions.icons[item.type]},state,options.actionTarget?.key===item.key,time,animate,index);
          }
        }
        if (options.debug) drawDebug(ctx, debugShapes, spots, viewport, state);
      }
      ctx.restore();
    }

    function paintMap(context) {
      context.imageSmoothingEnabled=true;
      for (const tile of ground) context.drawImage(tile.image,tile.x,tile.y,tile.width,tile.height);
    }

    return { resize, paint, paintMap, getViewport, worldAt: (x, y) => [view.x + x / view.scale, view.y + y / view.scale] };
  }

  return { create };
})();
