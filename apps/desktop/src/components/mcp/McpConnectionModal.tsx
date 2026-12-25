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
  KeyRound,
  RefreshCw,
  Eye,
  EyeOff,
  Plug,
  Unplug,
} from 'lucide-react';
import { useMcpStore } from '../../services/mcpBridge';
import { useThemeStore } from '../../store/themeStore';

export const McpConnectionModal: React.FC = () => {
  const {
    isModalOpen,
    setModalOpen,
    isEnabled,
    isConnected,
    isConnecting,
    authError,
    serverPort,
    bridgeToken,
    generateToken,
    connectBridge,
    disconnectBridge,
  } = useMcpStore();
  const { setToast } = useThemeStore();
  const [activeTab, setActiveTab] = useState<'claude' | 'antigravity' | 'cli' | 'capabilities'>('claude');
  const [copied, setCopied] = useState<string | null>(null);
  const [portInput, setPortInput] = useState<string>(String(serverPort));
  const [tokenInput, setTokenInput] = useState<string>(bridgeToken);
  const [showToken, setShowToken] = useState<boolean>(false);

  useEffect(() => {
    setPortInput(String(serverPort));
  }, [serverPort]);

  useEffect(() => {
    setTokenInput(bridgeToken);
  }, [bridgeToken]);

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
  const effectivePort = parseInt(portInput, 10) || 7979;
  const effectiveToken = tokenInput.trim() || bridgeToken;

  const envBlock: Record<string, string> = {
    PARALLAX_BRIDGE_TOKEN: effectiveToken,
  };
  if (effectivePort !== 7979) {
    envBlock.PARALLAX_BRIDGE_PORT = String(effectivePort);
  }

  const claudeConfig = JSON.stringify(
    {
      mcpServers: {
        parallax: {
          command: 'node',
          args: [mcpBinPath],
          env: envBlock,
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
          env: envBlock,
        },
      },
    },
    null,
    2
  );

  const cliCommand = `PARALLAX_BRIDGE_PORT=${effectivePort} PARALLAX_BRIDGE_TOKEN="${effectiveToken}" node "${mcpBinPath}"`;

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
      name: 'Catalog & Star-Schema Modelling',
      tool: 'parallax_list_tables, parallax_extract_dimension, parallax_build_star_schema',
      desc: 'Inspects schemas, normalises flat tables into dimensions, auto-detects foreign keys, and builds Star Schemas in Constellation.',
      icon: Cpu,
      tag: 'Constellation',
    },
    {
      id: 'measures',
      name: 'Semantic Measures & Vault KPIs',
      tool: 'parallax_list_measures, parallax_create_measure',
      desc: 'Creates reusable visual aggregations and custom DuckDB SQL KPIs stored in The Vault.',
      icon: Activity,
      tag: 'The Vault',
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
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mcp-modal-title"
        className="relative w-full max-w-3xl max-h-[92vh] my-auto flex flex-col rounded-2xl border border-[var(--plx-border)] bg-[var(--plx-surface)] shadow-2xl overflow-hidden text-[var(--plx-text)]"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[var(--plx-border)] bg-[var(--plx-card-header)] flex items-center justify-between select-none shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--prism-primary)]/15 border border-[var(--prism-primary)]/30 text-[var(--prism-primary)] shadow-sm">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h3 id="mcp-modal-title" className="text-base font-display font-bold tracking-wide">
                Connect to AI (MCP)
              </h3>
              <p className="text-xs text-[var(--plx-text-muted)]">
                Connect Claude Desktop, Antigravity, or Cursor to Parallax
              </p>
            </div>
          </div>

          <button
            onClick={() => setModalOpen(false)}
            aria-label="Close MCP connection modal"
            className="p-1.5 rounded-lg text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] hover:bg-[var(--plx-card)] border border-transparent hover:border-[var(--plx-border)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Authenticated Bridge Opt-In Control */}
        <div className="px-6 py-3.5 border-b border-[var(--plx-border)] bg-[var(--plx-card)]/40 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <KeyRound className="w-4 h-4 text-[var(--prism-primary)]" />
              <span className="font-semibold">Local WebSocket Bridge</span>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded border uppercase font-bold ${
                  isConnected
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                    : isConnecting || isEnabled
                    ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                    : 'bg-[var(--plx-surface)] border-[var(--plx-border)] text-[var(--plx-text-muted)]'
                }`}
              >
                {isConnected
                  ? 'Connected'
                  : isConnecting || isEnabled
                  ? 'Connecting...'
                  : 'Disabled (Opt-In)'}
              </span>
            </div>

            {isEnabled || isConnected ? (
              <button
                type="button"
                onClick={() => {
                  disconnectBridge();
                  setToast('Disconnected Parallax MCP bridge');
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Unplug className="w-3.5 h-3.5" />
                <span>Disconnect Bridge</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  connectBridge(effectivePort, effectiveToken);
                  setToast(`Connecting to authenticated MCP bridge on port ${effectivePort}...`);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--prism-primary)] text-[var(--plx-bg)] hover:opacity-90 text-xs font-semibold transition-opacity cursor-pointer"
              >
                <Plug className="w-3.5 h-3.5" />
                <span>Enable & Connect Bridge</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-2 items-center">
            <div>
              <label htmlFor="mcp-bridge-port" className="block text-[10px] font-mono text-[var(--plx-text-muted)] mb-1">
                Bridge Port
              </label>
              <input
                id="mcp-bridge-port"
                type="number"
                min={1024}
                max={65535}
                value={portInput}
                onChange={(e) => setPortInput(e.target.value)}
                disabled={isEnabled}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--plx-border)] bg-[var(--plx-surface)] text-xs font-mono disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="mcp-bridge-token" className="block text-[10px] font-mono text-[var(--plx-text-muted)] mb-1">
                Bridge Auth Token (<code className="text-[var(--prism-primary)]">PARALLAX_BRIDGE_TOKEN</code>)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="mcp-bridge-token"
                  type={showToken ? 'text' : 'password'}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  disabled={isEnabled}
                  placeholder="Enter or generate shared bridge token"
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--plx-border)] bg-[var(--plx-surface)] text-xs font-mono disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((prev) => !prev)}
                  aria-label={showToken ? 'Hide bridge token' : 'Show bridge token'}
                  title={showToken ? 'Hide token' : 'Show token'}
                  className="p-1.5 rounded-lg border border-[var(--plx-border)] bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] cursor-pointer"
                >
                  {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = generateToken();
                    setTokenInput(next);
                    setToast('Generated new bridge auth token');
                  }}
                  disabled={isEnabled}
                  aria-label="Regenerate bridge auth token"
                  title="Generate new token"
                  className="p-1.5 rounded-lg border border-[var(--plx-border)] bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => copyToClipboard(effectiveToken, 'Bridge Token')}
                  aria-label="Copy bridge auth token"
                  title="Copy token"
                  className="p-1.5 rounded-lg border border-[var(--plx-border)] bg-[var(--plx-surface)] text-[var(--plx-text-muted)] hover:text-[var(--plx-text)] cursor-pointer"
                >
                  {copied === 'Bridge Token' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {authError && (
            <div className="text-[11px] font-mono text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-1.5">
              {authError}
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
