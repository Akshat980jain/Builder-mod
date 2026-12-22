export type ModFileCategory =
  | 'Gradle & Config'
  | 'Entrypoints & Registry'
  | 'Blueprints & Rotation'
  | 'Roster & AI'
  | 'GUI & Networking'
  | 'Mixins'
  | 'Assets & Guide JSON';

export interface ModFileEntry {
  path: string;
  language: 'java' | 'json' | 'gradle' | 'properties' | 'markdown' | 'yaml';
  category: ModFileCategory;
  description: string;
  content: string;
}

export interface ModBundleOptions {
  modId: string;
  modVersion: string;
  mcVersion: string;
  fabricLoaderVersion: string;
  fabricApiVersion: string;
  loomVersion: string;
  javaVersion: number;
  rosterCap: number;
  maxOrderRange: number;
  maxWorkerTravelRange: number;
  blocksPerTick: number;
  enableGuideGating: boolean;
  workbenchSkinUrl: string | null;
  deskSkinUrl: string | null;
}

export const DEFAULT_MOD_OPTIONS: ModBundleOptions = {
  modId: 'builder_villager',
  modVersion: '1.0.0',
  mcVersion: '26.2',
  fabricLoaderVersion: '0.20.1',
  fabricApiVersion: '0.161.2+26.2',
  loomVersion: '1.17.1',
  javaVersion: 25,
  rosterCap: 8,
  maxOrderRange: 26,
  maxWorkerTravelRange: 32,
  blocksPerTick: 2,
  enableGuideGating: true,
  workbenchSkinUrl: null,
  deskSkinUrl: null,
};
