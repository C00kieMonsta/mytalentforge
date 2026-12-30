import { useId, useState, type ReactNode } from "react";
import { ArrowRight, Check, Circle, Eye, EyeOff, FileText, LoaderCircle, Scan, Sparkles } from "lucide-react";
import { Brand } from "@talentforge/ui";
import { homeUrl } from "../config";
import "./auth.css";

export function AuthLayout({ title, description, children }: {
  title: string; description?: ReactNode; children: ReactNode;
}) {
  return <div className="auth-page">
    <header className="auth-header">
      <Brand href={homeUrl} />
      <a className="auth-home" href={homeUrl}>Back to website <ArrowRight size={15} /></a>
    </header>
    <main className="auth-main">
      <section className="auth-content" aria-labelledby="auth-title">
        <h1 id="auth-title">{title}</h1>
        {description && <p className="auth-description">{description}</p>}
        {children}
      </section>
      <aside className="auth-aside">
        <div className="auth-aside-copy">
          <h2>Review a brand offer before you reply.</h2>
          <p>Review the offer, check your rate, and draft a counteroffer with TalentForge.</p>
        </div>
        <div className="auth-illustration" aria-hidden="true">
          <div className="auth-paper">
            <div className="auth-paper-title"><span><FileText size={17} /></span>Brand offer</div>
            <div className="auth-paper-scope">1 Reel + 3 Stories <span>Deliverables</span></div>
            <div className="auth-paper-lines"><i /><i /></div>
          </div>
          <div className="auth-review">
            <span className="auth-review-icon"><Scan size={19} /></span>
            <div><strong>Paid usage</strong><small>Check how long the brand can run your content.</small></div>
            <Sparkles className="auth-review-sparkle" size={17} />
          </div>
        </div>
      </aside>
    </main>
  </div>;
}

export function PasswordField({ create = false, label = "Password" }: { create?: boolean; label?: string }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const requirements = [
    { text: "At least 10 characters", met: value.length >= 10 },
    { text: "Upper and lowercase", met: /[a-z]/.test(value) && /[A-Z]/.test(value) },
    { text: "One number", met: /[0-9]/.test(value) },
  ];

  return <div className="auth-password-field">
    <label htmlFor={id}>{label}</label>
    <div className="auth-password-input">
      <input id={id} name="password" type={visible ? "text" : "password"}
        autoComplete={create ? "new-password" : "current-password"}
        minLength={create ? 10 : undefined} required
        aria-describedby={create ? `${id}-requirements` : undefined}
        value={value} onChange={(event) => setValue(event.target.value)} />
      <button type="button" className="icon-button" aria-label={visible ? "Hide password" : "Show password"}
        onClick={() => setVisible((show) => !show)}>{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button>
    </div>
    {create && <ul id={`${id}-requirements`} className="auth-requirements">
      {requirements.map(({ text, met }) => <li key={text} data-met={met}>
        {met ? <Check size={14} aria-hidden="true" /> : <Circle size={11} aria-hidden="true" />}
        {text}<span className="sr-only">{met ? " met" : " required"}</span>
      </li>)}
    </ul>}
  </div>;
}

export function CodeField() {
  return <label>Verification code
    <input className="auth-code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code"
      placeholder="000000" pattern="[0-9]{6}" maxLength={6} autoFocus required />
  </label>;
}

export function AuthSubmit({ label, pending, disabled = false }: {
  label: string; pending?: string; disabled?: boolean;
}) {
  return <button type="submit" className="button large auth-submit" disabled={disabled || Boolean(pending)}>
    {pending ?? label}
    {pending ? <LoaderCircle className="spin" size={17} aria-hidden="true" /> : <ArrowRight size={17} aria-hidden="true" />}
  </button>;
}
