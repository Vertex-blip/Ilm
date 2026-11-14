# ILM on its own new DigitalOcean Droplet

**ASEMAI IS OUT OF SCOPE. Do not access, inspect, resize, configure or deploy to it.**
Provision a separate, clearly identified ILM Droplet. All paths and commands below
belong only to that new dedicated host.

This deployment keeps the existing Supabase PostgreSQL database and all application
records. It runs Java 17 continuously, serves the React build with Nginx, and proxies
`/api` on the same HTTPS origin. It does not provision a database, bootstrap an admin,
run Flyway, change a firewall, install host packages or replace another site's proxy.

The files are deployment preparation, not proof of a completed production migration.
Do not run release scripts until the correct production database, Droplet, SSH access,
custom domain and verified database backups have been established.

## Layout and prerequisites

- Install reviewed Docker Engine and Docker Compose **2.30.0 or newer** on the new
  dedicated ILM host as a separate explicit setup step. Compose
  `env_file.format: raw` preserves literal password characters without interpolation.
- Set up the dedicated ILM host's public edge proxy as Nginx under systemd, using its
  own certificate/renewal workflow. These scripts assume that preparation has been
  reviewed and completed; they do not install or replace a proxy automatically.
- A controlled custom domain/subdomain and a valid TLS certificate are available.
  The Vercel-owned `ilm-medrese.vercel.app` hostname is not independent DNS you can
  point at the Droplet. Keep the old deployment for rollback while validating the new URL.
- Blue and green candidates use **127.0.0.1:18080** and **127.0.0.1:18081** only. The
  Java backend has no published host port. Every release has its own Compose network.
- One slot is capped at 640 MiB backend + 64 MiB frontend, excluding runtime overhead.
  The JVM heap is capped at 60% of its container limit. Blue/green overlap needs room
  for both slots and the host OS: use the new 2 GiB ILM server and verify actual use.
  Preflight requires at least 850 MB currently available before staging a candidate.
  It also requires at least **5 GiB free** on both the Docker image-storage filesystem
  and the ILM state/assets filesystem before any pull or container creation.
  Prefer external builds; any first-release build on the new host must run sequentially
  before application containers, with sufficient free memory and disk.
- Docker access is effectively host administrator access. Restrict the deployment
  account, private files and directories to trusted operators.

Confirm the target host is the newly provisioned ILM Droplet before running anything.
Keep later image builds separate from running application workloads. Do not touch Asemai or any other application's
resources. Do not run a global Docker prune or overwrite unrelated virtual hosts.

## 1. Verify and back up the existing database

There is no database container or database volume in this Compose project. A host
snapshot does not capture the externally hosted Supabase database.

1. The identified source is **Medrese / ilm-portal**, project reference
   **`dgwkwkejywqxatzbfeec`**, in Seoul (`ap-northeast-2`). Privately re-confirm it
   against the actual live
   connection configuration. Match users/teachers/students and other expected data.
   A similarly named or empty project is not a valid replacement.
2. Identify the exact server version, `medrese` schema, sequences, constraints,
   extensions and **actual location of `flyway_schema_history`**. Do not assume the
   history table is in `medrese`; existing Flyway defaults may place it in `public`.
3. Create a consistent PostgreSQL **custom-format full logical backup** with a matching
   PostgreSQL client against the direct/session-pooler connection, not the transaction
   pooler. Supply credentials through a private `PGPASSFILE` or protected connection
   service file, never command-line passwords. Use `umask 077`, store outside the
   checkout and copy an encrypted copy off the Droplet. Inspect backup warnings.

   Example command shape, after configuring a protected `pg_service.conf` entry:

   ```bash
   umask 077
   pg_dump --dbname=service=ilm-production --format=custom --no-owner --no-acl \
     --file=/var/backups/ilm-medrese/production-YYYYMMDDTHHMMSSZ.dump
   pg_restore --list /var/backups/ilm-medrese/production-YYYYMMDDTHHMMSSZ.dump
   sha256sum /var/backups/ilm-medrese/production-YYYYMMDDTHHMMSSZ.dump
   ```

   A full dump avoids omitting migration history outside `medrese`. If Supabase-managed
   schemas/privileges prevent a complete full dump, resolve that with the documented
   Supabase backup/export procedure. An intentionally scoped dump must explicitly
   contain all `medrese` tables/sequences/large objects plus the actual Flyway history
   and required extensions/dependencies. Do not call an incomplete export a full backup.
