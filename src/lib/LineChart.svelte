<script>
	import { formatDateTime } from '$lib/dates.js';

	/** One measure over time. `points` are { t, value }, oldest first; `target` draws a band. */
	let { points, target = null, label, unit = '' } = $props();

	const HEIGHT = 150;
	const PAD = { top: 12, right: 14, bottom: 22, left: 40 };
	let width = $state(320);
	let hovered = $state(null);

	let scale = $derived.by(() => {
		const values = points.map((point) => point.value);
		if (target?.min != null) values.push(target.min);
		if (target?.max != null) values.push(target.max);
		let low = Math.min(...values);
		let high = Math.max(...values);
		const pad = (high - low || Math.abs(high) || 1) * 0.12;
		low = low >= 0 ? Math.max(0, low - pad) : low - pad;
		high += pad;

		const times = points.map((point) => new Date(point.t).getTime());
		const start = times[0];
		const span = times[times.length - 1] - start;
		const plotWidth = width - PAD.left - PAD.right;
		const plotHeight = HEIGHT - PAD.top - PAD.bottom;
		return {
			low,
			high,
			x: (index) => PAD.left + (span ? ((times[index] - start) / span) * plotWidth : plotWidth / 2),
			y: (value) => PAD.top + (1 - (value - low) / (high - low)) * plotHeight
		};
	});
	let path = $derived(
		points.map((point, i) => `${i ? 'L' : 'M'}${scale.x(i)},${scale.y(point.value)}`).join('')
	);
	let ticks = $derived([scale.low, (scale.low + scale.high) / 2, scale.high]);
	let band = $derived(
		target?.min != null || target?.max != null
			? { top: scale.y(target.max ?? scale.high), bottom: scale.y(target.min ?? scale.low) }
			: null
	);
	let current = $derived(hovered === null ? null : points[Math.min(hovered, points.length - 1)]);

	const shortDate = (value) =>
		new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
	const tick = (value) => Number(value.toFixed(scale.high - scale.low < 5 ? 2 : 0));

	function track(event) {
		const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
		let nearest = 0;
		for (let i = 1; i < points.length; i++) {
			if (Math.abs(scale.x(i) - x) < Math.abs(scale.x(nearest) - x)) nearest = i;
		}
		hovered = nearest;
	}

	function step(event) {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		event.preventDefault();
		const from = hovered ?? points.length - 1;
		hovered = Math.max(0, Math.min(points.length - 1, from + (event.key === 'ArrowLeft' ? -1 : 1)));
	}
</script>

<div class="relative" bind:clientWidth={width}>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<svg
		{width}
		height={HEIGHT}
		class="block touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
		role="img"
		aria-label={`${label} over time. Use the arrow keys to read values.`}
		tabindex="0"
		onpointermove={track}
		onpointerleave={() => (hovered = null)}
		onfocus={() => (hovered ??= points.length - 1)}
		onblur={() => (hovered = null)}
		onkeydown={step}
	>
		{#if band}
			<rect
				x={PAD.left}
				y={band.top}
				width={Math.max(0, width - PAD.left - PAD.right)}
				height={Math.max(0, band.bottom - band.top)}
				class="fill-emerald-50"
			/>
		{/if}
		{#each ticks as value (value)}
			<line x1={PAD.left} x2={width - PAD.right} y1={scale.y(value)} y2={scale.y(value)} class="stroke-stone-200" />
			<text x={PAD.left - 6} y={scale.y(value) + 4} text-anchor="end" class="fill-stone-500 text-[11px]">{tick(value)}</text>
		{/each}
		<text x={PAD.left} y={HEIGHT - 5} class="fill-stone-500 text-[11px]">{shortDate(points[0].t)}</text>
		{#if points.length > 1}
			<text x={width - PAD.right} y={HEIGHT - 5} text-anchor="end" class="fill-stone-500 text-[11px]">{shortDate(points[points.length - 1].t)}</text>
		{/if}
		{#if current}
			<line x1={scale.x(points.indexOf(current))} x2={scale.x(points.indexOf(current))} y1={PAD.top} y2={HEIGHT - PAD.bottom} class="stroke-stone-400" />
		{/if}
		<path d={path} fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" class="stroke-emerald-700" />
		<circle
			cx={scale.x(current ? points.indexOf(current) : points.length - 1)}
			cy={scale.y((current ?? points[points.length - 1]).value)}
			r="4.5"
			stroke-width="2"
			class="fill-emerald-700 stroke-white"
		/>
	</svg>
	{#if current}
		{@const x = scale.x(points.indexOf(current))}
		<div
			class="pointer-events-none absolute top-0 whitespace-nowrap rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs shadow-lg"
			style:left={x > width / 2 ? 'auto' : `${x + 10}px`}
			style:right={x > width / 2 ? `${width - x + 10}px` : 'auto'}
			role="status"
		>
			<strong class="block text-sm text-stone-900">{current.value}{unit ? ` ${unit}` : ''}</strong>
			<span class="text-stone-500">{formatDateTime(current.t)}</span>
		</div>
	{/if}
</div>
