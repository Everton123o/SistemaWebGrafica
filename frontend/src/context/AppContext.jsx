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

const serializeArtVersions = (versions = []) =>
  versions.map(({ previewUrl, ...rest }) => ({
    ...rest,
    ...(previewUrl && !String(previewUrl).startsWith('blob:') ? { previewUrl } : {})
  }));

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

  // Data states
  const [services, setServices] = useState(() => INITIAL_SERVICES);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState('');

  const [orders, setOrders] = useState(() => INITIAL_ORDERS);

  const [usersState, setUsersState] = useState({
    ownerKey: null,
    items: INITIAL_USERS,
    error: ''
  });

  const [clientsState, setClientsState] = useState({
    ownerKey: null,
    items: INITIAL_CLIENTS,
    error: ''
  });

  const clientFetchKey =
    currentUser && ['ADMINISTRADOR', 'RESPONSAVEL_GRAFICA'].includes(currentUser.role)
      ? `${currentUser.id}:${currentUser.role}`
      : null;
  const clients = clientFetchKey ? clientsState.items : [];
  const clientsLoading = Boolean(clientFetchKey && clientsState.ownerKey !== clientFetchKey);
  const clientsError = clientFetchKey && clientsState.ownerKey === clientFetchKey ? clientsState.error : '';

  const userFetchKey =
    currentUser?.role === 'ADMINISTRADOR'
      ? `${currentUser.id}:${currentUser.role}`
      : null;
  const users = userFetchKey ? usersState.items : [];
  const usersLoading = Boolean(userFetchKey && usersState.ownerKey !== userFetchKey);
  const usersError = userFetchKey && usersState.ownerKey === userFetchKey ? usersState.error : '';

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
    const expired = () => {
      Object.keys(localStorage).filter((key) => key.startsWith('printpro_')).forEach((key) => localStorage.removeItem(key));
      setCurrentUser(null);
      setCart([]);
      setOrders([]);
      setClientsState({ ownerKey: null, items: [], error: '' });
      setUsersState({ ownerKey: null, items: [], error: '' });
      setCurrentView('login');
      window.location.hash = 'login';
    };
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
    if (!clientFetchKey) return undefined;
    let active = true;
    clientApi.list()
      .then((items) => {
        if (active) setClientsState({ ownerKey: clientFetchKey, items, error: '' });
      })
      .catch((error) => {
        if (active) setClientsState({ ownerKey: clientFetchKey, items: [], error: error.message });
      });
    return () => { active = false; };
  }, [clientFetchKey]);

  useEffect(() => {
    if (!userFetchKey) return undefined;
    let active = true;
    userApi.list()
      .then((items) => {
        if (active) setUsersState({ ownerKey: userFetchKey, items, error: '' });
      })
      .catch((error) => {
        if (active) setUsersState({ ownerKey: userFetchKey, items: [], error: error.message });
      });
    return () => { active = false; };
  }, [userFetchKey]);

  useEffect(() => {
    let active = true;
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
        if (active) setOrders(items);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [currentUser]);

  // Persist settings
  useEffect(() => {
    localStorage.setItem('printpro_settings', JSON.stringify(settings));
  }, [settings]);

  // Toast helper
  const addToast = (message, type = 'success') => {
    const id = Date.now() + Math.random();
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
    setClientsState({ ownerKey: null, items: [], error: '' });
    setUsersState({ ownerKey: null, items: [], error: '' });
    navigateTo('login');
    addToast('Você saiu da sua conta.', 'info');
  };

  // ==================== ORDER ACTIONS ====================

  const operatorName = currentUser?.name || 'Operador da Gráfica';

  // Client creates an order
  const createOrder = async (orderData, { navigate = true } = {}) => {
    try {
      let saved = await orderApi.create(orderData);
      const localPreview = orderData.file?.preview || null;

      if (orderData.file && typeof saved.dbId === 'number') {
        const initialArt = [
          {
            version: 1,
            filename: orderData.file.name || 'arte_enviada.pdf',
            fileSize: orderData.file.size ? `${(orderData.file.size / (1024 * 1024)).toFixed(2)} MB` : '0.00 MB',
            uploadedAt: new Date().toISOString(),
            status: 'EM_ANALISE'
          }
        ];
        saved = await orderApi.submitCorrection(saved.dbId, { art_versions: initialArt });
        if (localPreview && saved.artVersions?.length > 0) {
          saved = {
            ...saved,
            artVersions: saved.artVersions.map((v, idx) =>
              idx === 0 ? { ...v, previewUrl: localPreview } : v
            )
          };
        }
      }

      setOrders(prev => [saved, ...prev]);
      setSelectedOrderId(saved.id);
      if (navigate) {
        addToast(`Pedido #${saved.id} criado com sucesso! Arte enviada para pré-impressão.`, 'success');
        navigateTo('detalhes-pedido-cliente', { orderId: saved.id });
      }
      return { ok: true, order: saved };
    } catch (error) {
      addToast(error.message || 'Não foi possível criar o pedido.', 'error');
      return { ok: false, error: error.message };
    }
  };

  // Client submits correction (Arte v2 / v3)
  const submitClientCorrection = async (orderId, newFile, note = '') => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder) {
      addToast('Pedido não encontrado.', 'error');
      return { ok: false, error: 'Pedido não encontrado.' };
    }

    const currentVersions = targetOrder.artVersions || [];
    const newVersionNum = currentVersions.length + 1;
    const newVersion = {
      version: newVersionNum,
      filename: newFile?.name || `arte_corrigida_v${newVersionNum}.pdf`,
      fileSize: newFile?.size ? `${(newFile.size / (1024 * 1024)).toFixed(2)} MB` : '0.00 MB',
      uploadedAt: new Date().toISOString(),
      status: 'EM_ANALISE',
      clientCorrectionNote: note,
      previewUrl: newFile?.preview || null
    };

    const updatedVersions = [...currentVersions, newVersion];
    const updatedTimeline = [
      ...(targetOrder.timeline || []),
      {
        step: `Correção Enviada (Arte v${newVersionNum})`,
        date: new Date().toLocaleString('pt-BR'),
        author: targetOrder.clientName || currentUser?.name || 'Cliente',
        done: true
      },
      {
        step: 'Reanálise Técnica de Pré-Impressão',
        date: new Date().toLocaleString('pt-BR'),
        author: operatorName,
        done: false,
        active: true
      }
    ];

    try {
      let mergedOrder = {
        ...targetOrder,
        status: 'EM_ANALISE',
        artVersions: updatedVersions,
        timeline: updatedTimeline,
        ...(note.trim() ? { observations: note.trim() } : {})
      };

      if (typeof targetOrder.dbId === 'number') {
        const saved = await orderApi.submitCorrection(targetOrder.dbId, {
          art_versions: serializeArtVersions(updatedVersions),
          ...(note.trim() ? { observations: note.trim() } : {})
        });
        mergedOrder = {
          ...saved,
          status: 'EM_ANALISE',
          artVersions: updatedVersions,
          timeline: updatedTimeline
        };
      }

      setOrders(prev => prev.map(o => (o.id === orderId ? mergedOrder : o)));
      addToast(`Correção da Arte para o pedido #${orderId} enviada com sucesso! Pedido voltou para análise.`, 'success');
      return { ok: true };
    } catch (error) {
      addToast(error.message || 'Erro ao enviar correção da arte.', 'error');
      return { ok: false, error: error.message };
    }
  };

  // Responsável requests correction
  const requestCorrection = async (orderId, reason, note) => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder) return { ok: false, error: 'Pedido não encontrado.' };

    const currentVersions = targetOrder.artVersions || [];
    const updatedVersions = currentVersions.length > 0
      ? currentVersions.map((v, idx) =>
          idx === currentVersions.length - 1
            ? {
                ...v,
                status: 'REPROVADA',
                rejectionReason: reason,
                correctionNote: note,
                reviewedBy: `${operatorName} (Pré-Impressão)`,
                reviewDate: new Date().toISOString()
              }
            : v
        )
      : [
          {
            version: 1,
            filename: 'arte_nao_anexada',
            fileSize: '-',
            uploadedAt: targetOrder.createdAt || new Date().toISOString(),
            status: 'REPROVADA',
            rejectionReason: reason,
            correctionNote: note,
            reviewedBy: `${operatorName} (Pré-Impressão)`,
            reviewDate: new Date().toISOString()
          }
        ];

    const updatedTimeline = [
      ...(targetOrder.timeline || []),
      {
        step: `Correção Solicitada: ${reason}`,
        date: new Date().toLocaleString('pt-BR'),
        author: operatorName,
        done: true,
        alert: true
      },
      {
        step: 'Aguardando Envio de Nova Arte pelo Cliente',
        date: 'Pendente',
        author: targetOrder.clientName,
        done: false,
        active: true
      }
    ];

    try {
      let mergedOrder = {
        ...targetOrder,
        status: 'AGUARDANDO_CORRECAO',
        artVersions: updatedVersions,
        timeline: updatedTimeline
      };

      if (typeof targetOrder.dbId === 'number') {
        const saved = await orderApi.update(targetOrder.dbId, {
          status: 'AGUARDANDO_CORRECAO',
          timeline: updatedTimeline
        });
        mergedOrder = { ...saved, artVersions: updatedVersions };
      }

      setOrders(prev => prev.map(o => (o.id === orderId ? mergedOrder : o)));
      addToast(`Correção solicitada para o pedido #${orderId}. Cliente foi notificado!`, 'warning');
      return { ok: true };
    } catch (error) {
      addToast(error.message || 'Erro ao solicitar correção.', 'error');
      return { ok: false, error: error.message };
    }
  };

  // Responsável approves artwork
  const approveArtwork = async (orderId, approvalNote = 'Arte em conformidade técnica com o padrão gráfico.') => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder) return { ok: false, error: 'Pedido não encontrado.' };

    const currentVersions = targetOrder.artVersions || [];
    const updatedVersions = currentVersions.map((v, idx) =>
      idx === currentVersions.length - 1
        ? {
            ...v,
            status: 'APROVADA',
            reviewedBy: `${operatorName} (Pré-Impressão)`,
            reviewDate: new Date().toISOString(),
            approvalNote
          }
        : v
    );

    const updatedTimeline = [
      ...(targetOrder.timeline || []),
      {
        step: 'Arte Aprovada pela Pré-Impressão',
        date: new Date().toLocaleString('pt-BR'),
        author: operatorName,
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

    try {
      let mergedOrder = {
        ...targetOrder,
        status: 'APROVADO',
        artVersions: updatedVersions,
        timeline: updatedTimeline
      };

      if (typeof targetOrder.dbId === 'number') {
        const saved = await orderApi.update(targetOrder.dbId, {
          status: 'APROVADO',
          timeline: updatedTimeline
        });
        mergedOrder = { ...saved, artVersions: updatedVersions };
      }

      setOrders(prev => prev.map(o => (o.id === orderId ? mergedOrder : o)));
      addToast(`Arte do pedido #${orderId} aprovada com sucesso! Pronto para liberação.`, 'success');
      return { ok: true };
    } catch (error) {
      addToast(error.message || 'Erro ao aprovar arte.', 'error');
      return { ok: false, error: error.message };
    }
  };

  // Responsável releases order for production
  const releaseToProduction = async (orderId) => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder) return { ok: false, error: 'Pedido não encontrado.' };

    if (targetOrder.status === 'AGUARDANDO_CORRECAO') {
      addToast('Não é possível liberar para produção: pedido possui arte reprovada aguardando correção!', 'error');
      return { ok: false, error: 'Pedido aguardando correção.' };
    }

    const updatedTimeline = [
      ...(targetOrder.timeline || []),
      {
        step: 'Liberado para Produção',
        date: new Date().toLocaleString('pt-BR'),
        author: `${operatorName} (Responsável)`,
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

    try {
      let mergedOrder = {
        ...targetOrder,
        status: 'EM_PRODUCAO',
        productionStage: 'Impressão',
        timeline: updatedTimeline
      };

      if (typeof targetOrder.dbId === 'number') {
        const saved = await orderApi.update(targetOrder.dbId, {
          status: 'EM_PRODUCAO',
          production_stage: 'Impressão',
          timeline: updatedTimeline
        });
        mergedOrder = { ...saved, artVersions: targetOrder.artVersions };
      }

      setOrders(prev => prev.map(o => (o.id === orderId ? mergedOrder : o)));
      addToast(`Pedido #${orderId} liberado para a produção gráfica com sucesso!`, 'success');
      return { ok: true };
    } catch (error) {
      addToast(error.message || 'Erro ao liberar pedido para produção.', 'error');
      return { ok: false, error: error.message };
    }
  };

  // Responsável advances production stage
  const advanceProductionStage = async (orderId, newStage) => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder) return { ok: false, error: 'Pedido não encontrado.' };

    const isFinal = newStage === 'Finalizado / Disponível para Retirada';
    const nextStatus = isFinal ? 'FINALIZADO' : 'EM_PRODUCAO';

    const updatedTimeline = [
      ...(targetOrder.timeline || []),
      {
        step: `Etapa: ${newStage}`,
        date: new Date().toLocaleString('pt-BR'),
        author: 'Equipe de Produção',
        done: true,
        active: !isFinal
      }
    ];

    try {
      let mergedOrder = {
        ...targetOrder,
        status: nextStatus,
        productionStage: newStage,
        timeline: updatedTimeline
      };

      if (typeof targetOrder.dbId === 'number') {
        const saved = await orderApi.update(targetOrder.dbId, {
          status: nextStatus,
          production_stage: newStage,
          timeline: updatedTimeline
        });
        mergedOrder = { ...saved, artVersions: targetOrder.artVersions };
      }

      setOrders(prev => prev.map(o => (o.id === orderId ? mergedOrder : o)));
      addToast(`Pedido #${orderId} avançou para a etapa: ${newStage}!`, 'info');
      return { ok: true };
    } catch (error) {
      addToast(error.message || 'Erro ao avançar etapa de produção.', 'error');
      return { ok: false, error: error.message };
    }
  };

  // Responsável updates quotation
  const updateQuotation = async (orderId, quotationData) => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder) return { ok: false, error: 'Pedido não encontrado.' };

    const nextQuotation = {
      ...(targetOrder.quotation || {}),
      ...quotationData,
      status: 'Atualizado pela gráfica'
    };
    const nextTotal = Number(quotationData.total || targetOrder.totalValue);

    try {
      let mergedOrder = {
        ...targetOrder,
        quotation: nextQuotation,
        totalValue: nextTotal
      };

      if (typeof targetOrder.dbId === 'number') {
        const saved = await orderApi.update(targetOrder.dbId, {
          quotation: nextQuotation,
          total_value: nextTotal
        });
        mergedOrder = { ...saved, artVersions: targetOrder.artVersions };
      }

      setOrders(prev => prev.map(o => (o.id === orderId ? mergedOrder : o)));
      addToast(`Orçamento do pedido #${orderId} registrado com sucesso!`, 'success');
      return { ok: true };
    } catch (error) {
      addToast(error.message || 'Erro ao atualizar orçamento.', 'error');
      return { ok: false, error: error.message };
    }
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

  const createUserFromApi = (userData) => userApi.create(userData).then((newUser) => {
    setUsersState(prev => ({ ...prev, items: [newUser, ...prev.items] }));
    addToast(`Usuário ${userData.name} cadastrado com sucesso!`, 'success');
    return newUser;
  });

  const editUserFromApi = (userId, patch) => userApi.update(userId, patch).then((updatedUser) => {
    setUsersState(prev => ({
      ...prev,
      items: prev.items.map(u => (u.id === userId ? updatedUser : u))
    }));
    addToast('Usuário atualizado com sucesso!', 'success');
    return updatedUser;
  });

  const setUserActiveFromApi = (userId) => {
    const user = users.find(item => item.id === userId);
    if (!user) return Promise.resolve();
    return userApi.update(userId, { is_active: user.status !== 'ATIVO' }).then((updatedUser) => {
      setUsersState(prev => ({
        ...prev,
        items: prev.items.map(u => (u.id === userId ? updatedUser : u))
      }));
      addToast(`Usuário ${updatedUser.status === 'ATIVO' ? 'ativado' : 'desativado'}!`, 'info');
      return updatedUser;
    });
  };

  // ==================== ADMIN CLIENTS ACTIONS ====================

  const addClient = async (clientData) => {
    try {
      const created = await clientApi.create(clientData);
      setClientsState(prev => ({ ...prev, items: [created, ...prev.items] }));
      addToast(`Cliente ${created.name} cadastrado com sucesso!`, 'success');
      return created;
    } catch (error) {
      addToast(error.message || 'Erro ao cadastrar cliente.', 'error');
      throw error;
    }
  };

  const updateClient = (clientId, patch) => {
    setClientsState(prev => ({
      ...prev,
      items: prev.items.map(c => (c.id === clientId ? { ...c, ...patch } : c))
    }));
    addToast('Dados do cliente atualizados na sessão.', 'info');
  };

  // ==================== ADMIN PRICING ACTIONS ====================

  const updateSettings = (newSettings) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
    addToast('Configurações de preços e margens salvas com sucesso!', 'success');
  };

  // ==================== CART ACTIONS ====================

  const addToCart = (item) => {
    setCart(prev => [...prev, { ...item, cartId: Date.now() + Math.random() }]);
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
