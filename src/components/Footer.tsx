import React from 'react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#163829] text-stone-200 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-10 border-b border-white/15">
          <div className="md:col-span-2">
            <Link to="/" className="font-display text-2xl font-semibold text-white">
              TourNest
            </Link>
            <p className="mt-3 text-sm text-stone-300 max-w-md leading-relaxed">
              Connecting travelers directly with family-run stays, mountain naturalists, local
              kitchens, and craft workshops across India.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Regions</h4>
            <ul className="space-y-2 text-sm text-stone-300">
              <li>
                <Link to="/destinations/coorg" className="hover:text-white transition-colors">
                  Coorg (Kodagu)
                </Link>
              </li>
              <li>
                <Link to="/destinations/ladakh" className="hover:text-white transition-colors">
                  Leh & Ladakh
                </Link>
              </li>
              <li>
                <Link to="/destinations/hampi" className="hover:text-white transition-colors">
                  Hampi & Anegundi
                </Link>
              </li>
              <li>
                <Link to="/destinations/wayanad" className="hover:text-white transition-colors">
                  Wayanad
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Account & Hosting</h4>
            <ul className="space-y-2 text-sm text-stone-300">
              <li>
                <Link to="/tourist-dashboard" className="hover:text-white transition-colors">
                  Your Bookings
                </Link>
              </li>
              <li>
                <Link to="/itinerary" className="hover:text-white transition-colors">
                  Trip Planner
                </Link>
              </li>
              <li>
                <Link to="/business-dashboard" className="hover:text-white transition-colors">
                  List Your Place
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-300">
          <p>© {new Date().getFullYear()} TourNest. Independent stays & local guides across India.</p>
          <p>Maps powered by OpenStreetMap contributors.</p>
        </div>
      </div>
    </footer>
  );
};
