import { FlashToast, ToastProvider, type FlashToastKind } from '@/shared/providers/ToastProvider';

import { LoginForm } from './LoginForm';

function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3" aria-label="СУПА ПРО">
      <span
        className={`${compact ? 'size-9 rounded-[10px] text-sm' : 'size-10 rounded-xl text-base'} grid shrink-0 place-items-center bg-[#0067ff] font-black text-white`}
      >
        СП
      </span>
      <div>
        <p className={`${compact ? 'text-base' : 'text-lg'} leading-5 font-black tracking-tight`}>
          СУПА ПРО
        </p>
        <p className="mt-1 text-[8px] leading-tight tracking-[0.08em] text-[#8f8f98] uppercase">
          Управление автопарком
        </p>
      </div>
    </div>
  );
}

const capabilities = [
  {
    number: '01',
    title: 'Автомобили и аренды',
    description: 'Статусы и сроки без лишних переходов',
  },
  {
    number: '02',
    title: 'Карта и телематика',
    description: 'Положение транспорта в реальном времени',
  },
  {
    number: '03',
    title: 'Штрафы и уведомления',
    description: 'Все события в едином рабочем потоке',
  },
] as const;

export function LoginPage({ flash }: { flash: FlashToastKind | null }) {
  return (
    <ToastProvider>
      <FlashToast kind={flash} />
      <main className="min-h-dvh bg-[#101014] text-[#f5f5f7] lg:grid lg:grid-cols-[minmax(34rem,37%)_minmax(0,1fr)]">
        <section className="hidden min-h-dvh flex-col border-r border-[#2a2a30] bg-[#17171b] px-12 py-12 lg:flex">
          <BrandLockup />

          <div className="my-auto max-w-[31rem] translate-y-2 py-10">
            <p className="text-xs font-semibold tracking-[0.18em] text-[#8f8f98] uppercase">
              Единый рабочий контур
            </p>
            <h1
              aria-label="Автопарк под контролем"
              className="mt-5 text-[clamp(3.25rem,4.1vw,4.5rem)] leading-[0.94] font-bold tracking-[-0.045em]"
            >
              Автопарк под
              <br />
              контролем
            </h1>
            <p className="mt-7 max-w-[28rem] text-base leading-7 text-[#a5a5ae]">
              Система управления парком автомобилей: аренды, телематика, штрафы и обслуживание в
              одном месте.
            </p>

            <div className="mt-9 grid gap-3">
              {capabilities.map((item) => (
                <article
                  key={item.number}
                  className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-4 rounded-2xl border border-[#2b2b31] bg-[#1d1d22] px-4 py-3"
                >
                  <span className="grid size-8 place-items-center rounded-xl bg-[#2d2d32] text-[10px] font-bold tracking-[0.08em] text-[#777780] tabular-nums">
                    {item.number}
                  </span>
                  <div>
                    <h2 className="text-sm leading-4 font-semibold text-[#f2f2f4]">
                      {item.title}
                    </h2>
                    <p className="mt-1 text-xs leading-4 text-[#8f8f98]">{item.description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <p className="flex items-center gap-2 text-xs text-[#8f8f98]">
            <span className="size-2 rounded-full bg-[#28c76f] shadow-[0_0_0_4px_rgb(40_199_111/0.1)]" />
            Сервисы СУПА ПРО работают
          </p>
        </section>

        <section className="flex min-h-dvh items-center justify-center px-5 py-[max(2rem,env(safe-area-inset-top))] sm:px-8">
          <div className="w-full max-w-[27.5rem] lg:-translate-x-20 lg:-translate-y-6">
            <div className="mb-14 lg:hidden">
              <BrandLockup compact />
            </div>

            <header>
              <p className="text-xs font-semibold tracking-[0.18em] text-[#8f8f98] uppercase">
                Защищённый доступ
              </p>
              <h2 className="mt-4 text-4xl leading-tight font-bold tracking-[-0.035em]">
                Вход в систему
              </h2>
              <p className="mt-4 text-sm leading-6 text-[#9c9ca5]">
                Введите логин и пароль вашей учётной записи.
              </p>
            </header>

            <div className="mt-10 [&_.pilot-form-control]:border-[#34343b] [&_.pilot-form-control]:bg-[#242429] [&_.pilot-form-control]:text-[#f5f5f7] [&_.pilot-form-control]:placeholder:text-[#72727b]">
              <LoginForm />
            </div>
          </div>
        </section>
      </main>
    </ToastProvider>
  );
}
