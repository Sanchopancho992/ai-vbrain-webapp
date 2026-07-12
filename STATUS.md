# Project Status

Last updated: 2026-07-12 (redesign + v5 + full E2E pass). This is the honest
ledger of what works, what doesn't, and what to do next.

## Redesign pass (latest)

- **UI fully redesigned** to the AI_vBrain mockups: dark slate + lime theme,
  custom icon set, sidebar AppShell, route-based pages under `/app/*` (Upload,
  Results grid, MPR detail, Report, Workspace, Settings, Help) + redesigned login.
- **Cornerstone upgraded to v5.4.17**; new `MprViewer` with synchronized
  CrosshairsTool (big axial + sagittal/coronal), voxel x/y/z + intensity readout,
  colormap switching, and a custom-icon toolbar.
- **Real brain data**: `public/samples/brain_t1.nii.gz` (real T1); synthetic
  circle and 403 URL removed. Offline "demo mode" lets the whole app be browsed
  without a backend (viewers use the bundled brain).
- **FULL E2E VERIFIED in Docker** (2026-07-12): `scripts/smoke.sh` passes
  (register -> login -> upload real brain -> process -> predict T2 -> fetch a
  14.9MB predicted volume), and the same flow works from the browser (CORS + auth
  200; authed app mode confirmed). Central `lib/api.ts` client added.
- Note: `/api/register` takes JSON `{email,password}`; `/api/login` takes form.

### Viewer fixes (latest, verified in browser)
- **Shared WebGL engine** (`lib/cornerstone/sharedEngine.ts`): all viewers now add
  viewports to ONE rendering engine. Fixes the vtk.js `getGLInformations` null
  crash caused by too many WebGL contexts (grid + MPR). Verified: grid (8 tiles),
  MPR (3 panes), and 3D all render, no crash.
- **Real 3D volume rendering** (`VolumeViewer3D.tsx`): `VOLUME_3D` viewport +
  TrackballRotate + VR preset dropdown; wired to `/app/results/vasculature`
  (default preset `MR-Angio`). Verified renders.
- **Toolbar icons fixed** (per-icon `_click`/`_unclick` flag; broken Reset icon
  fixed) + a working Save (screenshot) action.
- **Measurements verified real**: Length/Probe use the NIfTI's mm spacing; the
  x/y/z + intensity readout uses `transformWorldToIndex` + `voxelManager` (actual
  voxel values) - not random.

### Known non-blocking items
- Two dev-console warnings: a React HMR "setState during render" notice on the
  modality page and a token-refresh "Failed to fetch" when the backend is momentarily
  unreachable. Neither affects rendering.
- Toolbar parity DONE: full 13-button toolbar (Move, Draw, Eraser, W/L, Colors,
  Rotation, Orientation, Ruler, Add, Show, Full screen, Comment, Save). Draw/Eraser
  paint/erase a labelmap segmentation (BrushTool); Rotation spins the panes 90 deg;
  Orientation cycles Composite/MIP/MinIP/Average slab blend; Comment = arrow annotate.
- Legacy code PRUNED: the old `UserDisplay` god-component and its whole ecosystem
  (ShowAll/CompareUpload/MRAPage/User2D/UserNiftiInput/Admin/DatabaseAdmin/Analytics),
  the old `(scanner)` route group, old Auth UI (AuthContainer/LoginForm/RegisterForm),
  old `UI/toolBar.tsx`, `Navbar/MainNavbar`, and `NiftiViewerCompat` are deleted.
  `tsc` + production build pass (14 clean routes). `/scanner*` no longer exists -
  everything routes through `/` -> `/app/upload`.

---

## (Earlier merge pass ledger below)
 Pair with [CLAUDE.md](CLAUDE.md) (architecture) and
[docs/](docs/).

## Done in the merge/polish pass

- **Monorepo assembled** from the three source repos into `apps/frontend` +
  `apps/backend` + a single root `docker-compose.yml`. Built from the frontend
  `dev` branch and backend `develop` branch (the clean ones).
- **Backend mock inference** (`INFERENCE_MODE=mock`): predict tasks return
  synthetic numpy volumes, so the full upload -> process -> predict -> view flow
  runs with no GPU, no models, no TensorFlow import. Verified in isolation
  (`apps/backend/app/services/mock_inference.py` produces correctly-shaped,
  modality-specific volumes).
