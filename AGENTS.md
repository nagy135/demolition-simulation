# Working on this repository

What the project is and how it works is in `README.md`.

- This repository is public. Keep addresses, private photos and videos, credentials and server details out of it.
- Several sessions may work in the same checkout. Commit only your own changes, and use a separate worktree if the checkout holds someone else's.
- Commits follow Conventional Commits with a scope, e.g. `feat(hillside): ...`, and go on `master`.

## Checks

- `npx tsc --noEmit`
- `scripts/chrome.sh 9410` starts a headless Chrome with WebGPU and a profile of its own; `scripts/shot.mjs` takes pictures through it. Load every scene that a change can reach and look for errors in the console. Headless Chrome refuses real full screen, so try that by hand.

## Deployment

"Deploy" means publishing the built files on the static host `hetzner`; the `html-share` skill has the connection and the folder. There is no service to restart and no pipeline: pushing publishes nothing.

| Page | Built with | Goes to |
| --- | --- | --- |
| https://html.infiniter.tech/demolition-simulation | `npx vite build --base=/demolition-simulation-files/ --outDir <new empty folder>` | the folders to `demolition-simulation-files/`, `index.html` to `demolition-simulation.html` |
| the house page (`house/`) | `node house/build.mjs <file>` | its existing single file on the host |

1. Build from a clean checkout of the commit you pushed. The base path matters: the default `./` gives 404s for textures and previews.
2. Upload the folders first (`assets`, `light`, `previews`, `sky`, `sounds`, `textures`) without deleting what is there: open pages still use the older files. Use `set -o pipefail`, so that a failed upload stops the rest. The rsync of macOS rejects `--chmod=D755,F644`.
3. Check with a dry run by checksum that nothing is missing, and only then upload `index.html` under a hidden name and `mv` it into place.
4. The house page draws the same house from the same code: deploy it too when `src/props`, `src/scenes/hillside.ts` or `house/` changed. If the built file has the checksum of the one on the host, there is nothing to upload.
5. Open the live page in a Chrome with WebGPU, check that it loads the new `index-*.js`, and let a scene play. It fetches some 20 MB at once and the host forbids caching, so a slow line can end in `ERR_HTTP2_PROTOCOL_ERROR` and an empty page. To tell that from a bad deploy, compare the checksums of all files as served on the host itself with those of the build.

To go back, build the older commit and deploy it the same way.
