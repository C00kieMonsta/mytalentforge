import { Sparkle } from "lucide-react";

export function Brand({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <a className={`brand ${className}`} href={href} aria-label="TalentForge home">
      <span className="brand-mark" aria-hidden="true"><Sparkle size={21} fill="currentColor" /></span>
      <span>TalentForge<span className="brand-period">.</span></span>
    </a>
  );
}

export function FairnessMeter({ ratio, label }: { ratio: number | null; label: string }) {
  const marker = ratio === null ? null : Math.max(2, Math.min(98, (ratio / 1.35) * 100));
  return (
    <div className="fairness" aria-label={ratio === null ? label : `${label}. ${Math.round(ratio * 100)}% of estimate.`}>
      <div className="fairness-track" aria-hidden="true">
        <span className="fairness-low" />
        <span className="fairness-near" />
        <span className="fairness-high" />
        {marker !== null && <span className="fairness-marker" style={{ left: `${marker}%` }} />}
      </div>
      <div className="fairness-labels" aria-hidden="true"><span>Below estimate</span><span>Above estimate</span></div>
    </div>
  );
}
