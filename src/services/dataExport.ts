import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { activitiesToCsv, buildExportPayload } from '@/domain/export/exportFormats';
import type { Activity } from '@/domain/models/activity';
import type { Profile } from '@/domain/models/profile';
import type { AppSettings } from '@/domain/models/settings';

export type ExportFormat = 'json' | 'csv';

type ExportInput = { profile: Profile; settings: AppSettings; activities: readonly Activity[] };

const dateStamp = (d = new Date()) => d.toISOString().slice(0, 10);

/**
 * Writes an export to the app's cache directory and opens the system share sheet,
 * so the user decides where it goes (Files, Drive, email…). Nothing is uploaded by
 * the app itself.
 */
export async function exportAndShare(format: ExportFormat, input: ExportInput): Promise<void> {
  const isJson = format === 'json';
  const content = isJson
    ? JSON.stringify(buildExportPayload(input), null, 2)
    : activitiesToCsv(input.activities);
  const name = `paceflow-${isJson ? 'backup' : 'activities'}-${dateStamp()}.${format}`;
  const mimeType = isJson ? 'application/json' : 'text/csv';

  if (Platform.OS === 'web') {
    downloadOnWeb(name, content, mimeType);
    return;
  }

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }

  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(content);

  await Sharing.shareAsync(file.uri, {
    mimeType,
    UTI: isJson ? 'public.json' : 'public.comma-separated-values-text',
    dialogTitle: 'Export PaceFlow data',
  });
}

function downloadOnWeb(name: string, content: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
