import { useEffect, useState } from 'react';
import { HardDrive } from 'lucide-react';
import { formatBytes } from '../../../shared/limits';
import { cx } from '../../ui/cx';
import { useProjectStore } from './projectStore';
import styles from './StorageMeter.module.css';

/** Below this much free space, uploads may start to fail. */
const LOW_SPACE_BYTES = 500 * 1024 * 1024;

/** How much space saved websites take up, with a warning when little is left. */
export function StorageMeter() {
  const projects = useProjectStore((state) => state.projects);
  const [available, setAvailable] = useState<number | null>(null);

  useEffect(() => {
    let outdated = false;
    navigator.storage
      ?.estimate?.()
      .then(({ quota, usage }) => {
        if (!outdated && quota !== undefined) setAvailable(Math.max(0, quota - (usage ?? 0)));
      })
      .catch(() => {});
    return () => {
      outdated = true;
    };
  }, [projects]);

  const used = projects.reduce(
    (sum, project) => sum + (project.kind === 'upload' ? project.totalBytes : 0),
    0,
  );
  const isLow = available !== null && available < LOW_SPACE_BYTES;

  return (
    <p
      className={cx(styles.meter, isLow && styles.low)}
      title={available === null ? undefined : `About ${formatBytes(available)} available`}
    >
      <HardDrive size={14} aria-hidden="true" />
      <span>Storage</span>
      <span className={styles.value}>
        {isLow ? `Only ${formatBytes(available)} left` : `${formatBytes(used)} used`}
      </span>
    </p>
  );
}
