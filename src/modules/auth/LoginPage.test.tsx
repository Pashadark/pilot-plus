// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { LoginPage } from './LoginPage';

afterEach(cleanup);

describe('LoginPage', () => {
  it('повторяет утверждённый двухколоночный экран входа Graphite', () => {
    render(<LoginPage flash={null} />);

    expect(screen.getByRole('heading', { name: 'Вход в систему' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Войти' })).toBeTruthy();
    expect(screen.getByLabelText(/Логин/)).toBeTruthy();
    expect(screen.getByLabelText(/Пароль/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Автопарк под\s+контролем/ })).toBeTruthy();
    expect(screen.getByText('Карта и телематика')).toBeTruthy();
    expect(screen.getByText('Штрафы и уведомления')).toBeTruthy();
    expect(screen.queryByText('Защищённое соединение')).toBeNull();
  });
});
