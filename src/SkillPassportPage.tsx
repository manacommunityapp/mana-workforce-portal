import { useEffect, useState, type FormEvent } from 'react';
import type { MwSkillPassport } from '@manacommunityapp/types';
import { Button, Card, CardContent, CardHeader, CardTitle, FormField, Input, NotificationBanner, PageHeader, Select, Spinner, Textarea } from '@manacommunityapp/ui-kit';
import { workforceApi } from './lib/api';
import { PlusIcon, ShieldCheckIcon, TrashIcon } from './components/Icons';
import { StatusBadge } from './components/StatusBadge';

function expiryStatus(expiryDate?: string): 'expired' | 'soon' | 'valid' {
  if (!expiryDate) return 'valid';
  const days = (new Date(expiryDate).getTime() - Date.now()) / 86_400_000;
  if (days < 0) return 'expired';
  if (days <= 30) return 'soon';
  return 'valid';
}

export default function SkillPassportPage() {
  const [passport, setPassport] = useState<MwSkillPassport | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [showAddSkill, setShowAddSkill] = useState(false);
  const [showAddCert, setShowAddCert] = useState(false);
  const [showAddWork, setShowAddWork] = useState(false);

  const [profile, setProfile] = useState({ bio: '', location: '', preferredRoles: '', availability: 'FULL_TIME' as MwSkillPassport['availability'], isPublic: false });
  const [skillForm, setSkillForm] = useState({ skillName: '', category: '', proficiency: 'INTERMEDIATE', yearsExp: '' });
  const [certForm, setCertForm] = useState({ name: '', issuingBody: '', issueDate: '', expiryDate: '' });
  const [workForm, setWorkForm] = useState({ employerName: '', role: '', startDate: '', endDate: '', isCurrent: false });

  async function loadPassport() {
    setLoading(true);
    try {
      const data = await workforceApi.getMyPassport();
      setPassport(data);
      setProfile({
        bio: data.bio ?? '',
        location: data.location ?? '',
        preferredRoles: data.preferredRoles ?? '',
        availability: data.availability ?? 'UNAVAILABLE',
        isPublic: data.isPublic ?? false,
      });
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Failed to load skill passport.' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadPassport();
  }, []);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const updated = await workforceApi.updatePassport(profile);
      setPassport(updated);
      setMessage({ kind: 'success', text: 'Skill Passport profile updated.' });
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not update profile.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleAddSkill(event: FormEvent) {
    event.preventDefault();
    if (!skillForm.skillName.trim()) return;
    setBusy(true);
    try {
      await workforceApi.addSkill({
        skillName: skillForm.skillName.trim(),
        category: skillForm.category.trim() || undefined,
        proficiency: skillForm.proficiency,
        yearsExp: skillForm.yearsExp ? Number(skillForm.yearsExp) : undefined,
      });
      setSkillForm({ skillName: '', category: '', proficiency: 'INTERMEDIATE', yearsExp: '' });
      setShowAddSkill(false);
      await loadPassport();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Failed to add skill.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleAddCert(event: FormEvent) {
    event.preventDefault();
    if (!certForm.name.trim()) return;
    setBusy(true);
    try {
      await workforceApi.addCertification({
        name: certForm.name.trim(),
        issuingBody: certForm.issuingBody.trim() || undefined,
        issueDate: certForm.issueDate || undefined,
        expiryDate: certForm.expiryDate || undefined,
      });
      setCertForm({ name: '', issuingBody: '', issueDate: '', expiryDate: '' });
      setShowAddCert(false);
      await loadPassport();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Failed to add certification.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleAddWork(event: FormEvent) {
    event.preventDefault();
    if (!workForm.employerName.trim()) return;
    setBusy(true);
    try {
      await workforceApi.addWorkHistory({
        employerName: workForm.employerName.trim(),
        role: workForm.role.trim() || undefined,
        startDate: workForm.startDate || undefined,
        endDate: workForm.isCurrent ? undefined : workForm.endDate || undefined,
        isCurrent: workForm.isCurrent,
      });
      setWorkForm({ employerName: '', role: '', startDate: '', endDate: '', isCurrent: false });
      setShowAddWork(false);
      await loadPassport();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Failed to add work history.' });
    } finally {
      setBusy(false);
    }
  }

  async function runAction(request: () => Promise<unknown>) {
    setBusy(true);
    setMessage(null);
    try {
      await request();
      await loadPassport();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not complete that action.' });
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Loading Skill Passport" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Skill Passport"
        description="Portable worker profile with verified skills, certifications, and employment history across the Mana network."
        actions={
          <Button type="submit" form="passport-profile-form" disabled={busy}>
            Save Profile
          </Button>
        }
      />

      {message ? (
        <NotificationBanner variant={message.kind} onDismiss={() => setMessage(null)}>
          {message.text}
        </NotificationBanner>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="h-fit lg:col-span-1">
          <CardHeader><CardTitle>Profile &amp; Availability</CardTitle></CardHeader>
          <CardContent>
            <form id="passport-profile-form" className="space-y-4" onSubmit={saveProfile}>
              <FormField label="Bio" htmlFor="passport-bio">
                <Textarea id="passport-bio" rows={3} value={profile.bio} onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))} />
              </FormField>
              <FormField label="Location" htmlFor="passport-location">
                <Input id="passport-location" value={profile.location} onChange={(e) => setProfile((p) => ({ ...p, location: e.target.value }))} />
              </FormField>
              <FormField label="Preferred Roles" htmlFor="passport-roles">
                <Input id="passport-roles" value={profile.preferredRoles} onChange={(e) => setProfile((p) => ({ ...p, preferredRoles: e.target.value }))} />
              </FormField>
              <FormField label="Availability" htmlFor="passport-availability">
                <Select id="passport-availability" value={profile.availability} onChange={(e) => setProfile((p) => ({ ...p, availability: e.target.value as MwSkillPassport['availability'] }))}>
                  <option value="FULL_TIME">Full Time</option>
                  <option value="PART_TIME">Part Time</option>
                  <option value="GIG">Gig / Shift</option>
                  <option value="UNAVAILABLE">Unavailable</option>
                </Select>
              </FormField>
              <label className="flex items-start gap-2.5 pt-1 text-sm text-[var(--foreground)]">
                <input
                  id="passport-public"
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border-[var(--border)] text-[var(--primary)]"
                  checked={profile.isPublic}
                  onChange={(e) => setProfile((p) => ({ ...p, isPublic: e.target.checked }))}
                />
                <span>Discoverable on public Mana Workforce Network</span>
              </label>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <CardTitle>Skills ({passport?.skills.length ?? 0})</CardTitle>
              <Button size="sm" variant="outline" leftIcon={<PlusIcon size={14} />} onClick={() => setShowAddSkill((v) => !v)}>
                {showAddSkill ? 'Close' : 'Add Skill'}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {showAddSkill ? (
                <form className="grid gap-2 border-b border-[var(--border)] pb-4 sm:grid-cols-4" onSubmit={handleAddSkill}>
                  <Input id="skill-name" aria-label="Skill name" placeholder="Skill *" value={skillForm.skillName} onChange={(e) => setSkillForm((p) => ({ ...p, skillName: e.target.value }))} required />
                  <Input id="skill-cat" aria-label="Category" placeholder="Category" value={skillForm.category} onChange={(e) => setSkillForm((p) => ({ ...p, category: e.target.value }))} />
                  <Select id="skill-prof" aria-label="Proficiency" value={skillForm.proficiency} onChange={(e) => setSkillForm((p) => ({ ...p, proficiency: e.target.value }))}>
                    <option value="BEGINNER">Beginner</option>
                    <option value="INTERMEDIATE">Intermediate</option>
                    <option value="EXPERT">Expert</option>
                  </Select>
                  <Button type="submit" disabled={busy}>Add</Button>
                </form>
              ) : null}

              {(passport?.skills.length ?? 0) === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">No skills added yet. Add skills to highlight your capabilities.</p>
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {(passport?.skills ?? []).map((skill) => (
                    <div key={skill.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div>
                        <p className="text-sm font-semibold text-[var(--foreground)]">{skill.skillName}</p>
                        <p className="text-xs text-[var(--muted-foreground)]">
                          {skill.category ? `${skill.category} · ` : ''}{skill.proficiency}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <StatusBadge
                          status={skill.isVerified ? 'VERIFIED' : 'DRAFT'}
                          label={skill.isVerified ? 'Verified' : 'Self-Declared'}
                        />
                        <button
                          type="button"
                          aria-label={`Remove ${skill.skillName}`}
                          disabled={busy}
                          onClick={() => void runAction(() => workforceApi.removeSkill(skill.id))}
                          className="rounded p-1.5 text-[var(--muted-foreground)] transition-colors hover:bg-[var(--mana-danger-container)] hover:text-[var(--mana-on-danger-container)]"
                        >
                          <TrashIcon size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <CardTitle>Certifications ({passport?.certifications.length ?? 0})</CardTitle>
              <Button size="sm" variant="outline" leftIcon={<PlusIcon size={14} />} onClick={() => setShowAddCert((v) => !v)}>
                {showAddCert ? 'Close' : 'Add Certification'}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {showAddCert ? (
                <form className="grid gap-2 border-b border-[var(--border)] pb-4 sm:grid-cols-4" onSubmit={handleAddCert}>
                  <Input id="cert-name" aria-label="Certification name" placeholder="Certification *" value={certForm.name} onChange={(e) => setCertForm((p) => ({ ...p, name: e.target.value }))} required />
                  <Input id="cert-body" aria-label="Issuing body" placeholder="Issuing body" value={certForm.issuingBody} onChange={(e) => setCertForm((p) => ({ ...p, issuingBody: e.target.value }))} />
                  <Input id="cert-expiry" aria-label="Expiry date" type="date" value={certForm.expiryDate} onChange={(e) => setCertForm((p) => ({ ...p, expiryDate: e.target.value }))} />
                  <Button type="submit" disabled={busy}>Add</Button>
                </form>
              ) : null}

              {(passport?.certifications.length ?? 0) === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">No certifications recorded yet.</p>
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {(passport?.certifications ?? []).map((cert) => {
                    const exp = expiryStatus(cert.expiryDate);
                    return (
                      <div key={cert.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <div>
                          <p className="text-sm font-semibold text-[var(--foreground)]">{cert.name}</p>
                          <p className="text-xs text-[var(--muted-foreground)]">
                            {cert.issuingBody ?? 'Issuer N/A'}
                            {cert.expiryDate ? ` · Expires ${cert.expiryDate}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <StatusBadge
                            status={exp === 'expired' ? 'EXPIRED' : exp === 'soon' ? 'EXPIRING_SOON' : 'VALID'}
                            label={exp === 'expired' ? 'Expired' : exp === 'soon' ? 'Expiring Soon' : 'Valid'}
                          />
                          <button
                            type="button"
                            aria-label={`Remove ${cert.name}`}
                            disabled={busy}
                            onClick={() => void runAction(() => workforceApi.removeCertification(cert.id))}
                            className="rounded p-1.5 text-[var(--muted-foreground)] transition-colors hover:bg-[var(--mana-danger-container)] hover:text-[var(--mana-on-danger-container)]"
                          >
                            <TrashIcon size={15} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <CardTitle>Work History ({passport?.workHistory.length ?? 0})</CardTitle>
              <Button size="sm" variant="outline" leftIcon={<PlusIcon size={14} />} onClick={() => setShowAddWork((v) => !v)}>
                {showAddWork ? 'Close' : 'Add Role'}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {showAddWork ? (
                <form className="grid gap-2 border-b border-[var(--border)] pb-4 sm:grid-cols-6 sm:items-center" onSubmit={handleAddWork}>
                  <Input id="work-emp" aria-label="Employer" placeholder="Employer *" value={workForm.employerName} onChange={(e) => setWorkForm((p) => ({ ...p, employerName: e.target.value }))} required />
                  <Input id="work-role" aria-label="Role" placeholder="Role" value={workForm.role} onChange={(e) => setWorkForm((p) => ({ ...p, role: e.target.value }))} />
                  <Input id="work-start" aria-label="Start date" type="date" value={workForm.startDate} onChange={(e) => setWorkForm((p) => ({ ...p, startDate: e.target.value }))} />
                  <Input id="work-end" aria-label="End date" type="date" disabled={workForm.isCurrent} value={workForm.endDate} onChange={(e) => setWorkForm((p) => ({ ...p, endDate: e.target.value }))} />
                  <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--foreground)]">
                    <input
                      id="work-current"
                      type="checkbox"
                      checked={workForm.isCurrent}
                      onChange={(e) => setWorkForm((p) => ({ ...p, isCurrent: e.target.checked, endDate: e.target.checked ? '' : p.endDate }))}
                    />
                    Current role
                  </label>
                  <Button type="submit" disabled={busy}>Add</Button>
                </form>
              ) : null}

              {(passport?.workHistory.length ?? 0) === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">No work history entries yet.</p>
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {(passport?.workHistory ?? []).map((wh) => (
                    <div key={wh.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div>
                        <p className="text-sm font-semibold text-[var(--foreground)]">
                          {wh.role ? `${wh.role} · ` : ''}{wh.employerName}
                        </p>
                        <p className="font-mono-num text-xs text-[var(--muted-foreground)]">
                          {wh.startDate ?? '—'} → {wh.isCurrent ? 'Present' : (wh.endDate ?? '—')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        {wh.isManaVerified ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--mana-accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary)]">
                            <ShieldCheckIcon size={12} />
                            Mana Verified
                          </span>
                        ) : null}
                        <button
                          type="button"
                          aria-label={`Remove ${wh.employerName}`}
                          disabled={busy}
                          onClick={() => void runAction(() => workforceApi.removeWorkHistory(wh.id))}
                          className="rounded p-1.5 text-[var(--muted-foreground)] transition-colors hover:bg-[var(--mana-danger-container)] hover:text-[var(--mana-on-danger-container)]"
                        >
                          <TrashIcon size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
