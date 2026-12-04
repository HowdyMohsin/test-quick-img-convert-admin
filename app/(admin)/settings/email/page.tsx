'use client';
import React from 'react';
import { get, post, patch } from '@/lib/api';
import { Card, CardHead, Btn, Input, Err, Spinner } from '@/components/ui';

// Email provider settings, editable in the admin panel — no env vars.
// The backend GET /admin/settings/email returns these keys and PATCH
// /admin/settings/email saves them. Masked secrets ("********") are
// never sent back unchanged; the backend keeps the stored value.
const EMAIL_KEYS = ['smtp_host', 'smtp_port', 'smtp_user', 'smtp_password', 'smtp_from', 'resend_api_key', 'resend_from'];
const SECRET_KEYS = ['smtp_password', 'resend_api_key'];
const MASKED = '********';

export default function EmailSettings() {
  const [s, setS] = React.useState<any>({});
  const [loaded, setLoaded] = React.useState<any>({});
  const [err, setErr] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [msg, setMsg] = React.useState('');
  const [saveErr, setSaveErr] = React.useState<any>(null);
  const [testTo, setTestTo] = React.useState('');
  const load = () => {
    setLoading(true); setErr(null);
    get('/admin/settings/email').then((j:any)=>{
      const src = { ...(j.smtp || {}), ...(j.settings || {}), ...j };
      const vals: any = {};
      for (const k of EMAIL_KEYS) vals[k] = src[k] ?? '';
      setS(vals); setLoaded(vals);
    }).catch(setErr).finally(()=>setLoading(false));
  };
  React.useEffect(load, []);
  const save = async () => {
    setSaveErr(null); setMsg('');
    try {
      const body: any = {};
      for (const k of EMAIL_KEYS) {
        if (SECRET_KEYS.includes(k) && s[k] === MASKED && loaded[k] === MASKED) continue;
        body[k] = k === 'smtp_port' ? Number(s[k] || 587) : (s[k] ?? '');
      }
      await patch('/admin/settings/email', body);
      setMsg('Email settings saved.');
      load();
    } catch(e:any){ setSaveErr(e); }
  };
  const smtpCheck = async () => { try { const j:any = await post('/admin/settings/email/test', testTo.trim() ? { to_email: testTo.trim() } : {}); setMsg(j.to ? `A check message was sent to ${j.to}.` : 'A check message was sent.'); } catch(e:any){ setErr(e); } };
  return <>
    {msg && <p className="mb-3 rounded-[12px] bg-green-50 p-3 text-sm font-medium text-green-800">{msg}</p>}
    {err && <div className="mb-3"><Err error={err} onRetry={load} /></div>}
    {loading ? <Spinner /> : <Card><CardHead title="Email" sub="SMTP and Resend settings for verification, resets, receipts and grace notices." /><div className="space-y-3 p-5">
      <p className="text-sm text-muted">Email is sent with SMTP or Resend — fill in the provider you use. The password and keys are saved here in the admin panel.</p>
      <div className="grid grid-cols-2 gap-3"><Input label="SMTP host" value={s.smtp_host||''} onChange={(e:any)=>setS({...s,smtp_host:e.target.value})} placeholder="smtp.gmail.com" />
      <Input label="SMTP port" type="number" value={s.smtp_port||587} onChange={(e:any)=>setS({...s,smtp_port:Number(e.target.value)})} /></div>
      <Input label="SMTP user" value={s.smtp_user||''} onChange={(e:any)=>setS({...s,smtp_user:e.target.value})} />
      <Input label="SMTP password" type="password" placeholder="Not set" value={s.smtp_password||''} onChange={(e:any)=>setS({...s,smtp_password:e.target.value})} />
      <Input label="From address" type="email" value={s.smtp_from||''} onChange={(e:any)=>setS({...s,smtp_from:e.target.value})} />
      <Input label="Resend API key" type="password" placeholder="Not set" value={s.resend_api_key||''} onChange={(e:any)=>setS({...s,resend_api_key:e.target.value})} />
      <Input label="Resend from address" type="email" value={s.resend_from||''} onChange={(e:any)=>setS({...s,resend_from:e.target.value})} placeholder="onboarding@resend.dev" />
      <Input label="Send test to (optional)" type="email" placeholder="Leave empty to use your own admin address" value={testTo} onChange={(e:any)=>setTestTo(e.target.value)} />
      <div className="flex gap-2"><Btn onClick={save}>Save email settings</Btn><Btn variant="secondary" onClick={smtpCheck}>Send SMTP check email</Btn></div>
      {saveErr && <p role="alert" className="text-sm font-medium text-danger">{saveErr.message || 'Could not save email settings.'}</p>}
      <p className="text-xs text-muted">The check sends a real message. Leave the address empty to send to your own admin address.</p></div></Card>}
  </>;
}
