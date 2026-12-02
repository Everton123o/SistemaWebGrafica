import React, { useState } from 'react';
import { useCatalog, useNavigation } from '../../context/useApp';
import { ProductCard } from './ProductCard';
import { Flame, Sparkles, Trophy, Heart, ArrowRight } from 'lucide-react';

export function ProductShowcase() {
  const { services, servicesLoading, servicesError, reloadServices } = useCatalog();
  const { navigateTo } = useNavigation();
  const activeServices = services.filter(service => !service.inactive);
  const [activeTab, setActiveTab] = useState('mais-vendidos');

  const tabs = [
    { id: 'mais-vendidos', label: 'Mais Vendidos', icon: Trophy },
    { id: 'destaques-insta', label: 'Destaques Instagram @printpro', icon: Flame },
    { id: 'comunicacao-visual', label: 'Comunicação Visual & Banners', icon: Sparkles },
    { id: 'adesivos', label: 'Adesivos & Lacres', icon: Heart }
  ];

  const getFilteredServices = () => {
    if (activeTab === 'mais-vendidos') {
      const popularServices = activeServices.filter(s => s.popular);
      return popularServices.length > 0 ? popularServices : activeServices;
    } else if (activeTab === 'destaques-insta') {
      return activeServices.filter(s => s.category === 'Brindes & Copos' || s.category === 'Adesivos & Rótulos');
    } else if (activeTab === 'comunicacao-visual') {
      return activeServices.filter(s => s.category === 'Banners & Lonas' || s.category === 'Comunicação Visual');
    } else if (activeTab === 'adesivos') {
      return activeServices.filter(s => s.category === 'Adesivos & Rótulos');
    }
    return activeServices;
  };

  const displayedServices = getFilteredServices();

  return (
    <section className="w-full my-12">
      {/* Title & Tabs */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            Produtos em Destaque
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Os materiais gráficos mais solicitados em Delmiro Gouveia e região
          </p>
        </div>

        {/* Tab Filters */}
        <div className="flex items-center gap-1.5 p-1 bg-gray-100 rounded-2xl overflow-x-auto max-w-full">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                type="button"
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-brand-navy shadow-sm'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-brand-magenta' : 'text-gray-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid of Products */}
      {servicesLoading ? (
        <div role="status" className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-gray-500">
          Carregando produtos em destaque...
        </div>
      ) : servicesError ? (
        <div role="alert" className="bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-3">
          <p className="text-sm font-bold text-rose-700">{servicesError}</p>
          <button
            type="button"
            onClick={reloadServices}
            className="px-4 py-2 rounded-xl bg-brand-navy hover:bg-brand-dark text-white text-xs font-bold transition"
          >
            Tentar novamente
          </button>
        </div>
      ) : displayedServices.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {displayedServices.map((service) => (
            <ProductCard key={service.id} service={service} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center space-y-3">
          <p className="text-sm font-bold text-gray-800">
            Nenhum produto cadastrado nesta categoria ainda.
          </p>
          <button
            type="button"
            onClick={() => navigateTo('catalogo')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-navy hover:bg-brand-dark text-white text-xs font-bold transition"
          >
            <span>Ver Catálogo Completo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </section>
  );
}
