import type { CyclewayFeatureCollection, CyclewaySegmentProperties, FilterState } from './types/cycleway';

// Single source of truth for every colour drawn on the map, the legend and
// the sidebar composition bar. Raw attribute values are grouped into a small
// number of visually distinct classes; fine-grained values remain visible in
// popups and the detail panel.

export type ColorBy = FilterState['colorBy'];
type GroupField = 'classification' | 'category' | 'osm_infrastructure' | 'developer' | 'status';

export interface ColorGroup {
  label: string;
  color: string;
  /** Optional secondary dash/stripe colour drawn over `color`. */
  stripeColor?: string;
  /** Concise explanation shown in the legend 'i' info popup. */
  description?: string;
  /** Raw attribute values in this group. Omitted on the scheme's one catch-all group. */
  values?: string[];
  /** Keep this row visible in the legend even when 0 km match in the current dataset. */
  alwaysShow?: boolean;
}

interface ColorScheme {
  field: GroupField;
  groups: ColorGroup[];
}

// Primary corridor palette (hs2cycle#37)
const RED = '#dc2626';
const LIGHT_BLUE = '#29b6f6';
const GREEN = '#16a34a';
const YELLOW = '#e5a500';
const PURPLE = '#7c3aed';
const LIGHT_GREY = '#94a3b8';

// Secondary / detailed palette accents
const HS2_GOLD = '#e5a500';
const HS2_AMBER = '#d97706';
const HS2_ORANGE = '#c2410c';
const BLUE = '#1d4ed8';
const TEAL = '#0891b2';
const MAGENTA = '#a21caf';
const DARK_RED = '#991b1b';
const COMPLEMENTARY_AMBER = '#b45309';

const SUPERSEDED_COLOR = '#94a3b8';
export const PENDING_COLOR = '#9333ea';
const OLD_ALIGNMENT = 'Old active travel route alignment';
export const SUPERSEDED_LABEL = 'Superseded';
export const PENDING_LABEL = 'Pending';
export const INTERVENTION_COLOR = '#d97706';
export const INTERVENTION_LEGACY_THRESHOLD_M = 500;
export const INTERVENTION_LEGACY_COLOR = '#64748b';
export const INTERVENTION_LEGACY_OPACITY = 0.3;

export function formatStatusLabel(status?: string): string {
  if (!status) return '';
  if (status.toLowerCase() === 'alternative') return 'Complimentary';
  if (status.toLowerCase() === 'pending') return 'Pending';
  return status;
}

const SENTENCE_CASE_CLASSIFICATIONS: Record<string, string> = {
  'New Greenway': 'New greenway',
  'Canal Towpath Upgrade': 'Canal towpath upgrade',
  'Local Road Quietway': 'Local road quietway',
  'Quiet Lane': 'Quiet lane',
  'Main Road-Cycle tracks': 'Main road - cycle tracks',
  'Existing Footway Level Cycle Track': 'Existing footway level cycle track',
  'Proposed Footway Level Cycle Track': 'Proposed footway level cycle track'
};

export function normalizeClassification(c?: string): string {
  if (!c) return '';
  if (
    c === 'HS2 aligned route'
    || c === 'HS2 Aligned Route'
    || c === 'HS2 aligned greenway'
    || c === 'HS2 Aligned Greenway'
    || c === 'Repurposed HS2 TCR'
    || c === 'Repurposed HS2 temporary construction road (TCR)'
    || c === 'HS2 Delivery'
    || c === 'HS2 Haulage'
    || c === 'HS2 delivered greenway'
    || c === 'HS2 Legacy'
    || c === 'Dual Use of HS2 Maintenance Access Tracks (MATs)'
    || c === 'Dual use of HS2 maintenance access tracks (MATs)'
    || c === 'HS2 MAT'
  ) {
    return 'HS2 aligned route';
  }
  return SENTENCE_CASE_CLASSIFICATIONS[c] || c;
}

