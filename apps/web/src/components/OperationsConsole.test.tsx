import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OperationsConsole } from './OperationsConsole';
import { resetConfigForTests } from '../lib/config';

const PENDING_DISBURSEMENT = {
  id: 'dsb_test001',
  tendero_id: 'usr_t001',
  distribuidor_id: 'dist_001',
  amount_cents: 250000,
  currency: 'MXN',
  status: 'pending' as const,
  created_at: '2026-05-20T10:30:00.000Z',
  decided_at: null,
  decided_by: null,
  reject_reason: null,
};

const APPROVED_DISBURSEMENT = {
  ...PENDING_DISBURSEMENT,
  status: 'approved' as const,
  decided_at: '2026-07-10T20:00:00.000Z',
  decided_by: 'ops_demo',
  reject_reason: null,
};

const REJECTED_DISBURSEMENT = {
  ...PENDING_DISBURSEMENT,
  status: 'rejected' as const,
  decided_at: '2026-07-10T20:00:00.000Z',
  decided_by: 'ops_demo',
  reject_reason: 'Documentación incompleta',
};

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams('status=pending'),
}));

beforeEach(() => {
  vi.restoreAllMocks();
  resetConfigForTests();
  process.env['NEXT_PUBLIC_API_URL'] = 'http://localhost:3001';
  process.env['NEXT_PUBLIC_OPS_ACTOR_ID'] = 'ops_demo';
});

function mockListResponse(items = [PENDING_DISBURSEMENT]) {
  return {
    data: items,
    pagination: { next_cursor: null, has_more: false },
  };
}

describe('OperationsConsole decisions', () => {
  it('optimistically removes pending row on approve before request resolves', async () => {
    const user = userEvent.setup();
    let resolveApprove: (value: Response) => void = () => undefined;
    let listCalls = 0;

    const approvePromise = new Promise<Response>((resolve) => {
      resolveApprove = resolve;
    });

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);

      if (url.includes('/v1/disbursements?') && !init?.method) {
        listCalls += 1;
        const items = listCalls > 1 ? [] : [PENDING_DISBURSEMENT];
        return new Response(JSON.stringify(mockListResponse(items)), { status: 200 });
      }

      if (url.endsWith('/approve') && init?.method === 'POST') {
        return approvePromise;
      }

      return new Response(JSON.stringify({ error: { message: 'unexpected' } }), { status: 500 });
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<OperationsConsole />, { wrapper: createWrapper() });

    expect(await screen.findByText('dsb_test001')).toBeInTheDocument();

    const row = screen.getByText('dsb_test001').closest('tr');
    expect(row).not.toBeNull();
    await user.click(within(row!).getByRole('button', { name: /^aprobar$/i }));
    const dialog = await screen.findByRole('dialog', { name: /aprobar dispersión/i });

    await user.click(within(dialog).getByRole('button', { name: /^aprobar$/i }));

    await waitFor(() => {
      expect(screen.queryByText('dsb_test001')).not.toBeInTheDocument();
    });

    resolveApprove(
      new Response(JSON.stringify({ data: APPROVED_DISBURSEMENT }), { status: 200 }),
    );

    expect(await screen.findByText(/dispersión aprobada/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText('dsb_test001')).not.toBeInTheDocument();
    });
  });

  it('rolls back and shows conflict message on approve 409', async () => {
    const user = userEvent.setup();

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);

      if (url.includes('/v1/disbursements?') && !init?.method) {
        return new Response(JSON.stringify(mockListResponse()), { status: 200 });
      }

      if (url.endsWith('/approve') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            error: {
              code: 'INVALID_STATE_TRANSITION',
              message: 'Cannot approve',
              details: null,
              request_id: 'req_conflict',
            },
          }),
          { status: 409, headers: { 'X-Request-Id': 'req_conflict' } },
        );
      }

      return new Response(JSON.stringify({ error: { message: 'unexpected' } }), { status: 500 });
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<OperationsConsole />, { wrapper: createWrapper() });

    expect(await screen.findByText('dsb_test001')).toBeInTheDocument();

    const row = screen.getByText('dsb_test001').closest('tr');
    expect(row).not.toBeNull();
    await user.click(within(row!).getByRole('button', { name: /^aprobar$/i }));
    const dialog = await screen.findByRole('dialog', { name: /aprobar dispersión/i });
    await user.click(within(dialog).getByRole('button', { name: /^aprobar$/i }));

    expect(await screen.findByText(/otro operador/i)).toBeInTheDocument();
    expect(await screen.findByText('dsb_test001')).toBeInTheDocument();
  });

  it('rejects with valid reason and shows success feedback', async () => {
    const user = userEvent.setup();
    let capturedBody: string | undefined;
    let listCalls = 0;

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);

      if (url.includes('/v1/disbursements?') && !init?.method) {
        listCalls += 1;
        const items = listCalls > 1 ? [] : [PENDING_DISBURSEMENT];
        return new Response(JSON.stringify(mockListResponse(items)), { status: 200 });
      }

      if (url.endsWith('/reject') && init?.method === 'POST') {
        capturedBody = init.body as string;
        return new Response(JSON.stringify({ data: REJECTED_DISBURSEMENT }), { status: 200 });
      }

      return new Response(JSON.stringify({ error: { message: 'unexpected' } }), { status: 500 });
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<OperationsConsole />, { wrapper: createWrapper() });

    expect(await screen.findByText('dsb_test001')).toBeInTheDocument();

    const row = screen.getByText('dsb_test001').closest('tr');
    expect(row).not.toBeNull();
    await user.click(within(row!).getByRole('button', { name: /^rechazar$/i }));
    const dialog = await screen.findByRole('dialog', { name: /rechazar dispersión/i });

    await user.click(within(dialog).getByRole('button', { name: /confirmar rechazo/i }));
    expect(within(dialog).getByText(/al menos 3 caracteres/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/motivo de rechazo/i), 'Documentación incompleta');
    await user.click(within(dialog).getByRole('button', { name: /confirmar rechazo/i }));

    await waitFor(() => {
      expect(screen.queryByText('dsb_test001')).not.toBeInTheDocument();
    });

    expect(capturedBody).toBe(JSON.stringify({ reason: 'Documentación incompleta' }));
    expect(await screen.findByText(/dispersión rechazada/i)).toBeInTheDocument();
  });

  it('rolls back reject on network error and keeps modal open with reason', async () => {
    const user = userEvent.setup();

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);

      if (url.includes('/v1/disbursements?') && !init?.method) {
        return new Response(JSON.stringify(mockListResponse()), { status: 200 });
      }

      if (url.endsWith('/reject') && init?.method === 'POST') {
        throw new TypeError('Network error');
      }

      return new Response(JSON.stringify({ error: { message: 'unexpected' } }), { status: 500 });
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<OperationsConsole />, { wrapper: createWrapper() });

    expect(await screen.findByText('dsb_test001')).toBeInTheDocument();

    const row = screen.getByText('dsb_test001').closest('tr');
    expect(row).not.toBeNull();
    await user.click(within(row!).getByRole('button', { name: /^rechazar$/i }));
    const dialog = await screen.findByRole('dialog', { name: /rechazar dispersión/i });

    await user.type(screen.getByLabelText(/motivo de rechazo/i), 'Motivo válido de prueba');
    await user.click(within(dialog).getByRole('button', { name: /confirmar rechazo/i }));

    expect(await within(dialog).findByText(/conectar/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/motivo de rechazo/i)).toHaveValue('Motivo válido de prueba');
    expect(await screen.findByText('dsb_test001')).toBeInTheDocument();
  });
});
