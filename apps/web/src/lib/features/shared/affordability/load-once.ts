/** Runs `loader` at most once per returned function; a failure is reported, never retried or thrown. */
export function loadOnce<T>(loader: () => Promise<T>) {
	let started = false; // plain closure state: one attempt per lifetime, so a failing chunk is never re-requested
	return (onOk: (v: T) => void, onFail: () => void): void => {
		if (started) return;
		started = true;
		try {
			loader().then(onOk, onFail);
		} catch {
			onFail();
		}
	};
}
