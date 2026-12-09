import Button from '@atlaskit/button/new';
import React, { useState } from 'react';
import type { PanelResult } from '../../../src/pipeline/panel';
import type { ProjectRef } from '../../../src/pipeline/admin';
import type { DemoResult } from '../../../src/pipeline/demoKit';
import { call } from '../../shared/src/call';
import { DemoResultTable } from '../../shared/src/demo';
import { input, row, small, stack } from '../../shared/src/styles';
import { Failure } from '../../shared/src/ui';

export function DemoKit(props: { projects: ProjectRef[] }): React.JSX.Element {
  const [projectKey, setProjectKey] = useState(props.projects[0]?.key ?? '');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<PanelResult<DemoResult> | null>(null);
  const run = async () => {
    setBusy(true);
    setRes(await call<DemoResult>('runDemoKit', { projectKey }));
    setBusy(false);
  };
  return (
    <div style={stack('space.200')}>
      <span>
        Creates five sample tickets with hidden instructions, a data-leaking image, a visible
        instruction, a clean ticket and a linked engineering copy. Uses reserved example domains
        only.
      </span>
      <div style={row}>
        <label style={row}>
          Service project
          <select style={input} value={projectKey} onChange={(e) => setProjectKey(e.target.value)}>
            {props.projects.map((p) => (
              <option key={p.key} value={p.key}>
                {p.name} ({p.key})
              </option>
            ))}
          </select>
        </label>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!projectKey}
          onClick={() => void run()}
        >
          Create demo tickets
        </Button>
      </div>
      {res === null ? null : res.ok ? (
        <DemoResultTable result={res.data} />
      ) : (
        <Failure {...res.error} />
      )}
      <span style={small}>
        Attachment demo: attach corpus/files/hidden-white-text.pdf from the app&apos;s repository to
        any ticket in a protected project.
      </span>
    </div>
  );
}
