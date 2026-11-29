/**
 * Runtime catalog facts needed by transports after the normal mapping pipeline has reduced a game
 * to its id. Localhost engines consume `engineConfig.port`; native inbox engines consume their
 * title-specific config and Steam identity. Keeping one registry avoids adding catalog objects to
 * every command-dispatch call.
 */
export type GameRuntime = {
  id: string;
  engine: string | null;
  engineConfig: Record<string, unknown> | null;
  steamAppId: string | null;
};

type RuntimeCatalogGame = {
  id: string;
  engine?: string | null;
  engineConfig?: Record<string, unknown> | null;
  steamAppId?: string | null;
};

const gamePorts = new Map<string, number>();
const gameRuntimes = new Map<string, GameRuntime>();

function keysForGameId(gameId: string): string[] {
  const alias = gameId.replace(/^game-/, "");
  return alias === gameId ? [gameId] : [gameId, alias];
}

/**
 * Replace the runtime registry from the latest catalog snapshot. The historical name remains so
 * existing callers do not need a transport-specific branch; unlike the old implementation this
 * clears stale games and retains all runtime metadata needed by non-HTTP transports.
 */
export function setGamePorts(games: ReadonlyArray<RuntimeCatalogGame>): void {
  gamePorts.clear();
  gameRuntimes.clear();

  for (const game of games) {
    const runtime: GameRuntime = {
      id: game.id,
      engine: game.engine ?? null,
      engineConfig: game.engineConfig ?? null,
      steamAppId: game.steamAppId ?? null,
    };
    const port = game.engineConfig?.port;
    for (const key of keysForGameId(game.id)) {
      gameRuntimes.set(key, runtime);
      if (typeof port === "number" && Number.isFinite(port)) gamePorts.set(key, port);
    }
  }
}

/** Resolve the complete per-game runtime facts for a transport, in either supported id space. */
export function getGameRuntime(gameId?: string | null): GameRuntime | undefined {
  if (!gameId) return undefined;
  return gameRuntimes.get(gameId);
}

/** Resolve the per-game port override, or undefined to fall back to the engine default. */
export function getGamePort(gameId?: string | null): number | undefined {
  if (!gameId) return undefined;
  return gamePorts.get(gameId);
}
