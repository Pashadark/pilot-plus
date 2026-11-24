# Graphite Maintenance and Login Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace visible Nginx 502/503/504 responses with a self-contained Graphite maintenance screen and simplify the Supa Pro login to the approved minimal Graphite form.

**Architecture:** Nginx serves one inline static maintenance document from `/opt/pilot-plus/shared/maintenance/index.html` whenever a deployment flag exists or the active upstream returns 502/503/504. The deployment script owns the flag lifecycle and preserves database, Redis, bots, telematics, and timers. The Next.js login remains a normal App Router page, reusing the existing form behavior and design tokens while removing nonessential copy and decoration.

**Tech Stack:** Next.js 16.2 App Router, React 19, Tailwind CSS 4, Nginx 1.24, Bash, Vitest, Playwright.

## Global Constraints

- Use **Supa Pro** or **СУПА ПРО** only; the approved descriptor is «система управления парком автомобилей».
- Reuse the existing approved `СП` logo implementation without redrawing or restyling it.
- Use the existing Graphite values: `#101014`, `#252529`, `#343438`, `#aaaab2`, and `#0067ff`.
- The maintenance document must have no external CSS, JavaScript, font, image, or application dependency.
- The login button copy is exactly `Войти` when idle.
- Do not restart PostgreSQL, Redis, bots, telematics, or the VPS to install this change.

---

### Task 1: Minimal Graphite Login

**Files:**
- Create: `src/modules/auth/LoginPage.test.tsx`
- Modify: `src/modules/auth/LoginPage.tsx`
- Modify: `tests/auth.spec.ts`

**Interfaces:**
- Consumes: existing `LoginForm({})`, `ToastProvider`, and `FlashToast` behavior.
- Produces: `LoginPage({ flash }: { flash: FlashToastKind | null })` with heading `Вход`, approved brand lockup, and no marketing or system-status copy.

- [ ] **Step 1: Write the failing component test**

```tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LoginPage } from './LoginPage';

describe('LoginPage', () => {
  it('renders only the minimal Graphite login content', () => {
    render(<LoginPage flash={null} />);

    expect(screen.getByRole('heading', { name: 'Вход' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Войти' })).toBeTruthy();
    expect(screen.getByLabelText('Логин')).toBeTruthy();
    expect(screen.getByLabelText('Пароль')).toBeTruthy();
    expect(screen.queryByText('Телематика в реальном времени')).toBeNull();
    expect(screen.queryByText('Защищённая сессия')).toBeNull();
  });
});
```

- [ ] **Step 2: Run the component test and verify the old screen fails it**

Run: `npx vitest run src/modules/auth/LoginPage.test.tsx`

Expected: FAIL because the current heading is `Вход в СУПА ПРО` and the removed footer copy is still rendered.

- [ ] **Step 3: Replace the login composition with the minimal Graphite form**

Keep the existing provider and flash behavior. Render a full-height `#101014` canvas, the exact sidebar brand lockup, a single heading `Вход`, and the existing `LoginForm` inside a maximum `24rem` content width. Remove `FiMapPin`, `FiShield`, `Card`, `CardContent`, the radial background, the product-description paragraph, and the footer status labels.

```tsx
export function LoginPage({ flash }: { flash: FlashToastKind | null }) {
  return (
    <ToastProvider>
      <FlashToast kind={flash} />
      <main className="grid min-h-dvh place-items-center bg-[var(--color-canvas)] px-5 py-[max(2rem,env(safe-area-inset-top))]">
        <section className="w-full max-w-sm">
          <header>
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-[var(--color-primary)] text-base font-black text-white">СП</span>
              <div>
                <p className="text-lg leading-5 font-black tracking-tight">СУПА ПРО</p>
                <p className="mt-1 text-[8px] leading-tight tracking-[0.08em] text-[var(--color-text-secondary)] uppercase">Управление автопарком</p>
              </div>
            </div>
            <h1 className="mt-12 text-3xl font-bold tracking-tight">Вход</h1>
          </header>
          <div className="mt-8"><LoginForm /></div>
        </section>
      </main>
    </ToastProvider>
  );
}
```

