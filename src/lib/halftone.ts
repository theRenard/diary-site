// Take one unfiltered sample with the same crop and rotation as ProjectCover.
export function sample(image: HTMLImageElement, width: number, height: number) {
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.canvas.width = width;
  ctx.canvas.height = height;
  const style = getComputedStyle(image);
  const [x, y] = style.objectPosition.split(' ').map(value => parseFloat(value) / 100);
  const logo = style.objectFit === 'contain';
  if (logo) {
    ctx.fillStyle = getComputedStyle(image.parentElement!).backgroundColor;
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false;
  }
  const scale = (logo ? Math.min : Math.max)(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.translate(width / 2, height / 2);
  const { a, b, c, d, e, f } = new DOMMatrix(style.transform);
  ctx.transform(a, b, c, d, e * width / image.offsetWidth, f * height / image.offsetHeight);
  ctx.drawImage(image, (width - w) * x - width / 2, (height - h) * y - height / 2, w, h);
  return ctx.getImageData(0, 0, width, height).data;
}

export function drawHalftone(image: HTMLImageElement, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width, height } = canvas;
  const pixels = sample(image, width, height);
  for (let p = 0; p < pixels.length; p += 4) {
    const x = (p / 4) % width;
    const y = Math.floor(p / 4 / width);
    const light = (.25 * pixels[p] + .65 * pixels[p+1] + .10 * pixels[p+2]) / 255;
    // Stagger the 8px rows by half a cell. Darker pixels give larger dots.
    const u = (x + (y >> 3) * 4) % 8 - 3.5;
    const v = y % 8 - 3.5;
    const ink = u*u + v*v < 29 * (1 - light);
    pixels[p] = ink ? 0x15 : 0xf6;
    pixels[p+1] = ink ? 0x23 : 0xf2;
    pixels[p+2] = ink ? 0x40 : 0xe7;
    pixels[p+3] = 255;
  }
  ctx.putImageData(new ImageData(pixels, width, height), 0, 0);
}
