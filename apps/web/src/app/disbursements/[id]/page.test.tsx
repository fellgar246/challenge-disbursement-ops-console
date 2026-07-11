import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DisbursementDetailPage from './page';
import { resetConfigForTests } from '../../../lib/config';

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'dsb_test001' }),
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

beforeEach(() => {
  resetConfigForTests();
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:3001';
  process.env.NEXT_PUBLIC_OPS_ACTOR_ID = 'ops_demo';
});

describe('DisbursementDetailPage', () => {
  it('renders disbursement data and audit log', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          data: {
            id: 'dsb_test001',
            tendero_id: 'usr_t001',
            distribuidor_id: 'dist_001',
            amount_cents: 250000,
            currency: 'MXN',
            status: 'rejected',
            created_at: '2026-05-20T10:30:00.000Z',
            decided_at: '2026-07-10T20:00:00.000Z',
            decided_by: 'ops_demo',
            reject_reason: 'Documentación incompleta',
            audit_log: [
              {
                id: 'aud_001',
                disbursement_id: 'dsb_test001',
                from_status: 'pending',
                to_status: 'rejected',
                actor_id: 'ops_demo',
                created_at: '2026-07-10T20:00:00.000Z',
                reason: 'Documentación incompleta',
              },
            ],
          },
        }),
      ),
    );

    render(<DisbursementDetailPage />, { wrapper: createWrapper() });

    expect(await screen.findByText('Detalle de dispersión')).toBeInTheDocument();
    expect(screen.getByText('dsb_test001')).toBeInTheDocument();
    expect(screen.getAllByText('Documentación incompleta').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Rechazada').length).toBeGreaterThan(0);
    expect(screen.getAllByText('ops_demo').length).toBeGreaterThan(0);
  });

  it('shows not found message on 404', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json(
          {
            error: {
              code: 'DISBURSEMENT_NOT_FOUND',
              message: 'Not found',
              details: null,
              request_id: 'req_nf',
            },
          },
          { status: 404 },
        ),
      ),
    );

    render(<DisbursementDetailPage />, { wrapper: createWrapper() });

    expect(await screen.findByText(/no está disponible/i)).toBeInTheDocument();
  });
});
