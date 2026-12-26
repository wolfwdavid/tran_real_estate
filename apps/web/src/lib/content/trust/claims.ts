// Copy for the /trust/ page only. Kept out of shared modules so other pages do not ship it.
// Every statement is no stronger than the files named in its evidence list prove, and
// scripts/trust-claims.test.ts fails when one of those files stops existing.

/** Public blob URL prefix for "How this is checked" links (default branch: main). */
export const REPO_BLOB = 'https://github.com/wolfwdavid/tran_real_estate/blob/main/';

export interface Claim {
	statement: string;
	context: string;
	/** Repo-relative paths of files that exist today. */
	evidence: readonly string[];
}

export interface Destination {
	host: string;
	who: string;
	sent: string;
	when: string;
	seeIt: string;
}

export const CLAIMS: readonly Claim[] = [
	{
		statement:
			'A lint rule rejects a fetch call in the site code outside five adapter folders (RentCast, the HUD benchmark file, AI providers, lead forms and the usage counter) and the service worker file.',
		context:
			'The calculators and the Fair Housing checker live outside those places, so a fetch call written in them fails the lint check. The rule looks for fetch calls only; it does not cover other ways a page can make a request.',
		evidence: ['eslint.config.js', 'scripts/eslint-rules.test.ts']
	},
	{
		statement: 'Built pages are checked against a fixed list of hosts they may connect to.',
		context: 'The list is a build check, not a promise made on this page.',
		evidence: ['scripts/assert-csp.mjs', 'scripts/provider-hosts.test.ts']
	},
	{
		statement: 'No page loads a script from another site.',
		context:
			'A browser test reads the script tags of every page and compares each one with the page origin.',
		evidence: ['apps/web/tests/e2e/third-party.spec.ts']
	},
	{
		statement:
			'The browser extension is checked in CI for network calls, and for permissions beyond storage and zillow.com pages.',
		context: "The check reads the built extension and its manifest, not the source's intentions.",
		evidence: [
			'scripts/assert-extension.mjs',
			'scripts/assert-extension.test.ts',
			'.github/workflows/ci.yml'
		]
	},
	{
		statement: 'Pressing Check copy on the Fair Housing checker sends nothing.',
		context:
			'A browser test fills in an example ad, presses Check copy, waits one second and fails if the page made any request in that time, to this site or any other.',
		evidence: ['apps/web/tests/e2e/fair-housing-checker.spec.ts']
	},
	{
		statement: 'Secret scanning runs in CI, with a check that it catches a planted test secret.',
		context:
			'The scan reads the full repository history and is there to catch a committed API key. A scanner cannot show that none exists.',
		evidence: ['.github/workflows/ci.yml', 'scripts/gitleaks-canary.mjs', 'scripts/gitleaks.mjs']
	},
	{
		statement:
			'Sample data in the repository is checked to use invented places, example email domains and fictional phone numbers.',
		context: 'A repository check rejects data that looks real.',
		evidence: ['scripts/guard-real-data.mjs', 'scripts/real-data-rules.test.ts']
	},
	{
		statement:
			'Site copy is scanned in CI for banned claims, such as presenting Tran as a brokerage or promising results.',
		context: 'A hit fails the CI run.',
		evidence: [
			'scripts/banned-terms.mjs',
			'scripts/banned-terms.test.ts',
			'.github/workflows/ci.yml'
		]
	}
];

const provider = (host: string, who: string, filter: string): Destination => ({
	host,
	who,
	sent: 'The text of the draft request you write, which can include details of a listing or contact you chose, and your own key. A key test sends your key without any draft text.',
	when: `You press a draft button, or test your key, after adding a key for ${who}.`,
	seeIt: `Filter the Network tab by "${filter}".`
});

export const DESTINATIONS: readonly Destination[] = [
	{
		host: 'api.rentcast.io',
		who: 'RentCast',
		sent: 'The place or address you search for, and your own RentCast key in a request header.',
		when: 'You run a search or lookup with your own key, or test your key. Saved searches that are due also run when you open a portal with your key added; the app asks first when more than three are due. Sample data makes no request.',
		seeIt: 'Filter the Network tab by "rentcast".'
	},
	provider('api.anthropic.com', 'Anthropic', 'anthropic'),
	provider('api.openai.com', 'OpenAI', 'openai'),
	provider('generativelanguage.googleapis.com', 'Google Gemini', 'googleapis'),
	provider('openrouter.ai', 'OpenRouter', 'openrouter'),
	{
		host: 'api.web3forms.com',
		who: 'Web3Forms',
		sent: 'The fields of a form you submit, such as the waitlist, feedback and lead forms.',
		when: "You press the form's send button.",
		seeIt: 'Filter the Network tab by "web3forms".'
	},
	{
		host: 'tile.openstreetmap.org',
		who: 'OpenStreetMap',
		sent: 'Map tile requests, which include the area you are viewing and your IP address.',
		when: 'You open the live map.',
		seeIt: 'Filter the Network tab by "openstreetmap".'
	}
];

/** Same-origin request: not a CSP host, so it stays out of DESTINATIONS (which is compared with the CSP). */
export const HUD_FILE_ROW: Destination = {
	host: 'This site (data/hud-fmr/fmr.json, safmr.json, history.json)',
	who: 'HUD Fair Market Rent benchmark file',
	sent: 'Nothing about you. The browser fetches a data file from this site itself, and nothing is sent to HUD.',
	when: "fmr.json loads when you enter a ZIP code on a tool that shows the HUD benchmark line, or when you save a Market Snapshot with the HUD Fair Market Rent section ticked. safmr.json loads right after it in both cases, unless fmr.json shows that HUD publishes no ZIP-level figures for that ZIP's area. history.json loads only when you open past years.",
	seeIt:
		'Filter the Network tab by "fmr.json", "safmr.json" or "history.json". None of the requests carries a ZIP code, area or state.'
};

/**
 * Usage counter row, shown only on builds that configure an analytics host. The code posts in
 * Umami's /api/send format to that host; who operates the host is not known to the code, so the
 * label names the software and the row shows the host itself.
 */
export const ANALYTICS_ROW = (host: string): Destination => {
	const name = new URL(host).host;
	return {
		host: name,
		who: 'Umami usage counter',
		sent: 'This site’s host name and counter id, the page path without anything after a ? or #, which portal it belongs to, the domain of the site that linked you here, and a screen size group. Never your keys or anything you type.',
		when: 'Each page view. Nothing is sent if your browser sends Do Not Track or Global Privacy Control.',
		seeIt: `Filter the Network tab by "${name}".`
	};
};
