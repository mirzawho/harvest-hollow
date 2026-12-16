# Hosting Harness Hollow in the cloud (multi-farm mode)

One container, one persistent volume, one public URL. Everyone who opens the URL can start their own farm in one
tap (no account), invite one friend with a one-time link, and come back later with their personal link. A farm
nobody visits for 7 days is deleted. This is `HH_MODE=multi`; the default single-farm mode (the LAN game, the
systemd unit in `deploy/harvest-hollow.service`) is unchanged.

## The image

The only published image reference is **`ghcr.io/mirzawho/harvest-hollow:latest`**.
Initial supported platform: **`linux/amd64`** (not ARM64); no multi-platform matrix or separate bot image.
The existing root Dockerfile is reused without changes.

```sh
docker build --platform linux/amd64 -t ghcr.io/mirzawho/harvest-hollow:latest .
docker run -p 127.0.0.1:3000:3000 -e HH_TRUST_PROXY=0 \
  -v hh-data:/data ghcr.io/mirzawho/harvest-hollow:latest    # http://localhost:3000
```

- `node:24-slim`, production dependencies only (`npm ci --omit=dev`), only `server/`, `shared/`, `public/` and the
  package files are copied (`.dockerignore` is an allow-list: saves, art sources, tests and docs never enter it).
- Every farm lives on the volume at `/data/farms/<id>/` (snapshot, journal, a few backups, `farm-meta.json`).
- The game runs as the unprivileged `node` user (uid 1000). The entrypoint starts as root only to hand a fresh
  root-owned cloud volume to that user (`chown` when `/data` is not already owned by uid 1000), then drops to it.
- Health check: `GET /api/status` (global counts only, never a farm id). It is `ok: false` (HTTP 200 with a body)
  when a farm is degraded or a save fails; the Docker `HEALTHCHECK` only checks that it answers.
- `SIGTERM` (a redeploy, a restart): every loaded farm closes its sockets and writes its final snapshot. Give the
  platform at least 10 seconds of stop timeout (measured: 0.3 s with 100 loaded farms on an SSD).
- **Run exactly one instance.** Farms live in this process's memory and on one volume; two instances would serve
  two different copies of a farm. Scale up (more memory), never out.

## GitHub Actions publication

`.github/workflows/docker.yml` (**Build and Publish Docker Image**) runs on pushes/merges to `cat` and manual
`workflow_dispatch` with **cat selected**. The job rejects every other ref, including `main`, feature branches
and PR refs; there is no PR trigger. Checkout uses the selected event revision, not a moving branch name.
The workflow is the owner's supplied standard sequence: checkout → Buildx → GHCR login → **Build and Push**.
Official actions are pinned to verified commit SHAs. Buildx builds `linux/amd64` with GitHub Actions layer caching
and `push: true` to the single latest reference. Registry login uses built-in `GITHUB_TOKEN` only, with
`contents: read` / `packages: write`. Concurrency serializes jobs without cancelling an active push.
For manual execution select `cat`; avoid rerunning historical runs against the mutable latest tag.
No PAT, release/version tags, GitHub Releases, deployment jobs or Kubernetes credentials are configured.
Existing `ci.yml` remains independent and unchanged.

There is **no publication-clearance flag or custom publication gate**. Login/build/push failures fail the job
with the official actions' error output. Check the actual **Build and Push** step and its registry digest;
a skipped step or a green badge alone does not establish publication. The supplied minimal workflow does not
add custom smoke, stale-tip or post-push verification steps; local container tests and operator pull verification
are recorded separately.

The Dockerfile is unchanged. `.dockerignore` excludes `public/js/telegram-web-app.js` **before COPY**, so no layer
of the new image contains those SDK bytes. Local image/layer tests verify the exclusion.
Removing the former workflow gate is **not legal clearance**, and a private registry is not a licensing exemption.
[CAT-013 evidence](../docs/cat/telegram-sdk.md) remains recorded separately; the image ships without that artifact.
Use the optional local SDK mount below if needed; the application never downloads it at runtime.
CAT-012 viewport acceptance also remains unresolved and is not changed by this publication fix.

