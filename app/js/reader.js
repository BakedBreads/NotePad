// The photo reader as the rest of the app sees it: a photo goes in, lines of
// text come out. The work happens in reader-worker.js.
import { AppError } from './errors.js';

const PATIENCE = 45000; // without any sign of life for this long, something is stuck

/**
 * `start` makes a worker. `threads` is how many parts of the processor may work
 * together. When that fails, the reader tries once more with one.
 */
export function createReader({ start, threads = 1, patience = PATIENCE }) {
  let worker;
  let count = 0;
  let together = threads;

  function stop() {
    worker?.terminate();
    worker = undefined;
  }

  /** Sends one job to the worker and passes on what it says until it is done. */
  function ask(job, transfer, onStep = () => {}) {
    worker ??= start();
    const mine = worker;
    const id = ++count;
    return new Promise((resolve, reject) => {
      let timer;
      const end = (finish, value) => { clearTimeout(timer); mine.removeEventListener('message', hear); mine.removeEventListener('error', fail); finish(value); };
      const fail = (event) => { event?.preventDefault?.(); if (worker === mine) stop(); end(reject, new Error(event?.message || 'the reader stopped')); };
      const wait = () => { clearTimeout(timer); timer = setTimeout(fail, patience, { message: 'the reader is stuck' }); };
      const hear = ({ data }) => {
        wait(); // news about another job is a sign of life too
        if (data.id !== id) return;
        if (data.error) end(reject, new Error(data.error));
        else if (data.done === true) end(resolve, data.page);
        else onStep(data);
      };
      mine.addEventListener('message', hear);
      mine.addEventListener('error', fail);
      wait();
      mine.postMessage({ id, threads: together, ...job }, transfer);
    });
  }

  return {
    /**
     * Reads a photo. `pixels()` gives a fresh copy of its dots each time.
     * `likely` and `alphabet` say which letters to expect.
     */
    async read({ pixels }, { likely, alphabet, onStep } = {}) {
      for (;;) {
        const picture = await pixels();
        try {
          return await ask({ picture, options: { likely, alphabet } }, [picture.data.buffer], onStep);
        } catch (error) {
          if (/Failed to fetch|Load failed|NetworkError|: \d{3}$/i.test(error.message)) throw new AppError('offline', 'The photo reader is not on this phone yet. Connect to the internet once and try again.');
          stop();
          if (together === 1) throw new AppError('reader', 'This phone could not read the photo. Close other apps and try again, or type the ingredients in.');
          together = 1;
        }
      }
    },
    /** Downloads what the first photo will need, without using it yet. */
    fetch: (alphabets = []) => ask({ fetchOnly: alphabets }, []).catch(() => {}),
    stop,
  };
}
