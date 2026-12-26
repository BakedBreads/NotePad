// The live camera and the barcode reader. The same reader (zxing, compiled to
// WebAssembly) runs on iPhone and Android, because iPhones have none built in.
const FORMATS = ['EAN13', 'EAN8', 'UPCA', 'UPCE'];
let reader;

function loadReader() {
  reader ??= import('../vendor/zxing/reader/index.js').then(async ({ prepareZXingModule, readBarcodes }) => {
    await prepareZXingModule({ overrides: { locateFile: () => new URL('../vendor/zxing/zxing_reader.wasm', import.meta.url).href }, fireImmediately: true });
    return readBarcodes;
  });
  return reader;
}

/** Short American codes (UPC-E) are a squeezed form of a longer one. */
function fullCode(text, format) {
  const digits = text.replace(/\D/g, '');
  if (!/UPC-?E/i.test(format) || digits.length !== 8) return digits;
  const [system, a, b, c, d, e, f, check] = digits;
  const body = f <= '2' ? `${a}${b}${f}0000${c}${d}${e}` : f === '3' ? `${a}${b}${c}00000${d}${e}` : f === '4' ? `${a}${b}${c}${d}00000${e}` : `${a}${b}${c}${d}${e}0000${f}`;
  return `${system}${body}${check}`;
}

/** `skip` is the code just checked. It is ignored until it has left the picture. */
export function createScanner(video, onCode, skip = '') {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  let stream = null;
  let running = 0;
  let last = { code: '', at: 0 };
  let ignored = skip;
  let ignoredAt = Date.now();

  /** The middle band of the picture, where the person is told to aim. */
  function grab() {
    const { videoWidth: width, videoHeight: height } = video;
    if (!width) return null;
    const cropWidth = Math.round(width * 0.96);
    const cropHeight = Math.round(height * 0.6);
    const scale = Math.min(1, 1100 / cropWidth);
    canvas.width = Math.round(cropWidth * scale);
    canvas.height = Math.round(cropHeight * scale);
    context.drawImage(video, (width - cropWidth) / 2, (height - cropHeight) / 2, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
    return context.getImageData(0, 0, canvas.width, canvas.height);
  }

  const pause = () => new Promise((resolve) => { setTimeout(resolve, 90); });

  async function look(turn) {
    const readBarcodes = await loadReader();
    while (running === turn) {
      const picture = video.readyState >= 2 ? grab() : null;
      const [found] = picture ? await readBarcodes(picture, { formats: FORMATS, tryHarder: true, maxNumberOfSymbols: 1 }) : [];
      if (running !== turn) return;
      if (found?.isValid !== false && found?.text) {
        const code = fullCode(found.text, String(found.format));
        if (code === ignored) {
          ignoredAt = Date.now();
          await pause();
          continue;
        }
        // The same code twice in a row, so one bad frame never names the wrong product.
        if (code === last.code && Date.now() - last.at < 2500) {
          last = { code: '', at: 0 };
          onCode(code);
          return;
        }
        last = { code, at: Date.now() };
      } else if (ignored && Date.now() - ignoredAt > 1500) ignored = '';
      await pause();
    }
  }

  function stop() {
    running += 1;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
  }

  async function start() {
    stop();
    const turn = running;
    const opened = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    if (running !== turn) { // closed again while the phone was asking for permission
      opened.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = opened;
    video.srcObject = stream;
    await video.play().catch(() => {});
    stream.getVideoTracks()[0]?.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    look(turn).catch(() => {});
  }

  return { start, stop, get on() { return stream !== null; } };
}