- [ ] **Step 4: Update browser assertions to the approved copy**

Replace `Вход в СУПА ПРО` with `Вход` and stale `Email` label lookups with `Логин` in `tests/auth.spec.ts`. Preserve focus-order, validation, flash, and mobile-overflow assertions.

- [ ] **Step 5: Run login tests**

Run: `npx vitest run src/modules/auth/LoginPage.test.tsx src/modules/auth/actions.test.ts src/modules/auth/validation.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit the login change**

```bash
git add src/modules/auth/LoginPage.tsx src/modules/auth/LoginPage.test.tsx tests/auth.spec.ts
git commit -m "feat(auth): simplify graphite login"
```

### Task 2: Self-Contained Graphite Maintenance Document

**Files:**
- Create: `deploy/supapro-maintenance.html`
- Modify: `src/deployment-config.test.ts`

**Interfaces:**
- Consumes: browser `fetch`, `location.reload`, `prefers-reduced-motion`.
- Produces: a standalone HTML document with timer element `#elapsed`, indeterminate `.maintenance-progress__bar`, and readiness polling of `/__supapro/ready` every 5000 ms.

- [ ] **Step 1: Add failing static-document assertions**

Extend `src/deployment-config.test.ts` with a test that reads `deploy/supapro-maintenance.html` and asserts:

```ts
expect(page).toContain('<title>Обновление — СУПА ПРО</title>');
expect(page).toContain('id="elapsed"');
expect(page).toContain("fetch('/__supapro/ready'");
expect(page).toContain('setInterval(checkReady, 5000)');
expect(page).toContain('location.reload()');
expect(page).toContain('@media (prefers-reduced-motion: reduce)');
expect(page).not.toMatch(/<(?:link|img|script)\b[^>]+(?:href|src)=/);
```

- [ ] **Step 2: Run the deployment test and verify the missing file fails**

Run: `npx vitest run src/deployment-config.test.ts`

Expected: FAIL because `deploy/supapro-maintenance.html` does not exist.

- [ ] **Step 3: Build the autonomous Graphite page**

Create one complete HTML document with inline CSS and JavaScript. The visible content is limited to the approved brand lockup, heading `Обновляем систему`, one short automatic-recovery sentence, current status `Запускаем новую версию`, an indeterminate blue bar, and `Прошло MM:SS`. Use a 1000 ms timer and 5000 ms readiness poll. Reload only when `/__supapro/ready` returns HTTP 200.

- [ ] **Step 4: Run the static-document assertions**

Run: `npx vitest run src/deployment-config.test.ts`

Expected: the new page assertions PASS while the upcoming Nginx assertions still fail.

- [ ] **Step 5: Commit the standalone page**

```bash
git add deploy/supapro-maintenance.html src/deployment-config.test.ts
git commit -m "feat(deploy): add graphite maintenance page"
```

### Task 3: Nginx Error Routing and Deployment Flag Lifecycle

**Files:**
- Modify: `deploy/supapro-nginx-site.conf`
- Modify: `deploy/supapro-zero-downtime-deploy.sh`
- Modify: `src/deployment-config.test.ts`

**Interfaces:**
- Consumes: `/run/supapro-maintenance.flag`, `/opt/pilot-plus/shared/maintenance/index.html`, and `supapro_backend`.
- Produces: Nginx endpoint `/__supapro/ready`; maintenance rendering for planned downtime and upstream 502/503/504; idempotent Bash functions `enable_maintenance` and `disable_maintenance`.

- [ ] **Step 1: Add failing Nginx and deploy lifecycle assertions**

Assert that the Nginx source contains:

```ts
expect(nginx).toContain('error_page 502 503 504 = /__supapro-maintenance.html;');
expect(nginx).toContain('location = /__supapro-maintenance.html');
expect(nginx).toContain('root /opt/pilot-plus/shared/maintenance;');
expect(nginx).toContain('location = /__supapro/ready');
expect(nginx).toContain('if (-f /run/supapro-maintenance.flag)');
expect(nginx).toContain('proxy_intercept_errors on;');
```

Assert that the deployment source contains the exact maintenance page and flag paths, copies the static page before enabling the flag, removes the flag from cleanup/rollback, and disables maintenance before the public login curl.

