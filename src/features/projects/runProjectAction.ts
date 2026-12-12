import { messageFor } from '../../errors';
import { toast } from '../../ui/toastStore';

/** Waits for a change to a project and tells the user if it fails. Resolves to whether it worked. */
export async function runProjectAction(action: Promise<void>): Promise<boolean> {
  try {
    await action;
    return true;
  } catch (error) {
    toast.error(
      'That didn’t work',
      messageFor(error, 'The browser’s storage returned an error. Please try again.'),
    );
    return false;
  }
}
