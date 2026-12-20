import { describe, expect, it, vi } from 'vitest';
import { loadOnce } from './load-once.js';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('loadOnce', () => {
	it('invokes the loader exactly once across repeated calls', async () => {
		const loader = vi.fn(() => Promise.resolve('x'));
		const run = loadOnce(loader);
		run(vi.fn(), vi.fn());
		run(vi.fn(), vi.fn());
		run(vi.fn(), vi.fn());
		await flush();
		expect(loader).toHaveBeenCalledTimes(1);
	});

	it('reports a resolved value through onOk only', async () => {
		const onOk = vi.fn();
		const onFail = vi.fn();
		loadOnce(() => Promise.resolve(42))(onOk, onFail);
		await flush();
		expect(onOk).toHaveBeenCalledExactlyOnceWith(42);
		expect(onFail).not.toHaveBeenCalled();
	});

	it('reports a rejection through onFail and does not retry', async () => {
		const loader = vi.fn(() => Promise.reject(new Error('chunk')));
		const onOk = vi.fn();
		const onFail = vi.fn();
		const run = loadOnce(loader);
		run(onOk, onFail);
		await flush();
		run(onOk, onFail);
		await flush();
		expect(onFail).toHaveBeenCalledTimes(1);
		expect(onOk).not.toHaveBeenCalled();
		expect(loader).toHaveBeenCalledTimes(1);
	});

	it('reports a synchronous throw through onFail instead of throwing', () => {
		const onFail = vi.fn();
		const run = loadOnce<number>(() => {
			throw new Error('sync');
		});
		expect(() => run(vi.fn(), onFail)).not.toThrow();
		expect(onFail).toHaveBeenCalledTimes(1);
	});
});
