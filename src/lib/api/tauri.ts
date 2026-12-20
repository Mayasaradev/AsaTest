import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import type {
  Attempt,
  AttemptSummary,
  PackageDetail,
  PackageRow,
  Question,
  UserAnswer,
  ValidateResult,
} from '../types';

export const api = {
  listPackages: () => invoke<PackageRow[]>('list_packages'),
  getPackage: (id: string) => invoke<PackageRow | null>('get_package', { id }),
  getPackageDetail: (id: string) =>
    invoke<PackageDetail>('get_package_detail', { id }),
  deletePackage: (id: string) => invoke<void>('delete_package', { id }),

  importFromZip: (bytes: Uint8Array) =>
    invoke<PackageRow>('import_from_zip', { bytes: Array.from(bytes) }),
  importFromUrl: (url: string) =>
    invoke<PackageRow>('import_from_url', { url }),
  importFromIndex: (repoUrl: string, commitHash: string, packageId: string) =>
    invoke<PackageRow>('import_from_index', { repoUrl, commitHash, packageId }),
  validateJsonl: (raw: string) =>
    invoke<ValidateResult>('validate_jsonl', { raw }),
  exportPackage: (packageId: string) =>
    invoke<number[]>('export_package', { packageId }),

  settingsGetAll: () => invoke<Record<string, string>>('settings_get_all'),
  settingsSet: (key: string, value: string) =>
    invoke<void>('settings_set', { key, value }),

  checkAnswer: (question: Question, userAnswer: UserAnswer) =>
    invoke<boolean>('check_answer', {
      questionJson: JSON.stringify(question),
      userAnswer,
    }),
  saveAttempt: (attempt: Attempt) => invoke<number>('save_attempt', { attempt }),
  listAttempts: (packageId?: string) =>
    invoke<AttemptSummary[]>('list_attempts', { packageId: packageId ?? null }),
  getAttempt: (id: number) => invoke<Attempt | null>('get_attempt', { id }),
  deleteAttempt: (id: number) => invoke<void>('delete_attempt', { id }),

  readStepFile: (packageId: string, stepId: number) =>
    invoke<string>('read_step_file', { packageId, stepId }),
};

export function assetUrl(packageDir: string | null, relPath: string | undefined | null): string {
  if (!relPath) return '';
  if (relPath.startsWith('http://') || relPath.startsWith('https://') || relPath.startsWith('data:')) {
    return relPath;
  }
  if (!packageDir) return relPath;
  const normalized = relPath.replace(/^\/+/, '');
  const full = `${packageDir}/${normalized}`;
  try {
    return convertFileSrc(full);
  } catch {
    return relPath;
  }
}

export const editorApi = {
  validateFiles: (files: Record<string, string>) =>
    invoke<import('../types').EditorValidationPreview>('validate_editor_files', { files }),
  savePackage: (files: Record<string, string>) =>
    invoke<PackageRow>('save_editor_package', { files }),
  readPackage: (packageId: string) =>
    invoke<Record<string, string>>('read_editor_package', { packageId }),
  parseToml: (raw: string) =>
    invoke<{ meta: import('../types').EditorMeta; steps: import('../types').EditorStep[] }>(
      'parse_toml_meta',
      { raw },
    ),
};

export interface StorageInfo {
  db_size: number;
  packages_size: number;
  package_count: number;
  attempt_count: number;
}

export interface LicenseEntry {
  type: string;
  name: string;
  version: string;
  license: string;
  url: string | null;
}

export const backupApi = {
  storageInfo: () => invoke<StorageInfo>('storage_info'),
  backup: () => invoke<number[]>('backup_all'),
  restore: (bytes: Uint8Array) =>
    invoke<void>('restore_backup', { bytes: Array.from(bytes) }),
  reset: () => invoke<void>('reset_app'),
  licenses: () => invoke<LicenseEntry[]>('get_licenses'),
};

export interface StorageInfo {
  db_size: number;
  packages_size: number;
  package_count: number;
  attempt_count: number;
}

export interface LicenseEntry {
  type: string;
  name: string;
  version: string;
  license: string;
  url: string | null;
}

export const backupApi = {
  storageInfo: () => invoke<StorageInfo>('storage_info'),
  backup: () => invoke<number[]>('backup_all'),
  restore: (bytes: Uint8Array) =>
    invoke<void>('restore_backup', { bytes: Array.from(bytes) }),
  reset: () => invoke<void>('reset_app'),
  licenses: () => invoke<LicenseEntry[]>('get_licenses'),
};
