import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DraftEditor } from '@/components/DraftEditor';
import { Page } from '@/components/Page';
import { Button, IconButton, Notice, Paper, Txt } from '@/components/ui';
import { actions, useStore } from '@/data/store';
import type { Draft } from '@/lib/expense';
import { goBack } from '@/lib/goBack';
import { formatRs } from '@/lib/money';

type Row = { key: number; draft: Draft };
let nextKey = 0;
const toRows = (drafts: Draft[]): Row[] => drafts.map((draft) => ({ key: nextKey++, draft }));

/** Nothing is saved before the user sees it here, because photos and voice can be read wrong. */
export default function Review() {
  const drafts = useStore((s) => s.drafts);
  const hint = useStore((s) => s.draftHint);
  const items = useStore((s) => s.draftItems);
  const [rows, setRows] = useState(() => toRows(drafts));
  const [split, setSplit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (rows.length === 0) return <Redirect href="/month" />;
  const total = rows.reduce((s, r) => s + r.draft.amount, 0);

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
      title="Check it"
      onClose={goBack}
      footer={
        <>
          {problem && <Notice tone="bad">{problem}</Notice>}
          <Button icon="check" label={`Save ${formatRs(total)}`} busy={saving} disabled={rows.some((r) => r.draft.amount === 0)} onPress={() => void save()} />
        </>
      }>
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
      {rows.map(({ key, draft }, i) => (
        <Paper key={key}>
          {rows.length > 1 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: -10, marginRight: -12 }}>
              <Txt soft size={15} style={{ flex: 1 }}>{i + 1} of {rows.length}</Txt>
              <IconButton icon="delete-outline" label={`Remove ${draft.note || 'this one'}`} onPress={() => setRows(rows.filter((r) => r.key !== key))} />
            </View>
          )}
          <DraftEditor draft={draft} onChange={(next) => setRows((all) => all.map((r) => (r.key === key ? { key, draft: next } : r)))} />
        </Paper>
      ))}
    </Page>
  );
}
