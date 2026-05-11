import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useAuthStore = create(persist(
  (set, get) => ({
    token: null,
    user: null,
    business: null,
    plan: null,
    sidebarOpen: true,

    setAuth: (token, user, business, plan) => set({ token, user, business, plan }),
    logout: () => set({ token: null, user: null, business: null, plan: null }),
    updatePlan: (plan) => set({ plan }),
    toggleSidebar: () => set(s => ({ sidebarOpen: !s.sidebarOpen })),

    hasFeature: (feature) => {
      const features = get().plan?.features || [];
      return Array.isArray(features) && features.includes(feature);
    },
    isOwner: () => ['owner', 'super_admin'].includes(get().user?.role),
    canAccess: (permission) => {
      const user = get().user;
      if (!user) return false;
      if (['owner', 'super_admin'].includes(user.role)) return true;
      const perms = user.permissions || [];
      return perms.includes(permission);
    },
    getPlanTier: () => {
      const name = get().plan?.name || '';
      if (name === 'Pro') return 3;
      if (name === 'Growth') return 2;
      return 1;
    },
  }),
  {
    name: 'chatflow-auth-v2',
    partialize: (s) => ({ token: s.token, user: s.user, business: s.business, plan: s.plan, sidebarOpen: s.sidebarOpen }),
  }
));

export default useAuthStore;
