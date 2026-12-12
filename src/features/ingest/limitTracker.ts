import { MAX_FILE_COUNT, formatBytes } from '../../../shared/limits';
import { IngestError } from './types';

/** Counts files and bytes as they are found, and stops as soon as a limit is crossed. */
export class LimitTracker {
  private count = 0;
  private bytes = 0;
  private sawNodeModules = false;
  private readonly maxBytes: number;
  private readonly tooLarge: string;

  /** `tooLarge` starts the size message, e.g. "The folder is". */
  constructor(maxBytes: number, tooLarge: string) {
    this.maxBytes = maxBytes;
    this.tooLarge = tooLarge;
  }

  add(path: string, size: number) {
    this.count += 1;
    this.bytes += size;
    this.sawNodeModules ||= path.split('/').includes('node_modules');

    if (this.count > MAX_FILE_COUNT) {
      throw new IngestError(
        `There are more than ${MAX_FILE_COUNT.toLocaleString('en')} files.${this.hint()}`,
      );
    }
    if (this.bytes > this.maxBytes) {
      throw new IngestError(
        `${this.tooLarge} over the ${formatBytes(this.maxBytes)} limit.${this.hint()}`,
      );
    }
  }

  private hint(): string {
    return this.sawNodeModules
      ? ' It includes “node_modules”: add only the finished website, usually the “dist” or “build” folder.'
      : '';
  }
}
