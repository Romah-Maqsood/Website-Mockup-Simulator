import type { IngestedSite, IngestWarning, ProjectFile } from '../features/ingest/types';

interface ProjectBase {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

/** A website whose files are stored in this browser. */
export interface UploadProject extends ProjectBase {
  kind: 'upload';
  /** The page to open first, or null when the user still has to choose. */
  entryPath: string | null;
  /** Every HTML page, most likely start page first. */
  pages: string[];
  fileCount: number;
  totalBytes: number;
  warnings: IngestWarning[];
  /** Changes whenever the files are replaced, so old copies are never reused. */
  contentId: string;
}

/** A live website, previewed by address. */
export interface UrlProject extends ProjectBase {
  kind: 'url';
  url: string;
}

export type Project = UploadProject | UrlProject;

/**
 * Where projects are kept. The interface is the only thing the rest of the app
 * knows, so another kind of storage could be added without touching it.
 */
export interface ProjectRepository {
  /** All projects, newest first. File contents are not loaded. */
  list(): Promise<Project[]>;
  listFiles(projectId: string): Promise<ProjectFile[]>;
  addUrl(name: string, url: string): Promise<UrlProject>;
  /** Saves everything or nothing. Aborting the signal undoes a save in progress. */
  addUpload(name: string, site: IngestedSite, signal?: AbortSignal): Promise<UploadProject>;
  /** Swaps all files, keeping the project's name and, if it still exists, its start page. */
  replaceFiles(projectId: string, site: IngestedSite, signal?: AbortSignal): Promise<void>;
  rename(projectId: string, name: string): Promise<void>;
  setEntry(projectId: string, entryPath: string): Promise<void>;
  remove(projectId: string): Promise<void>;
}