- [ ] **Step 2: Run the deployment test and verify it fails**

Run: `npx vitest run src/deployment-config.test.ts`

Expected: FAIL on the new Nginx and lifecycle assertions.

- [ ] **Step 3: Add safe Nginx maintenance routing**

At server scope, route intercepted `502 503 504` responses to the internal static document. In `location /`, return 503 when the flag exists and enable `proxy_intercept_errors on`. Add `/__supapro/ready` before the generic location; while the flag exists it returns 425, otherwise it proxies `/login` with `proxy_intercept_errors off` and `Cache-Control: no-store`. The internal HTML location uses `root /opt/pilot-plus/shared/maintenance`, `try_files /index.html =503`, and `Cache-Control: no-store`.

- [ ] **Step 4: Add idempotent deploy flag ownership**

Add these paths and functions to `deploy/supapro-zero-downtime-deploy.sh`:

```bash
maintenance_dir=/opt/pilot-plus/shared/maintenance
maintenance_page="$maintenance_dir/index.html"
maintenance_flag=/run/supapro-maintenance.flag
maintenance_enabled=0

enable_maintenance() {
  install -d -o root -g root -m 0755 "$maintenance_dir"
  install -o root -g root -m 0644 "$release/deploy/supapro-maintenance.html" "$maintenance_page"
  install -o root -g root -m 0644 /dev/null "$maintenance_flag"
  maintenance_enabled=1
}

disable_maintenance() {
  rm -f "$maintenance_flag"
  maintenance_enabled=0
}
```

Call `disable_maintenance` from cleanup. Enable maintenance immediately before Prisma generation/build. Disable it after the new slot, worker, timer, release symlink, and active-slot state are healthy, but before the public HTTPS curl and drain wait.

- [ ] **Step 5: Validate shell and configuration tests**

Run: `npx vitest run src/deployment-config.test.ts`

Run: `& 'C:\Program Files\Git\bin\bash.exe' -n deploy/supapro-zero-downtime-deploy.sh`

Expected: both commands PASS with exit code 0.

- [ ] **Step 6: Commit Nginx and lifecycle integration**

```bash
git add deploy/supapro-nginx-site.conf deploy/supapro-zero-downtime-deploy.sh src/deployment-config.test.ts
git commit -m "feat(deploy): serve maintenance page during outages"
```

### Task 4: Documentation, Regression Verification, and Production Release

**Files:**
- Modify: `deploy/README.md`

**Interfaces:**
- Consumes: completed login, maintenance page, Nginx config, and deploy script.
- Produces: installation and rollback instructions plus a verified production release.

- [ ] **Step 1: Document installation and rollback**

Add commands to install `deploy/supapro-nginx-site.conf`, validate with `nginx -t`, reload Nginx, and verify the maintenance page using a temporary `/run/supapro-maintenance.flag`. State explicitly that removing the flag immediately restores normal proxying and that the deploy script removes it on success and failure.

- [ ] **Step 2: Run focused and project checks**

Run: `npx vitest run src/modules/auth/LoginPage.test.tsx src/deployment-config.test.ts`

Run: `npm run typecheck`

Run: `npm run lint`

Run: `npm run build`

Expected: all commands exit 0.

- [ ] **Step 3: Verify desktop and mobile login visually**

Run the application and inspect `/login` at `1440x900` and `390x844`. Confirm no horizontal overflow, the button says `Войти`, the focus ring is visible, and no marketing/status copy remains.

- [ ] **Step 4: Commit documentation**

```bash
git add deploy/README.md
git commit -m "docs: document maintenance deployment flow"
```

- [ ] **Step 5: Deploy one release and validate production behavior**

Install the Nginx site config, run `nginx -t`, reload Nginx, deploy the verified release, and test:

1. normal `/login` returns the minimal Graphite form;
2. creating `/run/supapro-maintenance.flag` shows the static maintenance document;
3. removing the flag restores the site automatically;
4. an unavailable upstream maps to the same page instead of the stock Nginx 502/504 response;
5. bots, fine sync, GLONASSSoft worker, PostgreSQL, and Redis remain active.

