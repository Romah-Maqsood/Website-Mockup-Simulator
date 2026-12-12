import { config } from './config';

// Phase 0 placeholder. The real app shell (sidebar, toolbar, preview stage)
// is built in Phase 1.
export function App() {
  return (
    <main className="placeholder">
      <h1>Website Mockup Simulator</h1>
      <p>Project setup complete. The interface is built in the next phase.</p>
      <p className="placeholder__meta">Preview origin: {config.previewOrigin}</p>
    </main>
  );
}
