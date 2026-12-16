/**
 * Makes the WebP copies the site actually serves, from the originals in public/media.
 * Run `npm run images` after replacing or adding a photo, then commit the new .webp files.
 *
 *   public/media/<name>.jpg          -> <name>-<width>.webp at each width in src/lib/media-widths.json
 *   public/media/levels/level-N.png  -> level-N.webp (keeps transparency)
 *
 * A photo that's narrower than a listed width is never enlarged.
 */
import sharp from 'sharp';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const media = path.join(root, 'public', 'media');
const { photos, levelWidth } = JSON.parse(readFileSync(path.join(root, 'src', 'lib', 'media-widths.json'), 'utf8'));
const kb = (file) => `${Math.round(statSync(file).size / 1024)} KB`;

for (const [name, widths] of Object.entries(photos)) {
  const src = path.join(media, `${name}.jpg`);
  if (!existsSync(src)) {
    console.warn(`skip ${name}.jpg (not found)`);
    continue;
  }
  for (const width of widths) {
    const dest = path.join(media, `${name}-${width}.webp`);
    await sharp(src).resize({ width, withoutEnlargement: true }).webp({ quality: 72, effort: 6 }).toFile(dest);
    console.log(`${name}-${width}.webp  ${kb(dest)}  (from ${kb(src)})`);
  }
}

for (let level = 1; level <= 7; level++) {
  const src = path.join(media, 'levels', `level-${level}.png`);
  if (!existsSync(src)) continue;
  const dest = path.join(media, 'levels', `level-${level}.webp`);
  await sharp(src).resize({ width: levelWidth, withoutEnlargement: true }).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(dest);
  console.log(`levels/level-${level}.webp  ${kb(dest)}  (from ${kb(src)})`);
}
