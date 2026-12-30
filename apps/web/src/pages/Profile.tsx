import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BadgeDollarSign } from "lucide-react";
import { baselineRate, money } from "@talentforge/domain";
import type { ProfileInput, Workspace } from "@talentforge/types";
import { platforms } from "@talentforge/types/constants";
import { api, workspaceKey } from "../services/api";
import { Notice, PageTitle, useWorkspace } from "../components/common";

export function ProfilePage() {
  const { workspace, session } = useWorkspace();
  const [profile, setProfile] = useState(workspace.profile);
  const [followers, setFollowers] = useState(String(workspace.profile.followers));
  const [engagement, setEngagement] = useState(String(workspace.profile.engagement));
  const [floor, setFloor] = useState(String(workspace.profile.floorCents / 100));
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  const cache = useQueryClient();
  const input = {
    ...profile,
    followers: Number(followers),
    engagement: Number(engagement),
    floorCents: Math.round(Number(floor) * 100),
  };
  const rate = baselineRate(input);
  const rateLabel = input.strategy < 34 ? "Growth mode" : input.strategy > 66 ? "Premium partner" : "Balanced";

  function change(update: Partial<ProfileInput>) {
    setProfile({ ...profile, ...update });
    setSaved(false);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    setSaved(false);
    setPending(true);
    try {
      const updated = await api(session).profile(input);
      cache.setQueryData<Workspace>(workspaceKey(session.uid), (current) => current && ({ ...current, profile: updated }));
      setProfile(updated);
      setSaved(true);
    } catch (failure) {
      setError(failure);
    } finally {
      setPending(false);
    }
  }

  return <>
    <PageTitle title="Creator profile" description="Set the audience metrics and rate floor for future estimates." />
    <div className="detail-grid profile-grid">
      <section className="panel detail-panel">
        <h2>Audience and rates</h2>
        <form className="form-stack profile-form" onSubmit={(event) => void save(event)}>
          <div className="field-pair"><label>Display name<input value={profile.name} maxLength={80} required onChange={(event) => change({ name: event.target.value })} /></label>
            <label>Niche<input value={profile.niche} maxLength={80} placeholder="e.g. Lifestyle" onChange={(event) => change({ niche: event.target.value })} /></label></div>
          <label>Main platform<select value={profile.platform} onChange={(event) => change({ platform: event.target.value as ProfileInput["platform"] })}>
            {platforms.map((platform) => <option key={platform}>{platform}</option>)}</select></label>
          <div className="field-pair"><label>Followers<input value={followers} type="number" step="1" min="0" max="100000000" required
            onChange={(event) => { setFollowers(event.target.value); setSaved(false); }} /></label>
            <label>Engagement rate (%)<input value={engagement} type="number" step=".01" min="0" max="100" required
              onChange={(event) => { setEngagement(event.target.value); setSaved(false); }} /></label></div>
          <label>Short-form video rate floor (USD)<input value={floor} type="number" step=".01" min="0" max="1000000" required
            onChange={(event) => { setFloor(event.target.value); setSaved(false); }} /></label>
          <label>Rate strategy <span className="pill">{rateLabel}</span>
            <input type="range" min="0" max="100" value={profile.strategy} onChange={(event) => change({ strategy: Number(event.target.value) })} />
          </label>
          <div className="slider-legend"><span>Growth</span><span>Premium</span></div>
          {error != null && <Notice error={error} />}{saved && <Notice>Profile saved.</Notice>}
          <button type="submit" className="button" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button>
        </form>
      </section>
      <section className="panel detail-panel rate-preview"><span className="metric-icon green"><BadgeDollarSign size={23} /></span>
        <h2>Estimated baseline</h2><strong>{money(rate)}</strong><p>For one short-form video. Future estimates also account for the proposed scope and usage.</p></section>
    </div>
  </>;
}