export function classificationSynonyms(c: string): string[] {
  if (
    c === 'HS2 aligned route'
    || c === 'HS2 Aligned Route'
    || c === 'HS2 aligned greenway'
    || c === 'HS2 Aligned Greenway'
    || c === 'Repurposed HS2 TCR'
    || c === 'Repurposed HS2 temporary construction road (TCR)'
    || c === 'HS2 Haulage'
    || c === 'HS2 Delivery'
    || c === 'HS2 delivered greenway'
    || c === 'HS2 Legacy'
    || c === 'Dual Use of HS2 Maintenance Access Tracks (MATs)'
    || c === 'Dual use of HS2 maintenance access tracks (MATs)'
    || c === 'HS2 MAT'
  ) {
    return [
      'HS2 aligned route',
      'HS2 Aligned Route',
      'HS2 aligned greenway',
      'HS2 Aligned Greenway',
      'Repurposed HS2 TCR',
      'Repurposed HS2 temporary construction road (TCR)',
      'HS2 Haulage',
      'HS2 Delivery',
      'HS2 delivered greenway',
      'HS2 Legacy',
      'Dual Use of HS2 Maintenance Access Tracks (MATs)',
      'Dual use of HS2 maintenance access tracks (MATs)',
      'HS2 MAT'
    ];
  }
  for (const [raw, normalized] of Object.entries(SENTENCE_CASE_CLASSIFICATIONS)) {
    if (c === raw || c === normalized) {
      return [raw, normalized];
    }
  }
  return [c];
}

