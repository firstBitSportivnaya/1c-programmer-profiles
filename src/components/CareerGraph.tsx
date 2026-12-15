"use client";

import { useMemo } from "react";
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { useThemeMode } from "@/components/useThemeMode";

type Job = {
  id: string;
  name: string;
  rankOrder: number;
  lane: "executor" | "manager" | "other";
};

type Transition = { fromJobId: string; toJobId: string; kind: "linear" | "level_change" };

type ClusterTone = "junior" | "middle" | "senior" | "architect" | "lead" | "pm" | "head";

const JOB_W = 210;
const ROW_H = 66;
const LANE_X: Record<Job["lane"], number> = {
  executor: 72,
  manager: 676,
  other: 1296,
};

const LAYOUT: Record<string, { x: number; y: number }> = {
  intern: { x: 72, y: 108 },
  junior: { x: 72, y: 178 },
  programmer: { x: 72, y: 318 },
  senior: { x: 72, y: 388 },
  lead: { x: 72, y: 568 },
  architect: { x: 72, y: 746 },
  "team-lead": { x: 676, y: 478 },
  "tech-pm": { x: 676, y: 548 },
  pm: { x: 676, y: 718 },
  "dept-head": { x: 976, y: 478 },
  "office-head": { x: 976, y: 548 },
  "se-intern": { x: 330, y: 108 },
  "se-junior": { x: 330, y: 178 },
  "se-engineer": { x: 330, y: 318 },
  "se-senior": { x: 330, y: 388 },
  "se-lead": { x: 330, y: 568 },
};

const EDGE_HANDLES: Record<string, { source: string; target: string }> = {
  "intern-junior": { source: "b", target: "t" },
  "junior-programmer": { source: "b", target: "t" },
  "programmer-senior": { source: "b", target: "t" },
  "senior-lead": { source: "b", target: "t" },
  "lead-architect": { source: "b", target: "t" },
  "lead-team-lead": { source: "st", target: "l" },
  "lead-tech-pm": { source: "st", target: "l" },
  "architect-team-lead": { source: "r", target: "l" },
  "intern-se-intern": { source: "r", target: "l" },
  "junior-se-junior": { source: "r", target: "l" },
  "programmer-se-engineer": { source: "r", target: "l" },
  "senior-se-senior": { source: "r", target: "l" },
  "lead-se-lead": { source: "r", target: "l" },
  "se-intern-se-junior": { source: "b", target: "t" },
  "se-junior-se-engineer": { source: "b", target: "t" },
  "se-engineer-se-senior": { source: "b", target: "t" },
  "se-senior-se-lead": { source: "b", target: "t" },
  "se-lead-architect": { source: "b", target: "tr" },
  "se-lead-team-lead": { source: "r", target: "l" },
  "team-lead-pm": { source: "b", target: "t" },
  "tech-pm-pm": { source: "b", target: "t" },
  "team-lead-dept-head": { source: "r", target: "l" },
  "pm-dept-head": { source: "r", target: "tb" },
  "dept-head-office-head": { source: "b", target: "t" },
};

const EDGE_LABELS: Record<string, string> = {
  "lead-architect": "технологическое развитие",
};

function JobNode({ id, data }: NodeProps) {
  const filled = Boolean((data as { filled?: boolean }).filled);
  const label = String((data as { label?: string }).label ?? "");
  return (
    <a
      href={filled ? `/jobs/${id}/profile` : `/jobs/${id}`}
      className={filled ? "job-card job-card--filled nopan" : "job-card nopan"}
      onClick={(event) => event.stopPropagation()}
    >
      <Handle id="t" type="target" position={Position.Top} />
      <Handle id="st" type="source" position={Position.Top} />
      <Handle id="b" type="source" position={Position.Bottom} />
      <Handle id="tb" type="target" position={Position.Bottom} />
      <Handle id="l" type="target" position={Position.Left} />
      <Handle id="sl" type="source" position={Position.Left} />
      <Handle id="r" type="source" position={Position.Right} />
      <Handle id="tr" type="target" position={Position.Right} />
      {label}
    </a>
  );
}