### GHCR visibility and access (manual owner action)

The intended package is **Private**, repository-linked to `mirzawho/harvest-hollow`, for authorized deployment.
New GHCR packages default to private; this workflow never changes visibility or makes a package public.
Check package visibility and repository linkage in GitHub after publication. If an existing package is public,
the owner must correct its settings before running this workflow. Ensure this repository's Actions have write
access to any pre-existing package.
If login/push fails, check workflow `packages: write`, package Actions access and organization policies;
do not add custom registry credentials to CI to bypass missing access.

Before this fix's integration, package metadata inspection returned HTTP 404; no publication is inferred from
that response or the older green builds with skipped pushes. Human integration into `cat` is still required.
After integration, inspect the **actual Build and Push step**, its registry digest and the run's source commit.
An authorized operator authenticates their Docker client with a read-capable credential using `--password-stdin`,
not a secret literal in command history, then verifies:

```sh
docker pull ghcr.io/mirzawho/harvest-hollow:latest
docker image inspect ghcr.io/mirzawho/harvest-hollow:latest --format '{{json .RepoDigests}}'
```

Compare the registry digest with the successful cat publication run, not just a green workflow badge.
Anonymous pulls are not expected. No real credentials or administrative settings are committed here.

## Kubernetes / k3s (manual deployment)

[`k8s.yaml`](../k8s.yaml) is a single editable template: Namespace, 10Gi ReadWriteOnce PVC, one Deployment,
ClusterIP Service and standard Traefik Ingress. Do not apply until an authorized, privately pullable image
exists and the prerequisites below are ready. GitHub Actions never deploys it.

### Private image pull credentials

The reusable manifest contains no credentials. Prepare a protected Docker config with a credential authorized
to **read** this private package, then configure the existing Deployment using standard Kubernetes credentials:

```sh
kubectl -n harvest-hollow create secret generic ghcr-pull \
  --type=kubernetes.io/dockerconfigjson --from-file=.dockerconfigjson=<protected-docker-config.json>
kubectl -n harvest-hollow patch deployment harvest-hollow --type=strategic \
  -p '{"spec":{"template":{"spec":{"imagePullSecrets":[{"name":"ghcr-pull"}]}}}}'
```

Run this after the namespace/Deployment exist; until then the first Pod may report `ImagePullBackOff`.
Keep the config/Secret out of Git and logs. These are operator commands, not GitHub Actions secrets or CD.

### Optional locally supplied Telegram SDK

The image intentionally contains **no** `/app/public/js/telegram-web-app.js`. Ordinary browser gameplay still
works; Mini App SDK enhancements require an operator-supplied local file. Obtain applicable rights/notices for
your own use/distribution; do not assume private hosting or this change clears CAT-013.
Mount an approved file **before startup** at the normal path, read-only. The existing server discovers it and
serves it from the game origin with content versioning/SRI; no application flag or runtime download is needed.
Without that file the existing loader simply leaves the ordinary game running.

For Docker, add a read-only bind mount to the `docker run` command:

```text
--mount type=bind,source=<absolute-approved-sdk-file>,target=/app/public/js/telegram-web-app.js,readonly
```

For Kubernetes, use a local operator-managed ConfigMap (the file fits the 1MiB limit) and patch the existing
Deployment; no second image, service or additional deployment tooling:

```sh
kubectl -n harvest-hollow create configmap harvest-hollow-telegram-sdk \
  --from-file=telegram-web-app.js=<approved-local-sdk-file>
kubectl -n harvest-hollow patch deployment harvest-hollow --type=strategic -p '{
  "spec":{"template":{"spec":{
    "volumes":[{"name":"telegram-sdk","configMap":{"name":"harvest-hollow-telegram-sdk"}}],
    "containers":[{"name":"harvest-hollow","volumeMounts":[{
      "name":"telegram-sdk","mountPath":"/app/public/js/telegram-web-app.js",
      "subPath":"telegram-web-app.js","readOnly":true
    }]}]
  }}}
}'
```

