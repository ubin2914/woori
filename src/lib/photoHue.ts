/** The colour a set of photos shares: the strongest hue, or null when they are mostly grey or can't be read. */
export async function photoHue(urls: string[]): Promise<number | null> {
  const bins = new Array(24).fill(0) as number[];
  await Promise.all(urls.map(async (u) => {
    try {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.src = u;
      await im.decode();
      const c = document.createElement('canvas');
      c.width = c.height = 24;
      const x = c.getContext('2d', { willReadFrequently: true })!;
      x.drawImage(im, 0, 0, 24, 24);
      const d = x.getImageData(0, 0, 24, 24).data;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
        const hi = Math.max(r, g, b), dl = hi - Math.min(r, g, b);
        if (dl < 0.06) continue;
        const h = hi === r ? ((g - b) / dl + 6) % 6 : hi === g ? (b - r) / dl + 2 : (r - g) / dl + 4;
        bins[Math.floor(h * 4) % 24] += dl;
      }
    } catch { /* that photo just doesn't vote */ }
  }));
  const top = Math.max(...bins);
  return top > 4 ? bins.indexOf(top) * 15 + 7 : null;
}
