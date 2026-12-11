import React from 'react';
import type { SourceView } from '../../../src/pipeline/panel';
import { hiddenSummary } from '../../shared/src/view';
import { body, linkButton, quote, small, stack } from '../../shared/src/styles';

/**
 * "What was hidden": technique and intent in words. The decoded text stays hidden until an
 * agent asks for it (it is the attack itself), and is shown once.
 */
export function HiddenList(props: {
  sources: readonly SourceView[];
  revealed: ReadonlySet<string>;
  onToggle: (sourceKey: string) => void;
}): React.JSX.Element {
  return (
    <section style={stack('space.100')} aria-label="What was hidden">
      <strong style={small}>What was found</strong>
      {props.sources.map((s) => {
        const h = hiddenSummary(s);
        const open = props.revealed.has(s.sourceKey);
        return (
          <div key={s.sourceKey} style={stack('space.050')}>
            <span style={body}>
              <strong>{h.label}: </strong>
              {h.technique}. It {h.intent}.
            </span>
            {h.preview ? (
              <>
                <button
                  type="button"
                  style={{ ...linkButton, alignSelf: 'flex-start' }}
                  aria-expanded={open}
                  onClick={() => props.onToggle(s.sourceKey)}
                >
                  {open ? 'Hide hidden text' : 'Show hidden text'}
                </button>
                {open ? (
                  <blockquote style={quote} aria-label="Hidden instruction (decoded)">
                    {h.preview}
                  </blockquote>
                ) : null}
              </>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}
