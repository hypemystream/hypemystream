import * as os from "node:os";
import * as path from "node:path";
import { type EngineHost, setEngineHost } from "../host";

/** The desktop app's bundled resources (BO3 runtime protocol + delivery script) in this checkout. */
export const DESKTOP_RESOURCES_DIR = path.resolve(__dirname, "../../../../apps/desktop/resources");

/**
 * Test double for the Electron surface. Tests keep their old `net` / `shell` / `dialog` mock objects
 * (plain `vi.fn()`s, reset between tests by `resetMocks`) and this host forwards to them lazily, so
 * test bodies written against `vi.mocked(net.fetch)` etc. are unchanged.
 */
export type TestHostMocks = {
  appDataDir?: () => string;
  tempDir?: () => string;
  net?: { fetch: (...args: never[]) => unknown };
  shell?: { openPath?: (...args: never[]) => unknown; openExternal?: (...args: never[]) => unknown };
  dialog?: { showOpenDialog: (...args: never[]) => unknown };
  log?: (...args: never[]) => unknown;
  isDev?: boolean;
  overrides?: Partial<EngineHost>;
};

type AnyFn = (...args: unknown[]) => unknown;

export function createTestHost(mocks: TestHostMocks = {}): EngineHost {
  const call = <T>(fn: unknown, ...args: unknown[]): T => (fn as AnyFn)(...args) as T;
  return {
    appDataDir: () => (mocks.appDataDir ? mocks.appDataDir() : os.tmpdir()),
    tempDir: () => (mocks.tempDir ? mocks.tempDir() : os.tmpdir()),
    resourcesDir: () => DESKTOP_RESOURCES_DIR,
    get isDev() {
      // Vitest sets import.meta.env.DEV = true, which is what these tests saw before the host existed.
      return mocks.isDev ?? true;
    },
    fetch: (url, init) => {
      if (!mocks.net) throw new Error("test host: unexpected fetch");
      return call<Promise<Response>>(mocks.net.fetch, url, init);
    },
    openExternal: async (url) => {
      await call(mocks.shell?.openExternal ?? (() => undefined), url);
    },
    openPath: async (target) => call<Promise<string>>(mocks.shell?.openPath ?? (async () => ""), target),
    showOpenDialog: (options) =>
      call<Promise<{ canceled: boolean; filePaths: string[] }>>(
        mocks.dialog?.showOpenDialog ?? (async () => ({ canceled: true, filePaths: [] })),
        options,
      ),
    log: (level, message, meta) => {
      if (mocks.log) call(mocks.log, level, message, meta);
    },
    signModDownloadUrl: async (gameId) => {
      throw new Error(`test host: no signed URL for ${gameId}`);
    },
    ...mocks.overrides,
  };
}

/** Register a test host as the process-wide EngineHost and return it. */
export function installTestHost(mocks: TestHostMocks = {}): EngineHost {
  const host = createTestHost(mocks);
  setEngineHost(host);
  return host;
}
