import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, ErrorState } from '@/components/ui';

export default function NotFound() {
  const navigate = useNavigate();
  // Opened from a bookmark or a typed address there is nothing to go back to.
  const goBack = () => ((window.history.state as { idx?: number } | null)?.idx ? navigate(-1) : navigate('/'));
  return (
    <section>
      <ErrorState
        titleAs="h1"
        title="Page not found"
        message="The page you asked for does not exist, or it moved."
        actions={
          <>
            <Button asChild>
              <Link to="/">Back to overview</Link>
            </Button>
            <Button variant="secondary" onClick={goBack}>
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              Go back
            </Button>
          </>
        }
      />
    </section>
  );
}
