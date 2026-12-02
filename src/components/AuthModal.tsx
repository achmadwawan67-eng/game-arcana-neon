import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Mail, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { soundEngine } from '../lib/sound';

// --- Bagian UI Modal Autentikasi (Login & Buat Akun Baru) ---

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type AuthTab = 'login' | 'register';

export function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const { loginWithGoogle, loginWithEmail, registerWithEmail } = useAuth();
  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    setErrorMessage(null);
  }, [activeTab, isOpen]);

  if (!isOpen) return null;

  const validateEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleGoogleLogin = async () => {
    setErrorMessage(null);
    setIsSubmitting(true);
    soundEngine.playClick();
    try {
      await loginWithGoogle();
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (activeTab === 'register' && fullName.trim().length < 2) {
      setErrorMessage('Nama Lengkap minimal harus 2 karakter.');
      return;
    }

    if (!validateEmail(email)) {
      setErrorMessage('Masukkan alamat email yang valid (contoh: nama@email.com).');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password minimal harus 6 karakter.');
      return;
    }

    setIsSubmitting(true);
    soundEngine.playClick();

    try {
      if (activeTab === 'register') {
        await registerWithEmail(fullName, email, password);
      } else {
        await loginWithEmail(email, password);
      }
      setFullName('');
      setEmail('');
      setPassword('');
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Terjadi kendala saat autentikasi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-[#131A26] border border-white/12 shadow-2xl overflow-hidden">
        {/* Header Modal */}
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4 border-b border-white/8">
          <div>
            <h2 id="auth-modal-title" className="font-display text-xl font-bold text-white">
              {activeTab === 'login' ? 'Masuk ke SakuArcade' : 'Buat Akun Baru'}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Simpan skor tertinggi dan lanjutkan progres permainanmu.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal autentikasi"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/8 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Tab Switcher: Masuk / Buat Akun Baru */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0B0F17] border border-white/8">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('login');
              }}
              className={`py-2 px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'login'
                  ? 'bg-[#1A2333] text-white shadow-sm border border-white/10'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('register');
              }}
              className={`py-2 px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'register'
                  ? 'bg-[#1A2333] text-white shadow-sm border border-white/10'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Buat Akun Baru
            </button>
          </div>

          {/* Tombol Resmi Google Sign-In */}
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleGoogleLogin}
            className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 active:scale-[0.99] text-slate-900 font-semibold text-sm flex items-center justify-center gap-3 transition-all disabled:opacity-60 cursor-pointer"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Lanjutkan dengan Google</span>
          </button>

          {/* Pembatas */}
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-white/10" />
            <span className="text-xs text-slate-400">atau gunakan email</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          {/* Pesan Validasi / Error */}
          {errorMessage && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-xs text-rose-200 leading-relaxed"
            >
              {errorMessage}
            </div>
          )}

          {/* Form Email & Password */}
          <form onSubmit={handleSubmitForm} className="space-y-4" noValidate>
            {activeTab === 'register' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-fullname" className="block text-xs font-medium text-slate-300">
                  Nama Lengkap
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    autoComplete="name"
                    required
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#0B0F17] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300">
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  autoComplete="email"
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#0B0F17] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  autoComplete={activeTab === 'register' ? 'new-password' : 'current-password'}
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#0B0F17] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-semibold text-sm transition-all disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting
                ? 'Memproses...'
                : activeTab === 'login'
                  ? 'Masuk ke Akun'
                  : 'Daftar & Mulai Bermain'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
