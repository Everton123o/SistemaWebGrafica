import React from 'react';
import { useCatalog, useNavigation } from '../../context/useApp';
import {
  CreditCard,
  FileSpreadsheet,
  Stamp,
  Coffee,
  Flag,
  Folder,
  IdCard,
  ChevronRight
} from 'lucide-react';

export function CategoryMiniBanners() {
  const { services } = useCatalog();
  const { navigateTo } = useNavigation();
  const activeServices = services.filter(s => !s.inactive);

  const categories = [
    {
      name: 'Cartões de Visita',
      category: 'Cartão de Visita',
      icon: CreditCard,
      badge: 'A partir R$ 43,90',
      bg: 'from-blue-600 to-indigo-700'
    },
    {
      name: 'Adesivos & Lacres',
      category: 'Adesivos & Rótulos',
      icon: Stamp,
      badge: 'Anti-Violação',
      bg: 'from-cyan-600 to-teal-700'
    },
    {
      name: 'Banners & Lonas',
      category: 'Banners & Lonas',
      icon: Flag,
      badge: 'Produção 24h',
      bg: 'from-amber-500 to-orange-600'
    },
    {
      name: 'Copos & Brindes',
      category: 'Brindes & Copos',
      icon: Coffee,
      badge: 'Exclusivo DG',
      bg: 'from-pink-600 to-rose-700'
    },
    {
      name: 'Folhetos & Flyers',
      category: 'Folhetos',
      icon: FileSpreadsheet,
      badge: 'Milheiro Econômico',
      bg: 'from-emerald-600 to-teal-800'
    },
    {
      name: 'Wind Banners',
      category: 'Banners & Lonas',
      keyword: 'wind',
      icon: Flag,
      badge: 'Kit Completo',
      bg: 'from-purple-600 to-indigo-800'
    },
    {
      name: 'Pastas Corporativas',
      category: 'Papelaria Corporativa',
      icon: Folder,
      badge: 'Com Orelha',
      bg: 'from-slate-700 to-gray-900'
    },
    {
      name: 'Crachás & PVC',
      category: 'Identificação & PVC',
      icon: IdCard,
      badge: '0.76mm Rígido',
      bg: 'from-blue-700 to-cyan-800'
    }
  ];

  const handleCategoryClick = (cat) => {
    if (cat.keyword) {
      const match = activeServices.find(s => s.name.toLowerCase().includes(cat.keyword));
      if (match) {
        navigateTo('novo-pedido', { serviceId: match.id });
        return;
      }
    }
    navigateTo('catalogo', { category: cat.category });
  };

  return (
    <section className="w-full my-8">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base sm:text-lg font-black text-gray-900 tracking-tight flex items-center gap-2">
            Navegue por Departamentos Rápidos
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Clique no produto desejado para simular e iniciar seu pedido
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigateTo('catalogo')}
          className="text-xs font-bold text-brand-navy hover:text-brand-gold flex items-center gap-1 transition"
        >
          <span>Ver catálogo completo</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {categories.map((cat) => {
          const Icon = cat.icon;
          return (
            <button
              type="button"
              key={cat.name}
              onClick={() => handleCategoryClick(cat)}
              className="group flex flex-col items-center p-3 rounded-2xl bg-white border border-gray-200/80 hover:border-brand-navy shadow-sm hover:shadow-md transition-all transform hover:-translate-y-1 text-center"
            >
              <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${cat.bg} text-white flex items-center justify-center shadow-sm group-hover:scale-110 transition duration-300`}>
                <Icon className="w-7 h-7" />
              </div>
              <span className="text-xs font-bold text-gray-800 mt-2.5 line-clamp-1 group-hover:text-brand-navy transition">
                {cat.name}
              </span>
              <span className="text-[10px] text-gray-400 font-medium mt-0.5">
                {cat.badge}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
