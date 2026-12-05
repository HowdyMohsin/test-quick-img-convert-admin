'use client';
import React from 'react';
import { get, patch } from '@/lib/api';
import { Card, CardHead, Btn, Input, Select, Textarea, Err, Spinner } from '@/components/ui';

const TEMPLATES: { key: string; label: string }[] = [
  { key: 'welcome', label: 'Welcome' },
  { key: 'verify_otp', label: 'Verification code (OTP)' },
  { key: 'verify_email', label: 'Verification link (email)' },
  { key: 'reset_otp', label: 'Password reset code (OTP)' },
  { key: 'reset_password', label: 'Password reset link' },
  { key: 'password_changed', label: 'Password changed' },
  { key: 'email_change_notice', label: 'Email address changed' },
  { key: 'payment_submitted', label: 'Payment submitted' },
  { key: 'payment_approved', label: 'Payment approved' },
  { key: 'payment_rejected', label: 'Payment rejected' },
  { key: 'past_due', label: 'Payment failed (past due)' },
  { key: 'subscription_ended', label: 'Subscription ended' },
];

const PLACEHOLDERS = ['{name}','{plan}','{reference}','{amount}','{reason}','{date}','{link}','{code}','{new_email}','{receipt_no}','{old_email}','{expiry_minutes}','{site_url}'];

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

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}

function MiniBtn({ children, onClick }: any) {
  return <button type="button" onClick={onClick} className="rounded-lg border border-line bg-soft px-2.5 py-1 text-xs font-semibold text-ink transition hover:bg-slate-200 dark:hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">{children}</button>;
}