4. **Restore drill:** restore into a separate, disposable database with a different
   identity and isolated credentials. Never run `pg_restore`, `--clean`, `DROP`, or
   migrations against the live source. Validate the archive's complete restore, table
   definitions, sequence state, constraints, history versions/checksums/success flags,
   representative records and relationships, password hashes, progress, tasks, journals,
   profiles, teacher avatar bytes and student photo data. Compare read-only source and
   restored manifests/checksums under a consistent snapshot; counts alone are insufficient.
   Supabase Auth, Storage objects or other external assets, if present in the verified
   production setup, require their own inventory and export: `pg_dump` does not copy
   object-storage file contents.
5. Keep the private verification report and encrypted archive. Complete a copy of
   `backup-attestation.example.txt` outside Git only after the drill succeeds. The gate
   requires the archive's actual checksum and a successful drill within the last 24h.
   The script validates the attestation/archive match; it cannot prove an operator's
   claims or replace the restore drill. Keep later database backups running continuously.

No record deletion or schema migration is part of this release. `ddl-auto=validate`,
JDBC `initialize-schema=never`, and Flyway disabled are fixed in Compose and in the
backend command arguments. A schema mismatch stops startup. Do not resolve it by
enabling `update`, `create`, `create-drop`, `baseline-on-migrate`, cleaning history or
turning on Flyway. Review that discrepancy separately against the restored copy.

## 2. Build reviewed immutable images

Use a reviewed clean commit and run the project's frontend/backend checks first.
Prefer a separate build machine. For the first release on the dedicated new ILM
host, privately transfer a `git archive` of that exact commit and build the two images
sequentially before starting application containers, after checking free disk/RAM.
No registry account, PAT, registry container or private-source publication is required.
Choose supported Eclipse Temurin **17 JDK/JRE**, Node **24 Alpine** (Vite-compatible),
and official **`nginx/nginx-unprivileged` Alpine** base images for the Droplet's actual
architecture. Review and record each base image's registry digest. Tags change;
Dockerfiles intentionally have no default base image.

From the repository root, with those non-secret digest references in shell variables:

```bash
docker build --file backend/Dockerfile.digitalocean \
  --build-arg JAVA_BUILD_IMAGE="$JAVA_BUILD_IMAGE" \
  --build-arg JAVA_RUNTIME_IMAGE="$JAVA_RUNTIME_IMAGE" \
  --label "org.opencontainers.image.revision=$ILM_RELEASE_COMMIT" \
  --tag "$BACKEND_RELEASE_TAG" .
docker build --file frontend/Dockerfile.digitalocean \
  --build-arg NODE_IMAGE="$NODE_IMAGE" --build-arg NGINX_IMAGE="$NGINX_IMAGE" \
  --label "org.opencontainers.image.revision=$ILM_RELEASE_COMMIT" \
  --tag "$FRONTEND_RELEASE_TAG" .
```

These builds run package installation and build code, so use reviewed source and
dependency lockfiles without production secrets in the environment. The root
`.dockerignore` excludes environment files, credentials, backups and local build outputs.
After a successful build, inspect both images' `.Id` and OCI revision label. Put the
exact `sha256:<64 hex>` **local image IDs** in the release manifest, never mutable
tags. Alternatively, an already approved private registry's `repository@sha256:<digest>`
references remain supported. Keep previous images for rollback. Staging never pulls
local IDs; it pulls only explicit repository digests, verifies every image's immutable
engine ID and exact reviewed OCI commit label, then starts Compose with `--pull never`.
The release scripts themselves never build images or publish source.

