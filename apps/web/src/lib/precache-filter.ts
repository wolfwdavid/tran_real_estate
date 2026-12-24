// cache.addAll() in the service worker is all-or-nothing, and the precache list included
// /.nojekyll, which GitHub Pages never serves. Keep every dotfile out of the precache.
// The extension-install screenshots are only needed on one page, and addAll downloads every listed
// file at install time, so they stay out too (visitors who never open that page never fetch them).
// The HUD files (hud-fmr/) stay out too: fmr.json is about 88 KB gzipped, and safmr.json and history.json
// (about 171 KB and 103 KB gzipped) are fetched lazily, never precached (D-14, D-15).
export function isPrecacheable(path: string): boolean {
	return (
		!/(^|[\\/])\./.test(path) &&
		!/(^|[\\/])extension-install[\\/]/.test(path) &&
		!/(^|[\\/])hud-fmr[\\/]/.test(path)
	);
}

/** The surviving paths of a Kit manifest `assets` list; Kit 3 includes every file under static/, dotfiles too. */
export function precacheFiles<T extends { path: string }>(assets: T[]): T['path'][] {
	return assets.filter((e) => isPrecacheable(e.path)).map((e) => e.path);
}
