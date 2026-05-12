import React, { useState } from 'react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Check, Copy, Download, Play, Square } from 'lucide-react';
import { api } from '../services/api';
interface CodeBlockProps {
  language: string;
  value: string;
}
const RUNNABLE = ['javascript', 'python', 'typescript', 'bash', 'sh', 'js', 'py', 'ts'];
export function CodeBlock({ language, value }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [output, setOutput] = useState('');
  const [running, setRunning] = useState(false);
  const [showOutput, setShowOutput] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const download = () => {
    const ext = language === 'typescript' ? 'ts' : language === 'javascript' ? 'js' : language === 'python' ? 'py' : 'txt';
    const blob = new Blob([value], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zearn_code.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const run = async () => {
    setRunning(true);
    setShowOutput(true);
    setOutput('Running...');
    try {
      const result = await api.executeCode(language, value);
      setOutput(result.output || result.error || '(no output)');
    } catch (e: any) {
      setOutput('Error: ' + e.message);
    } finally {
      setRunning(false);
    }
  };
  const canRun = RUNNABLE.includes(language?.toLowerCase());
  return (
    <div className="my-4 rounded-lg overflow-hidden border border-zinc-800 bg-zinc-900">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-zinc-950 border-b border-zinc-800">
        <span className="text-xs font-mono text-zinc-500 uppercase tracking-wider">
          {language || 'code'}
        </span>
        <div className="flex items-center gap-1">
          {canRun && (
            <button
              onClick={run}
              disabled={running}
              className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-emerald-900/50 text-emerald-400 hover:bg-emerald-900 transition-colors disabled:opacity-50"
              title="Run code"
            >
              {running ? <Square size={10} /> : <Play size={10} />}
              {running ? 'running' : 'run'}
            </button>
          )}
          <button onClick={copy} className="p-1.5 rounded hover:bg-zinc-800 text-zinc-500 hover:text-white transition-colors" title="Copy">
            {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
          </button>
          <button onClick={download} className="p-1.5 rounded hover:bg-zinc-800 text-zinc-500 hover:text-white transition-colors" title="Download">
            <Download size={13} />
          </button>
        </div>
      </div>
      {/* Code */}
      <div className="overflow-x-auto text-sm">
        <SyntaxHighlighter
          language={language || 'text'}
          style={vscDarkPlus}
          customStyle={{ margin: 0, background: 'transparent', padding: '1rem', fontSize: '13px' }}
          codeTagProps={{ style: { fontFamily: '"JetBrains Mono", "Fira Code", monospace' } }}
        >
          {value}
        </SyntaxHighlighter>
      </div>
      {/* Output */}
      {showOutput && (
        <div className="border-t border-zinc-800">
          <div className="flex items-center justify-between px-4 py-1.5 bg-zinc-950">
            <span className="text-xs font-mono text-zinc-500">output</span>
            <button onClick={() => setShowOutput(false)} className="text-xs text-zinc-600 hover:text-white">hide</button>
          </div>
          <pre className="p-4 text-xs text-emerald-300 font-mono overflow-x-auto whitespace-pre-wrap max-h-48 overflow-y-auto">
            {output}
          </pre>
        </div>
      )}
    </div>
  );
}
