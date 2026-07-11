import { DisbursementStatusSchema } from '@disbursement-ops/shared';

const STATUS_LABEL = DisbursementStatusSchema.options.join(', ');

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-wide text-slate-500">Block 1</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight">Disbursement Ops Console</h1>
      <p className="mt-4 text-lg text-slate-600">
        A fullstack console for reviewing and deciding credit disbursement requests before funds
        are released.
      </p>
      <p className="mt-6 rounded-lg border border-slate-200 bg-white p-4 text-slate-700">
        The operations UI will be implemented in upcoming blocks. Supported lifecycle statuses
        ({STATUS_LABEL}) are defined in the shared contract package.
      </p>
    </main>
  );
}
