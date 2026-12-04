import { redirect } from 'next/navigation';

// /settings has no page of its own — land on the first top tab.
export default function SettingsIndex() {
  redirect('/settings/general');
}
