import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowDown, ArrowRight, Check, ChevronDown, ClipboardPaste, FilePenLine,
  LockKeyhole, ScanLine, Sparkles, TrendingUp,
} from "lucide-react";
import { fairness, money, planPriceUsd, sampleDeal } from "@talentforge/domain";
import { Brand, FairnessMeter } from "@talentforge/ui";
import "@talentforge/ui/styles";
import "./landing.css";

const app = (import.meta.env.VITE_WEB_URL || (import.meta.env.DEV ? "http://localhost:3000/app" : "/app"))
  .replace(/\/$/, "");
const signUp = `${app}/sign-up`;
const demo = `${app}/demo`;
const steps = [
  { icon: ClipboardPaste, title: "Paste the offer", description: "Drop in a brand email or DM. TalentForge pulls out the budget and deliverables." },
  { icon: ScanLine, title: "Review the deal", description: "Compare the offer with a rate based on your profile and review terms like paid usage and exclusivity." },
  { icon: FilePenLine, title: "Make your counteroffer", description: "Choose a Standard or Upsell draft, edit it in your voice, and send it from your inbox." },
];

function OfferPreview() {
  const result = fairness(sampleDeal);
  const offer = sampleDeal.offer?.amountCents ?? 0;
  return (
    <div className="hero-visual">
      <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" />
      <Sparkles className="visual-spark" size={31} aria-hidden="true" />
      <div className="offer-preview">
        <div className="preview-top">
          <div className="preview-title"><span className="preview-icon"><ScanLine size={18} /></span> Offer analysis</div>
          <span className="example-label">Sample deal</span>
        </div>
        <div className="preview-brand">
          <span className="preview-monogram">S</span>
          <div><strong>{sampleDeal.brandName}</strong><p>1 Reel + 3 Story frames</p></div>
        </div>
        <div className="preview-values">
          <div><span>Brand offer</span><strong>{money(offer)}</strong></div>
          <div><span>Your estimated rate</span><strong>{money(sampleDeal.estimateCents)}</strong></div>
        </div>
        <FairnessMeter ratio={result.ratio} label={result.label} />
        <div className="preview-terms"><LockKeyhole size={15} /> 90 days of paid usage requested</div>
      </div>
      <div className="preview-lift">
        <span><TrendingUp size={21} /></span>
        <div><strong>+{money(sampleDeal.estimateCents - offer)}</strong><small>Potential lift</small></div>
      </div>
    </div>
  );
}

function Landing() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="site-width header-inner">
          <Brand />
          <nav aria-label="Main navigation"><a href="#how">How it works</a><a href="#pricing">Pricing</a></nav>
          <div className="header-actions"><a className="login-link" href={`${app}/sign-in`}>Sign in</a><a className="button" href={signUp}>Start free <ArrowRight size={15} /></a></div>
        </div>
      </header>
      <main id="main">
        <section className="hero site-width" aria-labelledby="headline">
          <div className="hero-copy">
            <p className="hero-context"><span /> Sponsorships for independent creators</p>
            <h1 id="headline">Know what to<br className="hero-break" /> ask for.</h1>
            <p className="hero-description">Paste a brand offer. Get a rate estimate, spot important terms, and draft a reply you can send yourself.</p>
            <div className="hero-actions"><a className="button large" href={signUp}>Analyze my first deal <ArrowRight size={18} /></a><a className="button secondary large" href={demo}>Explore the demo</a></div>
            <span className="hero-note"><Check size={16} /> One free analysis. No card needed.</span>
          </div>
          <OfferPreview />
        </section>

        <section className="how" id="how">
          <div className="site-width">
            <div className="section-lead"><h2>From brand email to counteroffer</h2><a href={demo} className="text-link">Walk through a deal <ArrowRight size={16} /></a></div>
            <div className="steps">
              {steps.map(({ icon: Icon, title, description }, index) => (
                <article className="step" key={title}>
                  <span className="step-icon"><Icon size={22} /></span>
                  <span className="step-count" aria-hidden="true">{`0${index + 1}`}</span>
                  <h3>{title}</h3><p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="site-width pricing" id="pricing">
          <div>
            <h2>Try it on your next offer.</h2>
            <p>Your first analysis is free. Upgrade to Lite for more analyses, counteroffer drafts, and your Brand Vault in one workspace.</p>
            <a className="text-link" href="#questions">Common questions <ArrowDown size={16} /></a>
          </div>
          <article className="price-card">
            <h3>TalentForge Lite</h3>
            <p className="price"><strong>{money(planPriceUsd * 100)}</strong><span> USD / month</span></p>
            <ul>
              <li><Check size={16} /> Analyze more brand offers</li>
              <li><Check size={16} /> Standard and Upsell reply drafts</li>
              <li><Check size={16} /> Deal history and Brand Vault notes</li>
            </ul>
            <a className="button large" href={signUp}>Start with a free analysis <ArrowRight size={17} /></a>
          </article>
        </section>

        <section className="site-width questions" id="questions">
          <h2>Common questions</h2>
          <div>
            <details><summary>How is my rate estimated?<ChevronDown size={18} /></summary><p>TalentForge uses your audience size, engagement, rate floor, and the proposed deliverables and usage terms. Your estimate is a starting point for the conversation.</p></details>
            <details><summary>Does TalentForge send replies?<ChevronDown size={18} /></summary><p>You can copy and edit the draft, then send it yourself from your email or messaging app.</p></details>
            <details><summary>What can I do for free?<ChevronDown size={18} /></summary><p>Analyze one brand offer and keep the result in your workspace. Lite unlocks more analyses and both reply drafts.</p></details>
          </div>
        </section>
      </main>
      <footer className="site-width site-footer"><Brand /><p>Built for independent creators.</p><a className="text-link" href={`${app}/sign-in`}>Sign in <ArrowRight size={15} /></a></footer>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><Landing /></StrictMode>);
