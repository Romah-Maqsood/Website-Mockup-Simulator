import { UserError } from '../../errors';

/** One file of an uploaded website. */
export interface ProjectFile {
  /** Clean path relative to the website's root, e.g. "css/app.css". */
  path: string;
  blob: Blob;
  size: number;
  mime: string;
}

/** Something the user should know about, which didn't stop the upload. */
export interface IngestWarning {
  message: string;
  /** The files concerned. */
  paths: string[];
}

/** What a reader (ZIP, folder, files) produces, before the shared final checks. */
export interface ReadResult {
  files: ProjectFile[];
  warnings: IngestWarning[];
}

/** A clean, validated website, ready to be stored and previewed. */
export interface IngestedSite {
  name: string;
  files: ProjectFile[];
  totalBytes: number;
  /** The page to open first, or null when the user has to choose. */
  entryPath: string | null;
  /** Every HTML page, most likely start page first. */
  entryCandidates: string[];
  warnings: IngestWarning[];
}

export interface IngestProgress {
  step: 'reading' | 'extracting' | 'saving';
  /** 0 to 1, or null when the total isn't known yet. */
  fraction: number | null;
}

export interface IngestOptions {
  signal?: AbortSignal;
  onProgress?: (progress: IngestProgress) => void;
}

/** An upload was refused. */
export class IngestError extends UserError {
  override name = 'IngestError';
}
