import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import useAuthStore from './store/authStore';
import Sidebar from './components/layout/Sidebar';
import SupportFloat from './components/SupportFloat';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import Dashboard from './pages/dashboard/Dashboard';
import Products from './pages/products/Products';
import Orders from './pages/orders/Orders';
import Customers from './pages/customers/Customers';
import Broadcasts from './pages/broadcasts/Broadcasts';
import Keywords from './pages/keywords/Keywords';
import FlowBuilder from './pages/flows/FlowBuilder';
import Analytics from './pages/analytics/Analytics';
import Settings from './pages/settings/Settings';
import Templates from './pages/templates/Templates';
import SupportInbox from './pages/support/SupportInbox';
import SuperAdmin from './pages/admin/SuperAdmin';
import Reviews from './pages/reviews/Reviews';
import Coupons from './pages/coupons/Coupons';
import Catalogs from './pages/catalogs/Catalogs';
import BulkEnquiries from './pages/enquiries/BulkEnquiries';
import EnquiryTemplates from './pages/enquiry_templates/EnquiryTemplates';
import Wishlists from './pages/wishlists/Wishlists';
import Bundles from './pages/bundles/Bundles';

function PrivateLayout({ children }) {
  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto min-w-0">{children}</main>
      <SupportFloat />
    </div>
  );
}

export default function App() {
  const { token } = useAuthStore();
  return (
    <BrowserRouter>
      <Toaster position="top-right" toastOptions={{ duration: 3500, style: { borderRadius: '12px', fontSize: '14px' } }} />
      <Routes>
        <Route path="/login"    element={token ? <Navigate to="/" replace /> : <Login />} />
        <Route path="/register" element={token ? <Navigate to="/" replace /> : <Register />} />
        <Route path="/"            element={<PrivateLayout><Dashboard /></PrivateLayout>} />
        <Route path="/products"    element={<PrivateLayout><Products /></PrivateLayout>} />
        <Route path="/orders"      element={<PrivateLayout><Orders /></PrivateLayout>} />
        <Route path="/customers"   element={<PrivateLayout><Customers /></PrivateLayout>} />
        <Route path="/broadcasts"  element={<PrivateLayout><Broadcasts /></PrivateLayout>} />
        <Route path="/keywords"    element={<PrivateLayout><Keywords /></PrivateLayout>} />
        <Route path="/flows"       element={<PrivateLayout><FlowBuilder /></PrivateLayout>} />
        <Route path="/analytics"   element={<PrivateLayout><Analytics /></PrivateLayout>} />
        <Route path="/settings"    element={<PrivateLayout><Settings /></PrivateLayout>} />
        <Route path="/templates"   element={<PrivateLayout><Templates /></PrivateLayout>} />
        <Route path="/support"     element={<PrivateLayout><SupportInbox /></PrivateLayout>} />
        <Route path="/reviews"     element={<PrivateLayout><Reviews /></PrivateLayout>} />
        <Route path="/coupons"     element={<PrivateLayout><Coupons /></PrivateLayout>} />
        <Route path="/catalogs"    element={<PrivateLayout><Catalogs /></PrivateLayout>} />
        <Route path="/enquiries"   element={<PrivateLayout><BulkEnquiries /></PrivateLayout>} />
        <Route path="/enquiry-templates" element={<PrivateLayout><EnquiryTemplates /></PrivateLayout>} />
        <Route path="/wishlists"   element={<PrivateLayout><Wishlists /></PrivateLayout>} />
        <Route path="/bundles"     element={<PrivateLayout><Bundles /></PrivateLayout>} />
        <Route path="/admin"       element={<SuperAdmin />} />
        <Route path="*"            element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
