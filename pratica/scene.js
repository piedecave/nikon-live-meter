import { clamp, exposureDelta } from './exposure.js';

export function renderScene(canvas, image, settings) {
  const { width, height } = canvas;
  const surface = canvas.getContext('2d', { willReadFrequently: true, alpha: false });
  surface.globalAlpha = 1;
  surface.drawImage(image, 0, 0, width, height);

  const defocus = Math.abs(settings.focus - 52) / 52;
  const shallowDepth = clamp((5.6 - settings.aperture) / 4.1, 0, 1);
  if (defocus > 0.06 || shallowDepth > 0.06) {
    // Downsampling produces a blur even where Safari lacks canvas filters.
    const soft = document.createElement('canvas');
    const scale = 1 + 4 * defocus + 2.8 * shallowDepth;
    soft.width = Math.round(width / scale);
    soft.height = Math.round(height / scale);
    soft.getContext('2d').drawImage(image, 0, 0, soft.width, soft.height);
    if (defocus < 0.18) {
      // Preserve the plane of the rider while softening the area behind it.
      surface.drawImage(soft, 0, 0, width, height);
      surface.save();
      surface.beginPath();
      surface.ellipse(width * 0.72, height * 0.61, width * 0.15, height * 0.28, 0, 0, Math.PI * 2);
      surface.clip();
      surface.drawImage(image, 0, 0, width, height);
      surface.restore();
    } else {
      surface.globalAlpha = clamp(defocus + 0.16, 0, 1);
      surface.drawImage(soft, 0, 0, width, height);
      surface.globalAlpha = 1;
    }
  }

  const motion = clamp((settings.shutter - 1 / 125) * width * 0.11, 0, width * 0.13);
  if (motion > 0.9) {
    const trail = document.createElement('canvas');
    trail.width = width;
    trail.height = height;
    const brush = trail.getContext('2d');
    for (let pass = 0; pass <= 6; pass += 1) {
      brush.globalAlpha = 1 / (pass + 1);
      brush.drawImage(canvas, (pass / 6 - 0.5) * motion, 0);
    }
    brush.globalCompositeOperation = 'destination-in';
    const mask = brush.createRadialGradient(width * 0.72, height * 0.63, width * 0.08,
      width * 0.72, height * 0.63, width * 0.21);
    mask.addColorStop(0, 'black');
    mask.addColorStop(1, 'transparent');
    brush.globalAlpha = 1;
    brush.fillStyle = mask;
    brush.fillRect(0, 0, width, height);
    surface.drawImage(trail, 0, 0);
  }

  const ev = clamp(exposureDelta(settings), -6, 6);
  const gain = Math.pow(2, ev);
  const noise = Math.max(0, Math.log2(settings.iso / 100) - 0.4) * 2.5;
  if (Math.abs(ev) < 0.01 && noise === 0) return;

  // Shift in linear light, then return to display gamma.
  const lookup = Uint8ClampedArray.from({ length: 256 }, (_, value) =>
    255 * Math.pow(clamp(Math.pow(value / 255, 2.2) * gain, 0, 1), 1 / 2.2));
  const frame = surface.getImageData(0, 0, width, height);
  const pixels = frame.data;
  let seed = 193;
  for (let i = 0; i < pixels.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const grain = ((seed >>> 24) / 255 - 0.5) * noise * 2;
    pixels[i] = lookup[pixels[i]] + grain;
    pixels[i + 1] = lookup[pixels[i + 1]] + grain;
    pixels[i + 2] = lookup[pixels[i + 2]] + grain;
  }
  surface.putImageData(frame, 0, 0);
}
