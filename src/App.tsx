import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { DestinationsPage } from './pages/DestinationsPage';
import { DestinationDetailPage } from './pages/DestinationDetailPage';
import { ListingsPage } from './pages/ListingsPage';
import { BusinessDetailPage } from './pages/BusinessDetailPage';
import { ItineraryPlannerPage } from './pages/ItineraryPlannerPage';
import { TouristDashboardPage } from './pages/TouristDashboardPage';
import { BusinessDashboardPage } from './pages/BusinessDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-[#F7F5F0] text-[#17211B]">
          <Navbar />
          <div className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/destinations" element={<DestinationsPage />} />
              <Route path="/destinations/:slug" element={<DestinationDetailPage />} />
              <Route path="/listings" element={<ListingsPage />} />
              <Route path="/businesses/:slug" element={<BusinessDetailPage />} />
              <Route path="/itinerary" element={<ItineraryPlannerPage />} />
              <Route path="/tourist-dashboard" element={<TouristDashboardPage />} />
              <Route path="/business-dashboard" element={<BusinessDashboardPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="*" element={<HomePage />} />
            </Routes>
          </div>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
