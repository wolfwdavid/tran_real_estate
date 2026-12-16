<script lang="ts">
	// /investor/portfolio/ (INV-10..13). Prerendered shell: PortfolioPage reads Dexie in the browser.
	// No load function and no dynamic segment; ?from=<dealId> is read in onMount. 0 calls.
	import PortalSubNav from '#lib/features/shared/nav/PortalSubNav.svelte';
	import { INVESTOR_NAV } from '#lib/features/investor/nav.ts';
	import PortfolioPage from '#lib/features/investor/portfolio/PortfolioPage.svelte';
</script>

<svelte:head>
	<title>Portfolio: Tran Real Estate Tools</title>
	<meta
		name="description"
		content="The properties you own, with rent, expenses, cash flow and lease ends worked out from the numbers you enter. Stored only in this browser."
	/>
</svelte:head>

<div class="mx-auto max-w-page px-6 pt-6 pb-12 md:px-8 md:pb-16">
	<PortalSubNav label="Investor" items={INVESTOR_NAV} />
	<PortfolioPage />
</div>
