import maplibregl from 'maplibre-gl';
import type {
  UptakeColorBy,
  UptakeDemoState,
  UptakeLayer,
  UptakeManifest,
  UptakeMode
} from '../types/uptakeDemo';

const DATA_BASE = './data/uptake_demo';

const SRC_STUDY = 'uptake-demo-study-area';
const SRC_DATA = 'uptake-demo-active';

const LYR_STUDY_BUF = 'uptake-demo-buffer-line';
const LYR_STUDY_AXIS = 'uptake-demo-axis-line';
const LYR_ZONES_FILL = 'uptake-demo-zones-fill';
const LYR_ZONES_LINE = 'uptake-demo-zones-line';
const LYR_CENTROIDS = 'uptake-demo-centroids';
const LYR_OD_LINES = 'uptake-demo-od-lines';
const LYR_OD_INTRA = 'uptake-demo-od-intra';
const LYR_ROUTES = 'uptake-demo-routes';
const LYR_RNET = 'uptake-demo-rnet';

export const UPTAKE_INTERACTIVE_LAYERS = [
  LYR_ZONES_FILL,
  LYR_CENTROIDS,
  LYR_OD_LINES,
  LYR_OD_INTRA,
  LYR_ROUTES,
  LYR_RNET
];

const ALL_UPTAKE_LAYERS = [
  LYR_STUDY_BUF,
  LYR_STUDY_AXIS,
  ...UPTAKE_INTERACTIVE_LAYERS,
  LYR_ZONES_LINE
];

export class UptakeDemoController {
  private map: maplibregl.Map;
  private cache = new Map<string, GeoJSON.FeatureCollection>();
  private studyAreaData: GeoJSON.FeatureCollection | null = null;
  private popup: maplibregl.Popup | null = null;
  private boundClick = false;
  private lastState: UptakeDemoState | null = null;
  private lastManifest: UptakeManifest | null = null;
  private hasAutoZoomed = false;

  constructor(map: maplibregl.Map) {
    this.map = map;
  }

  destroy() {
    this.popup?.remove();
    this.popup = null;
  }

  zoomToStudyArea(manifest: UptakeManifest | null, sidebarOpen: boolean) {
    if (!manifest?.study_area?.bbox) return;
    const [minLon, minLat, maxLon, maxLat] = manifest.study_area.bbox;
    this.map.fitBounds(
      [
        [minLon, minLat],
        [maxLon, maxLat]
      ],
      {
        padding: { left: sidebarOpen ? 370 : 60, right: 60, top: 60, bottom: 60 },
        duration: 850
      }
    );
  }

  async sync(state: UptakeDemoState, manifest: UptakeManifest | null, sidebarOpen: boolean) {
    this.lastState = { ...state };
    this.lastManifest = manifest;

    if (!this.map.isStyleLoaded()) return;

    if (!state.enabled) {
      this.hideAll();
      this.popup?.remove();
      this.cache.clear();
      this.studyAreaData = null;
      this.hasAutoZoomed = false;
      return;
    }

    if (!manifest) return;

    const purposeMeta = manifest.purposes.find(p => p.key === state.purpose) ?? manifest.purposes[0];
    if (!purposeMeta) return;

    const filename = purposeMeta.files[state.layer];
    const [studyArea, layerData] = await Promise.all([
      this.fetchStudyArea(),
      this.fetchLayerGeoJson(filename)
    ]);

    // Guard against stale async resolution if user toggled off or changed selection mid-flight
    if (!this.lastState?.enabled) {
      this.hideAll();
      return;
    }

    const preparedData = this.prepareOrderedData(state, layerData);
    this.ensureSourcesAndLayers(studyArea, preparedData);
    this.applyStyling(state, preparedData);
    this.bindInteractions();

    if (!this.hasAutoZoomed) {
      this.hasAutoZoomed = true;
      this.zoomToStudyArea(manifest, sidebarOpen);
    }
  }

  reapplyAfterStyleLoad(sidebarOpen: boolean) {
    this.boundClick = false;
    if (this.lastState?.enabled && this.lastManifest) {
      void this.sync(this.lastState, this.lastManifest, sidebarOpen);
    }
  }

