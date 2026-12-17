// Test-only stand-in for $app/state (Kit's plugin is not loaded under Vitest). The browser project
// aliases it so a component that reads the page state (the investor AnalyzerPage) can mount.
export const page = {
	state: {},
	url: new URL('http://localhost/'),
	params: {},
	route: { id: null }
};
