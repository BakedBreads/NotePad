// The live camera and the barcode reader. Phones that have a reader built in use
// that one. The others, such as iPhones, get zxing, which works in the background.
let reader;
let ownWorks = true; // until the phone's own reader fails
let late = false; // a download failed and is tried again
let troubled = () => {}; // hears about that

/** The phone's own reader, when it knows the codes on food. */
async function builtIn() {
  if (!ownWorks || !('BarcodeDetector' in globalThis) || !(await BarcodeDetector.getSupportedFormats()).includes('ean_13')) return undefined;
  const detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
  await detector.detect(new ImageData(8, 8)); // some phones only say here that a part is missing
  return async (picture) => (await detector.detect(picture)).map(({ rawValue, format }) => ({ text: rawValue, format: format.replace('_', '-') }));
}

/** zxing in a worker: a picture goes over, codes come back. */
function zxing() {
  const worker = new Worker(new URL('./scan-worker.js', import.meta.url), { type: 'module' });
  const waiting = new Map();
  let count = 0;
  return new Promise((resolve, reject) => {
    const fail = (message) => { worker.terminate(); for (const { reject: no } of waiting.values()) no(new Error(message)); waiting.clear(); reject(new Error(message)); };
    worker.addEventListener('error', (event) => { event.preventDefault(); fail(event.message || 'the scanner stopped'); });
    worker.addEventListener('message', ({ data }) => {
      if (data.trouble) { late = true; troubled(); }
      else if (data.ready) resolve((picture) => new Promise((yes, no) => { count += 1; waiting.set(count, { resolve: yes, reject: no }); worker.postMessage({ id: count, picture }, [picture.data.buffer]); }));
      else if (data.broken) fail(data.broken);
      else { waiting.get(data.id)?.resolve(data.found); waiting.delete(data.id); }
    });
  });
}

function loadReader() {
  reader ??= builtIn().catch(() => undefined).then((own) => own ?? zxing());
  return reader;
}

/** Gets the reader before the camera needs it. Never fails: the camera tries again by itself. */
export const warmUp = () => loadReader().then(() => {}, () => { reader = undefined; });

/** Short American codes (UPC-E) are a squeezed form of a longer one. */
function fullCode(text, format) {
  const digits = text.replace(/\D/g, '');
  if (!/UPC-?E/i.test(format) || digits.length !== 8) return digits;
  const [system, a, b, c, d, e, f, check] = digits;
  const body = f <= '2' ? `${a}${b}${f}0000${c}${d}${e}` : f === '3' ? `${a}${b}${c}00000${d}${e}` : f === '4' ? `${a}${b}${c}${d}00000${e}` : `${a}${b}${c}${d}${e}0000${f}`;
  return `${system}${body}${check}`;
}

/**
 * `skip` is the code just checked. It is ignored until it has left the picture.
 * `onState` hears "loading", "waiting" when a download has to be tried again, "looking",
 * "stuck" when nothing is found for a while, and "broken" when there is no hope.
 * `onLight` gets a switch for the phone's light, when it has one.
 */
export function createScanner(video, onCode, skip = '', onState = () => {}, onLight = () => {}) {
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

  const pause = (ms = 90) => new Promise((resolve) => { setTimeout(resolve, ms); });

  /** Looks until a code is found or the camera is closed. */
  async function look(turn) {
    for (let tries = 1; running === turn; tries += 1) {
      try {
        await watch(turn);
        return;
      } catch { // a reader that stops working gets replaced
        reader = undefined;
        ownWorks = false;
        if (tries === 3 && running === turn) onState('broken');
        if (tries === 3) return;
        await pause(300);
      }
    }
  }

  async function watch(turn) {
    onState(late ? 'waiting' : 'loading');
    troubled = () => { if (running === turn) onState('waiting'); };
    const readBarcodes = await loadReader();
    if (running !== turn) return;
    late = false;
    onState('looking');
    let since = Date.now();
    while (running === turn) {
      if (since && Date.now() - since > 6000) { onState('stuck'); since = 0; }
      const picture = video.readyState >= 2 ? grab() : null;
      const [found] = picture ? await readBarcodes(picture) : [];
      if (running !== turn) return;
      if (found?.text) {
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
    if (running !== turn) return; // closed again while the picture was starting
    // Phones cannot focus on something very close. Zoomed in, people hold them further away.
    const [track] = stream.getVideoTracks();
    const { zoom, torch } = track?.getCapabilities?.() ?? {};
    if (torch) onLight((on) => track.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {}));
    track?.applyConstraints({ advanced: [{ focusMode: 'continuous', ...(zoom?.max >= 1.8 && zoom.min <= 1.8 ? { zoom: 1.8 } : {}) }] }).catch(() => {});
    look(turn);
  }

  return { start, stop, get on() { return stream !== null; } };
}
