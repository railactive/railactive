<script lang="ts">
  import type {
    UptakeColorBy,
    UptakeDemoState,
    UptakeLayer,
    UptakeManifest,
    UptakeMode,
    UptakeOrderBy,
    UptakePurpose
  } from '../types/uptakeDemo';

  interface Props {
    state: UptakeDemoState;
    manifest: UptakeManifest | null;
    loading?: boolean;
    error?: string | null;
    onZoomToStudyArea?: () => void;
  }

  let {
    state = $bindable(),
    manifest,
    loading = false,
    error = null,
    onZoomToStudyArea
  }: Props = $props();

  const LAYER_OPTIONS: Array<{ id: UptakeLayer; label: string }> = [
    { id: 'zones', label: 'Zones (LSOA)' },
    { id: 'centroids', label: 'Centroids' },
    { id: 'od', label: 'OD lines' },
    { id: 'routes', label: 'Routes' },
    { id: 'rnet', label: 'Route network' }
  ];

  const COLOR_BY_OPTIONS: Array<{ id: UptakeColorBy; label: string }> = [
    { id: 'base', label: 'Baseline' },
    { id: 'scen', label: 'With greenway' },
    { id: 'uptake', label: 'Uptake' },
    { id: 'share', label: 'Mode share' }
  ];

  const ORDER_BY_OPTIONS: Array<{ id: UptakeOrderBy; label: string }> = [
    { id: 'active_pkm', label: 'Active km' },
    { id: 'uptake', label: 'Uptake' },
    { id: 'scen', label: 'With greenway' },
    { id: 'base', label: 'Baseline' },
    { id: 'total_trips', label: 'Total trips' },
    { id: 'share', label: 'Mode share' },
    { id: 'distance', label: 'Distance' }
  ];

  let activePurpose = $derived(
    manifest?.purposes.find(p => p.key === state.purpose) ?? manifest?.purposes[0] ?? null
  );

  let activeKpis = $derived.by(() => {
    if (!activePurpose) return null;
    const usesIntra = state.includeIntrazonal && (state.layer === 'zones' || state.layer === 'centroids' || state.layer === 'od');
    const bucket = usesIntra ? activePurpose.all_kpis : activePurpose.inter_kpis;
    return bucket?.[state.mode] ?? null;
  });

  let supportsIntrazonal = $derived(
    state.layer === 'zones' || state.layer === 'centroids' || state.layer === 'od'
  );

  let supportsMaxOd = $derived(
    state.layer === 'od' || state.layer === 'routes'
  );

  let maxAvailableOd = $derived(activePurpose?.n_inter_top ?? 100);

  let rampGradient = $derived.by(() => {
    if (state.colorBy === 'uptake') {
      return 'linear-gradient(90deg, #f59e0b 0%, #cbd5e1 20%, #34d399 55%, #059669 80%, #065f46 100%)';
    }
    if (state.colorBy === 'share') {
      return 'linear-gradient(90deg, #f3e8ff 0%, #c084fc 45%, #7e22ce 80%, #4c1d95 100%)';
    }
    return 'linear-gradient(90deg, #dbeafe 0%, #60a5fa 40%, #2563eb 75%, #1e3a8a 100%)';
  });

  function formatSigned(v: number): string {
    const rounded = Math.round(v * 10) / 10;
    return rounded > 0 ? `+${rounded.toFixed(1)}` : rounded.toFixed(1);
  }

  function setMode(mode: UptakeMode) {
    state = { ...state, mode };
  }

  function setPurpose(purpose: UptakePurpose) {
    state = { ...state, purpose };
  }
</script>

