'use client';

import { useSyncExternalStore } from 'react';
import Editor from '@monaco-editor/react';

// Monaco doesn't work well with phone keyboards, so touch screens get a plain text box.
const TOUCH_QUERY = '(pointer: coarse)';
function useIsTouchScreen() {
  return useSyncExternalStore(
    onChange => {
      const mq = window.matchMedia(TOUCH_QUERY);
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    },
    () => window.matchMedia(TOUCH_QUERY).matches,
    () => false,
  );
}

const LANGUAGE_ALIASES: Record<string, string> = {
  js: 'javascript',
  ts: 'typescript',
  py: 'python',
  'c++': 'cpp',
  golang: 'go',
};

export default function CodeEditorPanel({
  language,
  value,
  onChange,
}: {
  language: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const touch = useIsTouchScreen();
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b-2 border-ink bg-paper px-4 py-2 text-xs font-semibold">
        <span>Editor</span>
        <span className="font-mono text-muted">{language}</span>
      </div>
      {touch ? (
        <textarea
          value={value}
          onChange={e => onChange(e.target.value)}
          aria-label="Code editor"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          wrap="off"
          className="block h-72 w-full resize-y bg-card p-3 font-mono text-base leading-relaxed outline-none"
          placeholder="Write your code here"
        />
      ) : (
        <Editor
          height="300px"
          language={LANGUAGE_ALIASES[language] ?? language}
          value={value}
          onChange={v => onChange(v ?? '')}
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            scrollBeyondLastLine: false,
            padding: { top: 12 },
            tabSize: 2,
          }}
        />
      )}
    </div>
  );
}
