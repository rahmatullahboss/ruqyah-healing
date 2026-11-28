export function isD1Error(error, code) {
  const seen = new Set();
  let e = error;
  while (e && !seen.has(e)) {
    seen.add(e);
    if (typeof e.message === 'string' && e.message.includes(code)) return true;
    e = e.cause;
  }
  return false;
}