- **`FAST_PROCESSING` flag** to skip slow ANTs SyN registration for demos.
- **Papaya viewer fully replaced by Cornerstone3D** loading NIfTI natively:
  - New: `apps/frontend/src/lib/cornerstone/` (csInit, niftiSource, toolGroup)
    and `apps/frontend/src/components/viewer/` (NiftiViewer tri-planar MPR,
    CompareViewer, ShowAllGrid, NiftiViewerCompat drop-in adapter).
  - All active Papaya call sites (UserDisplay, CompareUpload, MRAPage, ShowAll,
    ShowAllMra) now render Cornerstone via the compat adapter.
  - Fixes the two Papaya pain points: proper teardown (engine destroy + volume
    cache purge + tool-group destroy + blob revoke) and no page-scroll hijack.
- **Verified the viewer renders**: `/viewer-demo` loads a bundled sample NIfTI,
  compiles clean, fetches the volume (200), and reaches "ready" with a working
  tri-planar view + tool toolbar. (A pixel screenshot could not be auto-captured
  due to a WebGL capture limitation in the headless browser pane; verify visually
  by opening the page.)
- **Junk removed**: ~20MB of duplicated Papaya JS/CSS, `bfg-1.14.0.jar` (14.5MB),
  `bigfiles.txt`, `random_file`, `tall git-filter-repo`, ARCHIVE CT components and
  route, `Render2d/` archive, dead `biba.ts`/`biba2.ts` middleware, unused
  `getCookie.tsx`, orphan `pages/app.js`, broken `Profile.tsx` + route, the
  old Papaya wrapper. Consolidated the two conflicting `next.config` files into
  one (the `.mjs`), removed the duplicate `yarn.lock`, dropped dead 3D deps
  (`vtk.js`/`three`/`dat.gui`/`stats.js`/`lil-gui`).
- **Small backend fixes**: `upload_to_s3` always-returns-False bug, leftover
  debug `print("Robert:")` statements, `requirements.txt` re-encoded UTF-16 ->
  UTF-8 with the duplicate `grpcio` pin removed.
- **Handoff docs**: this file, CLAUDE.md, docs/, and a `scripts/smoke.sh`.
- Frontend `tsc --noEmit` passes clean; `/login`, `/scanner`, `/viewer-demo`
  all compile (200) in `next dev`.
- **Frontend production build (`npm run build`) succeeds**: all routes prerender,
  including `/scanner` (the full app with the Cornerstone viewer) - confirming no
  SSR/window issues with the viewer integration. Only pre-existing ESLint warnings
  (useEffect deps, `<img>` suggestions), no errors.

## Known broken / not yet done

- **Full end-to-end run in Docker is NOT yet verified on this machine** because
  Docker Desktop is not installed here. The compose file is validated structurally
  and the pieces are verified in isolation, but the first `docker compose up`
  should be watched for issues (image builds, the ANTs template load, Postgres
  init). This is the #1 thing to do next - see "Next steps".
- **Segmentation / brush tool**: not ported. The viewer shows volumes + measurement
  tools but no labelmap painting (the source prototype's brush was already broken).
- **UserDisplay.tsx is still a 1000+ line god-component.** The CT branches were
  removed and the poll loops have a clean reusable replacement
  (`apps/frontend/src/lib/pollTask.ts`), but the ~6 inline Celery poll loops in
  UserDisplay were left in place (they work) rather than migrated - do this
  incrementally to avoid destabilizing the flow.
- **3D vasculature** still uses the original standalone vtk.js `GeometryViewer`
  HTML in `public/` (opened via the `/vtp` rewrite), not a Cornerstone 3D viewport.
  A `NiftiViewer3D` (VOLUME_3D + TrackballRotate) was scoped but not built.
- **No automated tests** on either side yet (a `scripts/smoke.sh` shell walk-through
  exists; a real pytest + Playwright suite is future work).

## Next steps (in priority order)

1. Install Docker Desktop, run `docker compose up --build`, and walk the full flow
   end to end (register -> upload the sample NIfTI -> process -> predict T2 ->
   view). Fix whatever surfaces on first real boot. Use `scripts/smoke.sh`.
2. Push this repo to a new GitHub repo (git history is a single clean initial
   commit; the user does the push).
3. Migrate UserDisplay's inline poll loops to `pollTask.ts`; continue splitting
   the god-component.
4. Address the security debt in [docs/security.md](docs/security.md) before any
   non-demo use.
5. When funding lands: obtain the SavedModels, set `INFERENCE_MODE=grpc`, and
   follow [docs/deployment-aws.md](docs/deployment-aws.md).

## Out of scope for this pass (by design)

Real model inference/GPU, actual AWS/GCP deployment, DICOM upload, mobile layout,
password reset, per-prediction delete, CI/CD. The architecture leaves clean seams
for all of these; see the original deployment doc's "Future Work" section
(summarized in [docs/history.md](docs/history.md)).
