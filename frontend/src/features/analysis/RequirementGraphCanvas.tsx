import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  Maximize2,
  Move,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FindingItem } from '../../types/analysis';

interface RequirementGraphCanvasProps {
  projectTitle: string;
  requestText: string;
  findings: FindingItem[];
  selectedFindingId: string | null;
  onSelectFinding: (id: string) => void;
}

interface NodePosition {
  x: number;
  y: number;
}

const NODE_WIDTH = 228;
const ROOT_WIDTH = 260;

function computeInitialPositions(findings: FindingItem[]): Record<string, NodePosition> {
  const positions: Record<string, NodePosition> = {};
  positions['__root__'] = { x: 420, y: 28 };

  if (findings.length === 0) return positions;

  // Group findings by parent depth relative to findings tree
  const byId = new Map(findings.map((f) => [f.id, f]));
  const depthMap = new Map<string, number>();

  const getDepth = (f: FindingItem, guard = 0): number => {
    if (depthMap.has(f.id)) return depthMap.get(f.id)!;
    if (guard > 6 || !f.parent_id || !byId.has(f.parent_id)) {
      depthMap.set(f.id, 1);
      return 1;
    }
    const parent = byId.get(f.parent_id)!;
    const d = getDepth(parent, guard + 1) + 1;
    depthMap.set(f.id, d);
    return d;
  };

  findings.forEach((f) => getDepth(f));

  const layers: Record<number, FindingItem[]> = {};
  findings.forEach((f) => {
    const d = depthMap.get(f.id) ?? 1;
    if (!layers[d]) layers[d] = [];
    layers[d].push(f);
  });

  const sortedDepths = Object.keys(layers)
    .map(Number)
    .sort((a, b) => a - b);

  const centerX = 550;
  const maxPerRow = 4;
  let currentY = 160;

  sortedDepths.forEach((depth) => {
    const items = layers[depth];
    const rows = Math.ceil(items.length / maxPerRow);
    for (let r = 0; r < rows; r++) {
      const slice = items.slice(r * maxPerRow, (r + 1) * maxPerRow);
      const spacingX = 258;
      const totalWidth = (slice.length - 1) * spacingX + NODE_WIDTH;
      const startX = Math.max(24, centerX - totalWidth / 2);

      slice.forEach((f, idx) => {
        positions[f.id] = {
          x: Math.round(startX + idx * spacingX),
          y: currentY,
        };
      });
      currentY += 154;
    }
    currentY += 20;
  });

  return positions;
}

