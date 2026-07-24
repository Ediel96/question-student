# TODO / Known gaps

## Full `docker compose up` (all 3 services together) not verified end-to-end

**What's missing:** Running `docker compose up -d` for the complete stack
(`mysql` + `api` + `web` together) was blocked by a Docker Desktop bug on
the local machine: a phantom "port 3000 already allocated" error from
Docker's internal port allocator, even though port 3000 was confirmed free
at the OS level (`lsof -ti:3000` empty).

**Why:** The only known reliable fix is restarting Docker Desktop, which
would also have restarted several *other, unrelated* containers already
running on this machine for other projects (`habit-tracker-*`,
`cocabuffett-*`, `auth-service`, `life-organizer-db`). The user was asked
and chose not to restart Docker Desktop, to avoid disrupting those.

**What *was* verified instead** (see `docs/architecture.md` and the final
summary for full detail):
- `docker build -f apps/api/Dockerfile .` succeeds.
- `docker build -f apps/web/Dockerfile .` succeeds.
- The built `api` image, run directly on the same Docker network as the
  `mysql` container (`docker run --network proyect_default ...`, mapped to
  an alternate host port), connects to MySQL, passes `/health` and
  `/ready`, and successfully completes a real login against the seeded
  user.
- The built `web` image, run standalone, serves `index.html`, static
  assets, and correctly falls back to `index.html` on deep client-side
  routes (e.g. `/dashboard`) via the `nginx.conf` SPA rule.
- This exercised the exact same Dockerfiles and env wiring that
  `docker-compose.yml` uses — only the three-containers-at-once
  orchestration step was blocked by the local Docker Desktop bug, not the
  images or compose configuration themselves.

**Affected files:** `docker-compose.yml`, `apps/api/Dockerfile`,
`apps/web/Dockerfile`, `apps/web/nginx.conf`.

**Next step:** Restart Docker Desktop (or reboot the machine) to clear the
stuck port allocation, then run:

```bash
npm run db:up        # if mysql isn't already running
docker compose --env-file .env up -d --build
curl http://localhost:3000/api/v1/health
open http://localhost:4200
```

No code changes are expected to be needed — this is purely a local Docker
daemon state issue.
