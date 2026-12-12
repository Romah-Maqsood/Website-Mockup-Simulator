# Website Mockup Simulator

A general-purpose tool for previewing any website inside realistic desktop, tablet and
mobile device mockups. Drop in an HTML file, a ZIP or a folder (or enter a URL) and the
actual website renders at the exact viewport you choose.

Nothing in this project is tied to a particular client or website.

## Prerequisites

- [Node.js](https://nodejs.org/) 22 or newer (`node --version`)
- Chrome or Edge (primary supported browsers for now)

## Getting started

```bash
npm install
npm run dev
```

`npm run dev` starts **two** local servers:

| URL                               | What it is                                                         |
| --------------------------------- | ------------------------------------------------------------------ |
| http://localhost:5173             | The simulator app: open this one                                   |
| http://localhost:5174/bridge.html | The preview host, which serves uploaded websites (used internally) |

Press `Ctrl+C` to stop both.

## Scripts

| Command             | Purpose                                                        |
| ------------------- | -------------------------------------------------------------- |
| `npm run dev`       | Start the app and the preview host together                    |
| `npm run build`     | Type-check, then build both into `dist/app` and `dist/preview` |
| `npm run typecheck` | Run the TypeScript compiler without building                   |
| `npm run lint`      | Check code with ESLint                                         |
| `npm run format`    | Format all files with Prettier                                 |
| `npm test`          | Run unit tests once (`npm run test:watch` to keep watching)    |

## Configuration

Copy `.env.example` to `.env.local` to override settings.

- `VITE_APP_ORIGIN`: the origin of the simulator app, the only one the preview host accepts
  websites from. It defaults to `http://localhost:5173` during development.
- `VITE_PREVIEW_ORIGIN`: the origin that serves uploaded websites. It defaults to
  `http://localhost:5174` during development and **must** differ from the app's origin.

- `ADMIN_PASSPHRASE`: the passphrase for client links, at least 12 characters. The feature is
  off until you set it. Never put `VITE_` in front: that would publish it.

Restart `npm run dev` after changing settings.

## Architecture in brief

The simulator runs on **two origins**:

1. **App origin**: the trusted simulator UI. It stores your projects in the browser
   (IndexedDB).
2. **Preview origin**: a small separate site. A Service Worker there acts as a virtual
   web server for the uploaded files, so relative paths, CSS, fonts, scripts and links
   between pages work as they would on a real host.

Because the uploaded website runs on a different origin, inside a sandboxed iframe,
its scripts cannot read the simulator's data or control its interface.

```
shared/         Code used by both origins (limits, message protocol)
src/            The simulator app (React + TypeScript)
  admin/        Admin panel for client links, at /admin
  client/       The page clients see, at /preview
  app/          Layout shell: sidebar, toolbar, stage, status bar, dialogs
  features/     Feature modules (theme, ingest/drag-and-drop, later devices and preview)
  storage/      Saved projects (IndexedDB)
  ui/           Reusable components (Button, Dialog, SegmentedControl, Toast, ...)
  styles/       Design tokens (light + dark), reset and global styles
preview-host/   The isolated preview origin (bridge page + Service Worker)
server/         Client links: the server that decides who sees shared designs
  src/          The server itself; runs on Cloudflare and on your computer
  local/        Stand-ins for Cloudflare's database and file storage, for `npm run dev`
  migrations/   Database tables
scripts/        Developer scripts (dev server launcher)
tests/          Test setup, end-to-end tests and test fixtures
```

## How the device preview works

- The website renders in an iframe set to the **exact viewport size** you choose (for
  example 390 × 844). Its media queries and `window.innerWidth` see that real size.
- The device frame is drawn around that viewport. The whole mockup is then scaled with a
  CSS transform to fit the screen. Scaling changes only how big it looks, never the size
  the website lays out at.
- A `ResizeObserver` recalculates the scale whenever the available space changes.
- Rotating swaps width and height. Switching device or rotating never reloads the site.

Known limits: this simulates viewport size, not a real device. The user-agent string,
device pixel ratio, touch-only input and `hover`/`pointer` media queries still reflect
your computer. Some websites refuse to be shown inside another page (via
`X-Frame-Options` or CSP `frame-ancestors`); use "Open in a new tab" for those.

## How uploads are read

Dropped or picked files go through `src/features/ingest/` before anything else happens:

1. **Read.** ZIPs are extracted in a Web Worker so the interface stays responsive. Folders
   are walked recursively.
2. **Check.** Paths that try to leave the website's folder are refused, as are damaged or
   password-protected ZIPs. Junk such as `.git/`, `__MACOSX/` and `.DS_Store` is ignored.
3. **Tidy.** A folder wrapping the whole site is removed, so `my-site/index.html` becomes
   `index.html`.
4. **Find the start page.** `index.html`, then `index.htm`, then the only HTML page.
   Otherwise the likeliest page opens, and you can pick another from the project's menu
   ("Start page and files").

Limits (in `shared/limits.ts`): 250 MB per upload, 500 MB once extracted, 5,000 files.

## How uploaded websites are shown

1. The app sends the website's files to `bridge.html`, a hidden frame on the preview origin.
   The bridge only accepts messages from the app's origin (`VITE_APP_ORIGIN`).
2. The bridge keeps a copy in that origin's Cache Storage, under an id that changes whenever
   the files are replaced, so an old version is never shown.
3. The device frame opens `/p/<id>/<page>` on the preview origin, and a Service Worker
   answers every request from that copy. Relative links, `fetch()`, fonts, modules and video
   seeking work. Root-relative addresses such as `/css/app.css` are sent on to the website's
   folder.

The copy means an uploaded website takes up about twice its size on disk. Copies of deleted or
replaced websites are removed automatically.

Known limits:

- Only static websites work. Forms and pages that need a server (PHP, Node) don't.
- The website runs in a folder, not at the root of a domain. Single-page apps that read
  `location.pathname` themselves (such as React Router's `BrowserRouter`) may show their "not
  found" page; hash-based routing works.
- "Open in a new tab" for uploads needs the app and the preview host to be on the same site
  (for example two subdomains of one domain). Browsers otherwise keep their storage apart.

## How projects are saved

Projects are kept in this browser's IndexedDB, behind the `ProjectRepository` interface in
`src/storage/`. Each change is a single transaction, so a failed or cancelled save leaves
nothing behind. The open project and the device settings are remembered in `localStorage`.

Saved projects belong to one browser on one computer, and clearing the browser's site data
deletes them. Keep the original files; an export/import backup is planned for Phase 7.

## How client links work

Everything works on your computer. Clients can only open links once the project is deployed.

Tick "Also generate client link" when you add a project, or choose "Create client link" in a
project's menu. You can also open `/admin` (http://localhost:5173/admin) yourself. Log in with your passphrase, choose the concepts
and create a link. The panel also shows each link's status, views and activity, and which
copies are on the server. After changing a shared project, use "Update" there to send the new
version. The panel lists the projects of the browser you open it in.

Your projects stay in your browser. Only the ones you share are copied to the server, which
checks every request before sending anything:

1. The client's browser sends the link's token (and password) to `/api/visit`. If they are
   right, that counts as one view and starts a visit of up to 8 hours, which survives reloads.
2. Each time a concept is opened, the visit gets a ticket that works once, for a minute. The preview origin swaps it for a
   private cookie and opens the website at `/s/<visit>/<project>/`.
3. Every file needs that cookie, and the link is checked again each time. A copied address
   doesn't work elsewhere, and revoking a link works at once, also for pages that are open.

The admin API only accepts requests from the app's own origin, so an uploaded website can't use
your login. On your computer everything is kept in `.local-server/` (ignored by Git).

The client page (`/preview?token=...`) asks for the password if there is one, then shows the
allowed concepts in the device frames. It checks every 30 seconds whether the link still works,
and closes the designs when it doesn't. Only opening the page can count as a view.

Limits: 100 MB per shared file (Cloudflare's limit for one request). Websites that change their
address with `pushState` and then load root-relative files may miss those files. And no system
can stop a client from taking screenshots or saving pages they're allowed to see.

## Security note

Uploaded websites are treated as untrusted and isolated from the simulator, but this is a
**preview tool for your own or trusted sites**, not a malware sandbox. An uploaded site can
still use CPU heavily, make network requests, and read other projects stored on the
preview origin.

## Roadmap

0. ✅ Project setup
1. ✅ Design system and app shell (light/dark toggle, layout, first-run drop zone)
2. ✅ Device preview engine (presets, rotation, scaling, URL mode)
3. ✅ Upload and ZIP extraction (validation, path safety)
4. ✅ Project storage and management
5. ✅ Preview host: rendering uploaded multi-file websites
6. Diagnostics (missing files, JavaScript errors, blocked embeds)
7. Polish (animations, shortcuts, accessibility, export/import)
8. End-to-end tests and deployment (Cloudflare Pages)
