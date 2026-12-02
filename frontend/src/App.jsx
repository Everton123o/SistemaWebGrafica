import React from 'react';
import { AppProvider } from './context/AppContext';
import { useAuth, useNavigation } from './context/useApp';
import { GivTopBar } from './components/layout/GivTopBar';
import { GivHeader } from './components/layout/GivHeader';
import { GivNavbar } from './components/layout/GivNavbar';
import { GivFooter } from './components/layout/GivFooter';
import { ToastContainer } from './components/common/Toast';

// Auth Pages
import { Login } from './pages/auth/Login';
import { Cadastro } from './pages/auth/Cadastro';

// Client Pages
import { LojaHome } from './pages/client/LojaHome';
import { Catalogo } from './pages/client/Catalogo';
import { NovoPedido } from './pages/client/NovoPedido';
import { MeusPedidos } from './pages/client/MeusPedidos';
import { DetalhesPedidoCliente } from './pages/client/DetalhesPedidoCliente';
import { Carrinho } from './pages/client/Carrinho';

// Responsável Pages
import { DashboardResponsavel } from './pages/responsavel/DashboardResponsavel';
import { PedidosResponsavel } from './pages/responsavel/PedidosResponsavel';
import { AnalisePedido } from './pages/responsavel/AnalisePedido';
import { ProducaoResponsavel } from './pages/responsavel/ProducaoResponsavel';

// Admin Pages
import { DashboardAdmin } from './pages/admin/DashboardAdmin';
import { AdminUsuarios } from './pages/admin/AdminUsuarios';
import { AdminClientes } from './pages/admin/AdminClientes';
import { AdminServicos } from './pages/admin/AdminServicos';
import { AdminPrecos } from './pages/admin/AdminPrecos';

function MainRouter() {
  const { currentUser, authLoading } = useAuth();
  const { currentView, navigateTo, ROLE_HOME_VIEW } = useNavigation();
  if (authLoading) return <div role="status" className="p-8 text-center">Verificando sessão...</div>;
  const publicViews = ['home', 'catalogo', 'login', 'cadastro'];
  if (!currentUser && !publicViews.includes(currentView)) {
    return (
      <>
        <Login />
        <ToastContainer />
      </>
    );
  }
  const isBlocked =
    (currentView.startsWith('admin-') && currentUser?.role !== 'ADMINISTRADOR') ||
    (currentView.startsWith('resp-') && !['RESPONSAVEL_GRAFICA', 'ADMINISTRADOR'].includes(currentUser?.role));
  const homeViewForRole = ROLE_HOME_VIEW[currentUser?.role] || 'home';

  const renderCurrentView = () => {
    if (isBlocked) {
      return (
        <div role="alert" className="max-w-lg mx-auto my-12 bg-white rounded-2xl border border-rose-200 p-8 text-center shadow-sm space-y-4">
          <h2 className="text-lg font-black text-gray-900">Acesso restrito ao perfil autorizado</h2>
          <p className="text-xs text-gray-600">
            Seu perfil atual não possui permissão para visualizar esta página.
          </p>
          <button
            type="button"
            onClick={() => navigateTo(homeViewForRole)}
            className="px-5 py-2.5 rounded-xl bg-brand-navy hover:bg-brand-dark text-white text-xs font-bold transition shadow-sm"
          >
            Voltar ao painel inicial
          </button>
        </div>
      );
    }

    switch (currentView) {
      // Client views
      case 'home':
        return <LojaHome />;
      case 'catalogo':
        return <Catalogo />;
      case 'novo-pedido':
        return <NovoPedido />;
      case 'meus-pedidos':
        return <MeusPedidos />;
      case 'detalhes-pedido-cliente':
        return <DetalhesPedidoCliente />;
      case 'carrinho':
        return <Carrinho />;

      // Responsável da Gráfica views
      case 'resp-dashboard':
        return <DashboardResponsavel />;
      case 'resp-pedidos':
        return <PedidosResponsavel />;
      case 'resp-analise':
        return <AnalisePedido />;
      case 'resp-producao':
        return <ProducaoResponsavel />;

      // Administrador views
      case 'admin-dashboard':
        return <DashboardAdmin />;
      case 'admin-usuarios':
        return <AdminUsuarios />;
      case 'admin-clientes':
        return <AdminClientes />;
      case 'admin-servicos':
        return <AdminServicos />;
      case 'admin-precos':
        return <AdminPrecos />;

      default:
        return <LojaHome />;
    }
  };

  // Auth screens are standalone, without the store header/navbar/footer
  if (currentView === 'login' || currentView === 'cadastro') {
    return (
      <>
        {currentView === 'login' ? <Login /> : <Cadastro />}
        <ToastContainer />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] text-gray-900 font-sans selection:bg-brand-cyan selection:text-white">
      {/* 1. Yellow Promotional Top Bar (GIV Online style) */}
      <GivTopBar />

      {/* 2. Main Header with Brand Logo and Search */}
      <GivHeader />

      {/* 3. Navigation Bar with Mega Menu and Role links */}
      <GivNavbar />

      {/* 4. Page Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {renderCurrentView()}
      </main>

      {/* 5. Complete Footer */}
      <GivFooter />

      {/* 6. Toast Notification Manager */}
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainRouter />
    </AppProvider>
  );
}