  private async fetchStudyArea(): Promise<GeoJSON.FeatureCollection> {
    if (this.studyAreaData) return this.studyAreaData;
    const resp = await fetch(`${DATA_BASE}/study_area.geojson?t=${Date.now()}`, { cache: 'no-store' });
    if (!resp.ok) throw new Error(`Failed to load study_area.geojson (${resp.status})`);
    this.studyAreaData = await resp.json();
    return this.studyAreaData!;
  }

  private async fetchLayerGeoJson(filename: string): Promise<GeoJSON.FeatureCollection> {
    const cached = this.cache.get(filename);
    if (cached) return cached;
    const resp = await fetch(`${DATA_BASE}/${filename}?t=${Date.now()}`, { cache: 'no-store' });
    if (!resp.ok) throw new Error(`Failed to load ${filename} (${resp.status})`);
    const json: GeoJSON.FeatureCollection = await resp.json();
    // Annotate 1-based initial active-km rank for OD lines and stacked routes (preserving pipeline order)
    if (filename.endsWith('_od.geojson')) {
      let rank = 0;
      for (const f of json.features) {
        if (!f.properties) f.properties = {};
        if (!f.properties.is_intrazonal) {
          rank += 1;
          f.properties._init_rank = rank;
          f.properties.od_rank = rank;
        }
      }
    } else if (filename.endsWith('_routes.geojson')) {
      const counters = new Map<string, number>();
      for (const f of json.features) {
        if (!f.properties) f.properties = {};
        const key = `${f.properties.mode ?? ''}|${f.properties.scenario ?? ''}`;
        const next = (counters.get(key) ?? 0) + 1;
        counters.set(key, next);
        f.properties._init_rank = next;
        f.properties.od_rank = next;
      }
    }
    this.cache.set(filename, json);
    return json;
  }

  private orderMetricValue(p: Record<string, any>, state: UptakeDemoState): number {
    const orderBy = state.orderBy ?? 'active_pkm';
    const m = state.mode;
    if (state.layer === 'od') {
      if (orderBy === 'active_pkm') return Number(p.active_pkm ?? 0);
      if (orderBy === 'uptake') return Number(p[`${m}_uptake`] ?? 0);
      if (orderBy === 'scen') return Number(p[`${m}_scen`] ?? 0);
      if (orderBy === 'base') return Number(p[`${m}_base`] ?? 0);
      if (orderBy === 'total_trips') return Number(p.total_trips ?? 0);
      if (orderBy === 'share') return Number(p[`${m}_share_scen`] ?? 0);
      if (orderBy === 'distance') return Number(p.distance_km ?? 0);
    } else if (state.layer === 'routes') {
      if (orderBy === 'active_pkm') return -Number(p._init_rank ?? 9999);
      if (orderBy === 'uptake') return Number(p.uptake ?? 0);
      if (orderBy === 'scen') return Number(p.scen ?? 0);
      if (orderBy === 'base') return Number(p.base ?? 0);
      if (orderBy === 'total_trips') return Number(p.total_trips ?? 0);
      if (orderBy === 'share') return Number(p.share ?? 0);
      if (orderBy === 'distance') return Number(p.length_km ?? 0);
    }
    return 0;
  }

  private prepareOrderedData(
    state: UptakeDemoState,
    raw: GeoJSON.FeatureCollection
  ): GeoJSON.FeatureCollection {
    if (state.layer !== 'od' && state.layer !== 'routes') return raw;

    if (state.layer === 'od') {
      const inter: Array<{ f: GeoJSON.Feature; v: number }> = [];
      const intra: GeoJSON.Feature[] = [];
      for (const f of raw.features) {
        const p = (f.properties || {}) as Record<string, any>;
        if (p.is_intrazonal) {
          intra.push(f);
        } else {
          inter.push({ f, v: this.orderMetricValue(p, state) });
        }
      }
      // Rank 1 = largest value; draw ascending so highest-ranked lines sit on top
      inter.sort((a, b) => b.v - a.v);
      const rankedInter: GeoJSON.Feature[] = inter.map((item, idx) => ({
        ...item.f,
        properties: { ...(item.f.properties || {}), od_rank: idx + 1 }
      }));
      rankedInter.reverse();
      return { type: 'FeatureCollection', features: [...rankedInter, ...intra] };
    }

    // Stacked routes: rank independently within each mode|scenario slice, draw top-ranked on top
    const groups = new Map<string, Array<{ f: GeoJSON.Feature; v: number }>>();
    for (const f of raw.features) {
      const p = (f.properties || {}) as Record<string, any>;
      const key = `${p.mode ?? ''}|${p.scenario ?? ''}`;
      let arr = groups.get(key);
      if (!arr) {
        arr = [];
        groups.set(key, arr);
      }
      arr.push({ f, v: this.orderMetricValue(p, state) });
    }
    const out: GeoJSON.Feature[] = [];
    for (const arr of groups.values()) {
      arr.sort((a, b) => b.v - a.v);
      const ranked = arr.map((item, idx) => ({
        ...item.f,
        properties: { ...(item.f.properties || {}), od_rank: idx + 1 }
      }));
      ranked.reverse();
      out.push(...ranked);
    }
    return { type: 'FeatureCollection', features: out };
  }

