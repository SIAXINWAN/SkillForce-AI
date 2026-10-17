import { useAuth } from '../../context/AuthContext';
import { Card, PageHeader } from '../../components/ui';

export default function DashboardPage() {
  const { user } = useAuth();
  return (
    <>
      <PageHeader title="Dashboard" />
      <Card>Welcome, {user.name}. Your role is {user.role}.</Card>
    </>
  );
}