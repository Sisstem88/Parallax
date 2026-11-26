import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Bot,
  X,
  Copy,
  Check,
  Cpu,
  Layers,
  Database,
  Palette,
  Sparkles,
  Activity,
} from 'lucide-react';
import { useMcpStore } from '../../services/mcpBridge';
import { useThemeStore } from '../../store/themeStore';

export const McpConnectionModal: React.FC = () => {
  const { isModalOpen, setModalOpen } = useMcpStore();
  const { setToast } = useThemeStore();
  const [activeTab, setActiveTab] = useState<'claude' | 'antigravity' | 'cli' | 'capabilities'>('claude');
  const [copied, setCopied] = useState<string | null>(null);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isModalOpen) {
        setModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen, setModalOpen]);

  if (!isModalOpen) return null;

  // Path placeholder to the MCP server executable
  const mcpBinPath = '<path-to-Parallax>/packages/mcp-server/bin/parallax-mcp.js';

  const claudeConfig = JSON.stringify(
    {
      mcpServers: {
        parallax: {
          command: 'node',
          args: [mcpBinPath],
        },
      },
    },
    null,
    2
  );

  const antigravityConfig = JSON.stringify(
    {
      mcpServers: {
        parallax: {
          command: 'node',
          args: [mcpBinPath],
        },
      },
    },
    null,
    2
  );

  const cliCommand = `node "${mcpBinPath}"`;

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setToast(`Copied ${label} to clipboard!`);
    setTimeout(() => setCopied(null), 2500);
  };

  const capabilities = [
    {
      id: 'sql',
      name: 'Direct DuckDB SQL Execution',
      tool: 'parallax_run_sql',
      desc: 'AI can execute arbitrary analytical SQL queries, aggregations, window functions, and CTEs against in-memory DuckDB tables.',
      icon: Database,
      tag: 'OLAP Engine',
    },
    {
      id: 'schema',
      name: 'Catalog & Schema Introspection',
      tool: 'parallax_list_tables, parallax_describe_table',
      desc: 'Allows AI to inspect available datasets, row counts, column types, and relational foreign keys.',
      icon: Cpu,
      tag: 'Data Discovery',
    },
    {
      id: 'canvas',
      name: 'Dynamic Canvas Widget Authoring',
      tool: 'parallax_add_widget',
      desc: 'Spawns KPI cards, Bar Charts, Line Charts, Donut Charts, and Radar Charts directly on the user canvas.',
      icon: Layers,
      tag: 'BI Visuals',
    },
    {
      id: 'narrative',
      name: 'Executive Narrative & Callout Boxes',
      tool: 'parallax_add_narrative',
      desc: 'Injects Markdown-formatted executive summaries, analytical insights, warning callouts, and section dividers.',
      icon: Sparkles,
      tag: 'Storytelling',
    },
    {
      id: 'branding',
      name: 'Corporate White-Label Brand Kits',
      tool: 'parallax_apply_brand_theme',
      desc: 'Switches executive themes (Cosmic Cyan, Emerald Horizon, Crimson Vanguard, Omarchy) and fine-tunes corporate palette tokens.',
      icon: Palette,
      tag: 'Deliverables',
    },
    {
      id: 'navigation',
      name: 'Workspace Orchestration',
      tool: 'parallax_switch_workspace, parallax_show_toast',
      desc: 'Navigates between Forge, Constellation, Lens, and Studio, and provides visual toasts to the user.',
      icon: Activity,
      tag: 'UI Control',
    },
  ];

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
      <div className="relative w-full max-w-3xl max-h-[92vh] my-auto flex flex-col rounded-2xl border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl overflow-hidden text-[var(--plx-text)]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between select-none shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 text-[var(--prism-primary)] shadow-sm">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-display font-bold tracking-wide">
                Connect to AI (MCP)
              </h3>
              <p className="text-xs text-[var(--plx-text-muted)]">
                Connect Claude Desktop, Antigravity, or Cursor to Parallax
              </p>
            </div>
          </div>

          <button
            onClick={() => setModalOpen(false)}
            className="p-1.5 rounded-lg text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] border border-transparent hover:border-[var(--plx-border)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 pt-3 border-b border-[var(--plx-border)] flex items-center gap-1.5 bg-[var(--plx-surface)]">
          <button
            onClick={() => setActiveTab('claude')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-all cursor-pointer ${
              activeTab === 'claude'
                ? 'border-[var(--prism-primary)] text-[var(--prism-primary)] bg-[var(--plx-card)]'
                : 'border-transparent text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
            }`}
          >
            Claude Desktop
          </button>
          <button
            onClick={() => setActiveTab('antigravity')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-all cursor-pointer ${
              activeTab === 'antigravity'
                ? 'border-[var(--prism-primary)] text-[var(--prism-primary)] bg-[var(--plx-card)]'
                : 'border-transparent text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
            }`}
          >
            Antigravity / Cursor
          </button>
          <button
            onClick={() => setActiveTab('cli')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-all cursor-pointer ${
              activeTab === 'cli'
                ? 'border-[var(--prism-primary)] text-[var(--prism-primary)] bg-[var(--plx-card)]'
                : 'border-transparent text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
            }`}
          >
            Terminal
          </button>
          <button
            onClick={() => setActiveTab('capabilities')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-all cursor-pointer ${
              activeTab === 'capabilities'
                ? 'border-[var(--prism-primary)] text-[var(--prism-primary)] bg-[var(--plx-card)]'
                : 'border-transparent text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
            }`}
          >
            AI Capabilities
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto max-h-[60vh] space-y-4 pb-6">
          {activeTab === 'claude' && (
            <div className="space-y-4">
              <div className="text-xs text-[var(--plx-text-muted)] leading-relaxed">
                Add this configuration snippet to your Claude Desktop configuration file:
              </div>

              <div className="relative group rounded-xl border border-[var(--plx-border)] bg-[var(--plx-bg)] p-4 font-mono text-xs overflow-x-auto text-emerald-400/90 shadow-inner">
                <pre>{claudeConfig}</pre>
                <button
                  onClick={() => copyToClipboard(claudeConfig, 'Configuration')}
                  className="absolute top-3 right-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] hover:border-[var(--prism-primary)] hover:text-[var(--prism-primary)] transition-all shadow-md cursor-pointer"
                >
                  {copied === 'Configuration' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400 font-medium">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Config</span>
                    </>
                  )}
                </button>
              </div>

              <div className="text-[11px] font-mono text-[var(--plx-text-muted)] bg-[var(--plx-card)] p-3 rounded-lg border border-[var(--plx-border)] space-y-1">
                <div className="font-semibold text-[var(--plx-text)]">Config File Paths:</div>
                <div>• Linux: <code className="text-[var(--prism-primary)]">~/.config/Claude/claude_desktop_config.json</code></div>
                <div>• macOS: <code className="text-[var(--prism-primary)]">~/Library/Application Support/Claude/claude_desktop_config.json</code></div>
                <div>• Windows: <code className="text-[var(--prism-primary)]">%APPDATA%\Claude\claude_desktop_config.json</code></div>
              </div>
            </div>
          )}

          {activeTab === 'antigravity' && (
            <div className="space-y-4">
              <div className="text-xs text-[var(--plx-text-muted)] leading-relaxed">
                Add this configuration snippet to your Antigravity or Cursor MCP settings:
              </div>

              <div className="relative group rounded-xl border border-[var(--plx-border)] bg-[var(--plx-bg)] p-4 font-mono text-xs overflow-x-auto text-cyan-300 shadow-inner">
                <pre>{antigravityConfig}</pre>
                <button
                  onClick={() => copyToClipboard(antigravityConfig, 'Configuration')}
                  className="absolute top-3 right-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] hover:border-[var(--prism-primary)] hover:text-[var(--prism-primary)] transition-all shadow-md cursor-pointer"
                >
                  {copied === 'Configuration' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400 font-medium">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Config</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'cli' && (
            <div className="space-y-4">
              <div className="text-xs text-[var(--plx-text-muted)] leading-relaxed">
                Run the MCP server directly from your terminal:
              </div>

              <div className="relative group rounded-xl border border-[var(--plx-border)] bg-[var(--plx-bg)] p-4 font-mono text-xs overflow-x-auto text-amber-300 shadow-inner">
                <pre>{cliCommand}</pre>
                <button
                  onClick={() => copyToClipboard(cliCommand, 'Command')}
                  className="absolute top-3 right-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] hover:border-[var(--prism-primary)] hover:text-[var(--prism-primary)] transition-all shadow-md cursor-pointer"
                >
                  {copied === 'Command' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400 font-medium">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Command</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'capabilities' && (
            <div className="space-y-3">
              <div className="text-xs text-[var(--plx-text-muted)] mb-2">
                Parallax equips connected AI agents with 10 native tools:
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {capabilities.map((cap) => {
                  const Icon = cap.icon;
                  return (
                    <div
                      key={cap.id}
                      className="p-3 rounded-xl border border-[var(--plx-border)] bg-[var(--plx-card)]/50 hover:bg-[var(--plx-card)] transition-colors flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2">
                            <Icon className="w-4 h-4 text-[var(--prism-primary)]" />
                            <span className="font-semibold text-xs text-[var(--plx-text)]">{cap.name}</span>
                          </div>
                          <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--prism-primary)]/10 text-[var(--prism-primary)] font-bold">
                            {cap.tag}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--plx-text-muted)] leading-relaxed mb-2">
                          {cap.desc}
                        </p>
                      </div>
                      <div className="text-[10px] font-mono text-[var(--plx-text-muted)] bg-[var(--plx-surface)]/70 px-2 py-1 rounded border border-[var(--plx-border)]/50">
                        Tool: <code className="text-[var(--prism-secondary)]">{cap.tool}</code>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 border-t border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-end shrink-0 select-none">
          <button
            onClick={() => setModalOpen(false)}
            className="px-5 py-1.5 rounded-lg bg-[var(--prism-primary)] text-[var(--plx-bg)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer shadow-sm"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
