// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { LoginPage } from './LoginPage';

afterEach(cleanup);

describe('LoginPage', () => {
  it('показывает только минимальную форму входа Graphite', () => {
    render(<LoginPage flash={null} />);

    expect(screen.getByRole('heading', { name: 'Вход' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Войти' })).toBeTruthy();
    expect(screen.getByLabelText(/Логин/)).toBeTruthy();
    expect(screen.getByLabelText(/Пароль/)).toBeTruthy();
    expect(screen.queryByText('Телематика в реальном времени')).toBeNull();
    expect(screen.queryByText('Защищённая сессия')).toBeNull();
  });
});
