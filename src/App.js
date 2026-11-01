import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import DonateFood from './pages/DonateFood';
import ReceiveFood from './pages/ReceiveFood';
import DonorDashboard from './pages/DonorDashboard';
import NGODashboard from './pages/NGODashboard';
import VolunteerDashboard from "./pages/VolunteerDashboard";
import Rewards from './pages/Rewards';
import Profile from "./pages/Profile";
import VolunteerListPage from "./pages/VolunteerListPage";
import VolunteerProfilePage from "./pages/VolunteerProfilePage";
import { getCurrentUser } from "./api";

function ProtectedRoute({ children }) {
  const user = getCurrentUser();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function App() {
  return (
    <div className="min-h-screen bg-[#FFF8DC]">
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          {/* Protected Routes (require authenticated session) */}
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/donate" element={<ProtectedRoute><DonateFood /></ProtectedRoute>} />
          <Route path="/receive" element={<ProtectedRoute><ReceiveFood /></ProtectedRoute>} />
          <Route path="/donor" element={<ProtectedRoute><DonorDashboard /></ProtectedRoute>} />
          <Route path="/receiver" element={<ProtectedRoute><NGODashboard /></ProtectedRoute>} />
          <Route path="/volunteer" element={<ProtectedRoute><VolunteerDashboard /></ProtectedRoute>} />
          <Route path="/rewards" element={<ProtectedRoute><Rewards /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/volunteer-list" element={<ProtectedRoute><VolunteerListPage /></ProtectedRoute>} />
          <Route path="/volunteer-profile/:id" element={<ProtectedRoute><VolunteerProfilePage /></ProtectedRoute>} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
