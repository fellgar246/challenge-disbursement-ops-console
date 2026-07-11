import { Suspense } from 'react';
import { OperationsConsole } from '../components/OperationsConsole';

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8 text-slate-600">Cargando consola…</div>
      }
    >
      <OperationsConsole />
    </Suspense>
  );
}
