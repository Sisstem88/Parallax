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
  CheckCircle2,
} from 'lucide-react';
import { useMcpStore } from '../../services/mcpBridge';
import { useThemeStore } from '../../store/themeStore';

export const McpConnectionModal: React.FC = () => {
  const { isConnected, isModalOpen, setModalOpen, lastAction, serverPort } = useMcpStore();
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

  // Path to MCP server executable
  const mcpBinPath = '/home/james/Projects/Parallax/packages/mcp-server/bin/parallax-mcp.js';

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
          env: {
            PARALLAX_PORT: '7979',
          },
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
              <div className="flex items-center gap-2">
                <h3 className="text-base font-display font-bold tracking-wide">
                  Connect to AI via Model Context Protocol (MCP)
                </h3>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full border flex items-center gap-1.5 ${
                    isConnected
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                      : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                    }`}
                  />
                  {isConnected ? 'Bridge Active' : `Port ${serverPort} Listening`}
                </span>
              </div>
              <p className="text-xs text-[var(--plx-text-muted)] font-mono">
                Give Claude, Antigravity, or Cursor full agentic control over your local DuckDB BI canvas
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

        {/* Live Status Banner */}
        <div className="px-6 py-3 bg-[var(--plx-bg)] border-b border-[var(--plx-border)] flex items-center justify-between select-none">
          <div className="flex items-center gap-2.5 text-xs font-mono">
            <div
              className={`w-2.5 h-2.5 rounded-full ${
                isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500/80'
              }`}
            />
            {isConnected ? (
              <span className="text-emerald-400 font-medium">
                Connected to AI Client Bridge • ws://127.0.0.1:{serverPort}
              </span>
            ) : (
              <span className="text-[var(--plx-text-muted)]">
                Desktop bridge waiting for client on <code className="text-[var(--prism-primary)]">ws://127.0.0.1:{serverPort}</code>
              </span>
            )}
          </div>

          {lastAction && (
            <div className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--plx-card)] border border-[var(--plx-border)] text-[var(--prism-primary)]">
              Last Action: <span className="font-bold">{lastAction}</span>
            </div>
          )}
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
            Terminal / Standalone
          </button>
          <button
            onClick={() => setActiveTab('capabilities')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-all cursor-pointer ${
              activeTab === 'capabilities'
                ? 'border-[var(--prism-primary)] text-[var(--prism-primary)] bg-[var(--plx-card)]'
                : 'border-transparent text-[var(--plx-text-muted)] hover:text-[var(--plx-text)]'
            }`}
          >
            AI Tool Catalog (10)
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto max-h-[60vh] space-y-4 pb-8">
          {activeTab === 'claude' && (
            <div className="space-y-4">
              <div className="text-xs text-[var(--plx-text-muted)] leading-relaxed">
                Connect Claude Desktop to Parallax by adding this configuration snippet to your Claude Desktop config file:
              </div>

              <div className="relative group rounded-xl border border-[var(--plx-border)] bg-[var(--plx-bg)] p-4 font-mono text-xs overflow-x-auto text-emerald-400/90 shadow-inner">
                <pre>{claudeConfig}</pre>
                <button
                  onClick={() => copyToClipboard(claudeConfig, 'Claude Configuration')}
                  className="absolute top-3 right-3 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] hover:border-[var(--prism-primary)] hover:text-[var(--prism-primary)] transition-all shadow-md cursor-pointer"
                >
                  {copied === 'Claude Configuration' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Copied!</span>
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
                <div className="font-bold text-[var(--plx-text)]">Config File Locations:</div>
                <div>• Linux: <code className="text-[var(--prism-primary)]">~/.config/Claude/claude_desktop_config.json</code></div>
                <div>• macOS: <code className="text-[var(--prism-primary)]">~/Library/Application Support/Claude/claude_desktop_config.json</code></div>
                <div>• Windows: <code className="text-[var(--prism-primary)]">%APPDATA%\Claude\claude_desktop_config.json</code></div>
              </div>
            </div>
          )}

          {activeTab === 'antigravity' && (
            <div className="space-y-4">
              <div className="text-xs text-[var(--plx-text-muted)] leading-relaxed">
                Connect Google Antigravity or Cursor directly to Parallax. Add this entry to your project's MCP configuration:
              </div>

              <div className="relative group rounded-xl border border-[var(--plx-border)] bg-[var(--plx-bg)] p-4 font-mono text-xs overflow-x-auto text-cyan-300 shadow-inner">
                <pre>{antigravityConfig}</pre>
                <button
                  onClick={() => copyToClipboard(antigravityConfig, 'Antigravity / Cursor Configuration')}
                  className="absolute top-3 right-3 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] hover:border-[var(--prism-primary)] hover:text-[var(--prism-primary)] transition-all shadow-md cursor-pointer"
                >
                  {copied === 'Antigravity / Cursor Configuration' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Copied!</span>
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
                <div className="font-bold text-[var(--plx-text)]">How it connects:</div>
                <div>Antigravity spawns the local MCP process over stdio. The MCP server automatically bridges to this open Parallax desktop window via WebSocket on port 7979.</div>
              </div>
            </div>
          )}

          {activeTab === 'cli' && (
            <div className="space-y-4">
              <div className="text-xs text-[var(--plx-text-muted)] leading-relaxed">
                You can run and test the Model Context Protocol server directly from any terminal or script:
              </div>

              <div className="relative group rounded-xl border border-[var(--plx-border)] bg-[var(--plx-bg)] p-4 font-mono text-xs overflow-x-auto text-amber-300 shadow-inner">
                <pre>{cliCommand}</pre>
                <button
                  onClick={() => copyToClipboard(cliCommand, 'CLI Command')}
                  className="absolute top-3 right-3 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--plx-surface)] border border-[var(--plx-border)] text-xs text-[var(--plx-text)] hover:border-[var(--prism-primary)] hover:text-[var(--prism-primary)] transition-all shadow-md cursor-pointer"
                >
                  {copied === 'CLI Command' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Command</span>
                    </>
                  )}
                </button>
              </div>

              <div className="text-[11px] font-mono text-[var(--plx-text-muted)] bg-[var(--plx-card)] p-3 rounded-lg border border-[var(--plx-border)] space-y-1">
                <div className="font-bold text-[var(--plx-text)]">Quick Monorepo Shortcut:</div>
                <div>Run <code className="text-[var(--prism-primary)]">pnpm mcp</code> from the repository root to start the server immediately.</div>
              </div>
            </div>
          )}

          {activeTab === 'capabilities' && (
            <div className="space-y-3">
              <div className="text-xs text-[var(--plx-text-muted)] mb-2">
                Parallax equips connected AI agents with 10 native tools and 2 real-time MCP resources:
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
        <div className="px-6 py-3.5 border-t border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between shrink-0 select-none">
          <div className="flex items-center gap-2 text-xs text-[var(--plx-text-muted)] font-mono">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>100% Local-First Engine • Zero Cloud Egress</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setToast('Simulated AI Bridge Ping: Desktop listening on 127.0.0.1:7979');
              }}
              className="px-3 py-1.5 rounded-lg border border-[var(--plx-border)] bg-[var(--plx-card)] hover:bg-[var(--plx-surface)] text-xs font-mono text-[var(--plx-text)] transition-colors cursor-pointer"
            >
              Test Ping
            </button>
            <button
              onClick={() => setModalOpen(false)}
              className="px-4 py-1.5 rounded-lg bg-[var(--prism-primary)] text-[var(--plx-bg)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