## 3. Prepare only the new dedicated ILM host

This is a reviewed operator step, not an unattended server bootstrap:

- Create `/etc/ilm-medrese` (0700) and `/var/lib/ilm-deploy` (0700), owned by the
  deployment operator. Create `/etc/nginx/ilm-medrese/revisions` for ILM-only proxy
  revisions. Keep this path outside any other application's directories.
- Create `/var/lib/ilm-deploy/public/assets` with both `public` and `assets` mode 0755.
  Containers mount `public` read-only. Staging imports hashed assets append-only from
  the reviewed frontend image before starting it; previous files are never overwritten
  or removed. This lets an already-open page load an old lazy chunk after a slot switch,
  even after the previous container is stopped. Monitor this small store's disk use;
  do not delete old hashes as routine release cleanup.
- Copy `runtime.env.example` to `/etc/ilm-medrese/runtime.env`, mode 0600. Privately
  preserve the **same production** `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` and configured
  AI/email/SMS values. No quotes: raw env values are literal, including `$` and `#`.
  Use a TLS-verified session-pooler connection copied from this project's Connect screen.
  A dedicated `ilm_runtime` SQL role is supported; for a session pooler its username is
  `ilm_runtime.dgwkwkejywqxatzbfeec`. Do not silently fall back to an owner/admin role.
- Place the completed backup attestation/archive outside the checkout, mode 0600.
- Copy `release.env.example` outside the checkout, fill the real commit, immutable images,
  verified Supabase reference, exact `ILM_EXPECTED_DB_HOST`, exact
  `ILM_EXPECTED_DB_USER`, and final HTTPS origin. Keep it private too. The parser
  accepts only that verified direct/session host on port 5432, database `postgres`,
  exactly one `sslmode=verify-full`, and exactly one
  `sslrootcert=/app/certs/supabase-prod-ca-2021.crt` parameter. It rejects duplicate,
  encoded or unknown JDBC parameters, arbitrary CA paths, userinfo, alternate hosts
  and TLS overrides. Encryption-only `sslmode=require` is no longer accepted.
- Create a dedicated initial maintenance revision containing only `return 503;`, and
  make `/etc/nginx/ilm-medrese/active-proxy.conf` a symlink to it. This isolates the
  new hostname until the candidate passes checks.
- Adapt `host-nginx.conf.example` as a **new ILM virtual host**, using the existing
  dedicated certificate/renewal workflow. Inspect `nginx -t` before reloading Nginx.
  The scripts never modify global proxy files, TLS keys, firewall rules or other vhosts.
  If port 80/443 or either candidate port belongs to an unexpected service, stop and
  inspect instead of killing it. Do not change public DNS/Telegram links yet.

The public proxy overwrites forwarded headers. Cookies remain secure, HTTP-only and
same-origin; CSRF remains enforced. Do not cache `/api`, HTML, `sw.js`, manifests or
recovery responses. Hashed `/assets/` files receive a one-year immutable cache. The
existing Telegram `frame-ancestors` CSP allowlist is retained. Inner API reads have a
bounded 125-second timeout and the TLS edge 130 seconds, allowing the existing AI
request budget to complete. Access logs are off to
avoid recording password-recovery query tokens in a default request log.

## 4. Stage, inspect, then activate

Run from the reviewed checkout on the intended host. Scripts require Bash, Docker,
curl, GNU core utilities, `ss`, `flock` and, for activation, administrative access to
the existing `nginx`/`systemctl`. Do not print `docker compose config` without `--quiet`
or container environments into shared logs: they contain credentials.

```bash
bash deploy/digitalocean/preflight.sh /etc/ilm-medrese/release.env
bash deploy/digitalocean/stage.sh /etc/ilm-medrese/release.env
```

Preflight is read-only. Staging pulls and starts only the selected **inactive** ILM
project, imports immutable assets into the shared store, verifies HTTP health and
anonymous access denial, and leaves public routing
unchanged. No destructive cleanup runs on failure. If that project already exists,
inspect it and its `org.ilm.managed=digitalocean-v1` label before deliberately reusing
the slot; the script refuses to replace an existing project automatically.

