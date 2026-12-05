import React from 'react';
import ForgeReconciler, { Link, Stack, Text } from '@forge/react';

// PHASE-0 SPIKE (V-12): data-URL download link. Replace with the real panel in Phase 5.
const CSV_DATA_URL = `data:text/csv;charset=utf-8,${encodeURIComponent('rule,count\nH1,1\n')}`;

function App(): React.JSX.Element {
  return (
    <Stack space="space.100">
      <Text>Injection Shield panel (stub)</Text>
      <Link href={CSV_DATA_URL}>Download test CSV (V-12)</Link>
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
