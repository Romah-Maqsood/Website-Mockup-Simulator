import { useEffect, useRef, type ChangeEvent } from 'react';
import { FileUp, FolderOpen, Upload } from 'lucide-react';
import { MAX_UPLOAD_BYTES, formatBytes } from '../../../shared/limits';
import { Button } from '../../ui/Button';
import { cx } from '../../ui/cx';
import { classifyFiles, type DropResult } from './classifyDrop';
import { useIsDraggingFiles } from './useWindowDrop';
import styles from './DropZone.module.css';

interface DropZoneProps {
  /** Called with the classified selection from the file or folder picker. */
  onFiles: (result: DropResult) => void;
  compact?: boolean;
}

/**
 * The visual drop target plus file and folder pickers. Actual drops are
 * handled window-wide by useWindowDrop, so dropping anywhere works.
 */
export function DropZone({ onFiles, compact = false }: DropZoneProps) {
  const isDragging = useIsDraggingFiles();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Not part of React's typed attributes, so set it directly.
    folderInputRef.current?.setAttribute('webkitdirectory', '');
  }, []);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const { files } = event.target;
    if (files && files.length > 0) onFiles(classifyFiles(files));
    event.target.value = ''; // Allows choosing the same file again.
  }

  return (
    <div className={cx(styles.zone, isDragging && styles.active, compact && styles.compact)}>
      <div className={styles.icon} aria-hidden="true">
        <Upload />
      </div>
      <p className={styles.title}>
        {isDragging ? 'Drop to preview' : 'Drag and drop your website here'}
      </p>
      <p className={styles.hint}>
        HTML file, ZIP, or website folder · up to {formatBytes(MAX_UPLOAD_BYTES)}
      </p>
      <div className={styles.actions}>
        <Button variant="primary" icon={<FileUp />} onClick={() => fileInputRef.current?.click()}>
          Choose files
        </Button>
        <Button icon={<FolderOpen />} onClick={() => folderInputRef.current?.click()}>
          Choose folder
        </Button>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".html,.htm,.zip,text/html,application/zip"
        hidden
        data-testid="file-input"
        onChange={handleChange}
      />
      <input
        ref={folderInputRef}
        type="file"
        hidden
        data-testid="folder-input"
        onChange={handleChange}
      />
    </div>
  );
}
