import { Capacitor, registerPlugin } from '@capacitor/core';

interface BackupFilePlugin {
  saveToDownloads(options: { fileName: string; data: string }): Promise<{ path: string }>;
}

const BackupFile = registerPlugin<BackupFilePlugin>('BackupFile');

/**
 * Salva o backup como .json na pasta Downloads do aparelho e devolve o caminho
 * gravado. No navegador, dispara o download normal do arquivo.
 */
export async function saveBackupFile(fileName: string, data: string): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const { path } = await BackupFile.saveToDownloads({ fileName, data });
    return path;
  }
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
  return fileName;
}
