import React, { useState } from 'react';
import { useAuth, useCatalog, useNavigation, useOrders } from '../../context/useApp';
import {
  Menu,
  X,
  ChevronDown,
  Sparkles,
  Layers,
  FileText,
  Tag,
  Coffee,
  Shield,
  Wrench,
  DollarSign,
  Users,
  Grid,
  Home
} from 'lucide-react';

export function GivNavbar() {
  const { currentRole } = useAuth();
  const { currentView, navigateTo } = useNavigation();
  const { services, servicesLoading, servicesError, reloadServices } = useCatalog();
  const { orders } = useOrders();
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Group services by category for mega menu
  const activeServices = services.filter(service => !service.inactive);
  const categories = Array.from(new Set(activeServices.map(s => s.category)));

  const handleNav = (view, params = {}) => {
    setMobileMenuOpen(false);
    setMegaMenuOpen(false);
    navigateTo(view, params);
  };

  const handleOpenNextAnalysis = () => {
    const nextOrder = orders.find(o => o.status === 'EM_ANALISE') || orders[0];
    if (nextOrder) {
      handleNav('resp-analise', { orderId: nextOrder.id });
    } else {
      handleNav('resp-pedidos');
    }
  };

  const renderDesktopLinks = () => {
    if (currentRole === 'CLIENTE') {
      return (
        <div className="hidden md:flex items-center gap-1 ml-2">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className={`px-3 py-2 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 ${
              currentView === 'home'
                ? 'text-brand-yellow font-bold bg-white/10'
                : 'text-gray-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>Início</span>
          </button>
          <button
            type="button"
            onClick={() => handleNav('catalogo')}
            className={`px-3 py-2 rounded-lg transition whitespace-nowrap ${
              currentView === 'catalogo'
                ? 'text-brand-yellow font-bold bg-white/10'
                : 'text-gray-300 hover:text-white hover:bg-white/5'
            }`}
          >
            Catálogo Completo
          </button>
          <button
            type="button"
            onClick={() => handleNav('meus-pedidos')}
            className={`px-3 py-2 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 ${
              currentView === 'meus-pedidos' || currentView === 'detalhes-pedido-cliente'
                ? 'text-brand-yellow font-bold bg-white/10'
                : 'text-gray-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <span>Meus Pedidos</span>
          </button>
          <button
            type="button"
            onClick={() => handleNav('catalogo', { category: 'Adesivos & Rótulos' })}
            className="px-3 py-2 rounded-lg text-gray-300 hover:text-white hover:bg-white/5 transition whitespace-nowrap"
          >
            Adesivos & Lacres
          </button>
          <button
            type="button"
            onClick={() => handleNav('catalogo', { category: 'Brindes & Copos' })}
            className="px-3 py-2 rounded-lg text-pink-400 hover:text-white hover:bg-white/5 transition whitespace-nowrap flex items-center gap-1 font-semibold"
          >
            <Coffee className="w-3.5 h-3.5" />
            <span>Copos & Brindes</span>
          </button>
          <button
            type="button"
            onClick={() => handleNav('catalogo', { category: 'Banners & Lonas' })}
            className="px-3 py-2 rounded-lg text-gray-300 hover:text-white hover:bg-white/5 transition whitespace-nowrap"
          >
            Banners & Fachadas
          </button>
          <button
            type="button"
            onClick={() => handleNav('catalogo', { category: 'Cartão de Visita' })}
            className="px-3 py-2 rounded-lg text-gray-300 hover:text-white hover:bg-white/5 transition whitespace-nowrap"
          >
            Cartões de Visita
          </button>
        </div>
      );
    }

    if (currentRole === 'RESPONSAVEL_GRAFICA') {
      return (
        <div className="hidden md:flex items-center gap-1 ml-2">
          <button
            type="button"
            onClick={() => handleNav('resp-dashboard')}
            className={`px-3 py-2 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 ${
              currentView === 'resp-dashboard'
                ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40'
                : 'text-gray-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Grid className="w-3.5 h-3.5 text-amber-400" />
            <span>Dashboard Operador</span>
          </button>
          <button
            type="button"
            onClick={() => handleNav('resp-pedidos')}
            className={`px-3 py-2 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 ${
              currentView === 'resp-pedidos'
                ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40'
                : 'text-gray-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-amber-400" />
            <span>Fila de Pedidos & Validação</span>
          </button>
          <button
            type="button"
            onClick={handleOpenNextAnalysis}
            className={`px-3 py-2 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 ${
              currentView === 'resp-analise'
                ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40'
                : 'text-gray-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Wrench className="w-3.5 h-3.5 text-brand-cyan" />
            <span>Análise de Pré-Impressão</span>
          </button>
          <button
            type="button"
            onClick={() => handleNav('resp-producao')}
            className={`px-3 py-2 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 ${
              currentView === 'resp-producao'
                ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40'
                : 'text-gray-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-emerald-400" />
            <span>Acompanhar Produção</span>
          </button>
        </div>
      );
    }

    return (
      <div className="hidden md:flex items-center gap-1 ml-2">
        <button
          type="button"
          onClick={() => handleNav('admin-dashboard')}
          className={`px-3 py-2 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 ${
            currentView === 'admin-dashboard'
              ? 'bg-purple-500/20 text-purple-300 font-bold border border-purple-500/40'
              : 'text-gray-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <Grid className="w-3.5 h-3.5 text-purple-400" />
          <span>Dashboard Admin</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('admin-usuarios')}
          className={`px-3 py-2 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 ${
            currentView === 'admin-usuarios'
              ? 'bg-purple-500/20 text-purple-300 font-bold border border-purple-500/40'
              : 'text-gray-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <Shield className="w-3.5 h-3.5 text-purple-400" />
          <span>Gerenciar Usuários</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('admin-clientes')}
          className={`px-3 py-2 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 ${
            currentView === 'admin-clientes'
              ? 'bg-purple-500/20 text-purple-300 font-bold border border-purple-500/40'
              : 'text-gray-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <Users className="w-3.5 h-3.5 text-purple-400" />
          <span>Gerenciar Clientes</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('admin-servicos')}
          className={`px-3 py-2 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 ${
            currentView === 'admin-servicos'
              ? 'bg-purple-500/20 text-purple-300 font-bold border border-purple-500/40'
              : 'text-gray-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <Tag className="w-3.5 h-3.5 text-purple-400" />
          <span>Serviços & Requisitos</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('admin-precos')}
          className={`px-3 py-2 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 ${
            currentView === 'admin-precos'
              ? 'bg-purple-500/20 text-purple-300 font-bold border border-purple-500/40'
              : 'text-gray-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <DollarSign className="w-3.5 h-3.5 text-purple-400" />
          <span>Configurar Preços & Margens</span>
        </button>
      </div>
    );
  };

  const renderMobileMenuLinks = () => {
    if (currentRole === 'RESPONSAVEL_GRAFICA') {
      return (
        <>
          <button type="button" onClick={() => handleNav('resp-dashboard')} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 font-semibold">Dashboard Operador</button>
          <button type="button" onClick={() => handleNav('resp-pedidos')} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 font-semibold">Fila de Pedidos & Validação</button>
          <button type="button" onClick={handleOpenNextAnalysis} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 font-semibold">Análise de Pré-Impressão</button>
          <button type="button" onClick={() => handleNav('resp-producao')} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 font-semibold">Acompanhar Produção</button>
        </>
      );
    }

    if (currentRole === 'ADMINISTRADOR') {
      return (
        <>
          <button type="button" onClick={() => handleNav('admin-dashboard')} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 font-semibold">Dashboard Admin</button>
          <button type="button" onClick={() => handleNav('admin-usuarios')} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 font-semibold">Gerenciar Usuários</button>
          <button type="button" onClick={() => handleNav('admin-clientes')} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 font-semibold">Gerenciar Clientes</button>
          <button type="button" onClick={() => handleNav('admin-servicos')} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 font-semibold">Serviços & Requisitos</button>
          <button type="button" onClick={() => handleNav('admin-precos')} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 font-semibold">Configurar Preços & Margens</button>
          <button type="button" onClick={() => handleNav('resp-pedidos')} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 font-semibold">Fila de Pedidos</button>
        </>
      );
    }

    return (
      <>
        <button type="button" onClick={() => handleNav('home')} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 font-semibold">Início</button>
        <button type="button" onClick={() => handleNav('catalogo')} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 font-semibold">Catálogo Completo</button>
        <button type="button" onClick={() => handleNav('meus-pedidos')} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 font-semibold">Meus Pedidos</button>
        <button type="button" onClick={() => handleNav('catalogo', { category: 'Adesivos & Rótulos' })} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10">Adesivos & Lacres</button>
        <button type="button" onClick={() => handleNav('catalogo', { category: 'Brindes & Copos' })} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10 text-pink-300 font-semibold">Copos & Brindes</button>
        <button type="button" onClick={() => handleNav('catalogo', { category: 'Banners & Lonas' })} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10">Banners & Fachadas</button>
        <button type="button" onClick={() => handleNav('catalogo', { category: 'Cartão de Visita' })} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/10">Cartões de Visita</button>
      </>
    );
  };

  return (
    <nav className="w-full bg-[#263C75] text-white border-b border-gray-800 text-xs font-medium relative z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between py-1">
          <div className="flex items-center gap-2 w-full md:w-auto justify-between md:justify-start">
            {/* Main Category Mega-Menu Trigger */}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setMegaMenuOpen(!megaMenuOpen);
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-brand-navy hover:bg-brand-navy/80 text-white font-bold transition whitespace-nowrap"
            >
              <Menu className="w-4 h-4 text-brand-cyan" />
              <span>Todos os Produtos</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>

            {/* Mobile Hamburger Toggle */}
            <button
              type="button"
              onClick={() => {
                setMegaMenuOpen(false);
                setMobileMenuOpen(prev => !prev);
              }}
              className="md:hidden flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold transition"
              aria-expanded={mobileMenuOpen}
              aria-label="Abrir menu de navegação"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span>Menu</span>
            </button>

            {renderDesktopLinks()}
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/10 py-2 space-y-1">
            {renderMobileMenuLinks()}
          </div>
        )}
      </div>

      {/* Mega Menu Dropdown */}
      {megaMenuOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/40 z-20"
            onClick={() => setMegaMenuOpen(false)}
          />
          <div className="absolute top-full left-0 right-0 bg-white text-gray-900 border-b border-gray-200 shadow-2xl p-6 z-30">
            <div className="max-w-7xl mx-auto">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3 mb-4">
                <h3 className="font-bold text-gray-900 text-sm flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-brand-cyan" />
                  Todos os Departamentos Gráficos
                </h3>
                <span className="text-xs text-gray-500">
                  Impressão Digital, Offset e Brindes Personalizados
                </span>
              </div>

              {servicesLoading ? (
                <p role="status" className="text-xs text-gray-500 py-4 text-center">
                  Carregando departamentos e serviços...
                </p>
              ) : servicesError ? (
                <div role="alert" className="py-4 text-center space-y-2">
                  <p className="text-xs font-semibold text-rose-700">{servicesError}</p>
                  <button
                    type="button"
                    onClick={reloadServices}
                    className="px-3 py-1.5 rounded-lg bg-brand-navy text-white text-xs font-bold"
                  >
                    Tentar novamente
                  </button>
                </div>
              ) : categories.length === 0 ? (
                <p className="text-xs text-gray-500 py-4 text-center">
                  Nenhum serviço ativo cadastrado no momento.
                </p>
              ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                {categories.map((category) => {
                  const catServices = activeServices.filter(s => s.category === category);
                  return (
                    <div key={category} className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-brand-navy border-b border-gray-100 pb-1">
                        {category}
                      </h4>
                      <ul className="space-y-1.5">
                        {catServices.map(service => (
                          <li key={service.id}>
                            <button
                              type="button"
                              onClick={() => handleNav('novo-pedido', { serviceId: service.id })}
                              className="text-xs text-gray-600 hover:text-brand-navy hover:font-bold transition text-left flex items-center justify-between w-full group"
                            >
                              <span>{service.name}</span>
                              <span className="text-[10px] text-gray-400 opacity-0 group-hover:opacity-100 transition">
                                Tamanho P · R$ {service.priceFrom.toFixed(2).replace('.', ',')}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
              )}
            </div>
          </div>
        </>
      )}
    </nav>
  );
}
