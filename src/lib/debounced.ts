/** Holds back a job until `ms` pass without a newer one, which replaces it; flush runs it now. */
export function debounced(ms: number) {
  let job: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => {
    clearTimeout(timer);
    job = null;
  };
  const flush = () => {
    const run = job;
    cancel();
    run?.();
  };
  const schedule = (next: () => void) => {
    cancel();
    job = next;
    timer = setTimeout(flush, ms);
  };
  return { schedule, flush, cancel };
}
