import { useState } from 'react';
import { Text, View } from 'react-native';

import { useDb } from '@/db';
import { createScriptsRepository, notifyScriptsChanged } from '@/features/scripts';
import { Button, spacing, useTheme } from '@/ui';

const SENTENCE =
  'The quick brown fox jumps over the lazy dog while Ẹ̀kọ́ and Ọjà stay readable on screen. ';

function longText(words: number): string {
  const per = SENTENCE.trim().split(/\s+/).length;
  const paragraphs: string[] = [];
  let count = 0;
  while (count < words) {
    paragraphs.push(SENTENCE.repeat(6).trim());
    count += per * 6;
  }
  return paragraphs.join('\n\n');
}

/** Lab helpers for Stage 1/2 performance checks. */
export function SeedSection() {
  const db = useDb();
  const { colors } = useTheme();
  const [status, setStatus] = useState('');

  const seedLong = async (words: number) => {
    const repo = createScriptsRepository(db);
    await repo.create({ title: `Perf ${words.toLocaleString()} words`, body: longText(words) });
    notifyScriptsChanged();
    setStatus(`Created a ${words}-word script.`);
  };

  const seedMany = async () => {
    const repo = createScriptsRepository(db);
    const t0 = Date.now();
    const body = longText(400);
    await db.transaction(async (tx) => {
      const r = createScriptsRepository(tx);
      for (let i = 0; i < 2000; i++) await r.create({ title: `Seed ${i}`, body });
    });
    const t1 = Date.now();
    await repo.list();
    const t2 = Date.now();
    await repo.list('seed 1999');
    const t3 = Date.now();
    notifyScriptsChanged();
    setStatus(`Inserted 2000 in ${t1 - t0} ms. List ${t2 - t1} ms. Search ${t3 - t2} ms.`);
  };

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Button label="5,000-word script" variant="secondary" onPress={() => void seedLong(5000)} />
        <Button
          label="20,000-word script"
          variant="secondary"
          onPress={() => void seedLong(20000)}
        />
        <Button
          label="10,000-word script"
          variant="secondary"
          onPress={() => void seedLong(10000)}
        />
        <Button label="Seed 2,000 scripts" variant="secondary" onPress={() => void seedMany()} />
      </View>
      {status ? <Text style={{ color: colors.text }}>{status}</Text> : null}
    </View>
  );
}
