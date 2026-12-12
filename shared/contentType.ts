const isText = (mime: string) =>
  mime.startsWith('text/') || /^(application|image)\/.*(json|xml)$/.test(mime);

/**
 * The Content-Type to serve a file with. Like most web hosts, labels text as
 * UTF-8, unless it isn't: then the page's own declaration decides.
 */
export async function contentType({ blob, mime }: { blob: Blob; mime: string }): Promise<string> {
  if (!isText(mime)) return mime;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(await blob.arrayBuffer());
    return `${mime}; charset=utf-8`;
  } catch {
    return mime;
  }
}
