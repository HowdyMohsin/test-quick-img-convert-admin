'use client';
import React from 'react';
import { get, patch } from '@/lib/api';
import { Card, CardHead, Btn, Input, Select, Textarea, Err, Spinner } from '@/components/ui';

const TEMPLATES = ['welcome','verify_email','reset_password','password_changed','email_change_notice','payment_submitted','payment_approved','payment_rejected','past_due','subscription_ended'];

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
  return text.replace(/\{(\w+)\}/g, (_m, key: string) => SAMPLE_DATA[key] ?? `{${key}}`);
}

function looksLikeHtml(text: string): boolean {
  return /<[a-z][\s\S]*?>/i.test(text);
}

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
  const previewSubject = fillPlaceholders(form.subject);
  const previewBody = fillPlaceholders(form.body);
  const bodyIsHtml = looksLikeHtml(previewBody);
  return <>
    {msg && <p className="mb-3 rounded-[12px] bg-green-50 p-3 text-sm font-medium text-green-800">{msg}</p>}
    {err && <div className="mb-3"><Err error={err} onRetry={load} /></div>}
    {loading ? <Spinner /> : <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card><CardHead title="Message editor" sub="Placeholders: {name} {plan} {reference} {amount} {reason} {date} {link} {code}" />
        <div className="space-y-3 p-5">
          <Select label="Template" value={sel} onChange={(e:any)=>setSel(e.target.value)}>{TEMPLATES.map(t=><option key={t} value={t}>{t.replace(/_/g,' ')}</option>)}</Select>
          <Input label="Subject" value={form.subject} onChange={(e:any)=>setForm({...form,subject:e.target.value})} />
          <Textarea label="Body" rows={10} value={form.body} onChange={(e:any)=>setForm({...form,body:e.target.value})} />
          <p className="text-xs text-muted">Available placeholders: {'{name} {plan} {reference} {amount} {reason} {date} {link} {code}'}</p>
          <Btn onClick={saveTpl}>Save template</Btn></div></Card>
      <Card><CardHead title="Live preview" sub="What the user will receive — updates as you type" />
        <div className="bg-slate-100 p-4 sm:p-5">
          <div className="overflow-hidden rounded-[12px] border border-line bg-white shadow-sm">
            <div className="border-b border-line px-5 py-4">
              <p className="text-xs text-muted">To: Test User &lt;test@example.com&gt;</p>
              <p className="mt-1 text-base font-semibold text-ink">{previewSubject || <span className="font-normal italic text-muted">(No subject)</span>}</p>
            </div>
            <div className="px-5 py-4 text-sm leading-relaxed text-ink">
              {previewBody ? (bodyIsHtml
                ? <div dangerouslySetInnerHTML={{ __html: previewBody }} />
                : <div className="whitespace-pre-wrap">{previewBody}</div>)
              : <p className="italic text-muted">(Empty body)</p>}
            </div>
          </div>
          <p className="mt-3 text-xs text-muted">Preview uses sample data: code 123456, name Test User, plan Pro, reference REF-1234, amount $9.00, reason Welcome, date today.</p>
        </div></Card>
    </div>}
  </>;
}
