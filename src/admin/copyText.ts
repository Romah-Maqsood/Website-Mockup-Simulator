import { toast } from '../ui/toastStore';

export async function copyText(text: string, what: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch (error) {
    console.error(error);
    toast.error(
      'Couldn’t copy',
      'Your browser didn’t allow it. Select the text and copy it yourself.',
    );
  }
}
