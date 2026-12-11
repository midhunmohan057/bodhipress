import { useState } from 'react'
import MobileMenu from './MobileMenu'

export default function Header() {
  const [isMobileOpen, setIsMobileOpen] = useState(false)

  return (
    <>
      <header className="relative border-b border-white/75 bg-white/75 backdrop-blur-2xl sticky top-0 z-40 shadow-[0_10px_35px_rgba(15,23,42,0.06)] overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-r from-transparent via-cyan-400/20 to-transparent blur-xl" />

        <div className="relative z-10 max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          
          {/* Logo */}
          <a href="/" className="flex items-center gap-3 group">
            <img
              src="/images/bodhipress-logo.png"
              alt="Bodhi Press Foundation Logo"
              className="h-10 w-auto object-contain shrink-0"
            />
            <div className="font-serif font-bold text-lg leading-tight uppercase tracking-wide text-gray-900">
              Bodhi Press <br /> Foundation
            </div>
          </a>
          
          {/* Desktop Navigation */}
          <nav className="hidden md:flex space-x-8 text-sm font-semibold text-gray-700">
            <a
              href="https://theambedkarianchronicle.in"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-blue-700 transition"
            >
              The Ambedkarian Chronicle
            </a>
            <a
              href="https://theambedkarianchronicle.in/Team"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-blue-700 transition"
            >
              Team
            </a>
          </nav>

          {/* Desktop Actions & Mobile Hamburger Trigger */}
          <div className="flex items-center gap-4">
            <a
              href="https://theambedkarianchronicle.in/subscribe"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center justify-center bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 hover:from-blue-900 hover:to-indigo-800 text-white px-5 py-2.5 rounded-xl font-bold text-sm border border-white/25 shadow-[0_8px_22px_rgba(29,78,216,0.24)] transition cursor-pointer"
            >
              Support Us
            </a>

            {/* Hamburger Button */}
            <button 
              onClick={() => setIsMobileOpen(true)}
              className="md:hidden text-gray-700 hover:text-gray-900 p-2 focus:outline-none cursor-pointer"
              aria-label="Open Menu"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
              </svg>
            </button>
          </div>

        </div>
      </header>

      <MobileMenu isOpen={isMobileOpen} onClose={() => setIsMobileOpen(false)} />
    </>
  )
}