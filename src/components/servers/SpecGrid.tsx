import { Cpu, MemoryStick, HardDrive, Settings2, Layers, ShieldCheck, Database, Gauge, Network, LayoutDashboard, MonitorCog, Wrench, Zap, Info } from "lucide-react";
import type { ComponentType } from "react";

const ICONS: Record<string, ComponentType<{ size?: number }>> = {
  vcpu: Cpu, cpu: Cpu, "cpu family": Cpu,
  ram: MemoryStick, memory: MemoryStick,
  storage: HardDrive,
  management: Settings2,
  gpu: Zap, "gpu included": Zap, "vram per gpu": Zap,
  virtualisation: Layers, virtualization: Layers,
  "root access": ShieldCheck,
  backups: Database,
  "transfer allowance": Gauge, bandwidth: Gauge,
  "network port": Network,
  "control panel": LayoutDashboard,
  "operating system": MonitorCog,
  "server maintenance": Wrench,
};
const iconFor = (label: string) => ICONS[label.trim().toLowerCase()] ?? Info;

/** Combines the hardware specs (fixed columns) with the admin's free-form facts into one visual grid.
 * `caption` is an optional second line of real, already-verified admin fact text (e.g. "AMD EPYC"
 * for vCPU, "1 Gbps advertised" for bandwidth) -- never invented copy. */
export default function SpecGrid({ items }: { items: { label: string; value: string; caption?: string }[] }) {
  return <div className="sq-spec-grid">{items.map(({ label, value, caption }) => {
    const Icon = iconFor(label);
    return <div className="sq-spec-card" key={label}><Icon size={18}/><div><dd>{value}</dd>{caption && <dt>{caption}</dt>}</div></div>;
  })}</div>;
}
