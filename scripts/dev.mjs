// Starts both development servers with one command:
//   - the simulator app      (http://localhost:5173)
//   - the preview host       (http://localhost:5174)
// They run on different ports, which makes them different origins, so
// uploaded websites are isolated from the simulator (see README).
import { createServer } from 'vite';

const servers = [
  { name: 'Simulator app', configFile: 'vite.config.ts' },
  { name: 'Preview host ', configFile: 'vite.preview-host.config.ts' },
];

const running = [];

for (const { name, configFile } of servers) {
  const server = await createServer({ configFile });
  await server.listen();
  running.push(server);
  const url = server.resolvedUrls?.local[0] ?? '(unknown URL)';
  console.log(`  ${name}  ->  ${url}`);
}

console.log('\n  Press Ctrl+C to stop both servers.\n');

async function shutdown() {
  await Promise.all(running.map((server) => server.close()));
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
