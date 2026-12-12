import { messageFor } from '../errors';
import { Gate, PasswordForm } from '../ui/Gate';
import { useAdminStore } from './adminStore';
import styles from './LoginScreen.module.css';

export function LoginScreen() {
  const logIn = useAdminStore((state) => state.logIn);

  async function handleSubmit(passphrase: string) {
    try {
      await logIn(passphrase);
      return null;
    } catch (error) {
      return messageFor(error, 'Logging in didn’t work. Try again.');
    }
  }

  return (
    <Gate title="Client links" description="Enter the admin passphrase to continue.">
      <PasswordForm
        label="Passphrase"
        action="Log in"
        autoComplete="current-password"
        onSubmit={handleSubmit}
      />
      <a className={styles.back} href="/">
        Back to the simulator
      </a>
    </Gate>
  );
}
