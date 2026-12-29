import { useEffect, useState, type FormEvent } from 'react';
import type { MwSkillPassport } from '@manacommunityapp/types';
import { Badge, Button, Card, CardContent, FormField, Input, NotificationBanner, PageHeader, Select, Spinner, Textarea } from '@manacommunityapp/ui-kit';
import { workforceApi } from './lib/api';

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
      await loadPassport();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Failed to add work history.' });
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Loading Skill Passport" />;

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

  return (
    <div className="space-y-6">
      <PageHeader title="Skill Passport" description="Maintain verified skills, certifications, and employment history across the Mana Workforce Network." />
      {message ? <NotificationBanner variant={message.kind}>{message.text}</NotificationBanner> : null}

      <Card>
        <CardContent className="p-5">
          <form className="space-y-4" onSubmit={saveProfile}>
            <h2 className="text-base font-semibold">Profile & Availability</h2>
            <FormField label="Bio" htmlFor="passport-bio">
              <Textarea id="passport-bio" value={profile.bio} onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))} />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-3">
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
            </div>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input id="passport-public" type="checkbox" checked={profile.isPublic} onChange={(e) => setProfile((p) => ({ ...p, isPublic: e.target.checked }))} />
              Allow verified community employers to discover my profile
            </label>
            <Button type="submit" disabled={busy}>Save Profile</Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-4 p-5">
            <h2 className="text-base font-semibold">Skills ({passport?.skills.length ?? 0})</h2>
            <form className="grid gap-2 sm:grid-cols-4" onSubmit={handleAddSkill}>
              <Input id="skill-name" aria-label="Skill name" placeholder="Skill *" value={skillForm.skillName} onChange={(e) => setSkillForm((p) => ({ ...p, skillName: e.target.value }))} required />
              <Input id="skill-cat" aria-label="Category" placeholder="Category" value={skillForm.category} onChange={(e) => setSkillForm((p) => ({ ...p, category: e.target.value }))} />
              <Select id="skill-prof" aria-label="Proficiency" value={skillForm.proficiency} onChange={(e) => setSkillForm((p) => ({ ...p, proficiency: e.target.value }))}>
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="EXPERT">Expert</option>
              </Select>
              <Button type="submit" disabled={busy}>Add</Button>
            </form>
            <div className="space-y-2">
              {(passport?.skills ?? []).map((skill) => (
                <div key={skill.id} className="flex items-center justify-between rounded-lg border border-[var(--border)] px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Badge variant={skill.proficiency === 'EXPERT' ? 'success' : 'default'}>{skill.proficiency}</Badge>
                    <span className="text-sm font-medium">{skill.skillName}</span>
                    {skill.isVerified ? <Badge variant="success">Verified</Badge> : null}
                  </div>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction(() => workforceApi.removeSkill(skill.id))}>Remove</Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-5">
            <h2 className="text-base font-semibold">Certifications ({passport?.certifications.length ?? 0})</h2>
            <form className="grid gap-2 sm:grid-cols-3" onSubmit={handleAddCert}>
              <Input id="cert-name" aria-label="Certification name" placeholder="Certification *" value={certForm.name} onChange={(e) => setCertForm((p) => ({ ...p, name: e.target.value }))} required />
              <Input id="cert-body" aria-label="Issuing body" placeholder="Issuing body" value={certForm.issuingBody} onChange={(e) => setCertForm((p) => ({ ...p, issuingBody: e.target.value }))} />
              <Input id="cert-expiry" aria-label="Expiry date" type="date" value={certForm.expiryDate} onChange={(e) => setCertForm((p) => ({ ...p, expiryDate: e.target.value }))} />
              <Button type="submit" disabled={busy}>Add Cert</Button>
            </form>
            <div className="space-y-2">
              {(passport?.certifications ?? []).map((cert) => {
                const exp = expiryStatus(cert.expiryDate);
                return (
                  <div key={cert.id} className="flex items-center justify-between rounded-lg border border-[var(--border)] px-3 py-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        {cert.name}
                        {exp === 'expired' ? <Badge variant="danger">Expired</Badge> : exp === 'soon' ? <Badge variant="warning">Expiring soon</Badge> : null}
                      </div>
                      <div className="text-xs text-[var(--muted-foreground)]">{cert.issuingBody ?? 'Issuer N/A'}</div>
                    </div>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction(() => workforceApi.removeCertification(cert.id))}>Remove</Button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-4 p-5">
          <h2 className="text-base font-semibold">Work History ({passport?.workHistory.length ?? 0})</h2>
          <form className="grid gap-2 sm:grid-cols-5" onSubmit={handleAddWork}>
            <Input id="work-emp" aria-label="Employer" placeholder="Employer *" value={workForm.employerName} onChange={(e) => setWorkForm((p) => ({ ...p, employerName: e.target.value }))} required />
            <Input id="work-role" aria-label="Role" placeholder="Role" value={workForm.role} onChange={(e) => setWorkForm((p) => ({ ...p, role: e.target.value }))} />
            <Input id="work-start" aria-label="Start date" type="date" value={workForm.startDate} onChange={(e) => setWorkForm((p) => ({ ...p, startDate: e.target.value }))} />
            <Input id="work-end" aria-label="End date" type="date" disabled={workForm.isCurrent} value={workForm.endDate} onChange={(e) => setWorkForm((p) => ({ ...p, endDate: e.target.value }))} />
            <Button type="submit" disabled={busy}>Add History</Button>
          </form>
          <div className="space-y-2">
            {(passport?.workHistory ?? []).map((wh) => (
              <div key={wh.id} className="flex items-center justify-between rounded-lg border border-[var(--border)] px-3 py-2">
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium">
                    {wh.employerName} {wh.role ? `— ${wh.role}` : ''}
                    {wh.isManaVerified ? <Badge variant="success">Mana Verified</Badge> : null}
                  </div>
                  <div className="text-xs text-[var(--muted-foreground)]">{wh.startDate ?? '—'} → {wh.isCurrent ? 'Present' : (wh.endDate ?? '—')}</div>
                </div>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction(() => workforceApi.removeWorkHistory(wh.id))}>Remove</Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
