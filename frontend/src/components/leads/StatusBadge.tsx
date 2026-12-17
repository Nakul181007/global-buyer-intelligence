import { Badge } from "@/components/ui/badge";

export function OutreachStatusBadge({ status }: { status: string }) {
  const variant = (() => {
    switch (status) {
      case "Converted":
      case "Interested":
        return "emerald";
      case "Qualified":
      case "Replied":
        return "blue";
      case "Contacted":
        return "indigo";
      case "Researched":
        return "amber";
      case "Not Interested":
        return "rose";
      default:
        return "default";
    }
  })();

  return <Badge variant={variant}>{status}</Badge>;
}

export function ValidationStatusBadge({ status }: { status: string }) {
  const variant = (() => {
    switch (status) {
      case "Valid":
        return "emerald";
      case "Invalid":
        return "rose";
      case "Risky":
        return "amber";
      default:
        return "muted";
    }
  })();

  return <Badge variant={variant}>{status}</Badge>;
}

export function ScoreBadge({ score }: { score: number }) {
  const variant = score >= 80 ? "emerald" : score >= 50 ? "blue" : "muted";
  return <Badge variant={variant} className="tabular-nums font-mono">{score}/100</Badge>;
}

