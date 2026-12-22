import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

/** On phones this opens the share sheet, so the file can go to Drive, WhatsApp or email. */
export async function saveFile(name: string, text: string): Promise<void> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(text);
  await shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Save your expenses' });
}
