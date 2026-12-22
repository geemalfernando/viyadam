import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { DraftEditor } from '@/components/DraftEditor';
import { Page } from '@/components/Page';
import { Button, Notice, Paper } from '@/components/ui';
import { actions, useStore } from '@/data/store';
import type { Expense } from '@/lib/expense';
import { goBack } from '@/lib/goBack';

export default function Edit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const status = useStore((s) => s.status);
  const expense = useStore((s) => s.expenses.find((e) => e.id === id));
  if (status === 'loading') return null;
  return expense ? <Editor key={expense.id} saved={expense} /> : <Redirect href="/month" />;
}

function Editor({ saved }: { saved: Expense }) {
  const [expense, setExpense] = useState(saved);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function run(work: Promise<void>, failed: string) {
    try {
      await work;
      goBack();
    } catch {
      setProblem(failed);
    }
  }

  return (
    <Page
      title="Edit expense"
      onClose={goBack}
      footer={
        asking ? (
          <>
            <Button kind="danger" icon="delete-outline" label="Yes, delete it" onPress={() => void run(actions.remove(saved.id), 'It was not deleted. Try again.')} />
            <Button kind="quiet" label="Keep it" onPress={() => setAsking(false)} />
          </>
        ) : (
          <>
            <Button icon="check" label="Save" disabled={expense.amount === 0} onPress={() => void run(actions.update({ ...expense, note: expense.note.trim() }), 'It was not saved. Try again.')} />
            <Button kind="danger" label="Delete" onPress={() => setAsking(true)} />
          </>
        )
      }>
      {problem && <Notice tone="bad">{problem}</Notice>}
      <Paper>
        <DraftEditor draft={expense} onChange={setExpense} />
      </Paper>
    </Page>
  );
}
