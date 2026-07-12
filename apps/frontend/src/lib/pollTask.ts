// -----------------------------------------------------------------------------
// Celery task polling.
//
// Every backend operation that kicks off work returns `{ task_id }`, and the
// frontend then polls `GET api/process/result/{task_id}` until the status is
// "completed" (or "failed"). This logic was duplicated ~6 times across
// UserDisplay/User2D/CompareUpload with subtly different (and mostly missing)
// timeouts. This is the single, cancellable, timeout-bounded implementation.
//
// Usage:
//   const result = await pollTaskResult(taskId);           // throws on failure/timeout
//   // or with options:
//   const result = await pollTaskResult(taskId, { intervalMs: 3000, timeoutMs: 300000, signal });
// -----------------------------------------------------------------------------

function apiBase(): string {
  const d = process.env.NEXT_PUBLIC_DOMAIN || "http://localhost:8000/";
  return d.endsWith("/") ? d : d + "/";
}

export interface PollOptions {
  /** Poll interval in ms (default 3000). */
  intervalMs?: number;
  /** Overall timeout in ms (default 600000 = 10 min). */
  timeoutMs?: number;
  /** Abort the poll early. */
  signal?: AbortSignal;
  /** Called on each poll with the raw status payload (for progress UIs). */
  onTick?: (payload: any) => void;
}

export interface TaskResult {
  status: string;
  result?: any;
  [key: string]: any;
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true }
    );
  });

/**
 * Poll a Celery task until it completes. Resolves with the final payload when
 * status === "completed"; rejects on "failed", timeout, or abort.
 */
export async function pollTaskResult(
  taskId: string,
  opts: PollOptions = {}
): Promise<TaskResult> {
  const intervalMs = opts.intervalMs ?? 3000;
  const timeoutMs = opts.timeoutMs ?? 600000;
  const url = `${apiBase()}api/process/result/${taskId}`;
  const start = performance.now();

  // eslint-disable-next-line no-constant-condition
  while (true) {
    if (opts.signal?.aborted) throw new DOMException("Aborted", "AbortError");
    if (performance.now() - start > timeoutMs) {
      throw new Error(`Task ${taskId} timed out after ${timeoutMs} ms`);
    }

    const res = await fetch(url, {
      credentials: "include",
      signal: opts.signal,
    });
    if (res.ok) {
      const payload: TaskResult = await res.json();
      opts.onTick?.(payload);
      const status = String(payload.status || "").toLowerCase();
      if (status === "completed" || status === "success") return payload;
      if (status === "failed" || status === "failure" || status === "error") {
        throw new Error(`Task ${taskId} failed: ${JSON.stringify(payload)}`);
      }
    }
    // else: transient non-2xx - keep polling until timeout.

    await sleep(intervalMs, opts.signal);
  }
}