Strategic merge preserves the existing `/data` volume/mount. Check the operator file's checksum/provenance
before mounting it. A `subPath` mount does not receive live ConfigMap updates; restart after an approved update
so file bytes, server build identity and SRI are computed together. Never mount over the entire `public/js` tree.

### Prerequisites and customization

- **Linux amd64 node**, Kubernetes supporting `networking.k8s.io/v1` Ingress, a working default StorageClass,
  and a running **Traefik** controller with IngressClass `traefik` (commonly supplied by k3s, not universal).
  Node selectors intentionally prevent scheduling this amd64 image on ARM-only k3s nodes.
- Point your real domain's DNS at the ingress and replace **both** `game.example.com` occurrences (rule and TLS
  host). Serve the game at `/`, not a rewritten subpath. The Telegram Mini App URL must be that same public
  **HTTPS origin**, e.g. `https://game.example.com`, with no private farm path/key.
- For the included annotation, install **cert-manager** and configure a functioning ClusterIssuer named
  `letsencrypt` with suitable challenge/DNS/network access; or edit the issuer name. Neither is installed here.
  Alternatively remove the cert-manager annotation and provision `harvest-hollow-tls` yourself in namespace
  `harvest-hollow` with a valid certificate/key. Do not commit certificate private keys.
  Configure Traefik's HTTPS entrypoint and HTTP-to-HTTPS redirection at the controller if not already enabled;
  the standard Ingress TLS block alone is not a universal redirect policy.
- Traefik supports the existing WebSocket upgrade on the same origin and catch-all `/` route without an
  extra Service/port or rewrite. Preserve Upgrade headers and long-lived WSS connections through any upstream
  proxy/load balancer; test them on your actual cluster. No inbound Telegram Bot API/webhook route is needed.
- `HH_TRUST_PROXY=1` assumes **one trusted reverse-proxy hop** (Traefik). The code takes the corresponding
  address from the right of `X-Forwarded-For` (`server/ip-limits.js`). Match the actual topology if another proxy
  is added; configure trusted forwarded headers at Traefik and prevent untrusted direct Pod/Service access.
  Incorrect trust can defeat per-client limits; direct container access requires `0`.
- Keep **replicas: 1** and **Recreate**, with no HPA. RWO alone does not prevent two processes on the same node.
  In-memory authoritative state, shared saves and Telegram Long Polling forbid overlapping instances, including
  another deployment/host using the same volume or bot token. Recreate updates cause expected downtime and
  WebSocket disconnects. Do not manually create a replacement while the old process may still be alive.
- The PVC mounts at `/data`, uses the cluster's default StorageClass, and is never `emptyDir`. Edit `10Gi` before
  initial apply; set `spec.storageClassName` on the PVC if you need a specific class. Changing a bound claim's
  class generally requires planned migration; expansion needs a supporting StorageClass.
  The existing entrypoint briefly starts as root to initialize ownership, then drops to uid 1000 (`node`).
  Do not force a non-root UID/read-only root filesystem or remove required chown/setpriv capabilities without
  separately validating volume initialization. Root-squashed storage or restricted Pod admission may require
  operator-provisioned ownership/approved policy. No privileged container, host network or API token is needed.
- Requests `250m` CPU / `512Mi` memory and limits `2` CPU / `2Gi` memory are **editable starting suggestions,
  not benchmarked capacity guarantees**. Size for active farms/players, loaded farms, mods and asset caches.
  Keep application defaults for unrelated features; never set `HH_DEV=1` in production.