const SCHEMES: Record<Exclude<ColorBy, 'kml'>, ColorScheme> = {
  classification: {
    field: 'classification',
    groups: [
      {
        label: 'HS2 aligned route',
        color: YELLOW,
        description: 'Routes alongside the HS2 railway, primarily repurposed temporary construction roads (TCRs) and HS2-delivered greenways.',
        alwaysShow: true,
        values: [
          'HS2 aligned route',
          'HS2 Aligned Route',
          'HS2 aligned greenway',
          'HS2 Aligned Greenway',
          'Repurposed HS2 TCR',
          'Repurposed HS2 temporary construction road (TCR)',
          'HS2 Haulage',
          'HS2 Delivery',
          'HS2 delivered greenway',
          'HS2 Legacy',
          'Dual Use of HS2 Maintenance Access Tracks (MATs)',
          'Dual use of HS2 maintenance access tracks (MATs)',
          'HS2 MAT'
        ]
      },
      {
        label: 'New greenway',
        color: GREEN,
        description: 'New and upgraded traffic-free greenways away from roads, including upgraded public rights of way (PRoW).',
        values: ['New Greenway', 'New greenway', 'Upgrade PROW']
      },
      {
        label: 'Canal towpath',
        color: LIGHT_BLUE,
        description: 'Canal towpaths widened or resurfaced to provide traffic-free waterside routes (excluding existing ready-to-use towpaths).',
        values: ['Canal Towpath Upgrade', 'Canal towpath upgrade']
      },
      {
        label: 'Quiet lane',
        color: PURPLE,
        description: 'Low-traffic rural quiet lanes and traffic-calmed urban local road quietways, typically with 20mph limits.',
        values: ['Local Road Quietway', 'Local road quietway', 'Quiet Lane', 'Quiet lane', 'Town or village centre']
      },
      {
        label: 'Cycle track',
        color: RED,
        description: 'Protected and segregated cycle tracks, plus shared-use paths, running alongside main and urban roads.',
        values: [
          'Main Road-Cycle tracks',
          'Main road - cycle tracks',
          'Existing Footway Level Cycle Track',
          'Existing footway level cycle track',
          'Proposed Footway Level Cycle Track',
          'Proposed footway level cycle track'
        ]
      },
      {
        label: 'Existing routes',
        color: LIGHT_GREY,
        description: 'Existing cycleways, towpaths, greenways, and signed on-road network links usable with little or no new construction.'
      }
    ]
  },
  infrastructure_type_detailed: {
    field: 'classification',
    groups: [
      {
        label: 'Repurposed HS2 TCR',
        color: HS2_GOLD,
        description: 'Temporary HS2 construction haul roads retained permanently for active travel.',
        alwaysShow: true,
        values: [
          'Repurposed HS2 TCR',
          'Repurposed HS2 temporary construction road (TCR)',
          'HS2 Haulage',
          'HS2 Delivery'
        ]
      },
      {
        label: 'HS2 delivered greenway',
        color: '#0e7490',
        description: 'Traffic-free greenway sections delivered directly as part of HS2 works.',
        alwaysShow: true,
        values: [
          'HS2 delivered greenway',
          'HS2 Legacy'
        ]
      },
      {
        label: 'Dual use of HS2 maintenance access tracks (MATs)',
        color: HS2_AMBER,
        description: 'HS2 railway maintenance access tracks opened for shared active travel use.',
        values: [
          'Dual Use of HS2 Maintenance Access Tracks (MATs)',
          'Dual use of HS2 maintenance access tracks (MATs)',
          'HS2 MAT'
        ]
      },
      {
        label: 'New greenway',
        color: GREEN,
        description: 'New and upgraded traffic-free greenways away from roads, including upgraded public rights of way (PRoW).',
        values: ['New Greenway', 'New greenway', 'Upgrade PROW']
      },
      {
        label: 'Canal towpath',
        color: LIGHT_BLUE,
        description: 'Canal towpaths widened or resurfaced to provide traffic-free waterside routes (excluding existing ready-to-use towpaths).',
        values: ['Canal Towpath Upgrade', 'Canal towpath upgrade']
      },
      {
        label: 'Quiet lane',
        color: PURPLE,
        description: 'Low-traffic rural quiet lanes and traffic-calmed urban local road quietways, typically with 20mph limits.',
        values: ['Local Road Quietway', 'Local road quietway', 'Quiet Lane', 'Quiet lane', 'Town or village centre']
      },
      {
        label: 'Cycle track',
        color: RED,
        description: 'Protected and segregated cycle tracks, plus shared-use paths, running alongside main and urban roads.',
        values: [
          'Main Road-Cycle tracks',
          'Main road - cycle tracks',
          'Existing Footway Level Cycle Track',
          'Existing footway level cycle track',
          'Proposed Footway Level Cycle Track',
          'Proposed footway level cycle track'
        ]
      },
      {
        label: 'Existing routes',
        color: LIGHT_GREY,
        description: 'Existing cycleways, towpaths, greenways, and signed on-road network links usable with little or no new construction.'
      }
    ]
  },
  detailed_classification: {
    field: 'classification',
    groups: [
      {
        label: 'Repurposed HS2 TCR',
        color: HS2_GOLD,
        description: 'Temporary HS2 construction haul roads retained permanently for active travel.',
        alwaysShow: true,
        values: [
          'Repurposed HS2 TCR',
          'Repurposed HS2 temporary construction road (TCR)',
          'HS2 Haulage',
          'HS2 Delivery'
        ]
      },
      {
        label: 'HS2 delivered greenway',
        color: '#0e7490',
        description: 'Traffic-free greenway sections delivered directly as part of HS2 works.',
        alwaysShow: true,
        values: [
          'HS2 delivered greenway',
          'HS2 Legacy'
        ]
      },
      {
        label: 'Dual use of HS2 maintenance access tracks (MATs)',
        color: HS2_AMBER,
        description: 'HS2 railway maintenance access tracks opened for shared active travel use.',
        values: [
          'Dual Use of HS2 Maintenance Access Tracks (MATs)',
          'Dual use of HS2 maintenance access tracks (MATs)',
          'HS2 MAT'
        ]
      },
      {
        label: 'New greenway',
        color: GREEN,
        description: 'New and upgraded traffic-free greenways away from roads, including upgraded public rights of way (PRoW).',
        values: ['New Greenway', 'New greenway', 'Upgrade PROW']
      },
      {
        label: 'Canal towpath',
        color: LIGHT_BLUE,
        description: 'Canal towpaths widened or resurfaced to provide traffic-free waterside routes (excluding existing ready-to-use towpaths).',
        values: ['Canal Towpath Upgrade', 'Canal towpath upgrade']
      },
      {
        label: 'Quiet lane',
        color: PURPLE,
        description: 'Low-traffic rural quiet lanes and traffic-calmed urban local road quietways, typically with 20mph limits.',
        values: ['Local Road Quietway', 'Local road quietway', 'Quiet Lane', 'Quiet lane', 'Town or village centre']
      },
      {
        label: 'Cycle track',
        color: RED,
        description: 'Protected and segregated cycle tracks, plus shared-use paths, running alongside main and urban roads.',
        values: [
          'Main Road-Cycle tracks',
          'Main road - cycle tracks',
          'Existing Footway Level Cycle Track',
          'Existing footway level cycle track',
          'Proposed Footway Level Cycle Track',
          'Proposed footway level cycle track'
        ]
      },
      {
        label: 'Existing routes',
        color: LIGHT_GREY,
        description: 'Existing cycleways, towpaths, greenways, and signed on-road network links usable with little or no new construction.'
      }
    ]
  },
  category: {
    field: 'category',
    groups: [
      {
        label: 'Traffic-free path',
        color: GREEN,
        values: [
          'Traffic-free path away from highway',
          'HS2 aligned route',
          'Repurposed HS2 temporary construction road (TCR)',
          'Repurposed HS2 TCR',
          'Cycleway beside HS2',
          'HS2 delivered greenway',
          'Dual Use of HS2 Maintenance Access Tracks (MATs)',
          'Dual use of HS2 maintenance access tracks (MATs)'
        ]
      },
      { label: 'Canal towpath', color: LIGHT_BLUE, values: ['Canal tow path or new path close by canal'] },
      { label: '20mph / protected on-road', color: PURPLE, values: ['20mph and traffic calmed or protected cycle lane'] },
      { label: 'Other', color: LIGHT_GREY }
    ]
  },
  osm_infrastructure: {
    field: 'osm_infrastructure',
    groups: [
      { label: 'Cycle track / cycleway', color: RED, values: ['Cycle track / cycleway'] },
      { label: 'Shared path / bridleway', color: GREEN, values: ['Shared path / bridleway'] },
      { label: 'Canal towpath', color: LIGHT_BLUE, values: ['Canal towpath'] },
      { label: 'Footpath / farm track', color: HS2_AMBER, values: ['Footpath / farm track'] },
      { label: 'Quiet / local road', color: PURPLE, values: ['Quiet / local road'] },
      { label: 'Main road (A / B / C road)', color: DARK_RED, values: ['Main road (A / B / C road)'] },
      { label: 'Greenfield / no existing way', color: LIGHT_GREY }
    ]
  },
  developer: {
    field: 'developer',
    groups: [
      { label: 'HS2', color: HS2_ORANGE, values: ['HS2'] },
      { label: 'Local authority', color: GREEN, values: ['Local Authority'] },
      { label: 'Canal & River Trust', color: TEAL, values: ['Canals & River Trust', 'Canals &amp; River Trust'] },
      { label: 'DfT', color: BLUE, values: ['DfT'] },
      { label: 'Walk Wheel Cycle Trust', color: MAGENTA, values: ['Walk Wheel Cycle Trust', 'Sustrans'] },
      { label: 'Other', color: LIGHT_GREY }
    ]
  },
  status: {
    field: 'status',
    groups: [
      // Unset status is treated as preferred, matching the status filter
      { label: 'Preferred', color: BLUE },
      { label: 'Complimentary', color: COMPLEMENTARY_AMBER, values: ['alternative'] },
      { label: PENDING_LABEL, color: PENDING_COLOR, values: ['pending'] },
      { label: SUPERSEDED_LABEL, color: SUPERSEDED_COLOR, values: ['superseded'] }
    ]
  }
};

