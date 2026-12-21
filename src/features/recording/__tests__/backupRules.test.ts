// The Android backup rules must exclude recordings and nothing else.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS config plugin
const plugin = require('../../../../plugins/withBackupRules') as {
  FULL_BACKUP: string;
  DATA_EXTRACTION: string;
};

describe('Android backup rules', () => {
  it('exclude the recordings folder in every backup mode', () => {
    expect(plugin.FULL_BACKUP).toContain('<exclude domain="file" path="recordings/" />');
    expect(plugin.DATA_EXTRACTION.match(/path="recordings\/"/g)).toHaveLength(2);
  });
  it('do not exclude the database or settings', () => {
    for (const xml of [plugin.FULL_BACKUP, plugin.DATA_EXTRACTION]) {
      expect(xml).not.toMatch(/domain="database"/);
      expect(xml).not.toMatch(/SQLite/);
      expect(xml.match(/<exclude /g)?.every((m) => m === '<exclude ')).toBe(true);
    }
    expect(plugin.FULL_BACKUP.match(/<exclude /g)).toHaveLength(1);
  });
});
