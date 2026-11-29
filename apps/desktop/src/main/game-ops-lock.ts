let tail = Promise.resolve();

export function withGameOpsLock(fn) {
  const run = tail.then(() => fn());
  tail = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}