/** Reference (context) layers: kept off the route hues so they never read as proposed routes. */
export const REFERENCE_COLORS = {
  // NCN: muted deep pine (traffic-free) & muted rose-brick (on-road)
  ncnOffRoad: '#115e59',
  ncnOnRoad: '#9f1239',
  roadHaulage: '#9a3412',
  roadMajor: '#475569',
  roadMinor: '#64748b',
  roadLocal: '#94a3b8',
  roadCasing: '#ffffff',
  studyArea: '#4f46e5',
  studyAreaOutline: '#4338ca'
};

export function isSuperseded(props: CyclewaySegmentProperties): boolean {
  return props.folder === 'Superseded'
    || props.status === 'superseded'
    || props.category === OLD_ALIGNMENT
    || props.classification === OLD_ALIGNMENT;
}

export function isPending(props: CyclewaySegmentProperties): boolean {
  return props.folder === 'Pending' || props.status === 'pending';
}

export function isLegacyIntervention(props: CyclewaySegmentProperties): boolean {
  return isSuperseded(props)
    || (typeof props.dist_to_route_m === 'number' && props.dist_to_route_m > INTERVENTION_LEGACY_THRESHOLD_M);
}

/**
 * Annotates every Point feature with `dist_to_route_m` (planar distance in metres
 * to the nearest active, non-superseded, non-pending corridor route segment).
 */
