import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { NavigationContext, ROLE_HOME_VIEW, VALID_VIEWS, getInitialView } from './contextRefs';

export function NavigationProvider({ children }) {
  const [currentView, setCurrentView] = useState(() => getInitialView());
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [selectedServiceId, setSelectedServiceId] = useState(null);
  const [catalogCategory, setCatalogCategory] = useState('TODOS');
  const [respOrderFilter, setRespOrderFilter] = useState('TODOS');

  useEffect(() => {
    const handleHashChange = () => {
      const hashView = window.location.hash.replace(/^#/, '');
      if (VALID_VIEWS.includes(hashView)) {
        setCurrentView(hashView);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateTo = useCallback((view, extraParams = {}) => {
    if (extraParams.orderId) setSelectedOrderId(extraParams.orderId);
    if (extraParams.serviceId) setSelectedServiceId(extraParams.serviceId);
    if (view === 'catalogo') {
      setCatalogCategory(extraParams.category || 'TODOS');
    }
    if (view === 'resp-pedidos') {
      setRespOrderFilter(extraParams.filter || 'TODOS');
    }
    if (typeof window !== 'undefined' && window.location.hash !== `#${view}`) {
      window.location.hash = view;
    }
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const value = useMemo(
    () => ({
      currentView,
      setCurrentView,
      navigateTo,
      selectedOrderId,
      setSelectedOrderId,
      selectedServiceId,
      setSelectedServiceId,
      catalogCategory,
      setCatalogCategory,
      respOrderFilter,
      setRespOrderFilter,
      ROLE_HOME_VIEW
    }),
    [
      currentView,
      navigateTo,
      selectedOrderId,
      selectedServiceId,
      catalogCategory,
      respOrderFilter
    ]
  );

  return (
    <NavigationContext.Provider value={value}>
      {children}
    </NavigationContext.Provider>
  );
}
