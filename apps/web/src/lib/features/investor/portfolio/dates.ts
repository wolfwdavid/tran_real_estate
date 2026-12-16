// Local calendar dates for the owned portfolio. Local getters only (never Date.parse of a bare
// YYYY-MM-DD, which is UTC midnight). Copied in idea from the agent portal helper because the
// investor portal may not import from the agent portal (ESLint portal boundary).

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad2 = (n: number): string => String(n).padStart(2, '0');

/** Today's local calendar date as 'YYYY-MM-DD'. */
export function localToday(now: Date = new Date()): string {
	return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

/** '12 Dec 2026' (no leading zero on the day). Input that is not YYYY-MM-DD comes back unchanged. */
export function formatDayMonthYear(ymd: string): string {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
	const month = m ? MONTHS[Number(m[2]) - 1] : undefined;
	if (!m || !month) return ymd;
	return `${Number(m[3])} ${month} ${m[1]}`;
}
