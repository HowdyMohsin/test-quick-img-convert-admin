'use client';
import React from 'react';
import { get, post, patch, del } from '@/lib/api';
import { Card, CardHead, Btn, Input, Err, Spinner, Badge, Modal } from '@/components/ui';

// Only ONE provider is active at a time — SMTP or Resend (owner order).
// The selector at the top saves the choice immediately (PATCH
// {email_provider}); ONLY the active provider's card is rendered —
// the other is hidden entirely ("jo active hoo wohi show hoo"). The
// test-email button lives INSIDE the active (visible) card. Switching
// the selector swaps which card is visible; the inactive provider's
// settings are not lost, they are just not rendered until it becomes
// active again. Each provider card still has its own Save button,
// sending ONLY its own section's fields (the backend PATCH is a partial
// update; empty values are ignored server-side, so an unchanged secret
// is never overwritten).
//
// The form starts EMPTY by design (owner order): the backend GET returns
// empty strings for values the owner has NOT saved through this panel.
// Values he HAS saved here return as the REAL stored values — the
// SMTP password / Resend API key fields hold the real value itself
// (hidden behind dots by the password-type input, revealed by the eye
// icon), never a string of asterisks. Clicking into the field edits the
// real value in place; nothing is cleared on focus.
const SMTP_KEYS = ['smtp_host', 'smtp_port', 'smtp_user', 'smtp_password', 'smtp_from'];
const RESEND_KEYS = ['resend_api_key', 'resend_from'];
const OTP_KEYS = ['otp_expiry_minutes'];
const OTP_DEFAULTS: Record<string, number> = { otp_expiry_minutes: 10 };
const SECRET_KEYS = ['smtp_password', 'resend_api_key'];

// Sample data for the template preview in the Templates section —
// the same sample data the Email Templates page preview uses.
const SAMPLE_DATA: Record<string, string> = {
  code: '123456',
  name: 'Test User',
  plan: 'Pro',
  reference: 'REF-1234',
  amount: '$9.00',
  reason: 'Welcome',
  date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
  link: '#',
};
function fillPlaceholders(text: string): string {
  return (text || '').replace(/\{(\w+)\}/g, (_m, key: string) => SAMPLE_DATA[key] ?? `{${key}}`);
}
function looksLikeHtml(text: string): boolean {
  return /<[a-z][\s\S]*?>/i.test(text || '');
}

function EyeIcon({ off }: { off?: boolean }) {
  return off ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
  );
}

