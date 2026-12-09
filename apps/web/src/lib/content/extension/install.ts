// Copy for /extension/ (the install page). Lives under lib/content so the banned-terms gate scans
// it, and so scripts/extension-install-page.test.ts can hold it to docs/EXTENSION-INSTALL.md.
// No SHA-256 value is ever printed here: the visitor compares against SHA256SUMS.txt (D-10).

export const RELEASES_URL = 'https://github.com/wolfwdavid/tran_real_estate/releases';
export const NOT_AFFILIATED = 'Not affiliated with or endorsed by Zillow Group.';
export const SUMS_NAME = 'SHA256SUMS.txt';
export const zipName = (version: string): string =>
	`sponsored-listing-filter-${version}-chrome.zip`;

export function checksumCommands(version: string): readonly { label: string; command: string }[] {
	return [
		{
			label: 'Windows (PowerShell)',
			command: `Get-FileHash -Algorithm SHA256 ${zipName(version)}`
		},
		{ label: 'macOS', command: `shasum -a 256 ${zipName(version)}` },
		{ label: 'Linux (run in the download folder)', command: `sha256sum -c ${SUMS_NAME}` }
	];
}

export const PAGE = {
	h1: 'Install the Sponsored Listing Filter extension',
	docTitle: 'Install the Sponsored Listing Filter extension: Tran Real Estate Tools',
	description:
		'Install the Sponsored Listing Filter extension in Chrome or Edge from a release zip, with checksum steps and the permissions it asks for.',
	lead: 'Sponsored Listing Filter dims sponsored and promoted listing cards in Zillow search results so the other listings stand out. You can show any dimmed card with one click. It installs from a release zip; there is no store listing.',
	jumpChrome: 'Install in Chrome',
	jumpEdge: 'Install in Edge',
	cta: 'Open the releases page',
	downloadHeading: 'Download the release',
	checkHeading: 'Check the download',
	checkBody: 'The hash your computer calculates must match the line for the zip in',
	checkMismatch:
		'If the values do not match, delete the zip and download it again. Do not install it.',
	managed:
		'Managed or work devices may not allow developer-mode extensions. If Developer mode is greyed out, ask your administrator.',
	updatingHeading: 'Updating',
	updatingLead: 'Installs from a zip never update on their own.',
	needsHeading: 'What it does and what it needs',
	permissionsHeading: 'Permissions',
	network:
		'It makes no network requests. It never reads prices, addresses or other listing details, and it never takes a card off the page.'
} as const;

export const UPDATING_STEPS: readonly string[] = [
	'Download and check the new zip and SHA256SUMS.txt, as above.',
	'Replace the contents of your permanent folder with the new unzipped files.',
	'On the extensions page, select Reload on the Sponsored Listing Filter card.',
	'Refresh your open Zillow tabs.'
];

export const BEHAVIOUR: readonly string[] = [
	'Dims cards that Zillow pages label Sponsored, Promoted or Featured, on zillow.com pages you open.',
	'Adds a "Sponsored — show" button to each dimmed card, so you can show that card at full strength.',
	'Shows how many cards it dimmed, in the toolbar badge and in the popup.',
	'Has one setting: the "Dim sponsored listings" switch in the popup.'
];

export const PERMISSIONS: readonly { name: string; text: string }[] = [
	{ name: 'storage', text: "keeps one setting, on or off, in your browser's extension storage." },
	{
		name: '*://*.zillow.com/*',
		text: 'lets the extension run on zillow.com pages you open, and nowhere else.'
	}
];

type Step = { text: string; code?: string; after?: string; shot?: 0 | 1 | 2 };

const CHROME_STEPS: readonly Step[] = [
	{
		text: 'Unzip the download into a permanent folder, for example Documents/sponsored-listing-filter. Chrome loads the extension from this folder every time it starts. Deleting the folder uninstalls it.'
	},
	{ text: 'Go to', code: 'chrome://extensions', after: 'in the address bar.' },
	{ text: 'Turn on Developer mode, at the top right.', shot: 0 },
	{
		text: 'Select Load unpacked and choose the unzipped folder, the one that contains manifest.json.',
		shot: 1
	},
	{
		text: 'Check that Sponsored Listing Filter appears on the page, then pin it from the puzzle-piece menu so its count stays visible.',
		shot: 2
	},
	{
		text: 'Reload any Zillow tabs that were already open. Until you do, the popup says "Reload the Zillow page to start it".'
	}
];

const EDGE_STEPS: readonly Step[] = CHROME_STEPS.map((s, i) => {
	if (i === 0) return { ...s, text: s.text.replace('Chrome loads', 'Edge loads') };
	if (i === 1) {
		return {
			text: 'Go to',
			code: 'edge://extensions',
			after:
				'in the address bar, or open Settings and more, then Extensions, then Manage extensions.'
		};
	}
	if (i === 2) return { ...s, text: 'Turn on Developer mode, on the left side.' };
	return s;
});

export type Shot = { file: string; alt: string; width: number; height: number; caption: string };

// Pixel sizes are read from each PNG header (extension-install-page.test.ts re-checks them).
export const SHOTS = {
	chrome: [
		{
			file: 'chrome-1-developer-mode.png',
			alt: "Chrome's extensions page with the Developer mode switch turned on at the top right.",
			width: 1280,
			height: 114,
			caption: 'The Developer mode switch is at the top right of the extensions page.'
		},
		{
			file: 'chrome-2-load-unpacked.png',
			alt: 'The Load unpacked, Pack extension and Update buttons on the extensions page.',
			width: 1280,
			height: 56,
			caption: 'Load unpacked is the first of three buttons that appear once Developer mode is on.'
		},
		{
			file: 'chrome-3-loaded.png',
			alt: 'The Sponsored Listing Filter card on the extensions page, with its switch turned on.',
			width: 401,
			height: 209,
			caption: 'The loaded extension shows as a card with an on and off switch.'
		}
	],
	edge: [
		{
			file: 'edge-1-developer-mode.png',
			alt: "Edge's extensions page in a dark theme with the Developer mode switch turned on.",
			width: 235,
			height: 32,
			caption: 'The Developer mode switch, on the left side in Edge, shown here in a dark theme.'
		},
		{
			file: 'edge-2-load-unpacked.png',
			alt: 'The Load unpacked, Pack extension and Update buttons on the extensions page.',
			width: 370,
			height: 30,
			caption: 'Load unpacked is the first of three buttons that appear once Developer mode is on.'
		},
		{
			file: 'edge-3-loaded.png',
			alt: 'The Sponsored Listing Filter card on the extensions page, with its switch turned on.',
			width: 812,
			height: 168,
			caption: 'The loaded extension shows as a card with an on and off switch.'
		}
	]
} as const satisfies Record<'chrome' | 'edge', readonly Shot[]>;

export const STEPS = { chrome: CHROME_STEPS, edge: EDGE_STEPS } as const;
