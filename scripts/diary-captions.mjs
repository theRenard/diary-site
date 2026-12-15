import { readFile } from 'node:fs/promises';
import { imageMetadata } from 'astro/assets/utils';

// Only caption standalone images whose context is documented in the chapter.
const captions = new Map([
  ['dungeon-generator-live-drawing.gif', 'Step by step through the PICO-8 generator.'],
  ['dungeon-method-oldest-sparse-corridors.jpg', 'Oldest position first. A few long corridors connect the rooms.'],
  ['dungeon-method-newest-winding.jpg', 'Newest position first. Corridors wind around the rooms.'],
  ['dungeon-method-random-branchy.jpg', 'Random selection. The corridors branch out.'],
]);

export default function diaryCaptions() {
  return async tree => {
    for (const node of tree.children) {
      if (node.tagName !== 'p' || node.children.length !== 1) continue;
      const image = node.children[0];
      if (image.tagName !== 'img') continue;
      const src = image.properties.src;
      const asset = src.match(/\/(diary\/[\w.-]+\/assets\/[\w./-]+\.(?:png|jpe?g|gif|webp))$/i);
      if (asset && src.startsWith('/') && !src.includes('..')) {
        const { width, height } = await imageMetadata(await readFile(`public/${asset[1]}`), src);
        Object.assign(image.properties, { width, height, loading: 'lazy', decoding: 'async' });
      }
      if (!src.includes('/diary/PICO-8-Dungeon-Generator/assets/')) continue;
      const caption = captions.get(src.split('/').pop());
      if (!caption) continue;
      node.tagName = 'figure';
      node.children.push({
        type: 'element', tagName: 'figcaption', properties: {},
        children: [{ type: 'text', value: caption }],
      });
    }
  };
}