Startup allows about five minutes. Readiness checks HTTP reachability every 10 seconds; liveness tolerates
about five minutes of consecutive failures to avoid restart storms during slow storage operations.
All probes use `GET /api/status` on port 3000. **HTTP 200 can contain `ok:false`, degraded farms or save errors**;
probes do not certify every farm or Telegram polling. Monitor that JSON and sanitized logs separately; do not
restart away corrupt-save evidence. Termination grace is 30 seconds; verify it fits your real storage/farm load.
Service port 80 routes to container port 3000; only Traefik should expose it publicly.

### Optional Telegram Secret

The game and bot are **one process/container/Deployment**, not separate services.
With Telegram disabled, leave the optional `harvest-hollow-telegram` Secret absent and all three
`TELEGRAM_BOT_*` variables absent. With it enabled, supply **all three** correctly; partial/invalid configuration
refuses application startup. Never apply a dummy-token Secret.

The trusted custom **Telegram Cat Bot API server** is `https://cr0.ir` (`TELEGRAM_BOT_ENDPOINT`); it receives
the token and bot traffic and must be trusted by the operator. It is not the game's address.
`TELEGRAM_BOT_MINI_APP_URL` is instead the public game HTTPS origin matching the Ingress domain.
The bot uses **outbound Long Polling**; allow egress to that custom API, not an additional inbound endpoint.
See [Telegram operations/security](../docs/cat/telegram.md) for all configuration and native acceptance limits.

Create the namespace first, then an operator-only Secret using a protected temporary env file **outside Git
and the Docker build context**. Populate that file with your real values (no committed credentials):

```text
TELEGRAM_BOT_ENDPOINT=https://cr0.ir
TELEGRAM_BOT_TOKEN=<operator-supplied-valid-token>
TELEGRAM_BOT_MINI_APP_URL=https://game.example.com
```

```sh
kubectl create namespace harvest-hollow --dry-run=client -o yaml | kubectl apply -f -
# Create the file with mode 0600; use a secure editor, not a token in shell history.
kubectl -n harvest-hollow create secret generic harvest-hollow-telegram \
  --from-env-file=<protected-operator-env-file>
```

Delete the temporary credential file securely under your operating procedures. Never paste the Secret YAML,
token or credential-bearing API paths into logs/PRs. To disable Telegram, delete that optional Secret and restart
the Deployment so the old environment/polling process is removed. Secret updates also require a restart.

### Apply, update and inspect

After editing the domain/TLS/storage and optionally preparing the Secret:

```sh
kubectl apply -f k8s.yaml
kubectl -n harvest-hollow rollout status deployment/harvest-hollow
kubectl -n harvest-hollow logs -f deployment/harvest-hollow
```

Only the mutable **latest** tag is published. A new push **does not restart an existing Pod** and reapplying an
unchanged manifest does not update it. After a successful publication, explicitly run:

```sh
kubectl -n harvest-hollow rollout restart deployment/harvest-hollow
kubectl -n harvest-hollow rollout status deployment/harvest-hollow
```

`imagePullPolicy: Always` resolves the current tag when a container starts (layers may be cached).
Record the running imageID/digest and OCI revision for incident traceability. `latest` is mutable, has no
versioned rollback history, and `rollout undo` to the same tag is **not** a reliable binary rollback.
There are no automatic image updaters, Argo CD or CD credentials.

### Backups and data safety

Back up **all of `/data`**, not just the PVC manifest or newest snapshot. Per-farm local backups on that same
volume are not disaster recovery. Arrange tested, access-controlled off-volume backups/storage snapshots with
consistent journal/snapshot handling (prefer a clean application stop or storage-consistent snapshot), retention
and restore drills. Never test restoration against the only production volume.
Deleting the **namespace or PVC can destroy saved farms**, depending on StorageClass/PV reclaim policy.
Check that policy, default seven-day inactive-farm retention and backup retention before deployment; resizing
or reapplying YAML is not a backup. Keep Secrets/TLS recovery separate and protected.

## Environment

