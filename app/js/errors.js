// Every problem the app can explain to the person using it.
//   kind    a short code for the app
//   message what happened, in plain words
//   action  what to do about it: { label, href } or { label, screen }
export class AppError extends Error {
  constructor(kind, message, action) {
    super(message);
    this.name = 'AppError';
    this.kind = kind;
    this.action = action;
  }
}

/** Runs a request with a time limit and turns connection trouble into one clear error. */
export async function request(fetch, url, options, timeoutMs, offline = 'No connection. Check your signal and try again.') {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(new Error('timeout')), timeoutMs);
  try {
    const reply = await fetch(url, { ...options, signal: stop.signal });
    return { reply, text: await reply.text() };
  } catch {
    throw new AppError('offline', offline);
  } finally {
    clearTimeout(timer);
  }
}
