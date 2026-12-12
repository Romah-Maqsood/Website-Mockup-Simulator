import { MonitorSmartphone } from 'lucide-react';
import styles from './BrandMark.module.css';

export function BrandMark() {
  return (
    <span className={styles.brandMark} aria-hidden="true">
      <MonitorSmartphone />
    </span>
  );
}
