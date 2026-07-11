import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { describe, expect, it, vi } from 'vitest';
import HomePage from './page';
import { resetConfigForTests } from '../lib/config';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams('status=pending'),
}));

describe('HomePage', () => {
  it('renders the operations console heading', async () => {
    resetConfigForTests();
    process.env.NEXT_PUBLIC_API_URL = 'http://localhost:3001';
    process.env.NEXT_PUBLIC_OPS_ACTOR_ID = 'ops_demo';

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          data: [],
          pagination: { next_cursor: null, has_more: false },
        }),
      ),
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <Suspense fallback={<div>Loading</div>}>
          <HomePage />
        </Suspense>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: /consola de dispersiones/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/operador: ops_demo/i)).toBeInTheDocument();
  });
});