export function annotatePointRouteDistances(collection: CyclewayFeatureCollection): CyclewayFeatureCollection {
  const segs: [number, number, number, number][] = [];
  for (const feat of collection.features) {
    const g = feat.geometry;
    if (!g || (g.type !== 'LineString' && g.type !== 'MultiLineString')) continue;
    const p = feat.properties;
    if (p.layer_type === 'hs2_railway' || isSuperseded(p) || isPending(p)) continue;

    const lines: number[][][] = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
    for (const coords of lines) {
      for (let i = 0; i < coords.length - 1; i++) {
        segs.push([coords[i][0], coords[i][1], coords[i + 1][0], coords[i + 1][1]]);
      }
    }
  }

  if (segs.length === 0) return collection;

  for (const feat of collection.features) {
    if (!feat.geometry || feat.geometry.type !== 'Point') continue;
    const [lon, lat] = feat.geometry.coordinates as [number, number];
    const kx = 111320 * Math.cos((lat * Math.PI) / 180);
    const ky = 111132;
    let best2 = Infinity;
    let best = Infinity;

    for (let i = 0; i < segs.length; i++) {
      const [x1, y1, x2, y2] = segs[i];
      if (Math.abs(lon - x1) * kx > best && Math.abs(lon - x2) * kx > best) continue;
      if (Math.abs(lat - y1) * ky > best && Math.abs(lat - y2) * ky > best) continue;

      const dx = (x2 - x1) * kx;
      const dy = (y2 - y1) * ky;
      const px = (lon - x1) * kx;
      const py = (lat - y1) * ky;
      const l2 = dx * dx + dy * dy;
      const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / l2));
      const projX = px - t * dx;
      const projY = py - t * dy;
      const d2 = projX * projX + projY * projY;
      if (d2 < best2) {
        best2 = d2;
        best = Math.sqrt(d2);
      }
    }

    feat.properties.dist_to_route_m = Math.round(best);
  }

  return collection;
}

const SUPERSEDED_EXPRESSION = [
  'any',
  ['==', ['coalesce', ['get', 'folder'], ''], 'Superseded'],
  ['==', ['coalesce', ['get', 'status'], ''], 'superseded'],
  ['==', ['coalesce', ['get', 'category'], ''], OLD_ALIGNMENT],
  ['==', ['coalesce', ['get', 'classification'], ''], OLD_ALIGNMENT]
];

const PENDING_EXPRESSION = [
  'any',
  ['==', ['coalesce', ['get', 'folder'], ''], 'Pending'],
  ['==', ['coalesce', ['get', 'status'], ''], 'pending']
];

// Superseded (old) and Pending alignments are opt-in: they appear only when their row is ticked in
// the alignment-status legend, and are absent from every other view
export function showsSuperseded(f: FilterState): boolean {
  return f.colorBy === 'status' && f.showSuperseded;
}

export function showsPending(f: FilterState): boolean {
  return f.colorBy === 'status' && f.showPending;
}

/** Legend groups switched off, including the opt-in Superseded and Pending groups while unticked. */
export function effectiveHiddenGroups(f: FilterState): string[] {
  const hidden = [...f.hiddenLegendItems];
  if (f.colorBy === 'status') {
    if (!f.showPending && !hidden.includes(PENDING_LABEL)) hidden.push(PENDING_LABEL);
    if (!f.showSuperseded && !hidden.includes(SUPERSEDED_LABEL)) hidden.push(SUPERSEDED_LABEL);
  }
  return hidden;
}

