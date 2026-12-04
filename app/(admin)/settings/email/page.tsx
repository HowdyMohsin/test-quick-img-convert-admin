'use client';
import React from 'react';
import { get, post, patch } from '@/lib/api';
import { Card, CardHead, Btn, Input, Err, Spinner, Badge } from '@/components/ui';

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
const OTP_KEYS = ['otp_verification_length', 'otp_reset_length'];
const OTP_DEFAULTS: Record<string, number> = { otp_verification_length: 6, otp_reset_length: 8 };
const SECRET_KEYS = ['smtp_password', 'resend_api_key'];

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

  const load = () => {
    setLoading(true); setErr(null);
    get('/admin/settings/email').then((j:any)=>{
      const src = { ...(j.smtp || {}), ...(j.resend || {}), ...(j.otp || {}), ...(j.settings || {}), ...j };
      const vals: any = {};
      for (const k of [...SMTP_KEYS, ...RESEND_KEYS]) vals[k] = src[k] ?? '';
      // Code lengths are not secrets: show the effective default (6 / 8)
      // until the owner saves a value of his own.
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
      setOtpMsg('Verification code lengths saved.');
    } catch(e:any){ setOtpErr(e); }
  };
  const smtpCheck = async () => {
    setTestErr(null); setTestMsg('');
    try {
      const j:any = await post('/admin/settings/email/test', testTo.trim() ? { to_email: testTo.trim() } : {});
      const via = j.via === 'resend' ? 'Resend' : 'SMTP';
      setTestMsg(j.to ? `A check message was sent to ${j.to} via ${via}.` : `A check message was sent via ${via}.`);
    } catch(e:any){ setTestErr(e); }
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
    <div className="mt-3 flex items-center gap-3"><Btn variant="secondary" onClick={smtpCheck}>Send test email</Btn>{testMsg && <p className="text-sm font-medium text-green-800">{testMsg}</p>}</div>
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
            <label key={value} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium ${provider === value ? 'border-primary bg-indigo-50 text-primary' : 'border-line text-ink hover:bg-soft'}`}>
              <input type="radio" name="email-provider" value={value} checked={provider === value} onChange={() => setProviderFn(value)} className="accent-indigo-600" />
              {label}
              {provider === value && <Badge tone="success">Active</Badge>}
            </label>
          ))}
        </div>
        {providerMsg && <p className="text-sm font-medium text-green-800">{providerMsg}</p>}
        {providerErr && <p role="alert" className="text-sm font-medium text-danger">{providerErr.message || 'Could not switch provider.'}</p>}
      </div></Card>
      {provider === 'smtp' && <Card><CardHead title="SMTP" sub="Standard mail server settings for verification, resets, receipts and grace notices." action={activeBadge} /><div className="space-y-3 p-5">
        <div className="grid grid-cols-2 gap-3"><Input label="SMTP host" value={s.smtp_host || ''} onChange={(e:any)=>setS({...s, smtp_host: e.target.value})} placeholder="smtp.gmail.com" />
        <Input label="SMTP port" type="number" value={s.smtp_port ?? ''} onChange={(e:any)=>setS({...s, smtp_port: e.target.value})} placeholder="587" /></div>
        <Input label="SMTP user" value={s.smtp_user || ''} onChange={(e:any)=>setS({...s, smtp_user: e.target.value})} />
        <Input label={secretLabel('SMTP password', 'smtp_password')} type={showPw ? 'text' : 'password'} placeholder="Not set" value={s.smtp_password || ''} onChange={(e:any)=>setS({...s, smtp_password: e.target.value})} action={eyeButton(showPw, ()=>setShowPw(!showPw), showPw ? 'Hide SMTP password' : 'Show SMTP password')} />
        <Input label="From address" type="email" value={s.smtp_from || ''} onChange={(e:any)=>setS({...s, smtp_from: e.target.value})} />
        <p className="text-xs text-muted">The password is shown as stored — the field hides it behind dots, and the eye icon reveals it. Click into the field and edit it in place to change it.</p>
        <div className="flex items-center gap-3"><Btn onClick={saveSmtp}>Save SMTP settings</Btn>{smtpMsg && <p className="text-sm font-medium text-green-800">{smtpMsg}</p>}</div>
        {smtpErr && <p role="alert" className="text-sm font-medium text-danger">{smtpErr.message || 'Could not save SMTP settings.'}</p>}
        {testBlock}
      </div></Card>}
      {provider === 'resend' && <Card><CardHead title="Resend" sub="Email API — works from hosting that blocks SMTP. Free tier: 3,000 emails a month, 100 a day." action={activeBadge} /><div className="space-y-3 p-5">
        <Input label={secretLabel('Resend API key', 'resend_api_key')} type={showKey ? 'text' : 'password'} placeholder="Not set" value={s.resend_api_key || ''} onChange={(e:any)=>setS({...s, resend_api_key: e.target.value})} action={eyeButton(showKey, ()=>setShowKey(!showKey), showKey ? 'Hide Resend API key' : 'Show Resend API key')} />
        <Input label="Resend from address" type="email" value={s.resend_from || ''} onChange={(e:any)=>setS({...s, resend_from: e.target.value})} placeholder="onboarding@resend.dev" />
        <p className="text-xs text-muted">The key is shown as stored — the field hides it behind dots, and the eye icon reveals it. Click into the field and edit it in place to change it.</p>
        <div className="flex items-center gap-3"><Btn onClick={saveResend}>Save Resend settings</Btn>{resendMsg && <p className="text-sm font-medium text-green-800">{resendMsg}</p>}</div>
        {resendErr && <p role="alert" className="text-sm font-medium text-danger">{resendErr.message || 'Could not save Resend settings.'}</p>}
        {testBlock}
      </div></Card>}
      <Card><CardHead title="Verification code" sub="How many digits the email verification code and the password reset code have. Applies to new codes sent after saving." /><div className="space-y-3 p-5">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Verification code length" type="number" min={4} max={12} value={s.otp_verification_length ?? ''} onChange={(e:any)=>setS({...s, otp_verification_length: e.target.value})} placeholder="6" />
          <Input label="Reset code length" type="number" min={4} max={12} value={s.otp_reset_length ?? ''} onChange={(e:any)=>setS({...s, otp_reset_length: e.target.value})} placeholder="8" />
        </div>
        <p className="text-xs text-muted">Each code is 4 to 12 digits. The verification code is sent at sign-up and sign-in; the reset code is sent when a password is forgotten.</p>
        <div className="flex items-center gap-3"><Btn onClick={saveOtp}>Save code lengths</Btn>{otpMsg && <p className="text-sm font-medium text-green-800">{otpMsg}</p>}</div>
        {otpErr && <p role="alert" className="text-sm font-medium text-danger">{otpErr.message || 'Could not save code lengths.'}</p>}
      </div></Card>
    </div>}
  </>;
}
