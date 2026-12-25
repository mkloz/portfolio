// What the rain (rain.ts) is drawn with.

function sprite(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context) draw(context);
  return canvas;
}

/** A streak: bright at its head, nothing at its tail. */
const drawStreak = (context: CanvasRenderingContext2D) => {
  const { width, height } = context.canvas;
  const along = context.createLinearGradient(0, 0, 0, height);
  along.addColorStop(0, 'rgb(255 255 255 / 0%)');
  along.addColorStop(0.7, 'rgb(255 255 255 / 55%)');
  along.addColorStop(0.97, '#fff');
  along.addColorStop(1, 'rgb(255 255 255 / 0%)');
  context.fillStyle = along;
  context.fillRect(width * 0.25, 0, width * 0.5, height);
  context.globalAlpha = 0.4;
  context.fillRect(0, 0, width, height);
};

/** Water on glass shows the room upside down: dark where the light is, and lit along its foot. */
const drawBead = (context: CanvasRenderingContext2D) => {
  const size = context.canvas.width;
  const middle = size / 2;
  const radius = size * 0.46;
  context.beginPath();
  context.arc(middle, middle, radius, 0, Math.PI * 2);
  context.clip();
  const body = context.createRadialGradient(middle, middle * 0.72, radius * 0.1, middle, middle, radius);
  body.addColorStop(0, 'rgb(0 0 0 / 34%)');
  body.addColorStop(0.72, 'rgb(90 90 90 / 30%)');
  body.addColorStop(1, 'rgb(10 10 10 / 62%)');
  context.fillStyle = body;
  context.fillRect(0, 0, size, size);
  const foot = context.createRadialGradient(middle, middle * 0.78, radius * 0.62, middle, middle * 0.9, radius * 1.1);
  foot.addColorStop(0, 'rgb(255 255 255 / 0%)');
  foot.addColorStop(0.72, 'rgb(255 255 255 / 58%)');
  foot.addColorStop(1, 'rgb(255 255 255 / 12%)');
  context.fillStyle = foot;
  context.fillRect(0, middle, size, middle);
  context.fillStyle = '#fff';
  context.beginPath();
  context.ellipse(middle * 0.68, middle * 0.55, radius * 0.17, radius * 0.1, -0.6, 0, Math.PI * 2);
  context.fill();
};

export const streakSprite = () => sprite(4, 128, drawStreak);
export const beadSprite = () => sprite(64, 64, drawBead);
