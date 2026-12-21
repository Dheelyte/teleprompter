import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { logger } from '@/lib/logger';
import { Button, fontSize, spacing, useTheme } from '@/ui';

import { useScriptEditor } from '../hooks';
import { pickTextFile, readClipboardText, shareTextFile } from '../io';
import { DEFAULT_WPM, formatDuration, isRtl, readTimeMs } from '@/lib/text';

type Props = { id: string; recordEnabled?: boolean };

export function EditorScreen({ id, recordEnabled = false }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const editor = useScriptEditor(id);
  // Remounts the uncontrolled body input after a paste/import replaces the text.
  const [bodyVersion, setBodyVersion] = useState(0);

  if (editor.script === undefined)
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  if (editor.script === null) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text }}>{t('editor.notFound')}</Text>
      </View>
    );
  }

  const statusText =
    editor.status === 'saved'
      ? t('editor.saved')
      : editor.status === 'saving'
        ? t('editor.saving')
        : editor.status === 'error'
          ? t('editor.saveError')
          : t('editor.unsaved');

  const stats = t('editor.stats', {
    words: t('library.words', { count: editor.wordCount }),
    time: formatDuration(readTimeMs(editor.wordCount, DEFAULT_WPM)),
  });

  const confirmReplace = (apply: () => void) => {
    if (!editor.draft.current.body.trim()) {
      apply();
      return;
    }
    Alert.alert(t('editor.replaceTitle'), t('editor.replaceBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('editor.replace'), style: 'destructive', onPress: apply },
    ]);
  };

  const replaceWith = async (text: string) => {
    await editor.replaceBody(text);
    setBodyVersion((v) => v + 1);
  };

  const onPaste = async () => {
    const text = await readClipboardText();
    if (!text.trim()) {
      Alert.alert(t('library.clipboardEmpty'));
      return;
    }
    confirmReplace(() => void replaceWith(text));
  };

  const onImport = async () => {
    try {
      const picked = await pickTextFile();
      if (picked) confirmReplace(() => void replaceWith(picked.text));
    } catch {
      logger.warn('import_failed');
      Alert.alert(t('library.importFailed'));
    }
  };

  const onShare = async () => {
    await editor.flush();
    const { title, body } = editor.draft.current;
    if (!(await shareTextFile(title, body))) Alert.alert(t('library.shareUnavailable'));
  };

  const goPrompter = async () => {
    await editor.flush();
    router.push({ pathname: '/prompter/[id]', params: { id } });
  };

  const initialRtl = isRtl(editor.script.body);

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      <Stack.Screen options={{ title: '' }} />
      <View style={styles.top}>
        <TextInput
          testID="title-input"
          accessibilityLabel={t('editor.titleLabel')}
          placeholder={t('editor.titlePlaceholder')}
          placeholderTextColor={colors.textMuted}
          defaultValue={editor.script.title}
          onChangeText={editor.setTitle}
          onBlur={() => void editor.flush()}
          style={[styles.title, { color: colors.text }]}
          returnKeyType="next"
        />
        <View style={styles.statusRow}>
          <Text
            testID="save-status"
            style={[
              styles.status,
              { color: editor.status === 'error' ? colors.danger : colors.textMuted },
            ]}
            accessibilityLiveRegion="polite"
          >
            {statusText}
          </Text>
          <Text testID="word-stats" style={[styles.status, { color: colors.textMuted }]}>
            {stats}
          </Text>
        </View>
      </View>
      <TextInput
        key={bodyVersion}
        testID="body-input"
        accessibilityLabel={t('editor.bodyLabel')}
        placeholder={t('editor.bodyPlaceholder')}
        placeholderTextColor={colors.textMuted}
        defaultValue={editor.draft.current.body}
        onChangeText={editor.setBody}
        onBlur={() => void editor.flush()}
        multiline
        scrollEnabled
        textAlignVertical="top"
        autoCorrect
        style={[
          styles.body,
          {
            color: colors.text,
            textAlign: initialRtl ? 'right' : 'left',
            writingDirection: initialRtl ? 'rtl' : 'ltr',
          },
        ]}
      />
      <View style={[styles.toolbar, { borderColor: colors.border }]}>
        <Button
          testID="paste-replace"
          label={t('editor.pasteReplace')}
          variant="secondary"
          onPress={() => void onPaste()}
        />
        <Button
          testID="import-replace"
          label={t('editor.importReplace')}
          variant="secondary"
          onPress={() => void onImport()}
        />
        <Button
          testID="share-txt"
          label={t('editor.share')}
          variant="secondary"
          onPress={() => void onShare()}
        />
      </View>
      <View
        style={[
          styles.actions,
          { paddingBottom: insets.bottom + spacing.sm, borderColor: colors.border },
        ]}
      >
        {editor.isEmpty ? (
          <Text style={[styles.hint, { color: colors.textMuted }]} testID="empty-hint">
            {t('editor.emptyHint')}
          </Text>
        ) : !recordEnabled ? (
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            {t('editor.recordComingSoon')}
          </Text>
        ) : null}
        <View style={styles.actionButtons}>
          <Button
            testID="prompt-only"
            label={t('editor.promptOnly')}
            variant="secondary"
            disabled={editor.isEmpty}
            onPress={() => void goPrompter()}
            style={styles.grow}
          />
          <Button
            testID="record"
            label={t('editor.record')}
            disabled={editor.isEmpty || !recordEnabled}
            onPress={() => undefined}
            style={styles.grow}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  top: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  title: { fontSize: fontSize.xl, fontWeight: '700', minHeight: 48 },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  status: { fontSize: fontSize.sm },
  body: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    fontSize: 18,
    lineHeight: 26,
  },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actions: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionButtons: { flexDirection: 'row', gap: spacing.sm },
  grow: { flex: 1 },
  hint: { fontSize: fontSize.sm },
});