| Variable | Default (image) | What it does |
|---|---|---|
| `PORT` | `3000` | The HTTP port. Railway and Render set it; Fly uses `internal_port`. |
| `HH_MODE` | `multi` | `multi` = this hosted mode. `single` = one farm, the LAN game. |
| `HH_DATA_DIR` | `/data` | Where the farms live. Mount the volume here. |
| `HH_MAX_FARMS` | `500` | Farms stored at once. Above it, "Start a new farm" shows "we are full". |
| `HH_FARM_TTL_DAYS` | `7` | A farm with no player connected for this many days is deleted (the sweep runs hourly; days the host itself was down do not count). |
| `HH_MAX_LOADED` | `64` | Farms kept in memory at once (least recently used idle farms are unloaded first). |
| `HH_FARM_IDLE_MS` | `600000` | A farm with no open socket for this long (10 min) is saved and unloaded. |
| `HH_CREATE_PER_HOUR` / `HH_CREATE_PER_DAY` | `5` / `20` | New farms per client address. |
| `HH_WS_PER_IP` | `16` | Open game sockets per client address, all farms together. |
| `HH_TRUST_PROXY` | `1` | Reverse proxies in front of the server. Railway, Fly and Render have exactly one: keep `1`. Set `0` only when the container is reached directly (then X-Forwarded-For is ignored). |
| `HH_BACKUP_HOURS` / `HH_BACKUP_DAYS` | `3` / `3` | Backups kept per farm (the newest of each of the last N hours / days). |
| `HH_TZ` | container zone (UTC) | The calendar zone of a farm whose creator's browser did not send one (`POST /api/farms { tz }`). |
| `HH_LOG` | `json` | One JSON object per log line. No request logging; keys, farm ids and full client addresses are never logged (an abuse warning names the /24 or /48 network only). |
| `HH_ADMIN_TOKEN` | unset | Turns on the ideas admin routes (`/api/admin/ideas`, see "Ideas from players"). At least 24 characters, e.g. `openssl rand -hex 32`; a shorter one leaves them off. Unset: those routes answer 404. |
| `HH_HELPER` | `off` in multi mode | Harvey, the in-game helper. Stays off on the public host until the owner sets `on` after the provider steps in `docs/harness-owner-test.md` §5. The telemetry receiver (`POST /api/telemetry`) is mounted either way. |
| `HH_CLAUDE_HOSTING` / `HH_CHATGPT_HOSTING` | unset | `accepted` once the operator accepted Anthropic's Commercial Terms for hosting Claude Code; `approved` once OpenAI approved this hosted app for Sign in with ChatGPT. Unset: that provider is shown as unavailable. `HH_HELPER_CLAUDE=off` / `HH_HELPER_CHATGPT=off` hide one entirely. |
| `HH_MOD_WORKERS_MAX` | `16` | Loaded farms that carry a helper change, one worker thread each (~30-50 MB); above it such a farm's socket is refused 503 until another sleeps. |
| `HH_IDEAS_PER_DAY` | `200` | Ideas accepted in any 24 hours, from everyone together (on top of 5 an hour and 20 a day per address). |
| `HH_DELETE_PER_HOUR` | `10` | "Delete this farm now" requests per client address an hour. |
| `HH_STARS_URL` | GitHub API | Where the server asks for the landing page's GitHub star count (at most once an hour; visitors' browsers never call GitHub). `off` = no count. |
| `HH_ASSET_HOST` | `on` | Option 2: serve this build's static game files under `/b/<build>/` to other origins (CORS on those files only). `off` is the kill switch: every farm server's handshake then says "mismatch" and its pages take their files from the farm server again. |

Never set `HH_DEV=1` in production (time-warp and other test routes, loopback only). With `NODE_ENV=production`
(the image sets it) the server refuses to start in multi mode when `HH_DEV=1` is set: behind a reverse proxy on the
same machine every visitor would look like loopback to those routes.

## Security notes

- Keys: farm ids are 12 base32 characters (60 bits), member secrets 256 bits and invite tokens 128 bits, all from the
  OS random source. Only their SHA-256 hashes are stored, and they are compared in constant time. No key, invite or
  farm id is written to any log line: a farm appears as `farm=<8 hex>`, a hash of its id, and every host log line is
  redacted, an uncaught error's stack included.
