// File extension -> MIME type. Used when uploads are read, and by the preview
// host when it serves them (browsers refuse stylesheets and module scripts that
// arrive with the wrong type).

const TYPES: Readonly<Record<string, string>> = {
  // Pages and text
  html: 'text/html',
  htm: 'text/html',
  xhtml: 'application/xhtml+xml',
  txt: 'text/plain',
  md: 'text/markdown',
  csv: 'text/csv',
  xml: 'application/xml',
  // Styles and scripts
  css: 'text/css',
  scss: 'text/plain',
  sass: 'text/plain',
  less: 'text/plain',
  js: 'text/javascript',
  mjs: 'text/javascript',
  cjs: 'text/javascript',
  jsx: 'text/plain',
  ts: 'text/plain',
  tsx: 'text/plain',
  wasm: 'application/wasm',
  // Data
  json: 'application/json',
  jsonld: 'application/ld+json',
  geojson: 'application/geo+json',
  map: 'application/json',
  webmanifest: 'application/manifest+json',
  yml: 'text/plain',
  yaml: 'text/plain',
  vtt: 'text/vtt',
  // Images
  png: 'image/png',
  apng: 'image/apng',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  avif: 'image/avif',
  ico: 'image/x-icon',
  bmp: 'image/bmp',
  // Fonts
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf',
  eot: 'application/vnd.ms-fontobject',
  // Audio and video
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  ogv: 'video/ogg',
  mov: 'video/quicktime',
  // Documents and 3D models
  pdf: 'application/pdf',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
};

export const FALLBACK_MIME = 'application/octet-stream';

/** Lower-case extension without the dot; empty for names like "LICENSE" or ".htaccess". */
function extensionOf(path: string): string {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

const lookUp = (extension: string): string | undefined =>
  Object.hasOwn(TYPES, extension) ? TYPES[extension] : undefined;

export function mimeFor(path: string): string {
  return lookUp(extensionOf(path)) ?? FALLBACK_MIME;
}

/** True when the file has an extension that a website doesn't normally use. */
export function isUnrecognisedType(path: string): boolean {
  const extension = extensionOf(path);
  return extension !== '' && lookUp(extension) === undefined;
}

export function isHtmlPath(path: string): boolean {
  return /\.html?$/i.test(path);
}
