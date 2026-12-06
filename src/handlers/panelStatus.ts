export interface PanelStatus {
  status: { type: 'lozenge'; value: { label: string; type: string } };
}

export function handler(): PanelStatus {
  return { status: { type: 'lozenge', value: { label: 'Not scanned', type: 'default' } } };
}