<div class="uptake-panel">
  <div class="toggle-row">
    <label class="switch-label">
      <input
        type="checkbox"
        bind:checked={state.enabled}
      />
      <span>Show {manifest?.study_area.name ? manifest.study_area.name.replace(/\s*\(.*/, '') : 'Buckingham–Banbury'} demo</span>
    </label>
    {#if state.enabled && onZoomToStudyArea}
      <button type="button" class="zoom-btn" onclick={onZoomToStudyArea} title="Zoom map to {manifest?.study_area.name ?? 'Buckingham–Banbury 10 km buffer'}">
        Zoom
      </button>
    {/if}
  </div>

  {#if error}
    <div class="status-msg error">{error}</div>
  {:else if loading && state.enabled && !manifest}
    <div class="status-msg">Loading uptake demo layers...</div>
  {/if}

  {#if state.enabled}
    <div class="control-group">
      <span class="field-label">Mode</span>
      <div class="mode-pills" role="group" aria-label="Travel mode">
        <button
          type="button"
          class="pill-btn"
          class:active={state.mode === 'cycling'}
          onclick={() => setMode('cycling')}
        >
          Cycling
        </button>
        <button
          type="button"
          class="pill-btn"
          class:active={state.mode === 'walking'}
          onclick={() => setMode('walking')}
        >
          Walking
        </button>
      </div>
    </div>

    <div class="control-group">
      <label class="field-label" for="uptake-purpose-select">Purpose</label>
      <select
        id="uptake-purpose-select"
        value={state.purpose}
        onchange={(e) => setPurpose((e.currentTarget as HTMLSelectElement).value as UptakePurpose)}
      >
        {#if manifest?.purposes?.length}
          {#each manifest.purposes as p}
            {@const trips = Math.round(p.all_kpis?.[state.mode]?.total_trips ?? p.all_kpis?.cycling?.total_trips ?? 0)}
            <option value={p.key}>{p.label} ({trips.toLocaleString()})</option>
          {/each}
        {:else}
          <option value="all">All purposes</option>
        {/if}
      </select>
    </div>

    <div class="control-group">
      <label class="field-label" for="uptake-layer-select">Layer</label>
      <select id="uptake-layer-select" bind:value={state.layer}>
        {#each LAYER_OPTIONS as opt}
          <option value={opt.id}>{opt.label}</option>
        {/each}
      </select>
    </div>

    <div class="control-group">
      <label class="field-label" for="uptake-color-select">Scenario</label>
      <select id="uptake-color-select" bind:value={state.colorBy}>
        {#each COLOR_BY_OPTIONS as opt}
          <option value={opt.id}>{opt.label}</option>
        {/each}
      </select>
    </div>

    {#if supportsMaxOd}
      <div class="control-group">
        <label class="field-label" for="uptake-order-select">Order by</label>
        <select id="uptake-order-select" bind:value={state.orderBy}>
          {#each ORDER_BY_OPTIONS as opt}
            <option value={opt.id}>{opt.label}</option>
          {/each}
        </select>
      </div>

      <div class="control-group">
        <div class="slider-header">
          <label class="field-label" for="uptake-max-od">Top OD pairs</label>
          <span class="slider-val">{Math.min(state.maxOdPairs, maxAvailableOd)} / {maxAvailableOd}</span>
        </div>
        <input
          id="uptake-max-od"
          type="range"
          min="10"
          max={maxAvailableOd}
          step="10"
          bind:value={state.maxOdPairs}
        />
      </div>
    {/if}

    <label class="intra-toggle" class:disabled={!supportsIntrazonal}>
      <input
        type="checkbox"
        bind:checked={state.includeIntrazonal}
        disabled={!supportsIntrazonal}
      />
      <span>
        Include intrazonal trips
        {#if !supportsIntrazonal}
          <em class="hint">(zones / centroids / OD only)</em>
        {/if}
      </span>
    </label>

    <div class="ramp-block">
      <div class="ramp-bar" style:background={rampGradient}></div>
      <div class="ramp-labels">
        <span>{state.colorBy === 'uptake' ? 'Lower / 0' : 'Low'}</span>
        <span>{state.colorBy === 'share' ? 'Higher %' : 'Higher trips'}</span>
      </div>
    </div>

    {#if activeKpis && activePurpose}
      <div class="kpi-mini-grid">
        <div class="kpi-cell">
          <span class="kpi-label">Baseline</span>
          <span class="kpi-val">{activeKpis.base.toFixed(1)}</span>
        </div>
        <div class="kpi-cell">
          <span class="kpi-label">With-greenway</span>
          <span class="kpi-val">{activeKpis.scen.toFixed(1)}</span>
        </div>
        <div class="kpi-cell">
          <span class="kpi-label">Uptake</span>
          <span class="kpi-val" class:positive={activeKpis.uptake > 0}>{formatSigned(activeKpis.uptake)}</span>
        </div>
        <div class="kpi-cell">
          <span class="kpi-label">Mode share</span>
          <span class="kpi-val">{activeKpis.share_base_pct.toFixed(1)}% &rarr; {activeKpis.share_scen_pct.toFixed(1)}%</span>
        </div>
      </div>
      <div class="meta-footnote">
        {supportsMaxOd ? `Map: top ${activePurpose.n_inter_top} of ` : 'All '}{activePurpose.n_inter_total.toLocaleString()} interzonal{state.includeIntrazonal && supportsIntrazonal ? ` + ${activePurpose.n_intra} intrazonal` : ''} &middot; {manifest?.study_area.name ?? 'Buckingham–Banbury (10 km buffer)'} ({manifest?.study_area.n_zones ?? 86} LSOAs).
      </div>
    {/if}
  {/if}
</div>

<style>
  .uptake-panel {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 8px 10px 10px;
    margin-bottom: 10px;
    background: var(--bg-secondary);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    font-size: 12px;
  }

  .toggle-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .switch-label {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    color: var(--text-primary);
    cursor: pointer;
  }

  .zoom-btn {
    background: var(--bg-surface);
    border: 1px solid var(--border-color);
    color: var(--accent-civic);
    border-radius: var(--radius-sm);
    padding: 2px 8px;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
  }

  .zoom-btn:hover {
    background: #eff6ff;
    border-color: #93c5fd;
  }

  .control-group {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .field-label {
    font-size: 10.5px;
    font-weight: 600;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  select {
    width: 100%;
    padding: 5px 8px;
    font-size: 12px;
    font-family: inherit;
    color: var(--text-primary);
    background: var(--bg-surface);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
  }

  .mode-pills {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
  }

  .pill-btn {
    padding: 5px 8px;
    font-size: 11.5px;
    font-weight: 600;
    font-family: inherit;
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    background: var(--bg-surface);
    color: var(--text-secondary);
    cursor: pointer;
  }

  .pill-btn.active {
    background: var(--accent-civic);
    border-color: var(--accent-civic);
    color: #ffffff;
  }

  .intra-toggle {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: var(--text-primary);
    cursor: pointer;
  }

  .intra-toggle.disabled {
    opacity: 0.6;
    cursor: default;
  }

  .hint {
    color: var(--text-muted);
    font-size: 10.5px;
  }

  .ramp-block {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-top: 2px;
  }

  .ramp-bar {
    height: 7px;
    border-radius: 999px;
    border: 1px solid rgba(15, 23, 42, 0.12);
  }

  .ramp-labels {
    display: flex;
    justify-content: space-between;
    font-size: 10px;
    color: var(--text-muted);
  }

  .kpi-mini-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 5px;
  }

  .kpi-cell {
    background: var(--bg-surface);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    padding: 4px 6px;
    display: flex;
    flex-direction: column;
  }

  .kpi-label {
    font-size: 10px;
    color: var(--text-muted);
  }

  .kpi-val {
    font-size: 11.5px;
    font-weight: 700;
    color: var(--text-primary);
    font-family: 'JetBrains Mono', monospace;
  }

  .kpi-val.positive {
    color: #059669;
  }

  .meta-footnote {
    font-size: 10.5px;
    color: var(--text-muted);
    line-height: 1.35;
  }

  .slider-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .slider-val {
    font-size: 11px;
    font-weight: 700;
    color: var(--accent-civic);
    font-family: 'JetBrains Mono', monospace;
  }

  input[type='range'] {
    width: 100%;
    accent-color: var(--accent-civic);
    cursor: pointer;
  }

  .status-msg {
    font-size: 11px;
    color: var(--text-muted);
  }

  .status-msg.error {
    color: #b91c1c;
  }
</style>