Health is **liveness only**, not proof that production records are correct. Before
activation, inspect container health/startup for DB/schema errors and verify the exact
source database identity and data/media availability. Exercise teacher/student login,
CSRF rejection, authorised reads/writes, recovery delivery, logout and a process restart
without losing persisted sessions. Use an isolated HTTPS candidate hostname/vhost
with the existing edge certificate workflow or a controlled tunnel; never publish a
plain HTTP backend. Use agreed test records, then verify existing records remain intact.
Test the Telegram WebView and measure cold/warm launches on a real user's connection.

After those checks pass, an operator acknowledges the exact tested commit:

```bash
ILM_VERIFIED_FLOWS=FULL_REVIEWED_COMMIT_SHA \
  bash deploy/digitalocean/activate.sh /etc/ilm-medrese/release.env
```

Activation atomically swaps only the ILM proxy include, checks Nginx, reloads it
gracefully, and checks the real HTTPS vhost with a local DNS override. Failed reload or
TLS health restores the prior include. Previous containers stay running. It does not
update DNS, Telegram/BotFather settings or reset user passwords. Switch public DNS
and Telegram Mini App/recovery URLs only after verifying the new domain end to end.

Changing the hostname requires a new browser login because cookies are host-scoped;
accounts, passwords and progress remain in the same database. Persistent PWA caches
and browser-local UI state also belong to the old origin and do not transfer as data.

## 5. Rollback and later cleanup

```bash
bash deploy/digitalocean/rollback.sh
```

This switches only to the recorded previous healthy ILM route. It does **not** restore
the database to an old backup, so users' newer records remain. First activation's prior
route is maintenance, which requires an intentional manual choice instead of this
healthy-slot rollback. Keep the old Vercel deployment and old DNS/Telegram settings
available during the initial move because they are separate from host routing rollback.

Once the new release has passed the agreed observation window, inspect the old
`ilm-blue`/`ilm-green` project and stop **only that inactive ILM project**, using the
exact matching manifest. Preserve its image digests/configuration. Do not run global
`docker compose down`, `down -v`, Docker prune, delete volumes, remove database files,
restore old backups over current data, or touch other workloads. A later release needs
an explicitly freed inactive slot, a fresh verified backup and another test pass.

## Pinned public Supabase CA

`supabase-prod-ca-2021.crt` is **only a public CA certificate**, not a password, key,
client certificate or database export. The official Supabase Studio
[download configuration](https://github.com/supabase/supabase/blob/master/apps/studio/hooks/custom-content/custom-content.json)
uses the production URL
[prod-ca-2021.crt](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt).
The copied file was checked as one PEM certificate and its **DER SHA-256** verified:

```text
80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA
```

The backend image copies this readable public file to `/app/certs/` for PostgreSQL
JDBC only. It does not import it into global Java/system trust stores. `verify-full`
checks both the certificate chain and the independently verified server hostname.
Never disable certificate/hostname verification to fix a connection error. If
Supabase rotates this CA, verify the new official download/fingerprint, update the
certificate and this document, rebuild the image and test the existing source through
the scoped configuration before deploying. See
[Supabase's SSL mode guidance](https://supabase.com/docs/guides/platform/ssl-enforcement).

## References

- [DigitalOcean Droplet pricing](https://www.digitalocean.com/pricing/droplets)
- [Separate Inference/Agents and account balances](https://docs.digitalocean.com/products/inference/how-to/manage-serverless-inference-prepayment/)
- [Multiple sites on one Droplet](https://docs.digitalocean.com/support/can-i-have-more-than-one-domain-on-the-same-droplet/)
- [Droplet backup scope](https://docs.digitalocean.com/support/how-do-i-manually-back-up-my-droplet/)
- [Docker Compose service reference](https://docs.docker.com/reference/compose-file/services/)
- [Official unprivileged Nginx image and immutable digests](https://github.com/nginx/docker-nginx-unprivileged)
