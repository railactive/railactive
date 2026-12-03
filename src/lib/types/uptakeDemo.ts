export type UptakeMode = 'cycling' | 'walking';
export type UptakePurpose =
  | 'all'
  | 'commuting'
  | 'school'
  | 'home_leisure'
  | 'exercise'
  | 'day_trips'
  | 'multiday_tourism';
export type UptakeLayer = 'zones' | 'centroids' | 'od' | 'routes' | 'rnet';
export type UptakeColorBy = 'base' | 'scen' | 'uptake' | 'share';
export type UptakeOrderBy = 'active_pkm' | 'uptake' | 'scen' | 'base' | 'total_trips' | 'share' | 'distance';

export interface UptakeDemoState {
  enabled: boolean;
  mode: UptakeMode;
  purpose: UptakePurpose;
  layer: UptakeLayer;
  colorBy: UptakeColorBy;
  orderBy: UptakeOrderBy;
  includeIntrazonal: boolean;
  maxOdPairs: number;
}

export interface UptakeModeKpis {
  total_trips: number;
  base: number;
  scen: number;
  uptake: number;
  mode_shift: number;
  induced: number;
  share_base_pct: number;
  share_scen_pct: number;
}

export interface UptakePurposeMeta {
  key: UptakePurpose;
  label: string;
  mshift_purpose: string;
  n_inter_total: number;
  n_inter_top: number;
  n_intra: number;
  inter_kpis: Record<UptakeMode, UptakeModeKpis>;
  all_kpis: Record<UptakeMode, UptakeModeKpis>;
  n_rnet_cycling: number;
  n_rnet_walking: number;
  files: Record<UptakeLayer, string>;
}

export interface UptakeManifest {
  study_area: {
    name: string;
    axis_km: number;
    buffer_km: number;
    area_km2: number;
    corridor_km: number;
    n_zones: number;
    bbox: [number, number, number, number];
    phi_base: number;
    phi_scen: number;
    gw_link_km: number;
  };
  modes: Array<{ id: UptakeMode; label: string }>;
  layers: Array<{ id: UptakeLayer; label: string }>;
  color_by: Array<{ id: UptakeColorBy; label: string }>;
  purposes: UptakePurposeMeta[];
}

export const DEFAULT_UPTAKE_DEMO_STATE: UptakeDemoState = {
  enabled: false,
  mode: 'cycling',
  purpose: 'all',
  layer: 'rnet',
  colorBy: 'scen',
  orderBy: 'active_pkm',
  includeIntrazonal: false,
  maxOdPairs: 50
};
