import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Search,
  ZoomIn,
  ZoomOut,
  Users,
  AlertTriangle,
} from 'lucide-react';
import type { GenealogyEdge, GenealogyNode, Locale } from '../types';
import { ERA_OPTIONS, eraLabel, shortWallet } from '../types';
import { COPY } from '../i18n';

interface GenealogyTreeProps {
  locale: Locale;
  dataSaver: boolean;
  onOpenWitness: (walletAddress: string) => void;
}

interface GenealogyPayload {
  nodes: GenealogyNode[];
  edges: GenealogyEdge[];
  summary: {
    totalNodes: number;
    totalLinks: number;
    maxGeneration: number;
    disputedCount: number;
  };
}

interface SimNode extends GenealogyNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const ERA_COLORS: Record<string, string> = {
  'Founder Era 2019': '#8D6721',
  'Pioneer Era 2020-2021': '#5C2D91',
  'Expansion Era 2022-2023': '#2D6A6A',
  'Migration Era 2024-2025': '#3B5B8C',
  'Open Network Era 2026+': '#7D4E57',
};

function eraColor(era: string): string {
  return ERA_COLORS[eraLabel(era)] ?? '#5C2D91';
}

export function GenealogyTree({
  locale,
  dataSaver,
  onOpenWitness,
}: GenealogyTreeProps) {
  const t = COPY[locale];
  const [payload, setPayload] = useState<GenealogyPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNode, setSelectedNode] = useState<GenealogyNode | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const simNodesRef = useRef<SimNode[]>([]);
  const simEdgesRef = useRef<{ a: number; b: number; disputed: boolean }[]>([]);
  const viewRef = useRef({ x: 0, y: 0, scale: 1 });
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, originX: 0, originY: 0 });
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const resp = await fetch('/api/genealogy');
        if (!resp.ok) throw new Error('Unable to load genealogy tree.');
        const data = (await resp.json()) as GenealogyPayload;
        setPayload(data);
        if (data.nodes[0]) setSelectedNode(data.nodes[0]);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Load failed.');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  // Deterministic initial layout scaled smoothly for up to 10,000+ nodes
  useEffect(() => {
    if (!payload) return;
    const count = payload.nodes.length;
    const indexById = new Map<string, number>();

    const nodes: SimNode[] = payload.nodes.map((n, i) => {
      indexById.set(n.id, i);
      const genRadius = (n.generation - 1) * (count > 200 ? 110 : 140);
      const angle = (i * 2.399963229728653) % (Math.PI * 2);
      const spread = genRadius + (count > 1 ? Math.sqrt(i + 1) * 18 : 0);
      return {
        ...n,
        x: Math.cos(angle) * spread,
        y: Math.sin(angle) * spread,
        vx: 0,
        vy: 0,
      };
    });

    const edges: { a: number; b: number; disputed: boolean }[] = [];
    for (const e of payload.edges) {
      const a = indexById.get(e.source);
      const b = indexById.get(e.target);
      if (a !== undefined && b !== undefined) {
        edges.push({ a, b, disputed: e.disputed });
      }
    }

    simNodesRef.current = nodes;
    simEdgesRef.current = edges;

    // Auto-fit initial scale
    viewRef.current = {
      x: 0,
      y: 0,
      scale: count <= 5 ? 1.15 : count <= 50 ? 0.9 : count <= 500 ? 0.55 : 0.28,
    };

    // Fast grid-based force relaxation capped so huge graphs stay instant
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const iterations = dataSaver || prefersReduced ? 0 : count > 1500 ? 12 : count > 200 ? 35 : 80;
    const cellSize = 140;

    for (let iter = 0; iter < iterations; iter++) {
      const alpha = 1 - iter / Math.max(1, iterations);
      // Spatial hash grid for O(N) repulsion on large graphs
      const grid = new Map<string, number[]>();
      for (let i = 0; i < nodes.length; i++) {
        const gx = Math.floor(nodes[i].x / cellSize);
        const gy = Math.floor(nodes[i].y / cellSize);
        const key = `${gx},${gy}`;
        const bucket = grid.get(key);
        if (bucket) bucket.push(i);
        else grid.set(key, [i]);
      }

      for (let i = 0; i < nodes.length; i++) {
        const ni = nodes[i];
        const gx = Math.floor(ni.x / cellSize);
        const gy = Math.floor(ni.y / cellSize);
        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const bucket = grid.get(`${gx + ox},${gy + oy}`);
            if (!bucket) continue;
            for (const j of bucket) {
              if (j <= i) continue;
              const nj = nodes[j];
              const dx = nj.x - ni.x;
              const dy = nj.y - ni.y;
              const distSq = dx * dx + dy * dy + 16;
              if (distSq > cellSize * cellSize) continue;
              const dist = Math.sqrt(distSq);
              const force = (1800 * alpha) / distSq;
              const fx = (dx / dist) * force;
              const fy = (dy / dist) * force;
              ni.vx -= fx;
              ni.vy -= fy;
              nj.vx += fx;
              nj.vy += fy;
            }
          }
        }
        // Gentle centering pull
        ni.vx -= ni.x * 0.008 * alpha;
        ni.vy -= ni.y * 0.008 * alpha;
      }

      for (const e of edges) {
        const na = nodes[e.a];
        const nb = nodes[e.b];
        const dx = nb.x - na.x;
        const dy = nb.y - na.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const target = 125;
        const pull = (dist - target) * 0.05 * alpha;
        const fx = (dx / dist) * pull;
        const fy = (dy / dist) * pull;
        na.vx += fx;
        na.vy += fy;
        nb.vx -= fx;
        nb.vy -= fy;
      }

      for (const n of nodes) {
        n.vx *= 0.65;
        n.vy *= 0.65;
        n.x += n.vx;
        n.y += n.vy;
      }
    }
  }, [payload, dataSaver]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = container.clientWidth;
    const height = Math.max(420, Math.min(580, container.clientHeight || 480));
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDark = document.documentElement.classList.contains('dark');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = isDark ? '#121622' : '#F4F1EA';
    ctx.fillRect(0, 0, width, height);

    const { x: camX, y: camY, scale } = viewRef.current;
    const halfW = width / 2;
    const halfH = height / 2;
    const nodes = simNodesRef.current;
    const edges = simEdgesRef.current;
    const query = searchQuery.trim().toLowerCase();

    // Subtle concentric generation rings when zoomed moderately
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(28,31,38,0.06)';
    ctx.lineWidth = 1;
    for (let r = 140; r <= 700; r += 140) {
      const sr = r * scale;
      if (sr < 20 || sr > width * 2) continue;
      ctx.beginPath();
      ctx.arc(halfW + camX * scale, halfH + camY * scale, sr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw edges with viewport culling
    const showEdges = scale >= 0.14 || edges.length < 2500;
    if (showEdges) {
      ctx.lineWidth = Math.max(0.75, Math.min(1.8, scale * 1.3));
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        const a = nodes[e.a];
        const b = nodes[e.b];
        const ax = halfW + (a.x + camX) * scale;
        const ay = halfH + (a.y + camY) * scale;
        const bx = halfW + (b.x + camX) * scale;
        const by = halfH + (b.y + camY) * scale;
        if (
          Math.max(ax, bx) < -30 ||
          Math.min(ax, bx) > width + 30 ||
          Math.max(ay, by) < -30 ||
          Math.min(ay, by) > height + 30
        ) {
          continue;
        }
        ctx.beginPath();
        if (e.disputed) {
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = isDark ? '#F87171' : '#B91C1C';
        } else {
          ctx.setLineDash([]);
          ctx.strokeStyle = isDark ? 'rgba(183,148,244,0.38)' : 'rgba(92,45,145,0.28)';
        }
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Level-of-detail node rendering for 10,000+ nodes & clean mobile readability:
    // Show labels only for selected, hovered, search match, root node (Gen 1), or when zoomed in.
    const isNarrowViewport = width < 640;
    const showAllLabels = scale >= (isNarrowViewport ? 1.55 : 1.25);
    const baseRadius = nodes.length > 2000 ? 3.5 : nodes.length > 200 ? 5 : 9;

    ctx.font = '12px "DM Sans", sans-serif';
    ctx.textBaseline = 'middle';

    const labelQueue: { text: string; x: number; y: number; priority: boolean }[] = [];

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const sx = halfW + (n.x + camX) * scale;
      const sy = halfH + (n.y + camY) * scale;
      if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;

      const isSelected = selectedNode?.id === n.id;
      const isHovered = hoveredNodeId === n.id;
      const isRoot = n.generation === 1;
      const matchesSearch =
        query.length > 0 &&
        (n.name.toLowerCase().includes(query) ||
          n.id.toLowerCase().includes(query) ||
          n.city.toLowerCase().includes(query));

      const r = Math.max(
        2.5,
        Math.min(
          22,
          (baseRadius + Math.min(8, n.descendantCount * 1.2)) * Math.sqrt(scale),
        ),
      );

      ctx.beginPath();
      ctx.arc(sx, sy, isSelected || isHovered || matchesSearch ? r + 3 : r, 0, Math.PI * 2);
      ctx.fillStyle = eraColor(n.eraBadge);
      ctx.globalAlpha = query && !matchesSearch ? 0.25 : 1;
      ctx.fill();

      if (isSelected || isHovered || matchesSearch || n.disputed) {
        ctx.lineWidth = isSelected || matchesSearch ? 2.5 : 1.5;
        ctx.strokeStyle = n.disputed
          ? '#B91C1C'
          : isDark
            ? '#F3EFE6'
            : '#1C1F26';
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      if (isSelected || isHovered || matchesSearch || isRoot || showAllLabels) {
        labelQueue.push({
          text: `${n.name} · Gen ${n.generation}`,
          x: sx + r + 7,
          y: sy,
          priority: isSelected || isHovered || matchesSearch || isRoot,
        });
      }
    }

    // Draw non-overlapping backgrounded labels (priority labels first)
    labelQueue.sort((a, b) => Number(b.priority) - Number(a.priority));
    const placedBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [];
    for (const lbl of labelQueue) {
      const metrics = ctx.measureText(lbl.text);
      const padX = 5;
      const boxH = 18;
      const drawX =
        lbl.x + metrics.width + padX * 2 > width - 6
          ? Math.max(6, lbl.x - metrics.width - 28)
          : lbl.x;
      const x1 = drawX - padX;
      const y1 = lbl.y - boxH / 2;
      const x2 = drawX + metrics.width + padX;
      const y2 = lbl.y + boxH / 2;

      if (
        !lbl.priority &&
        placedBoxes.some((b) => !(x2 < b.x1 || x1 > b.x2 || y2 < b.y1 || y1 > b.y2))
      ) {
        continue;
      }
      placedBoxes.push({ x1, y1, x2, y2 });

      ctx.fillStyle = isDark ? 'rgba(18, 22, 34, 0.88)' : 'rgba(244, 241, 234, 0.9)';
      ctx.fillRect(x1, y1, x2 - x1, boxH);
      ctx.fillStyle = isDark ? '#F3EFE6' : '#1C1F26';
      ctx.fillText(lbl.text, drawX, lbl.y);
    }
  }, [hoveredNodeId, searchQuery, selectedNode]);

  useEffect(() => {
    const loop = () => {
      draw();
    };
    rafRef.current = requestAnimationFrame(loop);
    const handleResize = () => draw();
    window.addEventListener('resize', handleResize);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      window.removeEventListener('resize', handleResize);
    };
  }, [draw, payload]);

  const pickNodeAt = (clientX: number, clientY: number): SimNode | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const halfW = rect.width / 2;
    const halfH = rect.height / 2;
    const { x: camX, y: camY, scale } = viewRef.current;

    let closest: SimNode | null = null;
    let bestDist = 18;
    for (const n of simNodesRef.current) {
      const sx = halfW + (n.x + camX) * scale;
      const sy = halfH + (n.y + camY) * scale;
      const d = Math.hypot(px - sx, py - sy);
      if (d < bestDist) {
        bestDist = d;
        closest = n;
      }
    }
    return closest;
  };

  const focusNode = (node: GenealogyNode) => {
    const match = simNodesRef.current.find((n) => n.id === node.id);
    if (!match) return;
    viewRef.current = { x: -match.x, y: -match.y, scale: Math.max(1.15, viewRef.current.scale) };
    setSelectedNode(node);
    draw();
  };

  const matchedList = useMemo(() => {
    if (!payload || !searchQuery.trim()) return [];
    const q = searchQuery.trim().toLowerCase();
    return payload.nodes
      .filter(
        (n) =>
          n.name.toLowerCase().includes(q) ||
          n.id.toLowerCase().includes(q) ||
          n.city.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [payload, searchQuery]);

  const handleZoom = (factor: number) => {
    viewRef.current.scale = Math.max(0.1, Math.min(4, viewRef.current.scale * factor));
    draw();
  };

  const handleResetView = () => {
    viewRef.current = { x: 0, y: 0, scale: (payload?.nodes.length ?? 1) <= 5 ? 1.15 : 0.75 };
    draw();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="border-b border-[var(--border-hairline)] pb-6 space-y-2 max-w-3xl">
        <p className="text-xs tracking-[0.14em] uppercase text-[var(--accent-pi)] font-medium">
          {t.genealogyKicker}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[var(--ink-primary)] headline-balance">
          {t.genealogyTitle}
        </h1>
        <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
          {t.genealogySubtitle}
        </p>
      </div>

      {/* Summary metrics strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 border-b border-[var(--border-hairline)] pb-6">
        <div>
          <p className="text-xs uppercase tracking-wider text-[var(--ink-muted)]">Witness Nodes</p>
          <p className="font-display text-3xl font-semibold tabular-nums mt-1">
            {payload?.summary.totalNodes ?? '—'}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-[var(--ink-muted)]">Verified Links</p>
          <p className="font-display text-3xl font-semibold tabular-nums mt-1">
            {payload?.summary.totalLinks ?? '—'}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-[var(--ink-muted)]">Deepest Generation</p>
          <p className="font-display text-3xl font-semibold tabular-nums mt-1">
            {payload ? `Gen ${payload.summary.maxGeneration}` : '—'}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-[var(--ink-muted)]">Disputed Claims</p>
          <p className="font-display text-3xl font-semibold tabular-nums mt-1">
            {payload?.summary.disputedCount ?? '—'}
          </p>
        </div>
      </div>

      {/* Controls: Search to focus + Zoom */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              draw();
            }}
            placeholder="Search Witness by name, city, or G... wallet"
            aria-label="Search genealogy tree"
            className="w-full pl-9 pr-3 py-2 text-sm bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--accent-pi)]"
          />
          {matchedList.length > 0 && (
            <ul className="absolute z-20 mt-1 w-full bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-lg divide-y divide-[var(--border-hairline)]">
              {matchedList.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => focusNode(n)}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-[var(--bg-surface)] cursor-pointer flex items-center justify-between gap-2"
                  >
                    <span className="font-medium text-[var(--ink-primary)] truncate">{n.name}</span>
                    <span className="font-mono text-[var(--ink-muted)] shrink-0">Gen {n.generation}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleZoom(1.25)}
            aria-label="Zoom in"
            className="p-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-md hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(0.8)}
            aria-label="Zoom out"
            className="p-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-md hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset view"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] rounded-md hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
            Center
          </button>
        </div>
      </div>

      {error && (
        <div className="border border-red-300 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Canvas + Inspector Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          ref={containerRef}
          className="lg:col-span-8 border border-[var(--border-hairline)] bg-[var(--bg-surface)] relative overflow-hidden min-h-[440px]"
        >
          {loading ? (
            <div className="h-[440px] flex items-center justify-center text-sm text-[var(--ink-muted)]">
              Loading verified Witness graph…
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              role="img"
              aria-label="Interactive Witness genealogy graph"
              className="w-full h-[460px] block cursor-grab active:cursor-grabbing touch-none"
              onPointerDown={(e) => {
                (e.target as HTMLElement).setPointerCapture(e.pointerId);
                dragRef.current = {
                  active: true,
                  moved: false,
                  startX: e.clientX,
                  startY: e.clientY,
                  originX: viewRef.current.x,
                  originY: viewRef.current.y,
                };
              }}
              onPointerMove={(e) => {
                if (dragRef.current.active) {
                  const dx = e.clientX - dragRef.current.startX;
                  const dy = e.clientY - dragRef.current.startY;
                  if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
                  viewRef.current.x = dragRef.current.originX + dx / viewRef.current.scale;
                  viewRef.current.y = dragRef.current.originY + dy / viewRef.current.scale;
                  draw();
                } else {
                  const hit = pickNodeAt(e.clientX, e.clientY);
                  const nextId = hit?.id ?? null;
                  if (nextId !== hoveredNodeId) {
                    setHoveredNodeId(nextId);
                    draw();
                  }
                }
              }}
              onPointerUp={(e) => {
                const wasClick = dragRef.current.active && !dragRef.current.moved;
                dragRef.current.active = false;
                if (wasClick) {
                  const hit = pickNodeAt(e.clientX, e.clientY);
                  if (hit) {
                    setSelectedNode(hit);
                    draw();
                  }
                }
              }}
              onWheel={(e) => {
                e.preventDefault();
                const factor = e.deltaY < 0 ? 1.12 : 0.89;
                handleZoom(factor);
              }}
            />
          )}
        </div>

        <aside className="lg:col-span-4 space-y-6">
          {/* Selected Node Detail Card */}
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[var(--ink-muted)]">
              <Users className="w-4 h-4" aria-hidden="true" />
              <span>Selected Witness</span>
            </div>
            {selectedNode ? (
              <div className="space-y-3">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
                    {selectedNode.name}
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    {selectedNode.city}, {selectedNode.country} · {eraLabel(selectedNode.eraBadge)}
                  </p>
                </div>
                <p className="font-mono text-[11px] break-all text-[var(--ink-muted)]">
                  {shortWallet(selectedNode.id)}
                </p>
                <dl className="grid grid-cols-3 gap-3 border-t border-b border-[var(--border-hairline)] py-3 text-center">
                  <div>
                    <dt className="text-[11px] text-[var(--ink-muted)]">{t.generation}</dt>
                    <dd className="font-mono text-sm font-medium tabular-nums">Gen {selectedNode.generation}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[var(--ink-muted)]">{t.ancestors}</dt>
                    <dd className="font-mono text-sm font-medium tabular-nums">{selectedNode.ancestorCount}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[var(--ink-muted)]">{t.descendants}</dt>
                    <dd className="font-mono text-sm font-medium tabular-nums">{selectedNode.descendantCount}</dd>
                  </div>
                </dl>
                {selectedNode.disputed && (
                  <p className="text-xs text-red-700 dark:text-red-400">
                    Invitation claim marked as disputed by the named inviter.
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => onOpenWitness(selectedNode.id)}
                  className="w-full px-4 py-2 rounded-md bg-[var(--accent-pi)] text-white dark:text-[#120D1F] text-xs font-medium cursor-pointer hover:opacity-90"
                >
                  Open Witness Profile &amp; Certificate
                </button>
              </div>
            ) : (
              <p className="text-xs text-[var(--ink-secondary)]">
                Select any node on the canvas to inspect its generation depth and lineage.
              </p>
            )}
          </div>

          {/* Era Legend (color + explicit text labels) */}
          <div className="border border-[var(--border-hairline)] p-5 space-y-2.5">
            <p className="text-xs uppercase tracking-wider text-[var(--ink-muted)]">
              Era Classification Legend
            </p>
            <ul className="space-y-1.5 text-xs text-[var(--ink-secondary)]">
              {ERA_OPTIONS.map((era) => (
                <li key={era} className="flex items-center gap-2.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: ERA_COLORS[era] }}
                    aria-hidden="true"
                  />
                  <span>{era}</span>
                </li>
              ))}
              <li className="flex items-center gap-2.5 pt-1 border-t border-[var(--border-hairline)]">
                <span className="w-4 border-t border-dashed border-red-700 dark:border-red-400 shrink-0" aria-hidden="true" />
                <span>Disputed invitation claim</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
