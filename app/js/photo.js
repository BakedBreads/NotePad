// Gets a photo ready to send: turned the right way up, shrunk to a size that
// keeps small print readable, and saved as a JPEG.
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

export async function preparePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = await load(url);
    const scale = Math.min(1, LONGEST / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.88); });
    return { mime: 'image/jpeg', base64: await toBase64(blob), preview: URL.createObjectURL(blob) };
  } catch {
    throw new AppError('photo', 'This picture could not be opened. Take a new photo with the camera instead.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
