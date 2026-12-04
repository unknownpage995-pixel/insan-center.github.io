export const timeoutFetch: typeof fetch = (input, init) => {
  const controller = new AbortController();
  const requestSignal =
    init?.signal ?? (input instanceof Request ? input.signal : undefined);
  const abort = () => controller.abort(requestSignal?.reason);
  if (requestSignal?.aborted) abort();
  else requestSignal?.addEventListener("abort", abort, { once: true });

  const timeout = setTimeout(() => controller.abort(), 5000);
  return fetch(input, { ...init, signal: controller.signal }).finally(() => {
    clearTimeout(timeout);
    requestSignal?.removeEventListener("abort", abort);
  });
};
