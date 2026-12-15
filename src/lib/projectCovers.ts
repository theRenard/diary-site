import { existsSync } from 'node:fs';
import sharp from 'sharp';

export const covers: Record<string, [file: string, alt: string, kind?: 'photo' | 'pixel']> = {
  'PICO-8-Dungeon-Generator': ['dungeon-full-walled-maze.jpg', 'Generated dungeon with rectangular rooms and winding passages', 'pixel'],
  'PICO-8-autotiles': ['crosswalk-blocks-between-rooms.png', 'PICO-8 tiles forming crossings between rooms', 'pixel'],
  shmup: ['eyenoid-cart.png', 'Eyenoid’s eye boss and a trail of projectiles', 'pixel'],
  Nuvola: ['nuvola-cloud-lamp-glowing.jpeg', 'Spiral details of the cloud lamp', 'photo'],
  Rabbit: ['rabbit-pcb-bare-board.jpg', 'Rabbit circuit board with the Wemos module fitted', 'photo'],
  'RcSwitch-to-homekit': ['wemos-in-a-tin-can.jpeg', 'Two wire antennas on a small aluminium tin', 'photo'],
  'cocos-creator-laser-defender': ['laser-defender-preview.png', 'Laser Defender ships against a starfield'],
  'cocos-creator-tiled-collider-creator': ['colliders-in-the-browser.png', 'Collision outlines around platforms and trees'],
  'cocos-creator-2d-pathfind': ['pathfinding-preview.png', 'A dashed route across a pixel art city', 'pixel'],
  // From the shoot-em-up article in theRenard/renard.land at de70862.
  'renard.land': ['projects/renard-land-waypoints.png', 'Waypoints marking an enemy path in the Cocos Creator editor'],
  // Street demo at therenard.github.io/playground/street/ with firefliesSize set to 180.
  'vue-three-playground': ['projects/three-playground-street.png', 'Fireflies glowing under a street lamp beside a guardrail'],
  'Pen-Thermodynamics': ['projects/thermodynamics.png', 'Overlapping circles on the animated Thermodynamics book cover'],
  // Render of the four layers in assets/Tilemaps/Map.tmx at 5f62602.
  '2D_Platformer': ['projects/platformer-map.png', 'Detail of the Tiled level map with trees and stepped platforms', 'pixel'],
  // Original public/index.html demo at 1418e98.
  'Yummi-loader': ['projects/yummi-loader.png', 'Yummi-loader heading on the original demo page'],
  'Yummi-Cal': ['gummibear-lab-logo.png', 'Gummibear Lab bear logo'],
  'node-red-led-control': ['led-matrix-icon.png', 'LED matrix icon from the Node-RED palette'],
};

export async function getCover(repo: string) {
  const cover = covers[repo];
  if (!cover) return;
  const [file, alt, kind] = cover;
  const source = file.startsWith('projects/') ? file : `diary/${repo}/assets/${file}`;
  if (!existsSync(`public/${source}`)) return;

  const meta = await sharp(`public/${source}`).metadata();
  const { width, height } = meta.autoOrient;
  // Keep tiny icons and animations intact. Pixel art gets a single native-size encode.
  const keepOriginal = width < 128 || (meta.pages ?? 1) > 1
    || (kind === 'pixel' && (width <= 480 || meta.format !== 'png'));
  const widths = keepOriginal ? []
    : kind === 'pixel' ? [width]
    : [...new Set([480, 768, 1200].map(w => Math.min(w, width)))];
  const variants = widths.map(w => ({ width: w, name: `${repo}-${w}` }));
  return { source, alt, kind, width, height, variants };
}
