import type { JiraRequest } from '../jira/client';
import type { Clock } from '../lib/time';
import type { Settings } from '../storage/settings';
import type { Store } from '../storage/store';
import type { JobSink } from './jobs';

/** Everything a pipeline step needs; handlers bind the real implementations. */
export interface PipelineDeps {
  store: Store;
  /** `asApp().requestJira`. */
  request: JiraRequest;
  clock: Clock;
  sink: JobSink;
  settings: Settings;
}
