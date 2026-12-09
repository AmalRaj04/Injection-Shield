import Heading from '@atlaskit/heading';
import Tabs, { Tab, TabList, TabPanel } from '@atlaskit/tabs';
import { token } from '@atlaskit/tokens';
import React from 'react';
import type { ProjectRef } from '../../../src/pipeline/admin';
import { page, small } from '../../shared/src/styles';
import { Failure, Loading, useResolver } from '../../shared/src/ui';
import { TAGLINE } from '../../shared/src/view';
import { Audit } from './Audit';
import { DemoKit } from './DemoKit';
import { Detections } from './Detections';
import { HowItWorks } from './HowItWorks';
import { Overview } from './Overview';
import { Settings } from './Settings';

// Admin page (UPGRADE U-2): Overview · Detections · Settings · Demo kit · Audit · How detection works.

const TABS = ['Overview', 'Detections', 'Settings', 'Demo kit', 'Audit', 'How detection works'];

export function App(): React.JSX.Element {
  const [projects] = useResolver<ProjectRef[]>('listServiceDeskProjects', {});
  let body: React.JSX.Element;
  if (!projects) body = <Loading label="Loading Injection Shield" rows={4} />;
  else if (!projects.ok) body = <Failure {...projects.error} />;
  else {
    const list = projects.data;
    const panels = [
      <Overview key="o" />,
      <Detections key="d" projects={list} />,
      <Settings key="s" projects={list} />,
      <DemoKit key="k" projects={list} />,
      <Audit key="a" />,
      <HowItWorks key="h" />,
    ];
    body = (
      <Tabs id="shield-admin">
        <TabList>
          {TABS.map((t) => (
            <Tab key={t}>{t}</Tab>
          ))}
        </TabList>
        {panels.map((p, i) => (
          <TabPanel key={TABS[i]}>
            <div style={{ width: '100%', paddingBlockStart: token('space.200') }}>{p}</div>
          </TabPanel>
        ))}
      </Tabs>
    );
  }
  return (
    <main style={page}>
      <div>
        <Heading size="large">Injection Shield</Heading>
        <span style={small}>{TAGLINE}</span>
      </div>
      {body}
    </main>
  );
}
