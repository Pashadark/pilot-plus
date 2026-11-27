# Supa Pro production helpers

## Graphite maintenance page for deployments and upstream failures

The production Nginx site serves `deploy/supapro-maintenance.html` when the deployment flag
`/run/supapro-maintenance.flag` exists or the active web upstream returns 502, 503, or 504.
The document is fully self-contained and checks `/__supapro/ready` every five seconds. The
deployment script installs the current document into `/opt/pilot-plus/maintenance`, owns
the flag lifecycle, and removes the flag on both success and rollback.

Install or update the Nginx site as root:

```bash
install -o root -g root -m 0644 deploy/supapro-nginx-site.conf /etc/nginx/sites-available/supapro
nginx -t
systemctl reload nginx
```

Verify the page without stopping PostgreSQL, Redis, bots, workers, or timers:

```bash
install -d -o root -g root -m 0755 /opt/pilot-plus/maintenance
install -o root -g root -m 0644 deploy/supapro-maintenance.html /opt/pilot-plus/maintenance/index.html
install -o root -g root -m 0644 /dev/null /run/supapro-maintenance.flag
curl --fail --silent --show-error https://supapro.ru/ | grep -F 'Обновляем систему'
rm -f /run/supapro-maintenance.flag
curl --fail --silent --show-error https://supapro.ru/login >/dev/null
```

Rollback the Nginx change by restoring the previous site file, running `nginx -t`, and reloading
Nginx. Removing `/run/supapro-maintenance.flag` immediately restores normal proxying whenever the
active upstream is healthy.

## Telegram alerts for updates and outages

The site watchdog checks the real `/login` page every 30 seconds. It requires the deployment marker,
so an Nginx maintenance response is not mistaken for a healthy application. One failed probe is
ignored; the second consecutive failure sends a photo alert to the staff group. Maintenance and
recovery are also sent as photo messages, with transition state stored outside the release.

Install it as root after deploying a release that contains the three site-status images:

```bash
bash deploy/install-site-watch.sh /opt/pilot-plus/current
systemctl status supapro-site-watch.timer
systemctl start supapro-site-watch.service
```

The notifier reads the existing `/etc/pilot-plus-bot.env` and never depends on the Next.js API, so
it can report an outage while the site itself is unavailable. The blue-green deployment helper calls
the same notifier immediately before maintenance and after the new slot passes its health check.

## Guarded service restart control

This helper restarts only the active Supa Pro web slot, the GLONASSSoft worker, the staff
Telegram bot, and the client Telegram bot. It never restarts PostgreSQL, Redis, Nginx,
Docker itself, the operating system, or the VPS.

Install as root:

```bash
install -d -o root -g root -m 0755 /run/supapro-control
install -o root -g root -m 0644 deploy/supapro-control.tmpfiles.conf /etc/tmpfiles.d/supapro-control.conf
systemd-tmpfiles --create /etc/tmpfiles.d/supapro-control.conf
install -o root -g root -m 0750 deploy/supapro-restart-services.sh /usr/local/sbin/supapro-restart-services
install -o root -g root -m 0644 deploy/supapro-control-restart.service /etc/systemd/system/
install -o root -g root -m 0644 deploy/supapro-control-restart.path /etc/systemd/system/
install -o root -g root -m 0644 deploy/supapro-web@.service /etc/systemd/system/supapro-web@.service
systemctl daemon-reload
systemctl enable --now supapro-control-restart.path
```

## Scheduled fine synchronization

The Driver Helper synchronization runs outside the web process so a large provider response
cannot exhaust memory used by Supa Pro pages and API routes. Install the bounded one-shot job
and its timer as root:

```bash
install -o root -g root -m 0644 deploy/pilot-plus-fine-sync.service /etc/systemd/system/
install -o root -g root -m 0644 deploy/pilot-plus-fine-sync.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now pilot-plus-fine-sync.timer
```

The timer checks every minute, while the application-level claim permits one due company every
three hours. A failed or killed run is therefore retried without involving the web server.

Set `SUPAPRO_CONTROL_DIR=/run/supapro-control` in `/etc/pilot-plus.env`, then restart the
active web slot once during the release. `systemd-tmpfiles` recreates separate directories
on every boot. Only `requests` is writable by `pilot-plus`; `status` is read-only for the
web process, while locks, quarantine, and cooldown state remain root-only. Atomic temporary
files are created in the unwatched `staging` directory. Status files are written as
`root:pilot-plus` with mode `0640`, and processed requests are removed.

Before enabling, validate the fixed allowlist:

```bash
bash -n deploy/supapro-restart-services.sh
bash scripts/test-restart-services-helper.sh
systemd-analyze verify deploy/supapro-control-restart.path deploy/supapro-control-restart.service
```

Rollback:

```bash
systemctl disable --now supapro-control-restart.path
rm -f /etc/systemd/system/supapro-control-restart.path /etc/systemd/system/supapro-control-restart.service
rm -f /usr/local/sbin/supapro-restart-services
rm -f /etc/tmpfiles.d/supapro-control.conf
systemctl daemon-reload
```