export function RequirementGraphCanvas({
  projectTitle,
  requestText,
  findings,
  selectedFindingId,
  onSelectFinding,
}: RequirementGraphCanvasProps) {
  const layoutKey = findings.map((f) => `${f.id}:${f.parent_id ?? ''}`).join('|');

  const basePositions = useMemo(() => computeInitialPositions(findings), [layoutKey]);
  const [nodePositions, setNodePositions] = useState<Record<string, NodePosition>>(basePositions);
  const [zoom, setZoom] = useState(0.95);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});
  const [expandAll, setExpandAll] = useState(false);

  const dragStateRef = useRef<
    | { type: 'pan'; startX: number; startY: number; origPanX: number; origPanY: number }
    | { type: 'node'; id: string; startX: number; startY: number; origNodeX: number; origNodeY: number }
    | null
  >(null);

  useEffect(() => {
    setNodePositions(basePositions);
    setPan({ x: 0, y: 0 });
  }, [basePositions]);

  const handleResetView = () => {
    setNodePositions(basePositions);
    setZoom(0.95);
    setPan({ x: 0, y: 0 });
  };

  const toggleAllExpand = () => {
    const next = !expandAll;
    setExpandAll(next);
    const map: Record<string, boolean> = {};
    findings.forEach((f) => {
      map[f.id] = next;
    });
    setExpandedNodes(map);
  };

  // Global pointer drag handling for smooth panning and node repositioning
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds) return;
      if (ds.type === 'pan') {
        setPan({
          x: ds.origPanX + (e.clientX - ds.startX),
          y: ds.origPanY + (e.clientY - ds.startY),
        });
      } else if (ds.type === 'node') {
        const dx = (e.clientX - ds.startX) / zoom;
        const dy = (e.clientY - ds.startY) / zoom;
        setNodePositions((prev) => ({
          ...prev,
          [ds.id]: {
            x: Math.round(ds.origNodeX + dx),
            y: Math.round(ds.origNodeY + dy),
          },
        }));
      }
    };
    const onPointerUp = () => {
      dragStateRef.current = null;
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [zoom]);

  const getPos = (id: string): NodePosition =>
    nodePositions[id] || basePositions[id] || { x: 60, y: 120 };

  const visibleIdSet = useMemo(() => new Set(findings.map((f) => f.id)), [findings]);

  // Build real edges from findings data (parent-child hierarchy + dependency edges)
  const edges = useMemo(() => {
    const list: Array<{
      id: string;
      from: string;
      to: string;
      kind: 'parent' | 'dependency';
      highlighted: boolean;
    }> = [];
    const seen = new Set<string>();

    findings.forEach((f) => {
      const parentSource =
        f.parent_id && visibleIdSet.has(f.parent_id) ? f.parent_id : '__root__';
      const parentEdgeId = `p-${parentSource}-${f.id}`;
      if (!seen.has(parentEdgeId)) {
        seen.add(parentEdgeId);
        list.push({
          id: parentEdgeId,
          from: parentSource,
          to: f.id,
          kind: 'parent',
          highlighted: f.id === selectedFindingId || parentSource === selectedFindingId,
        });
      }

      (f.depends_on ?? []).forEach((depId) => {
        if (!visibleIdSet.has(depId)) return;
        const depEdgeId = `d-${depId}-${f.id}`;
        if (!seen.has(depEdgeId)) {
          seen.add(depEdgeId);
          list.push({
            id: depEdgeId,
            from: depId,
            to: f.id,
            kind: 'dependency',
            highlighted: f.id === selectedFindingId || depId === selectedFindingId,
          });
        }
      });
    });

    return list;
  }, [findings, visibleIdSet, selectedFindingId]);

  const statusStyle = (status: FindingItem['status']) => {
    if (status === 'confirmed') {
      return {
        bar: 'bg-emerald-500',
        badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        label: 'Confirmed',
      };
    }
    if (status === 'unclear') {
      return {
        bar: 'bg-amber-500',
        badge: 'bg-amber-50 text-amber-800 border-amber-200',
        label: 'Unclear',
      };
    }
    return {
      bar: 'bg-rose-500',
      badge: 'bg-rose-50 text-rose-700 border-rose-200',
      label: 'Missing',
    };
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
      {/* Graph Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] bg-[#F8F8FB] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#475569]">
          <span className="inline-flex items-center gap-1 font-medium text-[#181826]">
            <Move className="h-3.5 w-3.5 text-[#6D4AFF]" aria-hidden="true" />
            Drag nodes or pan canvas
          </span>
          <span className="hidden items-center gap-1.5 sm:inline-flex">
            <span className="h-0.5 w-4 bg-[#94A3B8]" /> Hierarchy
          </span>
          <span className="hidden items-center gap-1.5 sm:inline-flex">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-[#6D4AFF]" /> Dependency
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={toggleAllExpand}
            className="rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#475569] hover:border-[#6D4AFF] hover:text-[#6D4AFF]"
          >
            {expandAll ? 'Collapse Details' : 'Expand All Details'}
          </button>

          <div className="flex items-center overflow-hidden rounded-md border border-[#E5E7EB] bg-white">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out graph"
              title="Zoom out"
              className="p-1.5 text-[#475569] hover:bg-[#F8F8FB] hover:text-[#6D4AFF]"
            >
              <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="border-x border-[#E5E7EB] px-2 font-mono text-[11px] font-semibold text-[#181826]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.75, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in graph"
              title="Zoom in"
              className="p-1.5 text-[#475569] hover:bg-[#F8F8FB] hover:text-[#6D4AFF]"
            >
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#181826] hover:border-[#6D4AFF] hover:text-[#6D4AFF]"
          >
            <Maximize2 className="h-3 w-3" aria-hidden="true" />
            Reset View
          </button>
        </div>
      </div>

      {/* Interactive Pan/Zoom Canvas */}
      <div
        role="region"
        aria-label="Interactive requirement relationship graph"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvasBg === 'true') {
            dragStateRef.current = {
              type: 'pan',
              startX: e.clientX,
              startY: e.clientY,
              origPanX: pan.x,
              origPanY: pan.y,
            };
          }
        }}
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            setZoom((z) =>
              Math.max(0.5, Math.min(1.75, Number((z + (e.deltaY < 0 ? 0.08 : -0.08)).toFixed(2)))),
            );
          }
        }}
        className="graph-dot-grid relative min-h-[540px] flex-1 cursor-grab overflow-hidden select-none active:cursor-grabbing"
      >
        <div
          data-canvas-bg="true"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
          }}
          className="relative h-[1200px] w-[1400px]"
        >
          {/* Directional Edge Layer */}
          <svg
            data-canvas-bg="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
            width="1400"
            height="1200"
          >
            <defs>
              <marker
                id="arrow-parent"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="3"
                orient="auto"
              >
                <path d="M0,0 L0,6 L7,3 z" fill="#CBD5E1" />
              </marker>
              <marker
                id="arrow-parent-active"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="3"
                orient="auto"
              >
                <path d="M0,0 L0,6 L7,3 z" fill="#6D4AFF" />
              </marker>
              <marker
                id="arrow-dep"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="3"
                orient="auto"
              >
                <path d="M0,0 L0,6 L7,3 z" fill="#8B5CF6" />
              </marker>
            </defs>

            {edges.map((edge) => {
              const p1 = getPos(edge.from);
              const p2 = getPos(edge.to);
              const w1 = edge.from === '__root__' ? ROOT_WIDTH : NODE_WIDTH;
              const x1 = p1.x + w1 / 2;
              const y1 = p1.y + (edge.from === '__root__' ? 82 : 76);
              const x2 = p2.x + NODE_WIDTH / 2;
              const y2 = p2.y;
              const midY = (y1 + y2) / 2;
              const path = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;

              if (edge.kind === 'dependency') {
                return (
                  <path
                    key={edge.id}
                    d={path}
                    fill="none"
                    stroke={edge.highlighted ? '#6D4AFF' : '#A78BFA'}
                    strokeWidth={edge.highlighted ? 2.2 : 1.5}
                    strokeDasharray="5 4"
                    markerEnd="url(#arrow-dep)"
                  />
                );
              }

              return (
                <path
                  key={edge.id}
                  d={path}
                  fill="none"
                  stroke={edge.highlighted ? '#6D4AFF' : '#CBD5E1'}
                  strokeWidth={edge.highlighted ? 2 : 1.3}
                  markerEnd={
                    edge.highlighted ? 'url(#arrow-parent-active)' : 'url(#arrow-parent)'
                  }
                />
              );
            })}
          </svg>

          {/* Root Request Anchor Node */}
          <div
            style={{ left: getPos('__root__').x, top: getPos('__root__').y, width: ROOT_WIDTH }}
            onPointerDown={(e) => {
              e.stopPropagation();
              const curr = getPos('__root__');
              dragStateRef.current = {
                type: 'node',
                id: '__root__',
                startX: e.clientX,
                startY: e.clientY,
                origNodeX: curr.x,
                origNodeY: curr.y,
              };
            }}
            className="absolute cursor-move rounded-xl border-2 border-[#6D4AFF] bg-white p-3 shadow-card"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded bg-[#F3F0FF] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6D4AFF]">
                Client Request Root
              </span>
              <span className="font-mono text-[10px] text-[#475569]">
                {findings.length} nodes
              </span>
            </div>
            <p className="mt-1.5 truncate font-display text-xs font-bold text-[#181826]">
              {projectTitle}
            </p>
            <p className="mt-0.5 line-clamp-2 text-[11px] text-[#475569]">
              &ldquo;{requestText}&rdquo;
            </p>
          </div>

          {/* Individual Requirement Nodes */}
          {findings.map((f) => {
            const pos = getPos(f.id);
            const selected = f.id === selectedFindingId;
            const st = statusStyle(f.status);
            const isExpanded = Boolean(expandedNodes[f.id]);
            const isInferred =
              f.source_type === 'checklist_inference' ||
              f.source_type === 'ai_inference' ||
              f.origin === 'checklist_gap';

            return (
              <div
                key={f.id}
                role="button"
                tabIndex={0}
                aria-label={`Requirement node ${f.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectFinding(f.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectFinding(f.id);
                  }
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectFinding(f.id);
                  const curr = getPos(f.id);
                  dragStateRef.current = {
                    type: 'node',
                    id: f.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origNodeX: curr.x,
                    origNodeY: curr.y,
                  };
                }}
                style={{ left: pos.x, top: pos.y, width: NODE_WIDTH }}
                className={`absolute overflow-hidden rounded-xl border bg-white text-left transition-shadow ${
                  selected
                    ? 'z-20 border-[#6D4AFF] ring-2 ring-[#6D4AFF]/25 shadow-popover'
                    : 'z-10 border-[#E5E7EB] shadow-card hover:border-[#6D4AFF]/50'
                }`}
              >
                <div className={`h-1 w-full ${st.bar}`} />
                <div className="p-2.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-mono text-[10px] font-semibold text-[#475569]">
                      {f.id}
                    </span>
                    <div className="flex items-center gap-1">
                      {isInferred && (
                        <span
                          title="Derived from AI/checklist inference"
                          className="inline-flex items-center gap-0.5 rounded bg-violet-50 px-1.5 py-0.5 text-[9px] font-semibold text-violet-700"
                        >
                          <Cpu className="h-2.5 w-2.5" aria-hidden="true" />
                          Inferred
                        </span>
                      )}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${st.badge}`}
                      >
                        {st.label}
                      </span>
                    </div>
                  </div>

                  <p className="mt-1.5 line-clamp-2 text-xs font-bold leading-snug text-[#181826]">
                    {f.title}
                  </p>

                  <div className="mt-2 flex items-center justify-between gap-1 text-[10px] text-[#475569]">
                    <span className="capitalize">
                      {f.category} · {f.priority}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandedNodes((prev) => ({ ...prev, [f.id]: !prev[f.id] }));
                      }}
                      aria-label={isExpanded ? `Collapse details for ${f.title}` : `Expand node details for ${f.title}`}
                      className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-semibold text-[#6D4AFF] hover:bg-[#F3F0FF]"
                    >
                      {isExpanded ? (
                        <>
                          Less <ChevronUp className="h-3 w-3" />
                        </>
                      ) : (
                        <>
                          Details <ChevronDown className="h-3 w-3" />
                        </>
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="mt-2 space-y-1 border-t border-[#E5E7EB] pt-2 text-[11px] text-[#475569]">
                      <p className="line-clamp-2 font-mono text-[10px] text-[#181826]">
                        {f.evidence ? `"${f.source_phrase}"` : f.source_phrase}
                      </p>
                      <p className="line-clamp-3 text-[10px] leading-relaxed text-[#475569]">
                        {f.explanation}
                      </p>
                      {(f.depends_on?.length ?? 0) > 0 && (
                        <p className="text-[10px] font-semibold text-[#6D4AFF]">
                          Depends on: {f.depends_on?.join(', ')}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
