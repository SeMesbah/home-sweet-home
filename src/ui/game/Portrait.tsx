/** The cat's face beside what is asked. It blinks now and then, unless less movement is wanted. */
import { useEffect, useRef } from 'react';
import { drawCatPortrait } from '../../scene/portrait';
import { Picture } from '../../scene/pixels/picture';

const SIZE = 32;
const OPEN_MS = 3800;
const SHUT_MS = 160;

export function Portrait({ host, calm }: { host: Window; calm: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const g = canvas.current?.getContext('2d');
    if (!g) return;
    const draw = (blink: boolean) => {
      const picture = new Picture({ left: 0, top: 0, width: SIZE, height: SIZE });
      drawCatPortrait(picture, blink);
      const image = g.createImageData(SIZE, SIZE);
      picture.colour.forEach((colour, i) => {
        if (colour < 0) return;
        image.data.set([colour >> 16, (colour >> 8) & 255, colour & 255, 255], i * 4);
      });
      g.putImageData(image, 0, 0);
    };
    const small = matchMedia('(max-width: 600px), (max-height: 700px)');
    const size = () => {
      // Every pixel of the cat covers the same whole number of screen pixels.
      const ratio = devicePixelRatio;
      const side = (SIZE * Math.max(1, Math.round((small.matches ? 2 : 3) * ratio))) / ratio;
      g.canvas.style.width = g.canvas.style.height = `${side}px`;
    };
    size();
    window.addEventListener('resize', size);
    draw(false);
    if (calm) return () => window.removeEventListener('resize', size);
    let timer = 0;
    // The clock of the window it is shown in, so that the floating copy blinks too.
    const next = (blink: boolean) => {
      timer = host.setTimeout(
        () => {
          draw(!blink);
          next(!blink);
        },
        blink ? SHUT_MS : OPEN_MS,
      );
    };
    next(false);
    return () => {
      window.removeEventListener('resize', size);
      host.clearTimeout(timer);
    };
  }, [host, calm]);

  return (
    <div className="portrait" aria-hidden="true">
      <canvas ref={canvas} width={SIZE} height={SIZE} />
    </div>
  );
}
