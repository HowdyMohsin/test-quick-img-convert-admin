'use client';
import React from 'react';
import { get, patch } from '@/lib/api';
import { Card, CardHead, Btn, Input, Select, Textarea, Err, Spinner } from '@/components/ui';

const TEMPLATES = ['welcome','verify_email','reset_password','password_changed','email_change_notice','payment_submitted','payment_approved','payment_rejected','past_due','subscription_ended'];
export default function EmailTemplates() {
  const [tpls, setTpls] = React.useState<any[]>([]);
  const [err, setErr] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [msg, setMsg] = React.useState('');
  const [sel, setSel] = React.useState('welcome');
  const [form, setForm] = React.useState({ subject:'', body:'' });
  const load = () => { setLoading(true); get('/admin/settings/email-templates').then((j:any)=>setTpls(j.items||j.templates||[])).catch(setErr).finally(()=>setLoading(false)); };
  React.useEffect(load, []);
  React.useEffect(()=>{ const t = tpls.find((x:any)=>x.key===sel); if (t) setForm({ subject: t.subject||'', body: t.body||'' }); }, [sel, tpls]);
  const saveTpl = async () => { try { await patch(`/admin/settings/email-templates/${sel}`, form); setMsg(`Template "${sel}" saved.`); load(); } catch(e:any){ setErr(e); } };
  return <>
    {msg && <p className="mb-3 rounded-[12px] bg-green-50 p-3 text-sm font-medium text-green-800">{msg}</p>}
    {err && <div className="mb-3"><Err error={err} onRetry={load} /></div>}
    {loading ? <Spinner /> : <Card><CardHead title="Message editor" sub="Placeholders: {name} {plan} {reference} {amount} {reason} {date} {link} {code}" />
      <div className="space-y-3 p-5">
        <Select label="Template" value={sel} onChange={(e:any)=>setSel(e.target.value)}>{TEMPLATES.map(t=><option key={t} value={t}>{t.replace(/_/g,' ')}</option>)}</Select>
        <Input label="Subject" value={form.subject} onChange={(e:any)=>setForm({...form,subject:e.target.value})} />
        <Textarea label="Body" rows={10} value={form.body} onChange={(e:any)=>setForm({...form,body:e.target.value})} />
        <p className="text-xs text-muted">Available placeholders: {'{name} {plan} {reference} {amount} {reason} {date} {link} {code}'}</p>
        <Btn onClick={saveTpl}>Save template</Btn></div></Card>}
  </>;
}