  private hideAll() {
    for (const id of ALL_UPTAKE_LAYERS) {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', 'none');
      }
    }
  }

  private ensureSourcesAndLayers(
    studyArea: GeoJSON.FeatureCollection,
    layerData: GeoJSON.FeatureCollection
  ) {
    const studySrc = this.map.getSource(SRC_STUDY) as maplibregl.GeoJSONSource | undefined;
    if (studySrc) {
      studySrc.setData(studyArea);
    } else {
      this.map.addSource(SRC_STUDY, { type: 'geojson', data: studyArea });
    }

    const dataSrc = this.map.getSource(SRC_DATA) as maplibregl.GeoJSONSource | undefined;
    if (dataSrc) {
      dataSrc.setData(layerData);
    } else {
      this.map.addSource(SRC_DATA, { type: 'geojson', data: layerData });
    }

    // Study area 5 km buffer outline + straight-line axis
    if (!this.map.getLayer(LYR_STUDY_BUF)) {
      this.map.addLayer({
        id: LYR_STUDY_BUF,
        type: 'line',
        source: SRC_STUDY,
        filter: ['==', ['get', 'feature_type'], 'buffer'],
        paint: {
          'line-color': '#0f172a',
          'line-width': 2,
          'line-dasharray': [4, 3],
          'line-opacity': 0.75
        }
      });
    }
    if (!this.map.getLayer(LYR_STUDY_AXIS)) {
      this.map.addLayer({
        id: LYR_STUDY_AXIS,
        type: 'line',
        source: SRC_STUDY,
        filter: ['==', ['get', 'feature_type'], 'axis'],
        paint: {
          'line-color': '#475569',
          'line-width': 1.5,
          'line-dasharray': [2, 3],
          'line-opacity': 0.7
        }
      });
    }

    // 1. Zones
    if (!this.map.getLayer(LYR_ZONES_FILL)) {
      this.map.addLayer({
        id: LYR_ZONES_FILL,
        type: 'fill',
        source: SRC_DATA,
        layout: { visibility: 'none' },
        paint: { 'fill-color': '#93c5fd', 'fill-opacity': 0.58 }
      });
    }
    if (!this.map.getLayer(LYR_ZONES_LINE)) {
      this.map.addLayer({
        id: LYR_ZONES_LINE,
        type: 'line',
        source: SRC_DATA,
        layout: { visibility: 'none' },
        paint: { 'line-color': '#1e293b', 'line-width': 1, 'line-opacity': 0.6 }
      });
    }

    // 2. Population-weighted centroids
    if (!this.map.getLayer(LYR_CENTROIDS)) {
      this.map.addLayer({
        id: LYR_CENTROIDS,
        type: 'circle',
        source: SRC_DATA,
        layout: { visibility: 'none' },
        paint: {
          'circle-color': '#2563eb',
          'circle-radius': 8,
          'circle-opacity': 0.88,
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 1.5
        }
      });
    }

    // 3. OD straight lines + intrazonal points
    if (!this.map.getLayer(LYR_OD_LINES)) {
      this.map.addLayer({
        id: LYR_OD_LINES,
        type: 'line',
        source: SRC_DATA,
        filter: ['==', ['geometry-type'], 'LineString'],
        layout: { visibility: 'none', 'line-cap': 'round' },
        paint: {
          'line-color': '#2563eb',
          'line-width': 3,
          'line-opacity': 0.85
        }
      });
    }
    if (!this.map.getLayer(LYR_OD_INTRA)) {
      this.map.addLayer({
        id: LYR_OD_INTRA,
        type: 'circle',
        source: SRC_DATA,
        filter: ['==', ['geometry-type'], 'Point'],
        layout: { visibility: 'none' },
        paint: {
          'circle-color': '#2563eb',
          'circle-radius': 7,
          'circle-opacity': 0.82,
          'circle-stroke-color': '#0f172a',
          'circle-stroke-width': 1.5
        }
      });
    }

    // 4. Stacked individual routes
    if (!this.map.getLayer(LYR_ROUTES)) {
      this.map.addLayer({
        id: LYR_ROUTES,
        type: 'line',
        source: SRC_DATA,
        layout: { visibility: 'none', 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#2563eb',
          'line-width': 3,
          'line-opacity': 0.72
        }
      });
    }

    // 5. Aggregated route network
    if (!this.map.getLayer(LYR_RNET)) {
      this.map.addLayer({
        id: LYR_RNET,
        type: 'line',
        source: SRC_DATA,
        layout: { visibility: 'none', 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#2563eb',
          'line-width': 3,
          'line-opacity': 0.92
        }
      });
    }
  }

  private metricPropName(state: UptakeDemoState): string {
    const { layer, mode, colorBy, includeIntrazonal } = state;
    if (layer === 'zones' || layer === 'centroids') {
      const suffix = includeIntrazonal ? 'all' : 'inter';
      return `${mode}_${colorBy}_${suffix}`;
    }
    if (layer === 'od') {
      if (colorBy === 'share') return `${mode}_share_scen`;
      return `${mode}_${colorBy}`;
    }
    // routes & rnet already split by `mode` property
    return colorBy;
  }

  private maxMetricValue(
    data: GeoJSON.FeatureCollection,
    prop: string,
    state: UptakeDemoState
  ): number {
    // Share scale across Baseline (`base`) and With-greenway (`scen`) so switching Scenario
    // visibly shows flow growth instead of re-normalising each scenario to its own max.
    const propsToCheck: string[] = [prop];
    if (state.colorBy === 'base') {
      propsToCheck.push(this.metricPropName({ ...state, colorBy: 'scen' }));
    } else if (state.colorBy === 'scen') {
      propsToCheck.push(this.metricPropName({ ...state, colorBy: 'base' }));
    }

    let maxVal = 0;
    for (const f of data.features) {
      const p = f.properties as Record<string, any> | null;
      if (!p) continue;
      if ((state.layer === 'routes' || state.layer === 'rnet') && p.mode !== state.mode) continue;
      if (state.layer === 'od' && !state.includeIntrazonal && p.is_intrazonal) continue;
      for (const k of propsToCheck) {
        const v = Math.abs(Number(p[k] ?? 0));
        if (Number.isFinite(v) && v > maxVal) maxVal = v;
      }
    }
    return Math.max(maxVal, 1);
  }

  private colorExpr(prop: string, colorBy: UptakeColorBy, maxVal: number): any {
    const valExpr: any = ['coalesce', ['to-number', ['get', prop]], 0];
    if (colorBy === 'uptake') {
      const m = Math.max(maxVal, 1);
      return [
        'interpolate',
        ['linear'],
        valExpr,
        -m * 0.25, '#f59e0b',
        0, '#cbd5e1',
        m * 0.15, '#6ee7b7',
        m * 0.5, '#10b981',
        m, '#065f46'
      ];
    }
    if (colorBy === 'share') {
      const m = Math.max(maxVal, 10);
      return [
        'interpolate',
        ['linear'],
        valExpr,
        0, '#f3e8ff',
        m * 0.35, '#c084fc',
        m * 0.7, '#7e22ce',
        m, '#4c1d95'
      ];
    }
    const m = Math.max(maxVal, 1);
    return [
      'interpolate',
      ['linear'],
      valExpr,
      0, '#dbeafe',
      m * 0.25, '#60a5fa',
      m * 0.65, '#2563eb',
      m, '#1e3a8a'
    ];
  }

  private applyStyling(state: UptakeDemoState, data: GeoJSON.FeatureCollection) {
    this.hideAll();
    this.map.setLayoutProperty(LYR_STUDY_BUF, 'visibility', 'visible');
    this.map.setLayoutProperty(LYR_STUDY_AXIS, 'visibility', 'visible');

    const prop = this.metricPropName(state);
    const maxVal = this.maxMetricValue(data, prop, state);
    const colExpr = this.colorExpr(prop, state.colorBy, maxVal);
    const absExpr: any = ['abs', ['coalesce', ['to-number', ['get', prop]], 0]];

    if (state.layer === 'zones') {
      this.map.setLayoutProperty(LYR_ZONES_FILL, 'visibility', 'visible');
      this.map.setLayoutProperty(LYR_ZONES_LINE, 'visibility', 'visible');
      this.map.setPaintProperty(LYR_ZONES_FILL, 'fill-color', colExpr);
    } else if (state.layer === 'centroids') {
      this.map.setLayoutProperty(LYR_CENTROIDS, 'visibility', 'visible');
      this.map.setPaintProperty(LYR_CENTROIDS, 'circle-color', colExpr);
      this.map.setPaintProperty(LYR_CENTROIDS, 'circle-radius', [
        'interpolate',
        ['linear'],
        absExpr,
        0, 5,
        maxVal * 0.5, 11,
        maxVal, 18
      ]);
    } else if (state.layer === 'od') {
      this.map.setFilter(LYR_OD_LINES, [
        'all',
        ['==', ['geometry-type'], 'LineString'],
        ['<=', ['coalesce', ['to-number', ['get', 'od_rank']], 9999], state.maxOdPairs]
      ]);
      this.map.setLayoutProperty(LYR_OD_LINES, 'visibility', 'visible');
      this.map.setPaintProperty(LYR_OD_LINES, 'line-color', colExpr);
      this.map.setPaintProperty(LYR_OD_LINES, 'line-width', [
        'interpolate',
        ['linear'],
        absExpr,
        0, 1.5,
        maxVal * 0.5, 4.5,
        maxVal, 8.5
      ]);
      if (state.includeIntrazonal) {
        this.map.setLayoutProperty(LYR_OD_INTRA, 'visibility', 'visible');
        this.map.setPaintProperty(LYR_OD_INTRA, 'circle-color', colExpr);
        this.map.setPaintProperty(LYR_OD_INTRA, 'circle-radius', [
          'interpolate',
          ['linear'],
          absExpr,
          0, 5,
          maxVal * 0.5, 10,
          maxVal, 16
        ]);
      }
    } else if (state.layer === 'routes') {
      const wantedScen = state.colorBy === 'base' ? 'baseline' : 'greenway';
      this.map.setFilter(LYR_ROUTES, [
        'all',
        ['==', ['get', 'mode'], state.mode],
        ['==', ['get', 'scenario'], wantedScen],
        ['<=', ['coalesce', ['to-number', ['get', 'od_rank']], 9999], state.maxOdPairs]
      ]);
      this.map.setLayoutProperty(LYR_ROUTES, 'visibility', 'visible');
      this.map.setPaintProperty(LYR_ROUTES, 'line-color', colExpr);
      this.map.setPaintProperty(LYR_ROUTES, 'line-width', [
        'interpolate',
        ['linear'],
        absExpr,
        0, 1.8,
        maxVal * 0.5, 4.2,
        maxVal, 7.5
      ]);
    } else if (state.layer === 'rnet') {
      const rnetFilter: any = state.colorBy === 'base'
        ? ['all', ['==', ['get', 'mode'], state.mode], ['>', ['coalesce', ['to-number', ['get', 'base']], 0], 0.005]]
        : ['==', ['get', 'mode'], state.mode];
      this.map.setFilter(LYR_RNET, rnetFilter);
      this.map.setLayoutProperty(LYR_RNET, 'visibility', 'visible');
      this.map.setPaintProperty(LYR_RNET, 'line-color', colExpr);
      this.map.setPaintProperty(LYR_RNET, 'line-width', [
        'interpolate',
        ['linear'],
        absExpr,
        0, 1.6,
        maxVal * 0.35, 4.0,
        maxVal, 9.0
      ]);
    }

    this.map.triggerRepaint();
  }

  private bindInteractions() {
    if (this.boundClick) return;
    this.boundClick = true;

    for (const layerId of UPTAKE_INTERACTIVE_LAYERS) {
      this.map.on('mouseenter', layerId, () => {
        this.map.getCanvas().style.cursor = 'pointer';
      });
      this.map.on('mouseleave', layerId, () => {
        this.map.getCanvas().style.cursor = '';
      });
      this.map.on('click', layerId, (e: maplibregl.MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat || !this.lastState) return;
        const p = (feat.properties || {}) as Record<string, any>;
        const html = this.buildPopupHtml(p, this.lastState);
        this.popup?.remove();
        this.popup = new maplibregl.Popup({ closeButton: true, maxWidth: '300px' })
          .setLngLat(e.lngLat)
          .setHTML(html)
          .addTo(this.map);
      });
    }
  }

  private buildPopupHtml(p: Record<string, any>, state: UptakeDemoState): string {
    const m: UptakeMode = state.mode;
    const modeTitle = m === 'cycling' ? 'Cycling' : 'Walking';
    const fmt = (v: any) => Number(v ?? 0).toFixed(1);
    const fmtSigned = (v: any) => {
      const n = Number(v ?? 0);
      return n > 0 ? `+${n.toFixed(1)}` : n.toFixed(1);
    };

    if (state.layer === 'zones' || state.layer === 'centroids') {
      const sfx = state.includeIntrazonal ? 'all' : 'inter';
      return `<div class="tooltip-content">
        <div class="tooltip-title">${p.geo_name || p.geo_code}</div>
        <div class="tooltip-cat">${p.geo_code} &middot; Pop ${p.population ?? 'n/a'} &middot; ${modeTitle}</div>
        <div class="tooltip-meta"><span>Base: <b>${fmt(p[`${m}_base_${sfx}`])}</b></span><span>Greenway: <b>${fmt(p[`${m}_scen_${sfx}`])}</b></span></div>
        <div class="tooltip-meta"><span>Uptake: <b>${fmtSigned(p[`${m}_uptake_${sfx}`])}</b></span><span>Share: <b>${fmt(p[`${m}_share_${sfx}`])}%</b></span></div>
      </div>`;
    }

    if (state.layer === 'od') {
      const title = p.is_intrazonal ? `${p.o_name} (intrazonal)` : `${p.o_name} &rarr; ${p.d_name}`;
      return `<div class="tooltip-content">
        <div class="tooltip-title">${title}</div>
        <div class="tooltip-cat">${modeTitle} &middot; ${fmt(p.distance_km)} km &middot; Total OD: ${fmt(p.total_trips)}${p.active_pkm ? ` &middot; Active: ${fmt(p.active_pkm)} km` : ''}</div>
        <div class="tooltip-meta"><span>Base: <b>${fmt(p[`${m}_base`])}</b></span><span>Greenway: <b>${fmt(p[`${m}_scen`])}</b></span><span>Uptake: <b>${fmtSigned(p[`${m}_uptake`])}</b></span></div>
        <div class="tooltip-cat">Mode shift: ${fmtSigned(p[`${m}_mode_shift`])} &middot; Induced: ${fmtSigned(p[`${m}_induced`])} &middot; Share: ${fmt(p[`${m}_share_base`])}% &rarr; ${fmt(p[`${m}_share_scen`])}%</div>
      </div>`;
    }

    if (state.layer === 'routes') {
      return `<div class="tooltip-content">
        <div class="tooltip-title">${p.o_name} &rarr; ${p.d_name}</div>
        <div class="tooltip-cat">${modeTitle} (${p.scenario}) &middot; ${fmt(p.length_km)} km &middot; Cost: ${Math.round(Number(p.cost ?? 0))} m-eq</div>
        <div class="tooltip-meta"><span>Base: <b>${fmt(p.base)}</b></span><span>Greenway: <b>${fmt(p.scen)}</b></span><span>Uptake: <b>${fmtSigned(p.uptake)}</b></span></div>
        <div class="tooltip-cat">Uses greenway: <b>${p.uses_greenway ? 'Yes' : 'No'}</b> &middot; Share: ${fmt(p.share)}%</div>
      </div>`;
    }

    // Route network (3-way decomposition!)
    return `<div class="tooltip-content">
      <div class="tooltip-title">${p.road_name || p.road_class || 'Network link'} ${p.is_greenway ? '(Greenway)' : ''}</div>
      <div class="tooltip-cat">${modeTitle} &middot; ${p.lts_band || ''} &middot; ${Math.round(Number(p.length_m ?? 0))} m</div>
      <div class="tooltip-meta"><span>Base: <b>${fmt(p.base)}</b></span><span>Greenway: <b>${fmt(p.scen)}</b></span><span>Change: <b>${fmtSigned(p.uptake)}</b></span></div>
      <div class="tooltip-cat">Route diversion: ${fmtSigned(p.route_diversion)} &middot; Net new trips: ${fmtSigned(p.new_trips)}</div>
    </div>`;
  }
}