- URLs: the personal link's key is a `#k=` fragment, which browsers never send. The landing page keeps the creator's
  secret in the device's storage, not in the address. The invite's `?join=` is in the query by design (it is the
  link). Pages answer `Referrer-Policy: same-origin`, so that query never leaves in a Referer header.
- No enumeration: no route lists farms. `/f/<any well-formed id>` serves the same page whether the farm exists or not.
  `GET /api/f/:id/*` and the socket handshake share one budget of 120 lookups a minute per address, so guessing a
  60-bit id is hopeless.
- Limits per address: 5 new farms an hour and 20 a day, 30 invites an hour, 16 open sockets. There is also the global
  `HH_MAX_FARMS` cap. State-changing requests from another site's page are refused (`Origin` check).
- `HH_TRUST_PROXY=1` takes the client address from the entry the platform's proxy appends to `X-Forwarded-For`.
  When the container is reached **directly** (no proxy, e.g. a plain `docker run -p` on a public machine), a client
  could put any address there and dodge the per-address limits, so set `HH_TRUST_PROXY=0` in that case.

## Railway

1. New project -> Deploy from the GitHub repo. Railway finds the `Dockerfile`.
2. Add a **Volume** to the service, mount path `/data` (1 GB is plenty for 500 farms, see the budget below).
3. Variables: nothing is required. Optional: `HH_MAX_FARMS`, `HH_TZ`.
4. Settings -> Networking -> Generate Domain. Settings -> Deploy -> Healthcheck Path: `/api/status`.
5. Keep **Replicas = 1** (a volume can be attached to one replica only anyway).

Option 2 (release 1.0): a self-hosted farm with `HH_ASSET_ORIGIN` set loads its game files from this host when it
runs the SAME build. Deploy both with `tools/deploy-both.sh <commit>` (the farm server first, one export for both). A
deploy of this host alone strands the open option-2 pages' lazy loads (their old `/b/<build>/` answers 404): set
`HH_ASSET_HOST=off` first, or use deploy-both.

## Fly.io

```toml
# fly.toml
app = "harvest-hollow"
primary_region = "fra"
kill_timeout = 30

[build]
  dockerfile = "Dockerfile"

[mounts]
  source = "hh_data"
  destination = "/data"

[http_service]
  internal_port = 3000
  force_https = true
  auto_stop_machines = "off"     # sockets stay open; a stopped machine drops every player
  min_machines_running = 1

  [[http_service.checks]]
    method = "GET"
    path = "/api/status"
    interval = "30s"
    timeout = "5s"
    grace_period = "30s"

[[vm]]
  memory = "512mb"
```

```sh
fly launch --no-deploy        # keep the fly.toml above
fly volumes create hh_data --size 1 --region fra
fly deploy
fly scale count 1
```

## Render

1. New -> Web Service -> the repo; Runtime **Docker**.
2. Add a **Disk**: mount path `/data`, 1 GB (disks need a paid instance type).
3. Health Check Path: `/api/status`. Instances: 1.
4. Render sets `PORT`; nothing else is required.

## Memory and disk budget (measured 2026-10-05, Node 24, `.scratch` scripts of the server lane)

