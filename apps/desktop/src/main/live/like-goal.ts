const FIRES_PER_BATCH_CAP = 3;

export function segmentSize(config, segmentIndex) {
  const base = Math.max(1, config.baseTarget);
  if (segmentIndex <= 0) return base;
  if (config.incrementMode === "double") {
    return base * 2 ** (segmentIndex - 1);
  }
  return Math.max(1, config.incrementValue);
}

export function applyLikeBatch(state, config, batchCount, cap = FIRES_PER_BATCH_CAP) {
  let segmentIndex = state.segmentIndex;
  let likesAtSegmentStart = state.likesAtSegmentStart;
  const totalLikes = state.totalLikes + Math.max(0, batchCount);
  let goalsHit = 0;
  while (totalLikes - likesAtSegmentStart >= segmentSize(config, segmentIndex)) {
    likesAtSegmentStart += segmentSize(config, segmentIndex);
    segmentIndex += 1;
    goalsHit += 1;
    if (goalsHit >= cap) break;
  }
  const nextState = { totalLikes, segmentIndex, likesAtSegmentStart };
  return {
    state: nextState,
    current: totalLikes - likesAtSegmentStart,
    target: segmentSize(config, segmentIndex),
    segmentIndex,
    goalsHit,
  };
}

export function seedStateToTotal(config, total) {
  const totalLikes = Math.max(0, Math.floor(total));
  let segmentIndex = 0;
  let likesAtSegmentStart = 0;
  while (totalLikes - likesAtSegmentStart >= segmentSize(config, segmentIndex)) {
    likesAtSegmentStart += segmentSize(config, segmentIndex);
    segmentIndex += 1;
  }
  return { totalLikes, segmentIndex, likesAtSegmentStart };
}
