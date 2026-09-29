export type GroupCode = 'GROUP_1' | 'GROUP_2';

export function groupLabel(code: string | null | undefined): string {
  if (code === 'GROUP_1') return 'Сороковая';
  if (code === 'GROUP_2') return 'Жібек Жолы';
  return code ?? '';
}
