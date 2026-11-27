'use client';

import Editor from '@monaco-editor/react';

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
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b-2 border-ink bg-paper px-4 py-2 text-xs font-semibold">
        <span>Editor</span>
        <span className="font-mono text-muted">{language}</span>
      </div>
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
    </div>
  );
}
