import { Link } from 'react-router-dom';
import logo from '../assets/logo.png';

// Slim header for standalone public pages (offers, tickets)
export default function PublicHeader({ children }) {
  return (
    <header className="sticky top-0 z-30 bg-[#FBF8F1]/90 backdrop-blur border-b border-[#E8E1D0]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/" aria-label="Ifrutico home"><img src={logo} alt="Ifrutico" className="h-10 w-auto" /></Link>
        {children}
      </div>
    </header>
  );
}
