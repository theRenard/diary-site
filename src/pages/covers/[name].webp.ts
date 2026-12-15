import type { InferGetStaticPropsType } from 'astro';
import sharp from 'sharp';
import { covers, getCover } from '../../lib/projectCovers';

export async function getStaticPaths() {
  const images = await Promise.all(Object.keys(covers).map(getCover));
  return images.flatMap(image => image?.variants.map(({ width, name }) => ({
    params: { name },
    props: { source: image.source, kind: image.kind, width },
  })) ?? []);
}

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export async function GET({ props }: { props: Props }) {
  const { source, kind, width } = props;
  const data = await sharp(`public/${source}`)
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ lossless: kind === 'pixel', quality: kind === 'photo' ? 78 : 88 })
    .toBuffer();
  return new Response(new Uint8Array(data), { headers: { 'Content-Type': 'image/webp' } });
}
