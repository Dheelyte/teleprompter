import { Autosaver } from '../autosave';

function deferred() {
  let resolve!: () => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('Autosaver', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('saves 800 ms after typing stops, with the latest value', async () => {
    const save = jest.fn(() => Promise.resolve());
    const a = new Autosaver<string>(save);
    a.change('a');
    jest.advanceTimersByTime(500);
    a.change('ab');
    jest.advanceTimersByTime(799);
    expect(save).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    await Promise.resolve();
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('ab');
  });

  it('flush saves immediately and cancels the timer', async () => {
    const save = jest.fn(() => Promise.resolve());
    const a = new Autosaver<string>(save);
    a.change('x');
    await a.flush();
    expect(save).toHaveBeenCalledWith('x');
    jest.advanceTimersByTime(2000);
    expect(save).toHaveBeenCalledTimes(1);
    expect(a.status).toBe('saved');
  });

  it('flush with nothing pending does nothing', async () => {
    const save = jest.fn(() => Promise.resolve());
    await new Autosaver<string>(save).flush();
    expect(save).not.toHaveBeenCalled();
  });

  it('never runs two saves at once and ends with the newest value', async () => {
    const calls: string[] = [];
    const gates: ReturnType<typeof deferred>[] = [];
    const save = jest.fn((v: string) => {
      calls.push(v);
      const d = deferred();
      gates.push(d);
      return d.promise;
    });
    const a = new Autosaver<string>(save);
    a.change('1');
    const f1 = a.flush();
    a.change('2');
    const f2 = a.flush();
    await Promise.resolve();
    expect(calls).toEqual(['1']);
    gates[0]?.resolve();
    // Let the first save settle; the second starts only afterwards.
    for (let i = 0; i < 20; i++) await Promise.resolve();
    expect(calls).toEqual(['1', '2']);
    gates[1]?.resolve();
    await Promise.all([f1, f2]);
    expect(save).toHaveBeenCalledTimes(2);
    expect(a.status).toBe('saved');
  });

  it('keeps the value after a failed save and retries on the next flush', async () => {
    let fail = true;
    const save = jest.fn(() => (fail ? Promise.reject(new Error('disk')) : Promise.resolve()));
    const a = new Autosaver<string>(save);
    a.change('keep me');
    await a.flush();
    expect(a.status).toBe('error');
    fail = false;
    await a.flush();
    expect(save).toHaveBeenLastCalledWith('keep me');
    expect(a.status).toBe('saved');
  });

  it('reports status changes', async () => {
    const statuses: string[] = [];
    const a = new Autosaver<string>(() => Promise.resolve());
    a.onStatus((s) => statuses.push(s));
    a.change('x');
    await a.flush();
    expect(statuses).toEqual(['pending', 'saving', 'saved']);
  });
});