Lead check in the image itself (2026-10-05): the image is 489 MB on disk (node:24-slim is 332 MB of that; the game's
files are 70 MB and its production dependencies 31 MB), about 130 MB compressed. The container's RSS sat at 157-163 MB
with one farm or with 60 newly created farms loaded, so a new farm stays under the noise of the garbage collector
(the server lane's heap numbers below are the precise ones).

| What | Heap | RSS |
|---|---|---|
| The process, booted, no farm loaded | 15.5 MB | ~115 MB |
| ... plus every game file served once (283 modules and asset packs, gzip cache) | | ~220 MB |
| Per loaded farm, busy level 30 (282 objects, 85 KB save) | ~270 KB | ~0.85 MB |
| Per loaded farm, new | ~31 KB | ~0.34 MB |
| Per stored (unloaded) farm: its index entry | < 10 KB | |
| 1,200 load/unload cycles of one busy farm | no growth | |
| Waking a sleeping busy farm (load, catch-up, snapshot) | ~25 ms | |

| Disk per farm | |
|---|---|
| New farm (snapshot, meta, first backup) | ~14 KB |
| Busy level 30 farm (85 KB snapshot + backups) | ~95 KB, up to ~200 KB with all 6 backups |

So a **512 MB** container holds the default 64 loaded farms with room to spare (~220 MB + 64 x 0.85 MB = ~275 MB);
on **1 GB** raise `HH_MAX_LOADED` to 200-300. 500 stored farms need at most ~100 MB of volume.

## Caching and a CDN

The game page (`/f/<id>`) and the landing page (`/`) are `no-cache` with an ETag. Every module, stylesheet and asset
pack is requested with a content hash (`?v=<hash>`) and answered `Cache-Control: public, max-age=31536000, immutable`,
so a platform CDN in front of the container can cache them safely; a new deploy changes the hashes. Nothing under
`/api/` or `/ws` is cacheable.

## Ideas from players

The landing page and the game's "Suggest an idea" (More menu, Settings) post to `POST /api/ideas`. Each idea is one
line of `<HH_DATA_DIR>/ideas/ideas.jsonl` on the volume (0600): an id, the time, the category, the text, the optional
name and contact, the farm id when it came from inside a farm, the language and the browser family ("Safari on iOS").
No address is stored: the per-address limits key on a salted hash kept in memory only. A filled honeypot field is
answered like a success and dropped. Text is plain text, never rendered as HTML.

Review them with `GET /api/admin/ideas?status=new|all` and `POST /api/admin/ideas/<id> { "status": "liked", "note": "…" }`
(statuses `new liked planned done declined`; each change is a line of `ideas/status.jsonl`, append-only), with
`Authorization: Bearer <HH_ADMIN_TOKEN>`. Ten wrong tokens from one address in 15 minutes lock that address out for
the rest of the window. `tools/ideas.mjs` does all of this from a terminal (the token from a 0600 file).

## Privacy

`/privacy` (public/privacy.html, English and Bulgarian) tells players what is kept, why and for how long; keep it true
when the code changes (test/privacy-page.test.js ties its numbers to the code). In short:

- Ideas and privacy requests older than 365 days are deleted by the hourly sweep. `DELETE /api/admin/ideas/<id>`
  removes one idea for good (both files rewritten atomically).
- The page's form posts `POST /api/privacy` (what: delete my idea, a farm I lost access to, a copy of my data,
  something else; a description; an optional contact) to `<HH_DATA_DIR>/privacy/requests.jsonl` (0600, no address, no
  browser). `node tools/ideas.mjs list` shows open requests first; `privacy`, `privacy done <id>`, `delete <idea>` and
  `delete-farm <farm id or address>` (`DELETE /api/admin/farms/<id>`) answer them. Answer within one month.
- "Delete this farm now" (Settings > Farm, any farmer): `POST /api/f/<id>/delete`; the folder, backups included, goes
  at once and every open screen is told.
- The platform keeps its own request logs (on Railway: time, path, client IP, user agent) under its own retention;
  the page says so.

## Operating it

- `GET /api/status`: `farms.stored`, `farms.loaded`, `farms.connections`, `farms.online`, `farms.created`,
  `farms.deleted`, `degraded`, the timing summary (`perf`). No farm ids.
- A farm that will not load (a corrupt journal) is logged with its tag (`farm=<8 hex>`, a hash of the id, never the
  id) and the files are kept in that farm's `incidents/` folder; the other farms are not affected.
- Backups: each farm keeps its own few backups on the volume; for disaster recovery use the platform's volume
  snapshots.
