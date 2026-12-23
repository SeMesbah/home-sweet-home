/** A face for the dialogue box, 32 by 32 pixels. Drawn once, it does not move. */
export const PORTRAIT = { width: 32, height: 32 };

export function drawPortrait(g: CanvasRenderingContext2D, who: 'cat'): void {
  // Placeholder until the room's artist draws the real one.
  g.fillStyle = who === 'cat' ? '#d98a3d' : '#000';
  g.fillRect(4, 8, 24, 20);
}