export default function EmailTemplates() {
  const [tpls, setTpls] = React.useState<any[]>([]);
  const [err, setErr] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [msg, setMsg] = React.useState('');
  const [sel, setSel] = React.useState('welcome');
  const [tplNotFound, setTplNotFound] = React.useState(false);
  const [tplsLoaded, setTplsLoaded] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({ subject:'', body:'' });
  const [uploadFile, setUploadFile] = React.useState<{ name: string; size: number } | null>(null);
  const [uploadErr, setUploadErr] = React.useState('');
  const [dragOver, setDragOver] = React.useState(false);
  const [copiedCode, setCopiedCode] = React.useState(false);
  const [copiedBody, setCopiedBody] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const load = () => { setLoading(true); get('/admin/settings/email').then((j:any)=>{ setTpls(j.items||j.templates||[]); setTplsLoaded(true); }).catch(setErr).finally(()=>setLoading(false)); };
  React.useEffect(load, []);
  // If the selected key is not in the backend list, clear the form
  // instead of leaving the previous template's content on screen
  // under the wrong key — a deleted / never-saved template must show
  // empty fields and a plain note, never stale content.
  React.useEffect(()=>{
    if (!tplsLoaded) return;
    const t = tpls.find((x:any)=>x.key===sel);
    if (t) { setForm({ subject: t.subject||'', body: t.body||'' }); setTplNotFound(false); }
    else { setForm({ subject:'', body:'' }); setTplNotFound(true); }
    setUploadFile(null); setUploadErr('');
  }, [sel, tpls, tplsLoaded]);

  // Dropdown options come from the backend template list, so templates
  // added in Settings appear and deleted ones disappear. Until the
  // fetch has loaded, fall back to the 12 known keys.
  const dropdownTpls = tplsLoaded
    ? tpls.map((t:any)=>({ key: t.key, label: TEMPLATES.find((k)=>k.key===t.key)?.label || t.key }))
    : TEMPLATES;

  const readUpload = (file: File | undefined | null) => {
    if (!file) return;
    if (!/\.(html?|txt)$/i.test(file.name)) { setUploadErr('Please choose an .html or .txt file.'); return; }
    setUploadErr('');
    const reader = new FileReader();
    reader.onload = () => { setForm((f) => ({ ...f, body: String(reader.result || '') })); setUploadFile({ name: file.name, size: file.size }); };
    reader.onerror = () => setUploadErr('Could not read that file. Please try again.');
    reader.readAsText(file);
  };

  const saveTpl = async () => {
    setMsg(''); setErr(null);
    // Never write (stale or empty) content under a key that does not
    // exist on the backend — the template may have been deleted.
    if (tplNotFound) { setErr({ message: 'Template not found — it may have been deleted.' }); return; }
    setSaving(true);
    try { await patch('/admin/settings/email', { templates: [{ key: sel, subject: form.subject, body: form.body }] }); setMsg(`Template "${sel}" saved.`); load(); } catch(e:any){ setErr(e); } finally { setSaving(false); }
  };

  const copyCode = async () => { if (await copyToClipboard(SAMPLE_DATA.code)) { setCopiedCode(true); setTimeout(() => setCopiedCode(false), 1500); } };
  const copyBody = async () => { if (await copyToClipboard(form.body)) { setCopiedBody(true); setTimeout(() => setCopiedBody(false), 1500); } };

  const previewSubject = fillPlaceholders(form.subject);
  const previewBody = fillPlaceholders(form.body);
  const bodyIsHtml = looksLikeHtml(previewBody);
  const hasCode = form.body.includes('{code}');

  return <>
    {msg && <p className="mb-3 rounded-[12px] bg-green-50 dark:bg-green-950 p-3 text-sm font-medium text-green-800 dark:text-green-300">{msg}</p>}
    {err && <div className="mb-3"><Err error={err} onRetry={load} /></div>}
    {loading ? <Spinner /> : <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card><CardHead title="Message editor" sub="Placeholders: {name} {plan} {reference} {amount} {reason} {date} {link} {code}" />
        <div className="space-y-4 p-5">
          <Select label="Template" value={sel} onChange={(e:any)=>setSel(e.target.value)}>{dropdownTpls.map(t=><option key={t.key} value={t.key}>{t.label}</option>)}</Select>
          {tplNotFound && <p role="alert" className="text-sm font-medium text-danger">Template not found — it may have been deleted.</p>}
          <Input label="Subject" value={form.subject} onChange={(e:any)=>setForm({...form,subject:e.target.value})} />
          <div>
            <span className="mb-1 block text-sm font-medium text-ink">Upload HTML file</span>
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileRef.current?.click()}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileRef.current?.click(); } }}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); readUpload(e.dataTransfer.files?.[0]); }}
              className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[12px] border-2 border-dashed px-4 py-6 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${dragOver ? 'border-primary bg-indigo-50 dark:bg-indigo-950' : 'border-line bg-soft hover:border-primary'}`}
            >
              <svg className="h-6 w-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
              </svg>
              {uploadFile ? <>
                <p className="text-sm font-semibold text-ink">{uploadFile.name}</p>
                <p className="text-xs text-muted">{formatBytes(uploadFile.size)} — loaded into the body below. Click or drop another file to replace it.</p>
              </> : <>
                <p className="text-sm font-semibold text-ink">Drop an HTML file here or click to browse</p>
                <p className="text-xs text-muted">.html or .txt — the file contents replace the body below. You can still edit the text afterwards.</p>
              </>}
              <input ref={fileRef} type="file" accept=".html,.htm,.txt,text/html,text/plain" className="hidden" onChange={(e) => { readUpload(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
            {uploadErr && <p className="mt-1.5 text-xs font-medium text-danger">{uploadErr}</p>}
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-sm font-medium text-ink">Body</span>
              <MiniBtn onClick={copyBody}>{copiedBody ? 'Copied' : 'Copy body'}</MiniBtn>
            </div>
            <Textarea label="" rows={12} value={form.body} onChange={(e:any)=>setForm({...form,body:e.target.value})} />
            <p className="mt-1 text-right text-xs text-muted">{form.body.length.toLocaleString()} characters</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted">Available placeholders:</span>
            {PLACEHOLDERS.map((p) => <code key={p} className="rounded-md bg-soft px-1.5 py-0.5 font-mono text-xs text-ink">{p}</code>)}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Btn onClick={saveTpl} disabled={saving || tplNotFound}>{saving ? 'Saving…' : 'Save template'}</Btn>
          </div></div></Card>
      <Card><CardHead title="Live preview" sub="What the user will receive — updates as you type" />
        <div className="bg-slate-100 dark:bg-slate-800 p-4 sm:p-5">
          <div className="overflow-hidden rounded-[12px] border border-line bg-white shadow-sm dark:bg-slate-900">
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
          {hasCode && <div className="mt-3 flex items-center gap-2">
            <MiniBtn onClick={copyCode}>{copiedCode ? 'Copied' : 'Copy code'}</MiniBtn>
            <span className="text-xs text-muted">Copies the sample verification code shown above.</span>
          </div>}
          <p className="mt-3 text-xs text-muted">Preview uses sample data: code 123456, name Test User, plan Pro, reference REF-1234, amount $9.00, reason Welcome, date today.</p>
        </div></Card>
    </div>}
  </>;
}
