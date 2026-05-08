import useAuthStore from '../../store/authStore';

export function WithFeature({ feature, fallback, children }) {
  const { hasFeature } = useAuthStore();
  if (!hasFeature(feature)) return fallback || null;
  return children;
}

export function WithRole({ roles, fallback, children }) {
  const { user } = useAuthStore();
  if (!roles.includes(user?.role)) return fallback || null;
  return children;
}
