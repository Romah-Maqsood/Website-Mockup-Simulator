import { DropZone } from '../features/ingest/DropZone';
import { useIngestStore } from '../features/ingest/ingestStore';
import { usePreviewStore } from '../features/preview/previewStore';
import { UrlForm } from '../features/url/UrlForm';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { useLayoutStore } from './layoutStore';
import { useUploadHandler } from './useUploadHandler';
import styles from './NewProjectDialog.module.css';

export function NewProjectDialog() {
  const open = useLayoutStore((state) => state.newProjectOpen);
  const close = useLayoutStore((state) => state.closeNewProject);
  const openUrl = usePreviewStore((state) => state.openUrl);
  const handleUpload = useUploadHandler();

  return (
    <Dialog
      open={open}
      onClose={close}
      title="New project"
      description="Add a website to preview. It opens as soon as it’s added."
      footer={<Button onClick={close}>Cancel</Button>}
    >
      <DropZone onFiles={handleUpload} compact />
      <div className={styles.separator}>
        <span>or preview a website address</span>
      </div>
      <UrlForm
        onSubmit={(url, name) => {
          useIngestStore.getState().clear();
          openUrl(url, name);
          close();
        }}
      />
    </Dialog>
  );
}
