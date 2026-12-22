import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';

import { CategoryBadge } from '@/components/charts';
import { DraftEditor } from '@/components/DraftEditor';
import { Page } from '@/components/Page';
import { useTheme } from '@/components/theme';
import { Amount, Button, Icon, Notice, Sheet, Txt } from '@/components/ui';
import { actions, useStore } from '@/data/store';
import { category } from '@/lib/categories';
import { dayKey, dayTitle } from '@/lib/dates';
import type { Draft } from '@/lib/expense';
import { goBack } from '@/lib/goBack';
import { formatRs } from '@/lib/money';

type Row = { key: number; draft: Draft };
let nextKey = 0;
const toRows = (drafts: Draft[]): Row[] => drafts.map((draft) => ({ key: nextKey++, draft }));

/** Nothing is saved before the user sees it here, because photos and voice can be read wrong. */
export default function Review() {
  const t = useTheme();
  const drafts = useStore((s) => s.drafts);
  const hint = useStore((s) => s.draftHint);
  const items = useStore((s) => s.draftItems);
  const photo = useStore((s) => s.draftPhoto);
  const [bigPhoto, setBigPhoto] = useState(false);
  const [rows, setRows] = useState(() => toRows(drafts));
  const [open, setOpen] = useState<number | null>(null);
  const [split, setSplit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (rows.length === 0) return <Redirect href="/month" />;
  const total = rows.reduce((s, r) => s + r.draft.amount, 0);
  const today = dayKey(new Date());
  const change = (key: number, draft: Draft) => setRows((all) => all.map((r) => (r.key === key ? { key, draft } : r)));

  async function save() {
    setSaving(true);
    setProblem(null);
    try {
      await actions.addDrafts(rows.map((r) => ({ ...r.draft, note: r.draft.note.trim() })));
      if (router.canGoBack()) router.back();
      else router.replace('/month');
    } catch {
      setSaving(false);
      setProblem('It was not saved. Check that your phone has free space, then try again.');
    }
  }

  return (
    <Page
      title="Does this look right?"
      onClose={goBack}
      footer={
        <>
          {problem && <Notice tone="bad">{problem}</Notice>}
          <Button icon="check" label={`Save ${formatRs(total)}`} busy={saving} disabled={rows.some((r) => r.draft.amount === 0)} onPress={() => void save()} />
        </>
      }>
      {photo && (
        <Pressable
          role="button"
          aria-expanded={bigPhoto}
          accessibilityLabel={bigPhoto ? 'Make the bill photo small' : 'Make the bill photo big'}
          onPress={() => setBigPhoto(!bigPhoto)}
          style={{ flexDirection: bigPhoto ? 'column' : 'row', alignItems: bigPhoto ? 'stretch' : 'center', gap: 14, backgroundColor: t.paper, borderRadius: 20, padding: 12 }}>
          <Image source={{ uri: photo }} resizeMode={bigPhoto ? 'contain' : 'cover'} style={{ width: bigPhoto ? '100%' : 64, height: bigPhoto ? 440 : 76, borderRadius: 12, backgroundColor: t.wash }} />
          <Txt soft style={{ flex: bigPhoto ? undefined : 1 }}>{bigPhoto ? 'Tap to make it small again.' : 'Here is your bill. Tap to see it big and compare.'}</Txt>
        </Pressable>
      )}
      {hint && <Notice>{hint}</Notice>}
      {items && (
        <Button
          kind="quiet"
          label={split ? 'Keep as one bill' : `Split into ${items.length} items`}
          onPress={() => {
            setRows(toRows(split ? drafts : items));
            setSplit(!split);
          }}
        />
      )}
      {rows.length === 1 ? (
        <Sheet>
          <DraftEditor key={rows[0].key} draft={rows[0].draft} onChange={(d) => change(rows[0].key, d)} />
        </Sheet>
      ) : (
        <>
          <Txt soft>Tap a line to change it.</Txt>
          <Sheet torn style={{ paddingVertical: 8 }}>
            {rows.map(({ key, draft }, i) => {
              const isOpen = open === key;
              const wrong = draft.amount === 0;
              return (
                <View key={key} style={i > 0 && { borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: t.line }}>
                  <Pressable
                    role="button"
                    aria-expanded={isOpen}
                    accessibilityLabel={`Change ${draft.note || 'expense without a name'}, ${formatRs(draft.amount)}`}
                    onPress={() => setOpen(isOpen ? null : key)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64 }}>
                    <CategoryBadge id={draft.category} />
                    <View style={{ flex: 1 }}>
                      <Txt numberOfLines={1}>{draft.note || 'No name'}</Txt>
                      <Txt soft size={15}>{category(draft.category).label}{draft.day !== today && `, ${dayTitle(draft.day, today)}`}</Txt>
                    </View>
                    {wrong ? <Txt bold color={t.bad}>No amount</Txt> : <Amount cents={draft.amount} />}
                    <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} color={t.soft} />
                  </Pressable>
                  {isOpen && (
                    <View style={{ gap: 12, paddingBottom: 18 }}>
                      <DraftEditor draft={draft} onChange={(d) => change(key, d)} />
                      <Button kind="danger" icon="delete-outline" label="Remove this one" onPress={() => setRows(rows.filter((r) => r.key !== key))} />
                    </View>
                  )}
                </View>
              );
            })}
          </Sheet>
        </>
      )}
    </Page>
  );
}
