import { createFrameStats, droppedPercent, recordFrame, snapInterval } from '../frameStats';

function feed(gaps: number[]) {
  const s = createFrameStats();
  let t = 0;
  recordFrame(s, t, null);
  for (const g of gaps) {
    t += g;
    recordFrame(s, t, g);
  }
  return s;
}

describe('frameStats', () => {
  it('snaps to common refresh intervals', () => {
    expect(snapInterval(16.9)).toBeCloseTo(1000 / 60);
    expect(snapInterval(8.2)).toBeCloseTo(1000 / 120);
    expect(snapInterval(11.3)).toBeCloseTo(1000 / 90);
  });

  it('counts no drops on a steady 60 Hz stream', () => {
    const s = feed(Array(300).fill(16.67));
    expect(s.dropped).toBe(0);
    expect(s.expectedMs).toBeCloseTo(16.67, 1);
    expect(s.fps).toBe(60);
  });

  it('counts a gap over 1.5x as dropped, and a long gap as several', () => {
    const s = feed([...Array(40).fill(16.67), 26, 16.67, 50, 16.67]);
    // 26ms > 25ms threshold → 1 dropped; 50ms ≈ 3 intervals → 2 dropped
    expect(s.dropped).toBe(3);
  });

  it('does not count gaps just under the threshold', () => {
    const s = feed([...Array(40).fill(16.67), 24.9]);
    expect(s.dropped).toBe(0);
  });

  it('estimates 120 Hz displays', () => {
    const s = feed([...Array(40).fill(8.33), 16.67]);
    expect(s.expectedMs).toBeCloseTo(8.33, 1);
    expect(s.dropped).toBe(1);
  });

  it('reports a dropped percentage', () => {
    expect(droppedPercent({ frames: 99, dropped: 1 })).toBe(1);
    expect(droppedPercent({ frames: 0, dropped: 0 })).toBe(0);
  });
});