/** MapLibre filter clauses for superseded/pending visibility and the alignment status filter. */
export function statusFilterExpressions(f: FilterState): any[] {
  const expressions: any[] = [];
  if (!showsSuperseded(f)) expressions.push(['!', SUPERSEDED_EXPRESSION]);
  if (!showsPending(f)) expressions.push(['!', PENDING_EXPRESSION]);
  if (f.status) {
    // The status filter narrows current alignments; ticked superseded/pending ones stay visible
    const match = ['==', ['coalesce', ['get', 'status'], 'preferred'], f.status];
    const optIn: any[] = [match];
    if (showsSuperseded(f)) optIn.push(SUPERSEDED_EXPRESSION);
    if (showsPending(f)) optIn.push(PENDING_EXPRESSION);
    expressions.push(optIn.length > 1 ? ['any', ...optIn] : match);
  }
  return expressions;
}

export function schemeFor(colorBy: ColorBy): ColorScheme {
  // KML mode draws the source colours but groups the legend by classification
  return colorBy === 'kml' ? SCHEMES.classification : SCHEMES[colorBy];
}

export function groupsFor(colorBy: ColorBy): ColorGroup[] {
  return schemeFor(colorBy).groups;
}

function catchAllGroup(groups: ColorGroup[]): ColorGroup {
  return groups.find(g => !g.values)!;
}

export function groupFor(colorBy: ColorBy, props: CyclewaySegmentProperties): ColorGroup {
  const { field, groups } = schemeFor(colorBy);
  const value = props[field] || '';
  return groups.find(g => g.values?.includes(value)) ?? catchAllGroup(groups);
}

/** CSS background value for legend swatches and composition bars (supports striped groups). */
export function swatchBackground(color: string, stripeColor?: string): string {
  return stripeColor
    ? `repeating-linear-gradient(90deg, ${color} 0px, ${color} 4px, ${stripeColor} 4px, ${stripeColor} 8px)`
    : color;
}

/** MapLibre colour expression for the active colour scheme. */
export function colorExpression(colorBy: ColorBy): any {
  const { field, groups } = schemeFor(colorBy);
  const catchAll = catchAllGroup(groups).color;
  if (colorBy === 'kml') return ['coalesce', ['get', 'color'], catchAll];

  const pairs = groups.flatMap(g => (g.values ?? []).flatMap(v => [v, g.color]));
  return ['match', ['coalesce', ['get', field], ''], ...pairs, catchAll];
}

/** MapLibre filter expression for groups that render a secondary dash stripe over the base line. */
export function stripeFilterExpression(colorBy: ColorBy, baseFilter: any): any | null {
  if (colorBy === 'kml') return null;
  const { field, groups } = schemeFor(colorBy);
  const stripedValues = groups.flatMap(g => (g.stripeColor && g.values ? g.values : []));
  if (stripedValues.length === 0) return null;
  return ['all', baseFilter, ['in', ['coalesce', ['get', field], ''], ['literal', stripedValues]]];
}

/** MapLibre colour expression for the secondary dash stripe layer. */
export function stripeColorExpression(colorBy: ColorBy): any {
  if (colorBy === 'kml') return YELLOW;
  const { field, groups } = schemeFor(colorBy);
  const pairs = groups.flatMap(g => (g.stripeColor && g.values ? g.values.flatMap(v => [v, g.stripeColor!]) : []));
  if (pairs.length === 0) return YELLOW;
  return ['match', ['coalesce', ['get', field], ''], ...pairs, YELLOW];
}

/** MapLibre filter clauses that exclude the given hidden legend groups. */
export function hiddenGroupExpressions(colorBy: ColorBy, hiddenLabels: string[]): any[] {
  const { field, groups } = schemeFor(colorBy);
  const value = ['coalesce', ['get', field], ''];
  const listed = groups.flatMap(g => g.values ?? []);

  return hiddenLabels.flatMap(label => {
    const group = groups.find(g => g.label === label);
    if (!group) return [];
    // Hiding the catch-all keeps only features whose value is explicitly listed
    return group.values
      ? [['!', ['in', value, ['literal', group.values]]]]
      : [['in', value, ['literal', listed]]];
  });
}
