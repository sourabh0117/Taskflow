import Card from '../components/Card.jsx';
import HealthStatus from '../components/HealthStatus.jsx';

export default function StatusPage() {
  return (
    <Card title="TaskFlow" subtitle="System status">
      <HealthStatus />
    </Card>
  );
}
