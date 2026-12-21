// Android backup: keep scripts (the database) and settings, skip recordings.
// Recordings are large and would blow the 25 MB Auto Backup quota, which
// makes Android skip the whole backup, scripts included.
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const FULL_BACKUP = `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
  <exclude domain="file" path="recordings/" />
</full-backup-content>
`;

const DATA_EXTRACTION = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
    <exclude domain="file" path="recordings/" />
  </cloud-backup>
  <device-transfer>
    <exclude domain="file" path="recordings/" />
  </device-transfer>
</data-extraction-rules>
`;

function withBackupRules(config) {
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'backup_rules.xml'), FULL_BACKUP);
      fs.writeFileSync(path.join(dir, 'data_extraction_rules.xml'), DATA_EXTRACTION);
      return cfg;
    },
  ]);
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (app) {
      app.$['android:allowBackup'] = 'true';
      app.$['android:fullBackupContent'] = '@xml/backup_rules';
      app.$['android:dataExtractionRules'] = '@xml/data_extraction_rules';
    }
    return cfg;
  });
}

module.exports = withBackupRules;
module.exports.FULL_BACKUP = FULL_BACKUP;
module.exports.DATA_EXTRACTION = DATA_EXTRACTION;