export default function EmailSettings() {
  const [s, setS] = React.useState<any>({});
  const [loaded, setLoaded] = React.useState<any>({});
  const [saved, setSaved] = React.useState<any>({}); // secret keys known to be stored
  const [showPw, setShowPw] = React.useState(false);
  const [showKey, setShowKey] = React.useState(false);
  const [provider, setProvider] = React.useState<'smtp' | 'resend'>('smtp');
  const [providerMsg, setProviderMsg] = React.useState('');
  const [providerErr, setProviderErr] = React.useState<any>(null);
  const [err, setErr] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [smtpMsg, setSmtpMsg] = React.useState('');
  const [smtpErr, setSmtpErr] = React.useState<any>(null);
  const [resendMsg, setResendMsg] = React.useState('');
  const [resendErr, setResendErr] = React.useState<any>(null);
  const [otpMsg, setOtpMsg] = React.useState('');
  const [otpErr, setOtpErr] = React.useState<any>(null);
  const [testTo, setTestTo] = React.useState('');
  const [testMsg, setTestMsg] = React.useState('');
  const [testErr, setTestErr] = React.useState<any>(null);
  // Templates — managed by NAME in this tab (owner order). The Email
  // Templates page is a separate thing (it edits code); this section
  // only adds/deletes template names and shows each template's saved
  // versions with a Restore button. No security is added here — Settings
  // security comes at the very end, after all tests are complete.
  const [tpls, setTpls] = React.useState<any[]>([]);
  const [newKey, setNewKey] = React.useState('');
  const [tplMsg, setTplMsg] = React.useState('');
  const [tplErr, setTplErr] = React.useState<any>(null);
  const [selTpl, setSelTpl] = React.useState<string | null>(null);
  const [openKey, setOpenKey] = React.useState<string | null>(null);
  const [versions, setVersions] = React.useState<Record<string, any[]>>({});
  const [versionsLoading, setVersionsLoading] = React.useState<string | null>(null);
  const [openVersionId, setOpenVersionId] = React.useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<string | null>(null);
  const [restoringId, setRestoringId] = React.useState<number | null>(null);

  const load = () => {
    setLoading(true); setErr(null);
    get('/admin/settings/email').then((j:any)=>{
      const src = { ...(j.smtp || {}), ...(j.resend || {}), ...(j.otp || {}), ...(j.settings || {}), ...j };
      const vals: any = {};
      for (const k of [...SMTP_KEYS, ...RESEND_KEYS]) vals[k] = src[k] ?? '';
      // Code expiry is not a secret: show the effective
      // default (10 minutes) until the owner saves a
      // value of his own. Code lengths are fixed
      // (verification 6 digits, reset 8 digits) and are
      // not editable here.
      for (const k of OTP_KEYS) {
        const v = src[k];
        vals[k] = (v === '' || v === undefined || v === null) ? OTP_DEFAULTS[k] : v;
      }
      // Secrets hold the REAL stored value (the backend returns the
      // value itself for keys saved through this panel; unsaved values
      // come back as empty strings). A literal "********" is never a
      // real value — treat it as empty (old backend behaviour) so stars
      // are never shown in the field.
      const stored: any = {};
      for (const k of SECRET_KEYS) {
        if (vals[k] === '********') vals[k] = '';
        if (vals[k] !== '') stored[k] = true;
      }
      // The active provider (backend key `email_provider`, "smtp" |
      // "resend"); anything else — including the key being absent before
      // the backend lands — falls back to SMTP.
      setProvider(src.email_provider === 'resend' ? 'resend' : 'smtp');
      setTpls((j as any).templates || (j as any).items || []);
      setS(vals); setLoaded(vals); setSaved(stored);
    }).catch(setErr).finally(()=>setLoading(false));
  };
  React.useEffect(load, []);

  // Body for one section only: skip empty values (the backend also
  // ignores them, so a partial save never wipes the other transport).
  // Secrets are sent as the REAL value in the field — never a string
  // of asterisks.
  const sectionBody = (keys: string[]) => {
    const body: any = {};
    for (const k of keys) {
      const v = s[k];
      if (v === undefined || v === null || v === '') continue;
      body[k] = (k === 'smtp_port' || OTP_KEYS.includes(k)) ? Number(v) : v;
    }
    return body;
  };
  // After a successful save, update what we know locally instead of
  // reloading: the field keeps the real value just saved, and the
  // "Saved" badge shows because a real value is stored.
  const markSaved = (keys: string[], body: any) => {
    const nextLoaded = { ...loaded };
    const nextSaved = { ...saved };
    for (const k of keys) {
      if (k in body) {
        nextLoaded[k] = body[k];
        if (SECRET_KEYS.includes(k)) {
          if (body[k] !== '') nextSaved[k] = true;
          else delete nextSaved[k];
        }
      }
    }
    setLoaded(nextLoaded); setSaved(nextSaved);
  };

  // Switching the active provider saves immediately and reverts on
  // failure, so the radio state never disagrees with the backend.
  const setProviderFn = async (value: 'smtp' | 'resend') => {
    if (value === provider) return;
    const prev = provider;
    setProvider(value); setProviderErr(null); setProviderMsg('');
    // The test message belongs to the previous provider — clear it
    // when the provider changes so it never lingers under the new one.
    setTestMsg(''); setTestErr(null);
    try {
      await patch('/admin/settings/email', { email_provider: value });
      setProviderMsg(value === 'smtp' ? 'SMTP is now the active provider.' : 'Resend is now the active provider.');
    } catch(e:any){ setProvider(prev); setProviderErr(e); }
  };
  const saveSmtp = async () => {
    setSmtpErr(null); setSmtpMsg('');
    try {
      const body = sectionBody(SMTP_KEYS);
      await patch('/admin/settings/email', body);
      markSaved(SMTP_KEYS, body);
      setSmtpMsg('SMTP settings saved.');
    } catch(e:any){ setSmtpErr(e); }
  };
  const saveResend = async () => {
    setResendErr(null); setResendMsg('');
    try {
      const body = sectionBody(RESEND_KEYS);
      await patch('/admin/settings/email', body);
      markSaved(RESEND_KEYS, body);
      setResendMsg('Resend settings saved.');
    } catch(e:any){ setResendErr(e); }
  };
  const saveOtp = async () => {
    setOtpErr(null); setOtpMsg('');
    try {
      const body = sectionBody(OTP_KEYS);
      await patch('/admin/settings/email', body);
      markSaved(OTP_KEYS, body);
      // A field cleared before saving keeps its stored value: show it again.
      setS((prev:any) => {
        const next = { ...prev };
        for (const k of OTP_KEYS) if (!(k in body)) next[k] = loaded[k];
        return next;
      });
      setOtpMsg('Verification code settings saved.');
    } catch(e:any){ setOtpErr(e); }
  };
  const smtpCheck = async () => {
    setTestErr(null); setTestMsg('');
    try {
      const j:any = await post('/admin/settings/email/test', testTo.trim() ? { to_email: testTo.trim() } : {});
      // Only report success when the backend actually sent the mail.
      // A { sent: false } response must surface as an error, never as
      // "A check message was sent…".
      if (j.sent !== true) { setTestErr({ message: j.error || j.message || j.detail || 'Could not send the check email.' }); return; }
      const via = j.via === 'resend' ? 'Resend' : 'SMTP';
      setTestMsg(j.to ? `A check message was sent to ${j.to} via ${via}.` : `A check message was sent via ${via}.`);
    } catch(e:any){ setTestErr(e); }
  };

  // Templates: refresh only the template list (not the whole page), so
  // unsaved provider / code edits above are never clobbered.
  const refreshTpls = () => {
    get('/admin/settings/email').then((j:any)=>setTpls(j.templates || j.items || [])).catch(setTplErr);
  };
  // Invalidate one template's cached versions so the next expand
  // re-fetches them instead of showing a stale (possibly empty) list.
  const invalidateVersions = (key: string) => {
    setVersions((prev) => { const next = { ...prev }; delete next[key]; return next; });
  };
  // The template list is always rendered in its natural (backend) order.
  // Clicking a row only toggles its dropdown — it never reorders the list.

  const loadVersions = async (key: string) => {
    // Always re-fetch on expand: a cached list (including [] cached
    // from an earlier 404) goes stale after an edit, save or delete.
    setVersionsLoading(key);
    try {
      const j:any = await get(`/admin/settings/email-templates/${key}/versions`);
      setVersions((prev)=>({ ...prev, [key]: j.versions || j.items || [] }));
    } catch (e:any) {
      // 404 = no versions saved for this template yet — not an error.
      if (e && e.status === 404) setVersions((prev)=>({ ...prev, [key]: [] }));
      else setTplErr(e);
    } finally { setVersionsLoading(null); }
  };
  const toggleRow = (key: string) => {
    const next = openKey === key ? null : key;
    setOpenKey(next);
    if (next) loadVersions(key);
  };
  const addTpl = async () => {
    setTplErr(null); setTplMsg('');
    const key = newKey.trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
    if (!key) { setTplErr({ message: 'Enter a template name.' }); return; }
    if (tpls.some((t:any)=>t.key === key)) { setTplErr({ message: `A template named "${key}" already exists.` }); return; }
    try {
      await patch('/admin/settings/email', { templates: [{ key, subject: '', body: '' }] });
      setNewKey('');
      setTplMsg(`Template "${key}" added. Add its code on the Email Templates page.`);
      refreshTpls();
    } catch(e:any){ setTplErr(e); }
  };
  const deleteTpl = async (key: string) => {
    // test_email is the default test-mail template and cannot be deleted
    // (the backend refuses it too) — its Delete button is hidden, this
    // is only a safety net.
    if (key === 'test_email') { setTplErr({ message: 'The test email template is the default and cannot be deleted.' }); return; }
    setTplErr(null); setTplMsg('');
    try {
      await del(`/admin/settings/email-templates/${key}`);
      if (selTpl === key) setSelTpl(null);
      if (openKey === key) setOpenKey(null);
      invalidateVersions(key);
      setDeleteTarget(null);
      setTplMsg(`Template "${key}" deleted. Its previous version was saved.`);
      refreshTpls();
    } catch(e:any){ setDeleteTarget(null); setTplErr(e); }
  };
  const restoreVersion = async (key: string, versionId: number) => {
    setTplErr(null); setTplMsg('');
    setRestoringId(versionId);
    try {
      await post(`/admin/settings/email-templates/${key}/versions/${versionId}/restore`, {});
      setTplMsg(`Template "${key}" restored from the saved version.`);
      refreshTpls();
      // Re-fetch this key's versions so the list shows the restore too.
      try {
        const j:any = await get(`/admin/settings/email-templates/${key}/versions`);
        setVersions((prev)=>({ ...prev, [key]: j.versions || j.items || [] }));
      } catch { /* no versions left to list */ }
    } catch(e:any){ setTplErr(e); } finally { setRestoringId(null); }
  };

  const eyeButton = (show: boolean, onToggle: () => void, label: string) => (
    <button type="button" aria-label={label} onClick={onToggle} className="p-1 text-muted transition-colors hover:text-ink">
      <EyeIcon off={show} />
    </button>
  );
  const secretLabel = (text: string, key: string) => (
    <span>{text} {saved[key] && <Badge tone="success">Saved</Badge>}</span>
  );
  // The test email lives INSIDE the active provider's card — only
  // the active card is rendered, so it always sits in the visible
  // card. The backend tests the active provider and reports it back
  // as `via`.
  const testBlock = (<div className="border-t border-line pt-4">
    <Input label="Send test to (optional)" type="email" placeholder="Leave empty to use your own admin address" value={testTo} onChange={(e:any)=>setTestTo(e.target.value)} />
    <div className="mt-3 flex items-center gap-3"><Btn variant="secondary" onClick={smtpCheck}>Send test email</Btn>{testMsg && <p className="text-sm font-medium text-green-800 dark:text-green-300">{testMsg}</p>}</div>
    {testErr && <p role="alert" className="mt-2 text-sm font-medium text-danger">{testErr.message || 'Could not send the check email.'}</p>}
    <p className="mt-2 text-xs text-muted">The check sends a real message using the active provider. Leave the address empty to send to your own admin address.</p>
  </div>);
  const activeBadge = <Badge tone="success">Active</Badge>;

  return <>
    <p className="mb-4 text-sm text-muted">Only one setup is active at a time — SMTP or Resend. Pick the active provider below; the password and keys are saved here in the admin panel.</p>
    {err && <div className="mb-3"><Err error={err} onRetry={load} /></div>}
    {loading ? <Spinner /> : <div className="space-y-4">
      <Card><CardHead title="Active provider" sub="Only one setup sends mail at a time. Changing this saves immediately." /><div className="space-y-3 p-5">
        <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Active email provider">
          {([['smtp', 'SMTP'], ['resend', 'Resend']] as const).map(([value, label]) => (
            <label key={value} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium ${provider === value ? 'border-primary bg-indigo-50 dark:bg-indigo-950 text-primary' : 'border-line text-ink hover:bg-soft'}`}>
              <input type="radio" name="email-provider" value={value} checked={provider === value} onChange={() => setProviderFn(value)} className="accent-indigo-600" />
              {label}
              {provider === value && <Badge tone="success">Active</Badge>}
            </label>
          ))}
        </div>
        {providerMsg && <p className="text-sm font-medium text-green-800 dark:text-green-300">{providerMsg}</p>}
        {providerErr && <p role="alert" className="text-sm font-medium text-danger">{providerErr.message || 'Could not switch provider.'}</p>}
      </div></Card>
      {provider === 'smtp' && <Card><CardHead title="SMTP" sub="Standard mail server settings for verification, resets, receipts and grace notices." action={activeBadge} /><div className="space-y-3 p-5">
        <div className="grid grid-cols-2 gap-3"><Input label="SMTP host" value={s.smtp_host || ''} onChange={(e:any)=>setS({...s, smtp_host: e.target.value})} placeholder="smtp.example.com" />
        <Input label="SMTP port" type="number" value={s.smtp_port ?? ''} onChange={(e:any)=>setS({...s, smtp_port: e.target.value})} placeholder="587" /></div>
        <Input label="SMTP user" value={s.smtp_user || ''} onChange={(e:any)=>setS({...s, smtp_user: e.target.value})} />
        <Input label={secretLabel('SMTP password', 'smtp_password')} type={showPw ? 'text' : 'password'} placeholder="Not set" value={s.smtp_password || ''} onChange={(e:any)=>setS({...s, smtp_password: e.target.value})} action={eyeButton(showPw, ()=>setShowPw(!showPw), showPw ? 'Hide SMTP password' : 'Show SMTP password')} />
        <Input label="From address" type="email" value={s.smtp_from || ''} onChange={(e:any)=>setS({...s, smtp_from: e.target.value})} />
        <p className="text-xs text-muted">The password is shown as stored — the field hides it behind dots, and the eye icon reveals it. Click into the field and edit it in place to change it.</p>
        <div className="flex items-center gap-3"><Btn onClick={saveSmtp}>Save SMTP settings</Btn>{smtpMsg && <p className="text-sm font-medium text-green-800 dark:text-green-300">{smtpMsg}</p>}</div>
        {smtpErr && <p role="alert" className="text-sm font-medium text-danger">{smtpErr.message || 'Could not save SMTP settings.'}</p>}
        {testBlock}
      </div></Card>}
      {provider === 'resend' && <Card><CardHead title="Resend" sub="Email API — works from hosting that blocks SMTP. Free tier: 3,000 emails a month, 100 a day." action={activeBadge} /><div className="space-y-3 p-5">
        <Input label={secretLabel('Resend API key', 'resend_api_key')} type={showKey ? 'text' : 'password'} placeholder="Not set" value={s.resend_api_key || ''} onChange={(e:any)=>setS({...s, resend_api_key: e.target.value})} action={eyeButton(showKey, ()=>setShowKey(!showKey), showKey ? 'Hide Resend API key' : 'Show Resend API key')} />
        <Input label="Resend from address" type="email" value={s.resend_from || ''} onChange={(e:any)=>setS({...s, resend_from: e.target.value})} placeholder="onboarding@resend.dev" />
        <p className="text-xs text-muted">The key is shown as stored — the field hides it behind dots, and the eye icon reveals it. Click into the field and edit it in place to change it.</p>
        <div className="flex items-center gap-3"><Btn onClick={saveResend}>Save Resend settings</Btn>{resendMsg && <p className="text-sm font-medium text-green-800 dark:text-green-300">{resendMsg}</p>}</div>
        {resendErr && <p role="alert" className="text-sm font-medium text-danger">{resendErr.message || 'Could not save Resend settings.'}</p>}
        {testBlock}
      </div></Card>}
      <Card><CardHead title="Verification code" sub="How long a verification or password reset code stays valid. Applies to new codes sent after saving." /><div className="space-y-3 p-5">
        <div className="grid grid-cols-2 gap-3">
          <Input label="OTP expiry time (minutes)" type="number" min={1} max={60} value={s.otp_expiry_minutes ?? ''} onChange={(e:any)=>setS({...s, otp_expiry_minutes: e.target.value})} placeholder="10" />
        </div>
        <p className="text-xs text-muted">Codes expire after the minutes set here (1 to 60).</p>
        <div className="flex items-center gap-3"><Btn onClick={saveOtp}>Save code settings</Btn>{otpMsg && <p className="text-sm font-medium text-green-800 dark:text-green-300">{otpMsg}</p>}</div>
        {otpErr && <p role="alert" className="text-sm font-medium text-danger">{otpErr.message || 'Could not save code settings.'}</p>}
      </div></Card>
      <Card><CardHead title="Templates" sub="Manage template names here. Add a name, or delete a template — its previous version is saved first. The test_email template is the default and cannot be deleted. The code itself is edited on the Email Templates page." /><div className="space-y-3 p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1"><Input label="Template name" value={newKey} onChange={(e:any)=>setNewKey(e.target.value)} placeholder="e.g. welcome_reminder" /></div>
          <Btn onClick={addTpl}>Add template</Btn>
        </div>
        <p className="text-xs text-muted">Names use lowercase letters, numbers and underscores. A new template starts empty — add its code on the Email Templates page.</p>
        {tplMsg && <p className="text-sm font-medium text-green-800 dark:text-green-300">{tplMsg}</p>}
        {tplErr && <p role="alert" className="text-sm font-medium text-danger">{tplErr.message || 'Could not save the template.'}</p>}
        {tpls.length === 0 ? (
          <p className="text-sm text-muted">No templates yet. Add a template name above.</p>
        ) : (
          <div className="space-y-2">
            {tpls.map((t:any)=>{
              const previewSubject = fillPlaceholders(t.subject);
              const previewBody = fillPlaceholders(t.body);
              const bodyIsHtml = looksLikeHtml(previewBody);
              return (
              <div key={t.key} className="overflow-hidden rounded-[12px] border border-line">
                <div className="flex items-center gap-2 bg-soft px-3 py-2.5">
                  <button type="button" aria-label={openKey===t.key ? 'Collapse template' : 'Expand template'} onClick={()=>{ setSelTpl(t.key); toggleRow(t.key); }} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink transition hover:bg-slate-200 dark:hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: openKey===t.key ? 'rotate(180deg)' : 'none', transition: 'transform 150ms' }}><path d="m6 9 6 6 6-6" /></svg>
                  </button>
                  <button type="button" onClick={()=>{ setSelTpl(t.key); toggleRow(t.key); }} className="min-w-0 flex-1 text-left text-sm font-semibold text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded">
                    {t.key}
                    {selTpl===t.key && <span className="ml-2 rounded-md bg-indigo-100 dark:bg-indigo-900/60 px-1.5 py-0.5 text-xs font-semibold text-primary">Selected</span>}
                  </button>
                  {t.key === 'test_email' ? (
                    <span className="shrink-0 rounded-md bg-indigo-100 dark:bg-indigo-900/60 px-2 py-0.5 text-xs font-semibold text-primary" title="The default test-mail template cannot be deleted">Default</span>
                  ) : (
                    <button type="button" onClick={()=>setDeleteTarget(t.key)} className="shrink-0 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950 px-2.5 py-1 text-xs font-semibold text-danger transition hover:bg-red-100 dark:hover:bg-red-900/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">Delete</button>
                  )}
                </div>
                {openKey===t.key && (
                  <div className="space-y-4 border-t border-line p-4">
                    <div className="grid gap-4 lg:grid-cols-2">
                      <div>
                        <p className="mb-1 text-sm font-medium text-ink">Code</p>
                        <p className="mb-1 text-xs text-muted">Subject: {t.subject || <span className="italic">(No subject)</span>}</p>
                        <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-[12px] bg-soft p-3 font-mono text-xs text-ink">{t.body || '(Empty body)'}</pre>
                      </div>
                      <div>
                        <p className="mb-1 text-sm font-medium text-ink">Preview</p>
                        <div className="rounded-[12px] border border-line bg-white px-4 py-3 dark:bg-slate-900">
                          <p className="text-xs text-muted">To: Test User &lt;test@example.com&gt;</p>
                          <p className="mt-1 text-base font-semibold text-ink">{previewSubject || <span className="font-normal italic text-muted">(No subject)</span>}</p>
                          <div className="mt-2 text-sm leading-relaxed text-ink">
                            {previewBody ? (bodyIsHtml
                              ? <div dangerouslySetInnerHTML={{ __html: previewBody }} />
                              : <div className="whitespace-pre-wrap">{previewBody}</div>)
                            : <p className="italic text-muted">(Empty body)</p>}
                          </div>
                        </div>
                        <p className="mt-2 text-xs text-muted">Preview uses sample data: code 123456, name Test User, plan Pro, reference REF-1234, amount $9.00, reason Welcome, date today.</p>
                      </div>
                    </div>
                    <div>
                      <p className="mb-2 text-sm font-medium text-ink">Saved versions</p>
                      {versionsLoading===t.key ? (
                        <p className="text-sm text-muted">Loading versions…</p>
                      ) : (versions[t.key] === undefined ? (
                        <p className="text-sm text-muted">Loading versions…</p>
                      ) : versions[t.key].length === 0 ? (
                        <p className="text-sm text-muted">No saved versions yet. A version is saved when this template is changed or deleted.</p>
                      ) : (
                        <div className="space-y-2">
                          {versions[t.key].map((v:any)=>{
                            const vOpen = openVersionId === v.id;
                            const vDate = v.created_at ? new Date(v.created_at) : null;
                            const vPreviewSubject = fillPlaceholders(v.subject);
                            const vPreviewBody = fillPlaceholders(v.body);
                            const vBodyIsHtml = looksLikeHtml(vPreviewBody);
                            return (
                            <div key={v.id} className="overflow-hidden rounded-lg border border-line">
                              <div className="flex flex-wrap items-center gap-2 bg-soft px-3 py-2">
                                <button type="button" aria-label={vOpen ? 'Collapse version' : 'Expand version'} onClick={()=>setOpenVersionId(vOpen ? null : v.id)} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-ink transition hover:bg-slate-200 dark:hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: vOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms' }}><path d="m6 9 6 6 6-6" /></svg>
                                </button>
                                <span className="text-sm font-semibold text-ink">Version {v.version}</span>
                                <Badge tone={v.action==='deleted' ? 'danger' : 'soft'}>{v.action}</Badge>
                                {v.role && <Badge tone="primary">{v.role}</Badge>}
                                {v.changed_by && <span className="max-w-[220px] truncate text-xs text-muted" title={v.changed_by}>{v.changed_by}</span>}
                                {vDate && <span className="text-xs text-muted">{vDate.toLocaleDateString()}</span>}
                                {vDate && <span className="text-xs text-muted">{vDate.toLocaleTimeString()}</span>}
                                <span className="min-w-0 flex-1 truncate text-xs text-muted">{v.subject || '(No subject)'}</span>
                                <Btn variant="secondary" disabled={restoringId===v.id} onClick={()=>restoreVersion(t.key, v.id)}>{restoringId===v.id ? 'Restoring…' : 'Restore'}</Btn>
                              </div>
                              {vOpen && (
                                <div className="grid gap-4 border-t border-line p-4 lg:grid-cols-2">
                                  <div>
                                    <p className="mb-1 text-sm font-medium text-ink">Code</p>
                                    <p className="mb-1 text-xs text-muted">Subject: {v.subject || <span className="italic">(No subject)</span>}</p>
                                    <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-[12px] bg-soft p-3 font-mono text-xs text-ink">{v.body || '(Empty body)'}</pre>
                                  </div>
                                  <div>
                                    <p className="mb-1 text-sm font-medium text-ink">Preview</p>
                                    <div className="rounded-[12px] border border-line bg-white px-4 py-3 dark:bg-slate-900">
                                      <p className="text-xs text-muted">To: Test User &lt;test@example.com&gt;</p>
                                      <p className="mt-1 text-base font-semibold text-ink">{vPreviewSubject || <span className="font-normal italic text-muted">(No subject)</span>}</p>
                                      <div className="mt-2 text-sm leading-relaxed text-ink">
                                        {vPreviewBody ? (vBodyIsHtml
                                          ? <div dangerouslySetInnerHTML={{ __html: vPreviewBody }} />
                                          : <div className="whitespace-pre-wrap">{vPreviewBody}</div>)
                                        : <p className="italic text-muted">(Empty body)</p>}
                                      </div>
                                    </div>
                                    <p className="mt-2 text-xs text-muted">Preview uses sample data: code 123456, name Test User, plan Pro, reference REF-1234, amount $9.00, reason Welcome, date today.</p>
                                  </div>
                                </div>
                              )}
                            </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              );
            })}
          </div>
        )}
      </div></Card>
      <Modal open={deleteTarget !== null} onClose={()=>setDeleteTarget(null)} title="Delete template?">
        <p className="text-sm text-ink">Delete template &ldquo;{deleteTarget}&rdquo;? Its current version is saved first.</p>
        <div className="mt-4 flex justify-end gap-2">
          <Btn variant="secondary" onClick={()=>setDeleteTarget(null)}>Cancel</Btn>
          <Btn variant="danger" onClick={()=>deleteTarget && deleteTpl(deleteTarget)}>Delete template</Btn>
        </div>
      </Modal>
    </div>}
  </>;
}
