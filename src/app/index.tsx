import { Redirect } from 'expo-router';
import { useSession } from '../data/DbProvider';

export default function Index() {
  const { hasAdmin, admin, pendingCode } = useSession();
  if (!hasAdmin) return <Redirect href="/create-admin" />;
  if (!admin) return <Redirect href="/login" />;
  return <Redirect href={pendingCode ? '/recovery-code' : '/checklists'} />;
}
