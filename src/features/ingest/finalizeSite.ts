import { isHtmlPath, isUnrecognisedType } from '../../../shared/mime';
import { IngestError, type IngestedSite, type ProjectFile, type ReadResult } from './types';

/** Removes folders that wrap the whole site, so "my-site/index.html" becomes "index.html". */
function stripSharedRoot(files: ProjectFile[]): ProjectFile[] {
  let result = files;
  for (;;) {
    const first = result[0]?.path ?? '';
    const root = first.slice(0, first.indexOf('/') + 1);
    if (root === '' || !result.every((file) => file.path.startsWith(root))) return result;
    result = result.map((file) => ({ ...file, path: file.path.slice(root.length) }));
  }
}

const depthOf = (path: string) => path.split('/').length;

/** 0 for index.html, 1 for index.htm, 2 for any other page. */
function indexRank(path: string): number {
  const name = path.slice(path.lastIndexOf('/') + 1).toLowerCase();
  return name === 'index.html' ? 0 : name === 'index.htm' ? 1 : 2;
}

/** Pages ordered by how likely they are to be the start page. */
function rankPages(paths: string[]): string[] {
  return [...paths].sort(
    (a, b) => depthOf(a) - depthOf(b) || indexRank(a) - indexRank(b) || a.localeCompare(b),
  );
}

/** The last step for every kind of upload: tidy the files and find the start page. */
export function finalizeSite(name: string, { files, warnings }: ReadResult): IngestedSite {
  const byPath = new Map<string, ProjectFile>();
  const duplicates = new Set<string>();
  for (const file of files) {
    if (byPath.has(file.path)) duplicates.add(file.path);
    byPath.set(file.path, file);
  }

  const siteFiles = stripSharedRoot([...byPath.values()]).sort((a, b) =>
    a.path.localeCompare(b.path),
  );
  const paths = siteFiles.map((file) => file.path);
  const pages = rankPages(paths.filter(isHtmlPath));
  const first = pages[0];
  if (first === undefined) {
    throw new IngestError(
      `“${name}” has no HTML page. A website needs at least one .html file. ` +
        'If it’s a project that needs building, add its “dist” or “build” folder.',
    );
  }
  const isObvious = pages.length === 1 || (depthOf(first) === 1 && indexRank(first) < 2);

  return {
    name,
    files: siteFiles,
    totalBytes: siteFiles.reduce((sum, file) => sum + file.size, 0),
    entryPath: isObvious ? first : null,
    entryCandidates: pages,
    warnings: [
      ...warnings,
      { message: 'Included more than once; the last copy was kept', paths: [...duplicates] },
      {
        message: 'Kept, but not a usual website file type',
        paths: paths.filter(isUnrecognisedType),
      },
    ].filter((warning) => warning.paths.length > 0),
  };
}
