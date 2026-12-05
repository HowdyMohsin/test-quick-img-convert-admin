'use client';
import React from 'react';
import { get, post, patch, del, ApiException } from '@/lib/api';
import { Card, CardHead, Btn, Badge, Input, Select, Textarea, Switch, Stat, Empty, Err, Spinner, Modal, Tabs, CopyField } from '@/components/ui';
import { fmt, money, pct, timeAgo, fmtDate, downloadCsv } from '@/lib/utils';

export default function Avatars() {
  const [rows, setRows] = React.useState<any[]>([]); const [err, setErr] = React.useState<any>(null); const [loading, setLoading] = React.useState(true); const [msg, setMsg] = React.useState('');
  const [label, setLabel] = React.useState(''); const [file, setFile] = React.useState<File | null>(null); const [fileInfo, setFileInfo] = React.useState('');
  const [delTarget, setDelTarget] = React.useState<any>(null); const [deleting, setDeleting] = React.useState(false);
  // Default avatars are illustrated file formats (owner-confirmed 2026-12-05):
  // JPG, PNG, WEBP, GIF, SVG, PDF, BMP, TIFF, AVIF, HEIC — 1:1 square, 1024x1024.
  // The page lists whatever the backend returns; this is only helper text.
  const onFile = (f: File | null) => { setFile(null); setFileInfo(''); if (!f) return;
    if (f.type !== 'image/png' && f.type !== 'image/jpeg') { setErr(new ApiException(0, { code: 'validation', message: 'Only PNG or JPG images are accepted.' })); return; }
    const img = new Image(); const url = URL.createObjectURL(f);
    img.onload = () => { URL.revokeObjectURL(url);
      if (img.width !== img.height) { setErr(new ApiException(0, { code: 'validation', message: `Image must be square (1:1). This one is ${img.width}x${img.height}.` })); return; }
      setFile(f); setFileInfo(`${img.width}x${img.height}${img.width === 1024 ? ' — recommended size' : ' (1024x1024 recommended)'}`); };
    img.onerror = () => { URL.revokeObjectURL(url); setErr(new ApiException(0, { code: 'validation', message: 'Could not read that image file.' })); };
    img.src = url; };
  const load = () => { setLoading(true); setErr(null); setMsg(''); get('/admin/avatars').then((j:any)=>setRows(j.items||j.avatars||[])).catch(setErr).finally(()=>setLoading(false)); };
  React.useEffect(load, []);
  const upload = async (e:any) => { e.preventDefault(); if (!file) { setErr(new ApiException(0, { code: 'validation', message: 'Choose an image file to upload.' })); return; } try { const fd = new FormData(); fd.append('label', label.trim()); fd.append('file', file); await post('/admin/avatars', fd); setMsg('Avatar uploaded.'); setLabel(''); setFile(null); setFileInfo(''); (document.getElementById('avatar-file') as HTMLInputElement | null)?.value && ((document.getElementById('avatar-file') as HTMLInputElement).value = ''); load(); } catch (er:any){ setErr(er); } };
  const toggleActive = async (a:any) => { try { await patch(`/admin/avatars/${a.key}`, { active: !a.active }); load(); } catch(er:any){ setErr(er); } };
  const setDefault = async (a:any) => { try { await patch(`/admin/avatars/${a.key}`, { is_default: true }); setMsg(`"${a.label || a.key}" is now the default avatar.`); load(); } catch(er:any){ setErr(er); } };
  const remove = async () => { if (!delTarget) return; setDeleting(true); try { await del(`/admin/avatars/${delTarget.key}`); setMsg('Avatar removed.'); setDelTarget(null); load(); } catch(er:any){ setErr(er); } finally { setDeleting(false); } };
  return <>
    {msg && <p className="mb-3 rounded-[12px] bg-green-50 dark:bg-green-950 p-3 text-sm font-medium text-green-800 dark:text-green-300">{msg}</p>}
    {err && <div className="mb-3"><Err error={err} onRetry={load} /></div>}
    <Card><CardHead title="Upload avatar" sub="Add a new default avatar users can pick. Square PNG or JPG, 1024x1024 recommended. The 10 defaults are illustrated file formats (JPG, PNG, WEBP, GIF, SVG, PDF, BMP, TIFF, AVIF, HEIC); to replace one, delete its row below and upload the new image." /><form onSubmit={upload} className="space-y-3 p-5">
      <div className="grid gap-3 sm:grid-cols-2"><Input label="Label" value={label} onChange={(e:any)=>setLabel(e.target.value)} required placeholder="e.g. JPG" />
      <label className="block text-sm font-medium text-ink"><span className="mb-1 block">Image (PNG or JPG, square 1:1)</span><input id="avatar-file" type="file" accept="image/png,image/jpeg" onChange={(e:any)=>{ onFile(e.target.files?.[0] || null); e.target.value = ''; }} className="w-full rounded-[12px] border border-line bg-surface px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary" />{fileInfo && <span className="mt-1 block text-xs text-muted">{file?.name} · {fileInfo}</span>}</label></div>
      <Btn type="submit" disabled={!file || !label.trim()}>Upload avatar</Btn></form></Card>
    <Card className="mt-4"><CardHead title="Default avatars" sub="These are the avatars users can choose from on their account page. Exactly one should be the default." />
      {loading ? <Spinner /> : rows.length===0 ? <Empty title="No avatars yet" sub="The backend seeds 10 format avatars (avatar-jpg, avatar-png, avatar-webp, avatar-gif, avatar-svg, avatar-pdf, avatar-bmp, avatar-tiff, avatar-avif, avatar-heic), or upload the first one above." /> :
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-y border-line bg-soft text-left text-muted"><th className="px-5 py-3">Avatar</th><th className="px-3 py-3">Key</th><th className="px-3 py-3">Order</th><th className="px-3 py-3">Status</th><th className="px-3 py-3" /></tr></thead>
      <tbody>{rows.map((a:any)=><tr key={a.key} className="border-b border-line"><td className="px-5 py-3"><span className="flex items-center gap-3">{a.image_url ? <img src={`/api${a.image_url}`} alt={a.label || a.key} className="h-10 w-10 rounded-full object-cover" /> : <span className="flex h-10 w-10 items-center justify-center rounded-full bg-soft text-sm font-bold text-muted">{(a.label || a.key || '?').slice(0,1).toUpperCase()}</span>}<span className="font-semibold">{a.label || '—'}</span></span></td>
      <td className="px-3 py-3 font-mono text-muted">{a.key}</td><td className="px-3 py-3">{fmt(a.sort)}</td>
      <td className="px-3 py-3"><span className="flex flex-wrap gap-1"><Badge tone={a.active?'success':'muted'}>{a.active?'Active':'Inactive'}</Badge>{(a.is_default || a.default) && <Badge tone="primary">Default</Badge>}</span></td>
      <td className="px-3 py-3 text-right"><span className="flex flex-wrap justify-end gap-2"><Btn variant="ghost" onClick={()=>toggleActive(a)}>{a.active?'Deactivate':'Activate'}</Btn>{!(a.is_default || a.default) && <Btn variant="ghost" onClick={()=>setDefault(a)}>Set as default</Btn>}<Btn variant="ghost" onClick={()=>setDelTarget(a)}>Delete</Btn></span></td></tr>)}</tbody></table></div>}</Card>
    <Modal open={!!delTarget} onClose={()=>setDelTarget(null)} title="Delete this avatar?">
      <p className="mb-3 text-sm text-muted">This permanently removes “{delTarget?.label || delTarget?.key}”. Users who picked it will fall back to the default avatar. This cannot be undone.</p>
      <div className="mt-4 flex justify-end gap-2"><Btn variant="secondary" onClick={()=>setDelTarget(null)}>Cancel</Btn><Btn variant="danger" disabled={deleting} onClick={remove}>Delete avatar</Btn></div>
    </Modal>
  </>;
}
