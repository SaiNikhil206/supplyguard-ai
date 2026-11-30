import { Navigate, useLocation } from 'react-router-dom';
import { legacyAgentTarget } from './legacyTarget';

/** Redirect for `/agents` and every `/agents/*` URL; keeps the query string and hash (`/risk?case=RC-1` keeps working). */
export function LegacyAgentRedirect() {
  const { pathname, search, hash } = useLocation();
  return <Navigate to={`${legacyAgentTarget(pathname)}${search}${hash}`} replace />;
}
