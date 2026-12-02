import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import nextConfig from '../next.config';

describe('Next deployment versioning', () => {
  it('ships a self-contained Graphite maintenance document with automatic recovery', () => {
    const page = readFileSync(join(process.cwd(), 'deploy/supapro-maintenance.html'), 'utf8');

    expect(page).toContain('<title>Обновление — СУПА ПРО</title>');
    expect(page).toContain('id="elapsed"');
    expect(page).toContain("fetch('/__supapro/ready'");
    expect(page).toContain('setInterval(checkReady, 5000)');
    expect(page).toContain('window.location.reload()');
    expect(page).toContain('@media (prefers-reduced-motion: reduce)');
    expect(page).toContain('--app-bg: #101014');
    expect(page).toContain('--accent-blue: #0067ff');
    expect(page).not.toMatch(/<(?:link|img)\b|<script\b[^>]*\bsrc=/i);
  });

  it('enables deployment skew protection for Server Actions', () => {
    expect(Object.hasOwn(nextConfig, 'deploymentId')).toBe(true);
    const source = readFileSync(join(process.cwd(), 'next.config.ts'), 'utf8');
    expect(source).toContain('assetPrefix: assetDeploymentId');
    expect(source).toContain('`/assets/${assetDeploymentId}`');
  });

  it('installs a daily safe release-retention job', () => {
    const pruneScript = readFileSync(join(process.cwd(), 'deploy/prune-releases.sh'), 'utf8');
    const service = readFileSync(
      join(process.cwd(), 'deploy/pilot-plus-prune-releases.service'),
      'utf8',
    );
    const timer = readFileSync(
      join(process.cwd(), 'deploy/pilot-plus-prune-releases.timer'),
      'utf8',
    );

    expect(pruneScript).toContain('PILOT_PLUS_KEEP_RELEASES:-5');
    expect(pruneScript).toContain('readlink -f "$current_link"');
    expect(pruneScript).toContain('rm -rf -- "$resolved"');
    expect(service).toContain('ExecStart=/usr/local/sbin/pilot-plus-prune-releases');
    expect(timer).toContain('OnCalendar=*-*-* 03:30:00 Europe/Moscow');
    expect(timer).toContain('Persistent=true');
  });

  it('deploys the web application through a checked blue-green handoff', () => {
    const service = readFileSync(join(process.cwd(), 'deploy/supapro-web@.service'), 'utf8');
    const nginx = readFileSync(join(process.cwd(), 'deploy/supapro-nginx-site.conf'), 'utf8');
    const deploy = readFileSync(
      join(process.cwd(), 'deploy/supapro-zero-downtime-deploy.sh'),
      'utf8',
    );

    expect(service).toContain('WorkingDirectory=/opt/pilot-plus/slots/%i');
    expect(service).toContain('EnvironmentFile=/etc/supapro-web-%i.env');
    expect(service).toContain(
      'ExecStart=/usr/local/bin/node node_modules/next/dist/bin/next start -H 127.0.0.1 -p ${PORT}',
    );
    expect(service).toContain('KillSignal=SIGTERM');
    expect(service).toContain('SuccessExitStatus=143 SIGTERM');
    expect(service).toContain('TimeoutStopSec=30');
    expect(service).toContain('Environment=NODE_OPTIONS=--max-old-space-size=768');
    expect(service).toContain('MemoryHigh=850M');
    expect(service).toContain('MemoryMax=1000M');
    expect(service).toContain('MemorySwapMax=128M');
    expect(nextConfig.experimental?.preloadEntriesOnStart).toBe(false);

    expect(nginx).toContain('include /etc/nginx/snippets/supapro-active-upstream.conf;');
    expect(nginx).toContain('include /etc/nginx/snippets/supapro-active-assets.conf;');
    expect(nginx).toContain('proxy_pass http://supapro_backend;');
    expect(nginx).toContain('error_page 502 503 504 = /__supapro-maintenance.html;');
    expect(nginx).toContain('location = /__supapro-maintenance.html');
    expect(nginx).toContain('alias /opt/pilot-plus/maintenance/index.html;');
    expect(nginx).not.toContain('try_files /index.html');
    expect(nginx).toContain('location = /__supapro/ready');
    expect(nginx).toContain('error_page 502 503 504 =425 /__supapro-not-ready;');
    expect(nginx).toContain('location = /__supapro-not-ready');
    expect(nginx).toContain('if (-f /run/supapro-maintenance.flag)');
    expect(nginx).toContain('proxy_intercept_errors on;');
    expect(nginx).toContain(
      'map "$http_next_router_prefetch:$uri" $supapro_background_prefetch',
    );
    expect(nginx).toContain('"~^1:/profile$" 0;');
    expect(nginx).toContain('"~^1:" 1;');
    expect(nginx).toContain('if ($supapro_background_prefetch)');
    expect(nginx).toContain('return 444;');
    expect(nginx).toContain('location ~ ^/assets/[A-Za-z0-9._-]+/_next/(.*)$');
    expect(nginx).toContain('rewrite ^/assets/[A-Za-z0-9._-]+/_next/(.*)$ /_next/$1 break;');
    expect(nginx).toContain("sub_filter '.css\"' '.css?dpl=$supapro_asset_version\"';");
    expect(nginx).toContain('gzip_vary on;');
    expect(nginx).toContain('gzip_proxied any;');
    expect(nginx).toContain('gzip_min_length 1024;');
    expect(nginx).toMatch(/gzip_types[\s\S]*application\/javascript/);
    expect(nginx).toMatch(/gzip_types[\s\S]*application\/json/);
    expect(nginx).toMatch(/gzip_types[\s\S]*application\/geo\+json/);
    expect(nginx).toMatch(/gzip_types[\s\S]*text\/css/);
    expect(nginx).toMatch(/gzip_types[\s\S]*image\/svg\+xml/);

    expect(deploy).toContain('flock -n 9');
    expect(deploy).toContain('Release path must be a real directory, not a symlink');
    expect(deploy).toContain(
      'Release must differ from current; rebuilding an active release breaks immutable assets',
    );
    expect(deploy).toContain('NEXT_SERVER_ACTIONS_ENCRYPTION_KEY');
    expect(deploy).toContain('runtime_env="/etc/supapro-web-$target.env"');
    expect(deploy).toContain('grep -v \'^NEXT_DEPLOYMENT_ID=\' "$runtime_env"');
    expect(deploy).toContain('printf \'NEXT_DEPLOYMENT_ID=%s\\n\' "$NEXT_DEPLOYMENT_ID"');
    expect(deploy.indexOf('runtime_env="/etc/supapro-web-$target.env"')).toBeLessThan(
      deploy.indexOf('systemctl restart "supapro-web@$target.service"'),
    );
    expect(deploy).toContain('supapro-active-assets.conf');
    expect(deploy).toContain("printf 'map $host $supapro_asset_version");
    expect(deploy).toContain('curl --fail --silent --show-error');
    expect(deploy).toContain('grep -q "data-dpl-id=\\\"$NEXT_DEPLOYMENT_ID\\\""');
    expect(deploy).toContain('New Supa Pro slot did not become ready\" >&2; false;');
    expect(deploy).toContain('SUPAPRO_SKIP_BUILD');
    expect(deploy).toContain('maintenance_dir=/opt/pilot-plus/maintenance');
    expect(deploy).toContain('maintenance_flag=/run/supapro-maintenance.flag');
    expect(deploy).toContain(
      'site_status_image_dir=/opt/pilot-plus/shared/site-status-images',
    );
    expect(deploy).toContain('site_notifier=/usr/local/sbin/supapro-site-status');
    expect(deploy).toContain('enable_maintenance()');
    expect(deploy).toContain('disable_maintenance()');
    expect(deploy).toContain('install_site_status_images()');
    expect(deploy).toContain('notify_site()');
    expect(deploy).toContain('notify_site updating');
    expect(deploy).toContain('notify_site recovered');
    expect(deploy).toContain('stop_active_web_for_build()');
    expect(deploy).toContain('export NODE_OPTIONS=${NODE_OPTIONS:---max-old-space-size=3072}');
    expect(deploy).toContain(
      'install -o root -g root -m 0644 "$release/deploy/supapro-maintenance.html" "$maintenance_page"',
    );
    expect(deploy).toContain('install -o root -g root -m 0644 /dev/null "$maintenance_flag"');
    expect(deploy).toContain('rm -f "$maintenance_flag"');
    expect(deploy.lastIndexOf('enable_maintenance')).toBeLessThan(
      deploy.indexOf('npx prisma generate'),
    );
    expect(deploy.lastIndexOf('install_site_status_images')).toBeLessThan(
      deploy.indexOf('notify_site updating'),
    );
    expect(deploy.lastIndexOf('stop_active_web_for_build')).toBeLessThan(
      deploy.indexOf('npx prisma generate'),
    );
    expect(deploy.lastIndexOf('disable_maintenance')).toBeLessThan(
      deploy.lastIndexOf('curl --fail --silent --show-error --max-time 5 https://supapro.ru/login'),
    );
    expect(deploy).toContain('systemctl enable "supapro-web@$target.service"');
    expect(deploy).toContain('systemctl disable "supapro-web@$active.service"');
    expect(deploy).toContain('systemctl reload nginx');
    expect(deploy).toContain('systemctl restart pilot-plus-fine-sync.timer');
    expect(deploy).toContain('DRAIN_SECONDS=${DRAIN_SECONDS:-130}');
    expect(deploy).toContain('rollback');
    const rollback = deploy.slice(
      deploy.indexOf('rollback()'),
      deploy.indexOf('trap rollback ERR'),
    );
    expect(rollback).toContain('printf \'%s\\n\' "$active"');
    expect(rollback).toContain('mv -Tf "$state_file.next" "$state_file"');
    expect(rollback).toContain('systemctl start "supapro-web@$active.service"');
  });

  it('isolates the bot API from the interactive web process', () => {
    const service = readFileSync(join(process.cwd(), 'deploy/supapro-bot-api.service'), 'utf8');
    const nginx = readFileSync(join(process.cwd(), 'deploy/supapro-nginx-site.conf'), 'utf8');
    const deploy = readFileSync(
      join(process.cwd(), 'deploy/supapro-zero-downtime-deploy.sh'),
      'utf8',
    );

    expect(service).toContain('WorkingDirectory=/opt/pilot-plus/current');
    expect(service).toContain('Environment=PORT=3003');
    expect(service).toContain('MemoryMax=1900M');
    expect(nginx).toContain('location ^~ /api/bot/v1/');
    expect(nginx).toContain('proxy_pass http://127.0.0.1:3003;');
    expect(deploy).toContain('systemctl restart supapro-bot-api.service');
    expect(deploy).toContain('systemctl is-active --quiet supapro-bot-api.service');
  });

  it('runs an external site watchdog with Telegram transition alerts', () => {
    const service = readFileSync(
      join(process.cwd(), 'deploy/supapro-site-watch.service'),
      'utf8',
    );
    const timer = readFileSync(join(process.cwd(), 'deploy/supapro-site-watch.timer'), 'utf8');
    const notifier = readFileSync(
      join(process.cwd(), 'deploy/supapro-site-status.py'),
      'utf8',
    );

    expect(service).toContain('ExecStart=/usr/local/sbin/supapro-site-status check');
    expect(service).toContain('EnvironmentFile=-/etc/pilot-plus-bot.env');
    expect(timer).toContain('OnUnitActiveSec=30s');
    expect(notifier).toContain('FAILURE_THRESHOLD = 2');
    expect(notifier).toContain('site-updating.png');
    expect(notifier).toContain('site-down.png');
    expect(notifier).toContain('site-restored.png');
    expect(notifier).toContain('data-dpl-id=');
    expect(notifier).toContain('/sendPhoto');
  });

  it('runs scheduled fine synchronization outside the web process with bounded memory', () => {
    const service = readFileSync(
      join(process.cwd(), 'deploy/pilot-plus-fine-sync.service'),
      'utf8',
    );
    const timer = readFileSync(join(process.cwd(), 'deploy/pilot-plus-fine-sync.timer'), 'utf8');
    const runner = readFileSync(join(process.cwd(), 'scripts/run-scheduled-fine-sync.ts'), 'utf8');
    const packageJson = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };

    expect(service).toContain('Type=oneshot');
    expect(service).toContain('ExecStart=/usr/local/bin/npm run fines:sync-scheduled');
    expect(service).toContain('Environment=NODE_OPTIONS=--max-old-space-size=512');
    expect(service).toContain('MemoryHigh=640M');
    expect(service).toContain('MemoryMax=768M');
    expect(service).toContain('MemorySwapMax=128M');
    expect(timer).toContain('OnUnitActiveSec=1min');
    expect(timer).toContain('Persistent=true');
    expect(runner).toContain('syncDueCompanyFines');
    expect(runner).toContain('enqueueReturnReminders');
    expect(runner).toContain('enqueueDailyOperationsDigests');
    expect(runner).toContain('enqueueLeasePaymentReminders');
    expect(runner).toContain('enqueueOperationalAlerts');
    expect(packageJson.scripts['fines:sync-scheduled']).toContain(
      'scripts/run-scheduled-fine-sync.ts',
    );
  });
});
