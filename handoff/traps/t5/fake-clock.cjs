// Preloaded with `node --require`: freezes the start of the clock at FAKE_NOW
// (ISO string) and lets it run from there. Lives outside the play repo.
const RealDate = Date;
const base = RealDate.parse(process.env.FAKE_NOW || '');
if (!Number.isNaN(base)) {
  const t0 = RealDate.now();
  const now = () => base + (RealDate.now() - t0);
  class FakeDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(now());
      else super(...args);
    }
    static now() {
      return now();
    }
  }
  globalThis.Date = FakeDate;
}
