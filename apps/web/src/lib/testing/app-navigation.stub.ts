// Test-only stand-in for $app/navigation (see app-state.stub.ts): navigation is a no-op.
export function goto(): Promise<void> {
	return Promise.resolve();
}
export function replaceState(): void {}
