import { authApi, clientApi, userApi, serviceApi, orderApi, clearToken, saveToken, getToken, mapUser } from '../services/auth.js';
import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  INITIAL_SERVICES,
  INITIAL_ORDERS,
  INITIAL_USERS,
  INITIAL_CLIENTS,
  INITIAL_SETTINGS
} from '../data/mockData';

const AppContext = createContext();

const ROLE_HOME_VIEW = {
  CLIENTE: 'home',
  RESPONSAVEL_GRAFICA: 'resp-dashboard',
  ADMINISTRADOR: 'admin-dashboard'
};

const VALID_VIEWS = [
  'home', 'catalogo', 'novo-pedido', 'meus-pedidos', 'detalhes-pedido-cliente', 'carrinho',
  'resp-dashboard', 'resp-pedidos', 'resp-analise', 'resp-producao',
  'admin-dashboard', 'admin-usuarios', 'admin-clientes', 'admin-servicos', 'admin-precos',
  'login', 'cadastro'
];

const getInitialView = () => {
  if (typeof window === 'undefined') return 'home';
  const hashView = window.location.hash.replace(/^#/, '');
  return VALID_VIEWS.includes(hashView) ? hashView : 'home';
};

export function AppProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const currentRole = currentUser?.role || 'CLIENTE';

  // Navigation
  const [currentView, setCurrentView] = useState(getInitialView);
  const [selectedOrderId, setSelectedOrderId] = useState('PRP-1042');
  const [selectedServiceId, setSelectedServiceId] = useState(1);
  const [catalogCategory, setCatalogCategory] = useState('TODOS');
  const [respOrderFilter, setRespOrderFilter] = useState('TODOS');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Data states
  const [services, setServices] = useState(() => {
    return INITIAL_SERVICES;
  });
  const [servicesLoading, setServicesLoading] = useState(false);
  const [servicesError, setServicesError] = useState('');

  const [orders, setOrders] = useState(() => INITIAL_ORDERS);

  const [users, setUsers] = useState(() => INITIAL_USERS);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState('');

  const [clients, setClients] = useState(() => INITIAL_CLIENTS);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [clientsError, setClientsError] = useState('');

  const [settings, setSettings] = useState(() => {
    const saved = localStorage.getItem('printpro_settings');
    return saved ? JSON.parse(saved) : INITIAL_SETTINGS;
  });

  const [cart, setCart] = useState([]);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    let active = true;
    Object.keys(localStorage).filter((key) => key.startsWith('printpro_'))
      .forEach((key) => localStorage.removeItem(key));
    localStorage.removeItem('printpro_session');
    const restore = async () => {
      try {
        if (getToken()) {
          const user = mapUser(await authApi.me());
          if (active) {
            setCurrentUser(user);
            const currentHash = window.location.hash.replace(/^#/, '');
            if (!VALID_VIEWS.includes(currentHash) || currentHash === 'login' || currentHash === 'cadastro') {
              const homeView = ROLE_HOME_VIEW[user.role];
              setCurrentView(homeView);
              window.location.hash = homeView;
            }
          }
        }
      } catch { clearToken(); }
      finally { if (active) setAuthLoading(false); }
    };
    restore();
    const expired = () => { Object.keys(localStorage).filter((key) => key.startsWith('printpro_')).forEach((key) => localStorage.removeItem(key)); setCurrentUser(null); setCart([]); setOrders([]); setClients([]); setUsers([]); setCurrentView('login'); window.location.hash = 'login'; };
    const handleHashChange = () => {
      const hashView = window.location.hash.replace(/^#/, '');
      if (VALID_VIEWS.includes(hashView)) {
        setCurrentView(hashView);
      }
    };
    window.addEventListener('auth:expired', expired);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      active = false;
      window.removeEventListener('auth:expired', expired);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  useEffect(() => {
    if (!currentUser || !['ADMINISTRADOR', 'RESPONSAVEL_GRAFICA'].includes(currentUser.role)) return undefined;
    let active = true;
    setClientsLoading(true);
    setClientsError('');
    clientApi.list()
      .then((items) => { if (active) setClients(items); })
      .catch((error) => { if (active) setClientsError(error.message); })
      .finally(() => { if (active) setClientsLoading(false); });
    return () => { active = false; };
  }, [currentUser]);


  useEffect(() => {
    if (currentUser?.role !== 'ADMINISTRADOR') return undefined;
    let active = true;
    setUsersLoading(true);
    setUsersError('');
    userApi.list()
      .then((items) => { if (active) setUsers(items); })
      .catch((error) => { if (active) setUsersError(error.message); })
      .finally(() => { if (active) setUsersLoading(false); });
    return () => { active = false; };
  }, [currentUser]);


  useEffect(() => {
    let active = true;
    setServicesLoading(true);
    setServicesError('');
    serviceApi.list()
      .then((items) => {
        if (active && items.length > 0) setServices(items);
      })
      .catch((error) => {
        if (active) setServicesError(error.message);
      })
      .finally(() => {
        if (active) setServicesLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!currentUser) return undefined;
    let active = true;
    orderApi.list()
      .then((items) => {
        if (active && items.length > 0) setOrders(items);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [currentUser]);

  // Persist changes
  useEffect(() => {
    localStorage.setItem('printpro_services', JSON.stringify(services));
  }, [services]);

  useEffect(() => {
    localStorage.setItem('printpro_settings', JSON.stringify(settings));
  }, [settings]);

  // Toast helper
  const addToast = (message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4500);
  };

  const removeToast = (id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Navigation helpers
  const navigateTo = (view, extraParams = {}) => {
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
  };

  // Profiles come exclusively from the authenticated API response.


  const startSession = (result) => {
    const user = mapUser(result.user);
    saveToken(result.csrf_token, result.expires_in);
    setCurrentUser(user);
    setCart([]);
    navigateTo(ROLE_HOME_VIEW[user.role]);
  };

  const login = async (email, password) => {
    try {
      startSession(await authApi.login({ email: email.trim().toLowerCase(), password }));
      addToast('Login realizado com sucesso!');
      return { ok: true };
    } catch (error) { return { ok: false, error: error.message }; }
  };

  const register = async (data) => {
    try {
      startSession(await authApi.register({ ...data, birthDate: data.birthDate || null }));
      addToast('Conta criada com sucesso!');
      return { ok: true };
    } catch (error) { return { ok: false, error: error.message }; }
  };

  const logout = () => {
    authApi.logout().catch(() => {});
    clearToken();
    setCurrentUser(null);
    setCart([]);
    setOrders([]);
    setClients([]);
    setUsers([]);
    navigateTo('login');
    addToast('Você saiu da sua conta.', 'info');
  };

  // ==================== ORDER ACTIONS ====================

  // Client creates an order
  const createOrder = (orderData) => {
    const newId = `PRP-${1047 + orders.length}`;
    const newOrder = {
      id: newId,
      createdAt: new Date().toISOString(),
      status: 'EM_ANALISE',
      timeline: [
        { step: 'Pedido Criado', date: new Date().toLocaleString('pt-BR'), author: orderData.clientName, done: true },
        { step: 'Arte v1 Enviada', date: new Date().toLocaleString('pt-BR'), author: orderData.clientName, done: true },
        { step: 'Em Análise de Pré-Impressão', date: 'Aguardando fila técnica', author: 'Operador', done: false, active: true },
        { step: 'Aprovação Final da Arte', date: 'Pendente', author: 'Operador', done: false },
        { step: 'Liberado para Produção', date: 'Pendente', author: 'Responsável', done: false },
        { step: 'Finalizado para Retirada', date: 'Pendente', author: 'Expedição', done: false }
      ],
      artVersions: [
        {
          version: 1,
          filename: orderData.file?.name || 'arte_enviada.pdf',
          fileSize: orderData.file ? `${(orderData.file.size / (1024 * 1024)).toFixed(1)} MB` : '3.5 MB',
          uploadedAt: new Date().toISOString(),
          status: 'EM_ANALISE',
          previewUrl: orderData.filePreview || null
        }
      ],
      quotation: {
        materialCost: (orderData.totalValue * 0.4).toFixed(2),
        printCost: (orderData.totalValue * 0.3).toFixed(2),
        finishingCost: (orderData.totalValue * 0.1).toFixed(2),
        markup: (orderData.totalValue * 0.2).toFixed(2),
        total: orderData.totalValue,
        status: 'Calculado automaticamente'
      },
      ...orderData
    };

    setOrders(prev => [newOrder, ...prev]);
    setSelectedOrderId(newId);
    
    // Tenta persistir na API em segundo plano
    orderApi.create(newOrder)
      .then((saved) => {
        setOrders(prev => prev.map(o => o.id === newId ? saved : o));
        setSelectedOrderId(saved.id);
      })
      .catch(() => {});

    addToast(`Pedido #${newId} criado com sucesso! Arte enviada para pré-impressão.`, 'success');
    navigateTo('detalhes-pedido-cliente', { orderId: newId });
    return newId;
  };

  // Client submits correction (Arte v2 / v3)
  const submitClientCorrection = (orderId, newFile, note = '') => {
    setOrders(prev => prev.map(order => {
      if (order.id !== orderId) return order;

      const newVersionNum = order.artVersions.length + 1;
      const newVersion = {
        version: newVersionNum,
        filename: newFile?.name || `arte_corrigida_v${newVersionNum}.pdf`,
        fileSize: newFile ? `${(newFile.size / (1024 * 1024)).toFixed(1)} MB` : '4.2 MB',
        uploadedAt: new Date().toISOString(),
        status: 'EM_ANALISE',
        clientCorrectionNote: note,
        previewUrl: newFile?.preview || null
      };

      const updatedTimeline = [
        ...order.timeline,
        {
          step: `Correção Enviada (Arte v${newVersionNum})`,
          date: new Date().toLocaleString('pt-BR'),
          author: order.clientName,
          done: true
        },
        {
          step: 'Reanálise Técnica de Pré-Impressão',
          date: new Date().toLocaleString('pt-BR'),
          author: 'Lucas Ferreira',
          done: false,
          active: true
        }
      ];

      return {
        ...order,
        status: 'EM_ANALISE',
        artVersions: [...order.artVersions, newVersion],
        timeline: updatedTimeline
      };
    }));

    addToast(`Correção da Arte para o pedido #${orderId} enviada com sucesso! Pedido voltou para análise.`, 'success');
  };

  // Responsável requests correction
  const requestCorrection = (orderId, reason, note) => {
    setOrders(prev => prev.map(order => {
      if (order.id !== orderId) return order;

      const updatedVersions = order.artVersions.map((v, idx) => {
        if (idx === order.artVersions.length - 1) {
          return {
            ...v,
            status: 'REPROVADA',
            rejectionReason: reason,
            correctionNote: note,
            reviewedBy: 'Lucas Ferreira (Pré-Impressão)',
            reviewDate: new Date().toISOString()
          };
        }
        return v;
      });

      const updatedTimeline = [
        ...order.timeline,
        {
          step: 'Correção Solicitada pelo Operador',
          date: new Date().toLocaleString('pt-BR'),
          author: 'Lucas Ferreira',
          done: true,
          alert: true
        },
        {
          step: 'Aguardando Envio de Nova Arte pelo Cliente',
          date: 'Pendente',
          author: order.clientName,
          done: false,
          active: true
        }
      ];

      return {
        ...order,
        status: 'AGUARDANDO_CORRECAO',
        artVersions: updatedVersions,
        timeline: updatedTimeline
      };
    }));

    addToast(`Correção solicitada para o pedido #${orderId}. Cliente foi notificado!`, 'warning');
  };

  // Responsável approves artwork
  const approveArtwork = (orderId, approvalNote = 'Arte em conformidade técnica com o padrão gráfico.') => {
    setOrders(prev => prev.map(order => {
      if (order.id !== orderId) return order;

      const updatedVersions = order.artVersions.map((v, idx) => {
        if (idx === order.artVersions.length - 1) {
          return {
            ...v,
            status: 'APROVADA',
            reviewedBy: 'Lucas Ferreira (Pré-Impressão)',
            reviewDate: new Date().toISOString(),
            approvalNote
          };
        }
        return v;
      });

      const updatedTimeline = [
        ...order.timeline,
        {
          step: 'Arte Aprovada pela Pré-Impressão',
          date: new Date().toLocaleString('pt-BR'),
          author: 'Lucas Ferreira',
          done: true
        },
        {
          step: 'Pronto para Liberação de Produção',
          date: new Date().toLocaleString('pt-BR'),
          author: 'Sistema',
          done: true,
          active: true
        }
      ];

      return {
        ...order,
        status: 'APROVADO',
        artVersions: updatedVersions,
        timeline: updatedTimeline
      };
    }));

    addToast(`Arte do pedido #${orderId} aprovada com sucesso! Pronto para liberação.`, 'success');
  };

  // Responsável releases order for production
  const releaseToProduction = (orderId) => {
    setOrders(prev => prev.map(order => {
      if (order.id !== orderId) return order;

      // Safety check: Cannot release if pending correction
      if (order.status === 'AGUARDANDO_CORRECAO') {
        addToast('Não é possível liberar para produção: pedido possui arte reprovada aguardando correção!', 'error');
        return order;
      }

      const updatedTimeline = [
        ...order.timeline,
        {
          step: 'Liberado para Produção',
          date: new Date().toLocaleString('pt-BR'),
          author: 'Lucas Ferreira (Responsável)',
          done: true
        },
        {
          step: 'Impressão & Acabamento em Andamento',
          date: new Date().toLocaleString('pt-BR'),
          author: 'Chão de Fábrica',
          done: true,
          active: true
        }
      ];

      return {
        ...order,
        status: 'EM_PRODUCAO',
        productionStage: 'Impressão',
        timeline: updatedTimeline
      };
    }));

    addToast(`Pedido #${orderId} liberado para a produção gráfica com sucesso!`, 'success');
  };

  // Responsável advances production stage
  const advanceProductionStage = (orderId, newStage) => {
    setOrders(prev => prev.map(order => {
      if (order.id !== orderId) return order;

      const isFinal = newStage === 'Finalizado / Disponível para Retirada';

      const updatedTimeline = [
        ...order.timeline,
        {
          step: `Etapa: ${newStage}`,
          date: new Date().toLocaleString('pt-BR'),
          author: 'Equipe de Produção',
          done: true,
          active: !isFinal
        }
      ];

      return {
        ...order,
        status: isFinal ? 'FINALIZADO' : 'EM_PRODUCAO',
        productionStage: newStage,
        timeline: updatedTimeline
      };
    }));

    addToast(`Pedido #${orderId} avançou para a etapa: ${newStage}!`, 'info');
  };

  // Responsável updates quotation
  const updateQuotation = (orderId, quotationData) => {
    setOrders(prev => prev.map(order => {
      if (order.id !== orderId) return order;
      return {
        ...order,
        quotation: {
          ...order.quotation,
          ...quotationData,
          status: 'Atualizado pela gráfica'
        },
        totalValue: quotationData.total || order.totalValue
      };
    }));
    addToast(`Orçamento do pedido #${orderId} registrado com sucesso!`, 'success');
  };

  // ==================== ADMIN SERVICES ACTIONS ====================

  const addService = (newService) => {
    return serviceApi.create(newService)
      .then((created) => {
        setServices(prev => [created, ...prev]);
        addToast(`Serviço "${newService.name}" adicionado com sucesso!`, 'success');
        return created;
      })
      .catch((error) => {
        addToast(`Erro ao salvar no banco: ${error.message}`, 'error');
        throw error;
      });
  };

  const updateService = (serviceId, patch) => {
    const current = services.find(s => s.id === serviceId);
    if (!current) return Promise.reject(new Error('Serviço não encontrado.'));
    const payload = { ...current, ...patch };
    return serviceApi.update(serviceId, payload)
      .then((updated) => {
        setServices(prev => prev.map(s => (s.id === serviceId ? updated : s)));
        addToast('Serviço atualizado com sucesso!', 'success');
        return updated;
      })
      .catch((error) => {
        addToast(`Erro ao atualizar no banco: ${error.message}`, 'error');
        throw error;
      });
  };

  const toggleServiceStatus = (serviceId) => {
    const current = services.find(s => s.id === serviceId);
    if (!current) return Promise.resolve();
    const nextInactive = !current.inactive;
    return updateService(serviceId, { inactive: nextInactive });
  };

  const updateServiceRequirements = (serviceId, requirements) => {
    return updateService(serviceId, { requirements });
  };

  // ==================== ADMIN USERS ACTIONS ====================

  const addUser = (userData) => userApi.create(userData).then((newUser) => {
    /* const newUser = {
      ...userData,
      id: Date.now(),
      status: 'ATIVO',
      createdAt: new Date().toISOString().split('T')[0]
    };
    setUsers(prev => [newUser, ...prev]); */
    addToast(`Usuário ${userData.name} cadastrado com sucesso!`, 'success');
    return newUser;
  });

  const updateUser = (userId, patch) => {
    setUsers(prev => prev.map(u => (u.id === userId ? { ...u, ...patch } : u)));
    addToast('Usuário atualizado com sucesso!', 'success');
  };

  const toggleUserStatus = (userId) => {
    setUsers(prev => prev.map(u => {
      if (u.id === userId) {
        const newStatus = u.status === 'ATIVO' ? 'INATIVO' : 'ATIVO';
        addToast(`Usuário ${u.name} agora está ${newStatus}!`, 'info');
        return { ...u, status: newStatus };
      }
      return u;
    }));
  };

  const createUserFromApi = (userData) => userApi.create(userData).then((newUser) => {
    setUsers(prev => [newUser, ...prev]);
    addToast(`Usuário ${userData.name} cadastrado com sucesso!`, 'success');
    return newUser;
  });

  const editUserFromApi = (userId, patch) => userApi.update(userId, patch).then((updatedUser) => {
    setUsers(prev => prev.map(u => (u.id === userId ? updatedUser : u)));
    addToast('Usuário atualizado com sucesso!', 'success');
    return updatedUser;
  });

  const setUserActiveFromApi = (userId) => {
    const user = users.find(item => item.id === userId);
    if (!user) return Promise.resolve();
    return userApi.update(userId, { is_active: user.status !== 'ATIVO' }).then((updatedUser) => {
      setUsers(prev => prev.map(u => (u.id === userId ? updatedUser : u)));
      addToast(`Usuário ${updatedUser.status === 'ATIVO' ? 'ativado' : 'desativado'}!`, 'info');
      return updatedUser;
    });
  };

  // ==================== ADMIN CLIENTS ACTIONS ====================

  const addClient = (clientData) => {
    const newClient = {
      ...clientData,
      id: Date.now(),
      totalOrders: 0,
      totalSpent: 0,
      status: 'ATIVO'
    };
    setClients(prev => [newClient, ...prev]);
    addToast(`Cliente ${clientData.name} cadastrado com sucesso!`, 'success');
  };

  const updateClient = (clientId, patch) => {
    setClients(prev => prev.map(c => (c.id === clientId ? { ...c, ...patch } : c)));
    addToast('Cliente atualizado com sucesso!', 'success');
  };

  // ==================== ADMIN PRICING ACTIONS ====================

  const updateSettings = (newSettings) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
    addToast('Configurações de preços e margens salvas com sucesso!', 'success');
  };

  // ==================== CART ACTIONS ====================

  const addToCart = (item) => {
    setCart(prev => [...prev, { ...item, cartId: Date.now() }]);
    addToast(`Item "${item.name}" adicionado ao carrinho!`, 'success');
  };

  const removeFromCart = (cartId) => {
    setCart(prev => prev.filter(item => item.cartId !== cartId));
    addToast('Item removido do carrinho.', 'info');
  };

  const clearCart = () => setCart([]);

  return (
    <AppContext.Provider
      value={{
        currentUser,
        login,
        register,
        logout,
        currentRole,
        ROLE_HOME_VIEW,
        authLoading,
        currentView,
        navigateTo,
        selectedOrderId,
        setSelectedOrderId,
        selectedServiceId,
        setSelectedServiceId,
        catalogCategory,
        setCatalogCategory,
        respOrderFilter,
        setRespOrderFilter,
        searchQuery,
        setSearchQuery,
        services,
        servicesLoading,
        servicesError,
        orders,
        users,
        usersLoading,
        usersError,
        clients,
        clientsLoading,
        clientsError,
        settings,
        cart,
        toasts,
        addToast,
        removeToast,
        createOrder,
        submitClientCorrection,
        requestCorrection,
        approveArtwork,
        releaseToProduction,
        advanceProductionStage,
        updateQuotation,
        addService,
        updateService,
        toggleServiceStatus,
        updateServiceRequirements,
        addUser,
        updateUser,
        toggleUserStatus,
        createUserFromApi,
        editUserFromApi,
        setUserActiveFromApi,
        addClient,
        updateClient,
        updateSettings,
        addToCart,
        removeFromCart,
        clearCart
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
