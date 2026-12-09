// The Vite define is read only here: .svelte files fail ESLint no-undef on __BUILD_YEAR__ (Pitfall 11).
export const BUILD_YEAR: number = __BUILD_YEAR__;
// Same single-reader rule; the extension install page prints it.
export const EXTENSION_VERSION: string = __EXTENSION_VERSION__;
