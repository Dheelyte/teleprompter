import { Stack, useRouter } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFloatingPrompter } from '@/features/overlay';
import { logger } from '@/lib/logger';
import {
  ActionList,
  AppText,
  BottomSheet,
  Button,
  Icon,
  IconButton,
  contentTextStyle,
  spacing,
  useTheme,
} from '@/ui';

import type { AutosaveStatus } from '../autosave';
import { scriptDetails } from '../details';
import { copyTitle } from '../exportFormat';
import { notifyScriptsChanged, useScriptEditor, useScriptsRepository } from '../hooks';
import { pickTextFile, readClipboardText, shareTextFile } from '../io';
import { isRtl } from '@/lib/text';

type Props = { id: string; recordingsChip?: ReactNode };

function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setVisible(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setVisible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

/** "Saved ✓" fades in after each autosave; other states show plainly. */
function SaveStatus({ status }: { status: AutosaveStatus }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const text =
    status === 'saved'
      ? t('editor.saved')
      : status === 'saving'
        ? t('editor.saving')
        : status === 'error'
          ? t('editor.saveError')
          : t('editor.unsaved');
  return (
    <View
      style={styles.status}
      accessibilityLiveRegion="polite"
      testID="save-status"
      accessible
      accessibilityLabel={text}
    >
      {status === 'saved' ? (
        <Animated.View key="saved" entering={FadeIn.duration(220)} style={styles.statusRow}>
          <AppText variant="small" tone="muted">
            {text}
          </AppText>
          <Icon name="checkmark" size={16} color={colors.textMuted} />
        </Animated.View>
      ) : (
        <AppText
          variant="small"
          tone={status === 'error' ? 'destructive' : 'muted'}
          numberOfLines={2}
          style={styles.statusText}
        >
          {text}
        </AppText>
      )}
    </View>
  );
}

export function EditorScreen({ id, recordingsChip }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const repo = useScriptsRepository();
  const editor = useScriptEditor(id);
  const keyboard = useKeyboardVisible();
  const [menu, setMenu] = useState(false);
  const floating = useFloatingPrompter();
  // Remounts the uncontrolled body input after a paste/import replaces the text.
  const [bodyVersion, setBodyVersion] = useState(0);
  // Re-check the font cover with the (debounced) word count, not per keystroke.
  const [titleText, setTitleText] = useState<string | null>(null);
  const loadedBody = editor.script?.body ?? '';
  const bodyFontStyle = useMemo(
    () => contentTextStyle('editorBody', editor.draft.current.body || loadedBody),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recomputed when the count settles
    [editor.wordCount, bodyVersion, loadedBody],
  );

  if (editor.script === undefined)
    return <View style={[styles.flex, { backgroundColor: colors.bg }]} />;
  if (editor.script === null) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <AppText variant="body">{t('editor.notFound')}</AppText>
      </View>
    );
  }
  const script = editor.script;
  const title = titleText ?? script.title;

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
    const { title: tt, body } = editor.draft.current;
    if (!(await shareTextFile(tt.trim() || t('library.untitled'), body)))
      Alert.alert(t('library.shareUnavailable'));
  };

  const onDuplicate = async () => {
    await editor.flush();
    const titles = (await repo.list()).map((s) => s.title);
    const base = editor.draft.current.title.trim() || t('library.untitled');
    await repo.duplicate(id, copyTitle(base, titles, t('library.copyWord')));
    notifyScriptsChanged();
    Alert.alert(t('editor.duplicated'));
  };

  const onDelete = () => {
    const name = editor.draft.current.title.trim() || t('library.untitled');
    Alert.alert(t('editor.deleteTitle'), t('editor.deleteBody', { title: name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () =>
          void editor
            .flush()
            .then(() => repo.softDelete(id))
            .then(() => {
              notifyScriptsChanged();
              router.back();
            }),
      },
    ]);
  };

  const onFloat = async () => {
    await editor.flush();
    await floating.start(id, editor.draft.current.body);
  };

  const goPrompter = async () => {
    await editor.flush();
    router.push({ pathname: '/prompter/[id]', params: { id } });
  };

  const goRecord = async () => {
    await editor.flush();
    router.push({ pathname: '/record/[id]', params: { id } });
  };

  const initialRtl = isRtl(script.body);

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <View style={styles.headerRight}>
              <SaveStatus status={editor.status} />
              {keyboard ? (
                <Button
                  label={t('editor.done')}
                  variant="quiet"
                  onPress={() => Keyboard.dismiss()}
                  testID="editor-done"
                />
              ) : (
                <IconButton
                  icon="ellipsis-horizontal"
                  label={t('common.more')}
                  onPress={() => setMenu(true)}
                  testID="editor-menu"
                />
              )}
            </View>
          ),
        }}
      />
      <View style={styles.top}>
        <TextInput
          testID="title-input"
          accessibilityLabel={t('editor.titleLabel')}
          placeholder={t('editor.titlePlaceholder')}
          placeholderTextColor={colors.textMuted}
          defaultValue={script.title}
          onChangeText={(v) => {
            setTitleText(v);
            editor.setTitle(v);
          }}
          onBlur={() => void editor.flush()}
          style={[contentTextStyle('editorTitle', title), styles.title, { color: colors.text }]}
          returnKeyType="next"
          multiline
          blurOnSubmit
        />
        <View style={styles.detailsRow}>
          <AppText variant="small" tone="muted" testID="word-stats" style={styles.flexShrink}>
            {scriptDetails(t, editor.wordCount)}
          </AppText>
          {recordingsChip}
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
          bodyFontStyle,
          styles.body,
          {
            color: colors.text,
            textAlign: initialRtl ? 'right' : 'left',
            writingDirection: initialRtl ? 'rtl' : 'ltr',
          },
        ]}
      />
      {keyboard ? null : (
        <View style={[styles.actions, { paddingBottom: insets.bottom + spacing.md }]}>
          {editor.isEmpty ? (
            <AppText variant="small" tone="muted" testID="empty-hint" style={styles.hint}>
              {t('editor.emptyHint')}
            </AppText>
          ) : null}
          <View style={styles.actionButtons}>
            <Button
              testID="prompt-only"
              label={t('editor.promptOnly')}
              icon="reader-outline"
              variant="secondary"
              disabled={editor.isEmpty}
              onPress={() => void goPrompter()}
              grow
            />
            <Button
              testID="record"
              label={t('editor.record')}
              dot={colors.recording}
              disabled={editor.isEmpty}
              onPress={() => void goRecord()}
              grow
            />
          </View>
        </View>
      )}
      {menu ? (
        <BottomSheet
          onClose={() => setMenu(false)}
          closeLabel={t('common.close')}
          testID="editor-menu-sheet"
        >
          {(close) => {
            const run = (fn: () => void | Promise<void>) => () => {
              close();
              void fn();
            };
            return (
              <ActionList
                items={[
                  ...(floating.available && !editor.isEmpty
                    ? [
                        {
                          key: 'float',
                          icon: 'albums-outline' as const,
                          label: t('editor.showOverApps'),
                          testID: 'show-over-apps',
                          onPress: run(onFloat),
                        },
                      ]
                    : []),
                  {
                    key: 'paste',
                    icon: 'clipboard-outline',
                    label: t('editor.pasteReplace'),
                    testID: 'paste-replace',
                    onPress: run(onPaste),
                  },
                  {
                    key: 'import',
                    icon: 'document-attach-outline',
                    label: t('editor.importReplace'),
                    testID: 'import-replace',
                    onPress: run(onImport),
                  },
                  {
                    key: 'share',
                    icon: 'share-outline',
                    label: t('editor.share'),
                    testID: 'share-txt',
                    onPress: run(onShare),
                  },
                  {
                    key: 'duplicate',
                    icon: 'copy-outline',
                    label: t('editor.duplicate'),
                    testID: 'editor-duplicate',
                    onPress: run(onDuplicate),
                  },
                  {
                    key: 'delete',
                    icon: 'trash-outline',
                    label: t('editor.delete'),
                    destructive: true,
                    testID: 'editor-delete',
                    onPress: run(onDelete),
                  },
                ]}
              />
            );
          }}
        </BottomSheet>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  status: { maxWidth: 180, alignItems: 'flex-end', justifyContent: 'center', minHeight: 48 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  statusText: { textAlign: 'right' },
  top: { paddingHorizontal: spacing.edge, paddingTop: spacing.xs, gap: spacing.sm },
  title: { minHeight: 48, paddingVertical: spacing.xs },
  detailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    flexWrap: 'wrap',
    minHeight: 36,
  },
  body: {
    flex: 1,
    paddingHorizontal: spacing.edge,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  actions: { paddingHorizontal: spacing.edge, paddingTop: spacing.md, gap: spacing.sm },
  actionButtons: { flexDirection: 'row', gap: spacing.md },
  hint: { textAlign: 'center' },
});