function ClusterNode({ data }: NodeProps) {
  const label = String((data as { label?: string }).label ?? "");
  const tone = String((data as { tone?: ClusterTone }).tone ?? "middle");
  return (
    <div className={`cluster-frame cluster-${tone}`}>
      <span className="cluster-label">{label}</span>
    </div>
  );
}

function LaneNode({ data }: NodeProps) {
  return <div className="lane-frame">{String((data as { label?: string }).label ?? "")}</div>;
}

const nodeTypes = { job: JobNode, cluster: ClusterNode, lane: LaneNode };

function extraJobPositions(jobs: Job[]): Record<string, { x: number; y: number }> {
  const extras = jobs.filter((job) => !LAYOUT[job.id]);
  const byLane: Record<Job["lane"], Job[]> = { executor: [], manager: [], other: [] };
  for (const job of extras) byLane[job.lane].push(job);
  const pos: Record<string, { x: number; y: number }> = {};
  for (const lane of ["executor", "manager", "other"] as const) {
    const list = byLane[lane].slice().sort((a, b) => a.rankOrder - b.rankOrder || a.id.localeCompare(b.id));
    const knownYs = jobs.filter((job) => job.lane === lane && LAYOUT[job.id]).map((job) => LAYOUT[job.id].y);
    let y = (knownYs.length ? Math.max(...knownYs) : 108) + ROW_H;
    if (lane === "other") y = 108;
    for (const job of list) {
      pos[job.id] = { x: LANE_X[lane], y };
      y += ROW_H;
    }
  }
  return pos;
}

function inferHandles(from: { x: number; y: number }, to: { x: number; y: number }) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? { source: "r", target: "l" } : { source: "sl", target: "tr" };
  }
  return dy >= 0 ? { source: "b", target: "t" } : { source: "st", target: "tb" };
}

function useArchifyTheme(): "dark" | "light" {
  return useThemeMode();
}

