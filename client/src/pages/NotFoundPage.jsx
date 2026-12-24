import { Link } from 'react-router';
import Card from '../components/Card.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { primaryButton } from '../components/styles.js';

export default function NotFoundPage() {
  useDocumentTitle('Page not found');

  return (
    <Card title="Page not found" subtitle="There is nothing at this address.">
      <Link to="/" className={`mt-6 inline-block ${primaryButton}`}>
        Go to the dashboard
      </Link>
    </Card>
  );
}
