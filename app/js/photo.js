// Gets a photo ready to read: turned the right way up and shrunk to a size that
// keeps small print readable. `pixels` is for the reader on this phone, `base64`
// is what Gemini gets.
import { AppError } from './errors.js';

const LONGEST = 2400;

const load = (url) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = reject;
  image.src = url;
});

const toBase64 = (blob) => new Promise((resolve, reject) => {
  const file = new FileReader();
  file.onload = () => resolve(String(file.result).split(',')[1]);
  file.onerror = reject;
  file.readAsDataURL(blob);
});

/** A picture from the food database, ready for the reader. */
export async function fetchPhoto(url) {
  const reply = await fetch(url);
  if (!reply.ok) throw new AppError('photo', 'This picture could not be opened. Take a new photo with the camera instead.');
  return preparePhoto(await reply.blob());
}

export async function preparePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = await load(url);
    const scale = Math.min(1, LONGEST / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.88); });
    const pixels = () => { const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height); return { data, width, height }; };
    return { mime: 'image/jpeg', base64: await toBase64(blob), preview: URL.createObjectURL(blob), pixels };
  } catch {
    throw new AppError('photo', 'This picture could not be opened. Take a new photo with the camera instead.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
