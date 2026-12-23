<script>
	import { usesMetric } from '$lib/species.js';

	let { tank = {}, tempUnit } = $props();
	let metric = $derived(usesMetric(tempUnit));
	let shown = $derived((cm) => (cm ? Number((metric ? cm : cm / 2.54).toFixed(1)) : ''));
</script>

<fieldset class="sm:col-span-2">
	<legend class="mb-1.5 text-sm font-bold text-stone-700">Size in {metric ? 'cm' : 'inches'} <span class="font-normal text-stone-400">· optional</span></legend>
	<div class="grid grid-cols-3 gap-2">
		{#each ['length', 'width', 'height'] as side (side)}
			<div>
				<label for={side} class="mb-1 block text-xs font-semibold capitalize text-stone-500">{side}</label>
				<input id={side} name={side} type="number" inputmode="decimal" min="0.1" step="any" class="field" value={shown(tank[side])} />
			</div>
		{/each}
	</div>
</fieldset>
<div class="sm:col-span-2">
	<label for="size" class="mb-1.5 block text-sm font-bold text-stone-700">Or just the volume</label>
	<input id="size" name="size" class="field" value={tank.size ?? ''} placeholder={metric ? 'e.g. 75 L' : 'e.g. 20 gallons'} maxlength="100" />
	<p class="mt-1 text-xs text-stone-500">Used only if you leave the measurements empty.</p>
</div>