export function CareerGraph({
  jobs,
  transitions,
  profileJobIds,
}: {
  jobs: Job[];
  transitions: Transition[];
  profileJobIds: string[];
}) {
  const theme = useArchifyTheme();
  const positions = useMemo(() => ({ ...LAYOUT, ...extraJobPositions(jobs) }), [jobs]);

  const nodes: Node[] = useMemo(() => {
    const maxY = Math.max(746, ...jobs.map((job) => positions[job.id]?.y ?? 0));
    const laneH = Math.max(920, maxY + 120);
    const extraOther = jobs.some((job) => job.lane === "other" && !LAYOUT[job.id]);
    const lanes: Node[] = [
      {
        id: "lane-executor",
        type: "lane",
        position: { x: 16, y: 8 },
        data: { label: "Исполнитель" },
        style: { width: 590, height: laneH, pointerEvents: "none" },
        selectable: false,
        draggable: false,
        zIndex: 0,
      },
      {
        id: "lane-manager",
        type: "lane",
        position: { x: 624, y: 8 },
        data: { label: "Руководитель" },
        style: { width: 620, height: laneH, pointerEvents: "none" },
        selectable: false,
        draggable: false,
        zIndex: 0,
      },
    ];
    if (extraOther) {
      lanes.push({
        id: "lane-other",
        type: "lane",
        position: { x: 1264, y: 8 },
        data: { label: "Другое" },
        style: { width: 300, height: laneH, pointerEvents: "none" },
        selectable: false,
        draggable: false,
        zIndex: 0,
      });
    }
    const clusters: Node[] = [
      { id: "c-junior", type: "cluster", position: { x: 40, y: 56 }, data: { label: "Junior", tone: "junior" }, style: { width: 532, height: 196, pointerEvents: "none" }, selectable: false, draggable: false, zIndex: 1 },
      { id: "c-middle", type: "cluster", position: { x: 40, y: 268 }, data: { label: "Middle", tone: "middle" }, style: { width: 532, height: 196, pointerEvents: "none" }, selectable: false, draggable: false, zIndex: 1 },
      { id: "c-senior", type: "cluster", position: { x: 40, y: 516 }, data: { label: "Senior", tone: "senior" }, style: { width: 532, height: 150, pointerEvents: "none" }, selectable: false, draggable: false, zIndex: 1 },
      { id: "c-architect", type: "cluster", position: { x: 40, y: 690 }, data: { label: "Architect", tone: "architect" }, style: { width: 274, height: 140, pointerEvents: "none" }, selectable: false, draggable: false, zIndex: 1 },
      { id: "c-team-lead", type: "cluster", position: { x: 648, y: 424 }, data: { label: "Team lead", tone: "lead" }, style: { width: 268, height: 200, pointerEvents: "none" }, selectable: false, draggable: false, zIndex: 1 },
      { id: "c-pm", type: "cluster", position: { x: 648, y: 660 }, data: { label: "Project manager", tone: "pm" }, style: { width: 268, height: 140, pointerEvents: "none" }, selectable: false, draggable: false, zIndex: 1 },
      { id: "c-head", type: "cluster", position: { x: 948, y: 424 }, data: { label: "Head", tone: "head" }, style: { width: 268, height: 200, pointerEvents: "none" }, selectable: false, draggable: false, zIndex: 1 },
    ];
    const jobNodes: Node[] = jobs.map((job) => ({
      id: job.id,
      type: "job",
      position: positions[job.id] ?? { x: LANE_X[job.lane], y: 108 },
      data: { label: job.name, filled: profileJobIds.includes(job.id) },
      style: { width: JOB_W },
      draggable: false,
      zIndex: 3,
    }));
    return [...lanes, ...clusters, ...jobNodes];
  }, [jobs, positions, profileJobIds]);

  const edges: Edge[] = useMemo(
    () =>
      transitions.map((tr) => {
        const key = `${tr.fromJobId}-${tr.toJobId}`;
        const fromPos = positions[tr.fromJobId];
        const toPos = positions[tr.toJobId];
        const handles = EDGE_HANDLES[key] ?? (fromPos && toPos ? inferHandles(fromPos, toPos) : undefined);
        const change = tr.kind === "level_change";
        const color = change ? "var(--security-stroke)" : "var(--arrow)";
        return {
          id: key,
          source: tr.fromJobId,
          target: tr.toJobId,
          sourceHandle: handles?.source,
          targetHandle: handles?.target,
          type: "smoothstep",
          label: EDGE_LABELS[key],
          labelStyle: { fill: "var(--text-muted)", fontFamily: "inherit" },
          labelBgStyle: { fill: "var(--mask)", fillOpacity: 0.9 },
          labelBgPadding: [4, 6] as [number, number],
          labelBgBorderRadius: 4,
          animated: false,
          style: {
            stroke: color,
            strokeWidth: change ? 2 : 1.5,
            strokeDasharray: change ? "7 5" : undefined,
          },
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
        };
      }),
    [positions, transitions],
  );

  return (
    <div className="graph-shell panel">
      <ReactFlowProvider>
        <ReactFlow
          colorMode={theme}
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.1, minZoom: 0.35, maxZoom: 1.15 }}
          minZoom={0.35}
          maxZoom={1.4}
          panOnDrag
          zoomOnScroll
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable
          noPanClassName="nopan"
          proOptions={{ hideAttribution: true }}
          onInit={(instance) => {
            instance.fitView({ padding: 0.1, minZoom: 0.35, maxZoom: 1.15 });
          }}
        >
          <Background color="var(--grid)" gap={24} />
          <Controls />
        </ReactFlow>
      </ReactFlowProvider>
    </div>
  );
}
