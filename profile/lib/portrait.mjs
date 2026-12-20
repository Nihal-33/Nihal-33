import sharp from 'sharp';

export async function buildPortraitGrid(avatarPath, avatarCrop = null) {
  const meta = await sharp(avatarPath).metadata();
  const w = meta.width || 500;
  const h = meta.height || 500;

  let crop;
  if (avatarCrop && avatarCrop.width && avatarCrop.height) {
    crop = avatarCrop;
  } else {
    const size = Math.round(0.465 * Math.min(w, h));
    crop = {
      left: Math.max(0, Math.round(0.278 * w)),
      top: Math.max(0, Math.round(0.056 * h)),
      width: Math.min(size, w),
      height: Math.min(size, h)
    };
  }

  const { data } = await sharp(avatarPath)
    .extract(crop)
    .resize(40, 40, { fit: 'cover' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const lums = new Float32Array(1600);
  const fg = new Uint8Array(1600);

  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const idx = y * 40 + x;
      const r = data[idx * 3];
      const g = data[idx * 3 + 1];
      const b = data[idx * 3 + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      lums[idx] = lum;

      const dxHead = (x - 19.8) / 11.4;
      const dyHead = (y - 18.8) / 14.0;
      const dHead = dxHead * dxHead + dyHead * dyHead;

      const dxNeck = (x - 19.8) / 7.5;
      const dyNeck = (y - 31.5) / 8.0;
      const dNeck = dxNeck * dxNeck + dyNeck * dyNeck;

      const dxShoulders = (x - 19.8) / 17.5;
      const dyShoulders = (y - 40.5) / 8.2;
      const dShoulders = y >= 32 ? dxShoulders * dxShoulders + dyShoulders * dyShoulders : 99;

      const inHead = dHead <= 1.0 || dNeck <= 1.0;
      const inShoulder = dShoulders <= 1.0 && (Math.abs(x - 19.8) < 8.5 || lum > 145);
      const isBrightBgTop = y < 13 && Math.abs(x - 19.8) > 6.5 && lum > 145;

      fg[idx] = (inHead || inShoulder) && !isBrightBgTop ? 1 : 0;
    }
  }

  const fgLums = [];
  for (let i = 0; i < 1600; i++) {
    if (fg[i]) fgLums.push(lums[i]);
  }
  fgLums.sort((a, b) => a - b);
  const minL = fgLums[Math.floor(fgLums.length * 0.03)] ?? 0;
  const maxL = fgLums[Math.floor(fgLums.length * 0.96)] ?? 255;

  const light = Array.from({ length: 40 }, () => Array(40).fill(0));
  const dark = Array.from({ length: 40 }, () => Array(40).fill(0));

  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const idx = y * 40 + x;
      if (!fg[idx]) continue;
      const norm = Math.max(0, Math.min(1, (lums[idx] - minL) / Math.max(1, maxL - minL)));
      // Flip shades between light and dark so facial features always read clearly
      light[y][x] = Math.max(1, Math.min(6, Math.round(1 + (1 - norm) * 5)));
      dark[y][x] = Math.max(1, Math.min(6, Math.round(1 + norm * 5)));
    }
  }

  return { light, dark };
}

export async function buildSimplePhotoDataUri(avatarPath) {
  const meta = await sharp(avatarPath).metadata();
  const w = meta.width || 500;
  const h = meta.height || 500;
  const size = Math.round(0.68 * Math.min(w, h));
  const left = Math.max(0, Math.round((w - size) / 2));
  const top = Math.max(0, Math.round(0.03 * h));

  const buf = await sharp(avatarPath)
    .extract({
      left,
      top,
      width: Math.min(size, w - left),
      height: Math.min(size, h - top)
    })
    .resize(350, 350, { fit: 'cover' })
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();

  return `data:image/jpeg;base64,${buf.toString('base64')}`;
}
