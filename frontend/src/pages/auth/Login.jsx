import React, { useState } from 'react';
import { useAuth, useNavigation } from '../../context/useApp';
import { AuthLayout } from '../../components/auth/AuthLayout';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  LoaderCircle,
  CircleAlert,
  ArrowLeft,
  MessageCircle
} from 'lucide-react';

function TextField({ icon: Icon, type = 'text', value, onChange, placeholder, autoComplete, rightSlot, hasError }) {
  return (
    <div
      className={`flex items-center gap-2.5 h-12 px-3 rounded-md border bg-white transition focus-within:ring-2 ${
        hasError
          ? 'border-rose-300 focus-within:border-rose-400 focus-within:ring-rose-100'
          : 'border-gray-200 focus-within:border-giv-purple focus-within:ring-giv-purple/15'
      }`}
    >
      <Icon className="w-4 h-4 text-gray-400 shrink-0" />
      <input
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="flex-1 min-w-0 h-full bg-transparent text-sm text-gray-900 placeholder:text-gray-400 outline-none"
      />
      {rightSlot}
    </div>
  );
}

function PrimaryButton({ loading, children }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="w-full h-12 rounded-full bg-giv-purple hover:bg-[#5a1699] active:scale-[0.99] disabled:opacity-70 disabled:cursor-wait text-white text-sm font-semibold shadow-sm transition flex items-center justify-center gap-2"
    >
      {loading && <LoaderCircle className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}

function ErrorMessage({ message }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-md bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
      <CircleAlert className="w-4 h-4 shrink-0 mt-px" />
      <span>{message}</span>
    </div>
  );
}

export function Login() {
  const { login } = useAuth();
  const { navigateTo } = useNavigation();

  // 'login' | 'recover'
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setPassword('');
    setShowPassword(false);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!isValidEmail(email)) return setError('Digite um e-mail válido.');
    if (!password) return setError('Digite sua senha.');
    setLoading(true);
    setError('');
    try {
      const result = await login(email, password);
      if (!result.ok) setError(result.error);
    } finally { setLoading(false); }
  };

  const passwordToggle = (
    <button
      type="button"
      onClick={() => setShowPassword(v => !v)}
      className="p-1 text-gray-400 hover:text-gray-600 transition"
      title={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
    >
      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
    </button>
  );

  return (
    <AuthLayout onLogoClick={() => navigateTo('home')}>
      <main className="flex-1 w-full max-w-[434px] mx-auto px-4 py-10 sm:py-12">
        {mode === 'login' && (
          <>
            <h1 className="text-center text-lg font-semibold text-gray-900 mb-2">Acesse sua conta</h1>
            <p className="text-center text-xs text-gray-500 mb-6">
              Entre com seu e-mail e senha cadastrados na PrintPro Gráfica
            </p>

            <form onSubmit={handleLogin} className="space-y-3" noValidate>
              <TextField
                icon={Mail}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Digite seu E-mail"
                autoComplete="email"
                hasError={!!error}
              />
              <TextField
                icon={Lock}
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Digite sua Senha"
                autoComplete="current-password"
                rightSlot={passwordToggle}
                hasError={!!error}
              />

              <ErrorMessage message={error} />

              <div className="pt-1">
                <PrimaryButton loading={loading}>{loading ? 'Acessando...' : 'Acessar'}</PrimaryButton>
              </div>
            </form>

            <div className="text-center mt-5">
              <button
                type="button"
                onClick={() => switchMode('recover')}
                className="text-sm text-gray-500 hover:text-gray-800 hover:underline transition"
              >
                Esqueci minha senha
              </button>
            </div>

            <p className="text-center text-sm text-gray-700 mt-8">
              Novo por aqui?{' '}
              <button
                type="button"
                onClick={() => navigateTo('cadastro')}
                className="font-semibold text-giv-purple hover:underline"
              >
                Criar minha conta
              </button>
            </p>
          </>
        )}

        {mode === 'recover' && (
          <>
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 mb-6 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar para o login
            </button>

            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 space-y-4 text-center">
              <h1 className="text-lg font-semibold text-gray-900">Recuperação de senha</h1>
              <p className="text-xs text-gray-600 leading-relaxed">
                Para redefinir sua senha com segurança, entre em contato com o atendimento da PrintPro Gráfica informando o e-mail da sua conta.
              </p>

              <div className="space-y-2.5 pt-2">
                <a
                  href="https://wa.me/5582998244632?text=Ol%C3%A1%2C%20preciso%20redefinir%20minha%20senha%20na%20PrintPro%20Gr%C3%A1fica."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-11 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition flex items-center justify-center gap-2 shadow-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Solicitar via WhatsApp</span>
                </a>

                <a
                  href="mailto:contato@printprografica.com.br?subject=Redefini%C3%A7%C3%A3o%20de%20senha%20PrintPro"
                  className="w-full h-11 rounded-full bg-white hover:bg-gray-100 border border-gray-300 text-gray-800 text-sm font-semibold transition flex items-center justify-center gap-2"
                >
                  <Mail className="w-4 h-4" />
                  <span>Enviar e-mail ao suporte</span>
                </a>
              </div>
            </div>
          </>
        )}
      </main>
    </AuthLayout>
  );
}
