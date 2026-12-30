import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowUpRight, CircleAlert, LoaderCircle, Sparkles, X, Zap } from "lucide-react";
import type { DealStatus, Workspace } from "@talentforge/types";
import { statusLabels } from "@talentforge/domain";
import { Link, useLocation, useOutletContext } from "react-router-dom";
import type { ReactNode } from "react";
import type { Session } from "../auth/session";
import { errorMessage } from "../services/api";

export function useWorkspace() {
  return useOutletContext<{ workspace: Workspace; session: Session }>();
}

export function StatusPill({ status }: { status: DealStatus }) {
  const tone = { analyzed: "", negotiating: "caution", won: "positive", passed: "neutral" }[status];
  return <span className={`pill ${tone}`}><i className="status-dot" />{statusLabels[status]}</span>;
}

export function Notice({ children, error }: { children?: ReactNode; error?: unknown }) {
  return <div className={`notice ${error ? "notice-error" : ""}`} role={error ? "alert" : "status"}>
    {error ? <CircleAlert size={17} /> : <Sparkles size={17} />}
    <div>{error ? errorMessage(error) : children}</div>
  </div>;
}

export function Busy({ label = "Loading workspace…" }: { label?: string }) {
  return <div className="busy" role="status"><LoaderCircle className="spin" size={23} /> {label}</div>;
}

export function PageTitle({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <div className="page-title"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{children}</div>;
}

export function AnalyzeLink({ className = "button", children = "Analyze new deal" }: { className?: string; children?: ReactNode }) {
  const location = useLocation();
  const search = new URLSearchParams(location.search);
  search.set("analyze", "1");
  return <Link className={className} to={{ pathname: location.pathname, search: search.toString() }}>
    <Zap size={17} />{children}
  </Link>;
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link className="back-link" to={to}><ArrowLeft size={16} />{children}</Link>;
}

export function EmptyState({ icon, title, description, children }: {
  icon: ReactNode; title: string; description: string; children?: ReactNode;
}) {
  return <div className="empty-state"><span className="empty-icon">{icon}</span><h3>{title}</h3><p>{description}</p>{children}</div>;
}

export function Modal({ open, onOpenChange, title, description, children, className = "" }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string; children: ReactNode; className?: string;
}) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className={`dialog ${className}`}>
        <Dialog.Close asChild><button type="button" className="icon-button dialog-close" aria-label="Close"><X size={20} /></button></Dialog.Close>
        <Dialog.Title className="dialog-title">{title}</Dialog.Title>
        <Dialog.Description className="dialog-description">{description}</Dialog.Description>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

export function ExternalAction({ to, children }: { to: string; children: ReactNode }) {
  return <Link className="button secondary" to={to}>{children}<ArrowUpRight size={16} /></Link>;
}

export function shortDate(value: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(value));
}
