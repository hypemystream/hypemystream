export const cancelledGameSwitch = () => ({
  ok: false,
  code: "SWITCH_CANCELLED",
  message: "The game switch was superseded or the live session ended.",
});

export function createGameSwitchQueue(getSessionId) {
  let generation = 0;
  let tail = Promise.resolve();
  return (execute) => {
    const request = ++generation;
    const sessionId = getSessionId();
    const isSessionCurrent = () => sessionId !== null && getSessionId() === sessionId;
    const isCurrent = () => isSessionCurrent() && request === generation;
    const task = tail.then(() =>
      sessionId && isCurrent() ? execute(sessionId, isCurrent, isSessionCurrent) : cancelledGameSwitch(),
    );
    tail = task.catch(() => {});
    return task;
  };
}
