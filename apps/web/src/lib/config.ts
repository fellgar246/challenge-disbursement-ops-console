export type AppConfig = {
  apiUrl: string;
  actorId: string;
};

let cachedConfig: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  const apiUrl = process.env['NEXT_PUBLIC_API_URL'];
  const actorId = process.env['NEXT_PUBLIC_OPS_ACTOR_ID'];

  if (!apiUrl) {
    throw new Error(
      'NEXT_PUBLIC_API_URL is required. Set it in apps/web/.env.local (see .env.example).',
    );
  }

  if (!actorId) {
    throw new Error(
      'NEXT_PUBLIC_OPS_ACTOR_ID is required. Set it in apps/web/.env.local (see .env.example).',
    );
  }

  cachedConfig = { apiUrl: apiUrl.replace(/\/$/, ''), actorId };
  return cachedConfig;
}

export function resetConfigForTests(): void {
  cachedConfig = null;
}
