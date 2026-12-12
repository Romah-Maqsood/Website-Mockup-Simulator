import { useCallback, useEffect, useState } from 'react';
import { isToken, type SharedConcept } from '../../shared/shareLinks';
import { messageFor } from '../errors';
import { useDeviceStore } from '../features/devices/deviceStore';
import { Button } from '../ui/Button';
import { Gate, PasswordForm } from '../ui/Gate';
import { Spinner } from '../ui/Spinner';
import { DeniedError, openVisit } from './visitApi';
import { Viewer } from './Viewer';
import styles from './ClientApp.module.css';

/** Below this width, a desktop-sized mockup would be too small to read. */
const PHONE_WIDTH = 640;

// Remembered separately, so opening a link doesn't change your own simulator.
useDeviceStore.persist.setOptions({ name: 'wms-client-device' });
void useDeviceStore.persist.rehydrate();
if (window.innerWidth < PHONE_WIDTH) useDeviceStore.getState().setCategory('mobile');

type State =
  | { step: 'opening' }
  | { step: 'password' }
  | { step: 'denied' }
  | { step: 'failed'; reason: string }
  | { step: 'open'; name: string; concepts: SharedConcept[] };

/** The page at /preview: what someone with a client link sees. */
export default function ClientApp() {
  const [token] = useState(() => new URLSearchParams(window.location.search).get('token'));
  const [state, setState] = useState<State>({ step: isToken(token) ? 'opening' : 'denied' });
  const isOpening = state.step === 'opening';

  useEffect(() => {
    if (!isOpening || token === null) return;
    let outdated = false;
    openVisit(token)
      .then((reply): State =>
        reply.status === 'granted' ? { ...reply, step: 'open' } : { step: 'password' },
      )
      .catch((error: unknown): State =>
        error instanceof DeniedError
          ? { step: 'denied' }
          : { step: 'failed', reason: messageFor(error, 'Something went wrong.') },
      )
      .then((next) => {
        if (!outdated) setState(next);
      });
    return () => {
      outdated = true;
    };
  }, [isOpening, token]);

  const title = state.step === 'open' ? state.name : 'Design preview';
  useEffect(() => {
    document.title = title;
  }, [title]);

  const handleDenied = useCallback(() => setState({ step: 'denied' }), []);

  async function handlePassword(password: string) {
    try {
      const reply = await openVisit(token!, password);
      if (reply.status === 'granted') setState({ ...reply, step: 'open' });
      return null;
    } catch (error) {
      return error instanceof DeniedError
        ? 'Access denied. Check the password and try again.'
        : messageFor(error, 'Something went wrong. Please try again.');
    }
  }

  const retry = <Button onClick={() => setState({ step: 'opening' })}>Try again</Button>;
  switch (state.step) {
    case 'opening':
      return (
        <div className={styles.opening} role="status" aria-label="Opening">
          <Spinner size={22} />
        </div>
      );
    case 'password':
      return (
        <Gate title="Design preview" description="Enter the password you were given.">
          <PasswordForm
            label="Password"
            action="Open"
            autoComplete="off"
            onSubmit={handlePassword}
          />
        </Gate>
      );
    case 'denied':
      return (
        <Gate
          title="Access denied"
          description="This link doesn’t give access, or no longer does. Ask the person who sent it for a new one."
        >
          {isToken(token) && retry}
        </Gate>
      );
    case 'failed':
      return (
        <Gate title="Couldn’t open the page" description={state.reason}>
          {retry}
        </Gate>
      );
    case 'open':
      return (
        <Viewer
          token={token!}
          name={state.name}
          concepts={state.concepts}
          onDenied={handleDenied}
        />
      );
  }
}
