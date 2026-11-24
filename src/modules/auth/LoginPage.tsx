import { FlashToast, ToastProvider, type FlashToastKind } from '@/shared/providers/ToastProvider';

import { LoginForm } from './LoginForm';

export function LoginPage({ flash }: { flash: FlashToastKind | null }) {
  return (
    <ToastProvider>
      <FlashToast kind={flash} />
      <main className="grid min-h-dvh place-items-center bg-[var(--color-canvas)] px-5 py-[max(2rem,env(safe-area-inset-top))]">
        <section className="w-full max-w-sm">
          <header>
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--color-primary)] text-base font-black text-white">
                СП
              </span>
              <div>
                <p className="text-lg leading-5 font-black tracking-tight">СУПА ПРО</p>
                <p className="mt-1 text-[8px] leading-tight tracking-[0.08em] text-[var(--color-text-secondary)] uppercase">
                  Управление автопарком
                </p>
              </div>
            </div>
            <h1 className="mt-12 text-3xl font-bold tracking-tight">Вход</h1>
          </header>

          <div className="mt-8">
            <LoginForm />
          </div>
        </section>
      </main>
    </ToastProvider>
  );
}
