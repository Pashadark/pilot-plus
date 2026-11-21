# Supa Pro production helpers

## Guarded service restart control

This helper restarts only the active Supa Pro web slot, the GLONASSSoft worker, the staff
Telegram bot, and the client Telegram bot. It never restarts PostgreSQL, Redis, Nginx,
Docker itself, the operating system, or the VPS.

Install as root:

```bash
install -d -o root -g pilot-plus -m 0770 /run/supapro-control
install -o root -g root -m 0644 deploy/supapro-control.tmpfiles.conf /etc/tmpfiles.d/supapro-control.conf
systemd-tmpfiles --create /etc/tmpfiles.d/supapro-control.conf
install -o root -g root -m 0750 deploy/supapro-restart-services.sh /usr/local/sbin/supapro-restart-services
install -o root -g root -m 0644 deploy/supapro-control-restart.service /etc/systemd/system/
install -o root -g root -m 0644 deploy/supapro-control-restart.path /etc/systemd/system/
install -o root -g root -m 0644 deploy/supapro-web@.service /etc/systemd/system/supapro-web@.service
systemctl daemon-reload
systemctl enable --now supapro-control-restart.path
```

Set `SUPAPRO_CONTROL_DIR=/run/supapro-control` in `/etc/pilot-plus.env`, then restart the
active web slot once during the release. The directory is recreated on every boot by the
release/install procedure with `root:pilot-plus` ownership and mode `0770`. Status files
are written as `root:pilot-plus` with mode `0640`.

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
