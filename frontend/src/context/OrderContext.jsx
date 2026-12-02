import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { artworkApi, orderApi } from '../services/auth.js';
import { triggerBlobDownload } from '../utils/download.js';
import { clearUserCart, loadUserCart, saveUserCart } from '../utils/cartStorage.js';
import { OrderContext, serializeArtVersions } from './contextRefs';
import { useAuth, useNavigation, useToastActions } from './useApp';

export function OrderProvider({ children }) {
  const { currentUser, sessionVersion } = useAuth();
  const { navigateTo, setSelectedOrderId } = useNavigation();
  const { addToast } = useToastActions();

  const [ordersState, setOrdersState] = useState({ ownerKey: null, items: [], error: '' });
  const [ordersReloadTick, setOrdersReloadTick] = useState(0);
  const [cartState, setCartState] = useState({ loadKey: null, items: [] });

  const orderFetchKey = currentUser
    ? `${sessionVersion}:${currentUser.id}:${currentUser.role}:${ordersReloadTick}`
    : null;
  const orders = useMemo(
    () => (orderFetchKey ? ordersState.items : []),
    [orderFetchKey, ordersState.items]
  );
  const ordersLoading = Boolean(orderFetchKey && ordersState.ownerKey !== orderFetchKey);
  const ordersError = orderFetchKey && ordersState.ownerKey === orderFetchKey ? ordersState.error : '';

  const userCartKey = currentUser?.id != null ? String(currentUser.id) : null;
  const cartLoadKey = currentUser?.id != null ? `${sessionVersion}:${currentUser.id}` : null;
  const cart = useMemo(
    () => (cartLoadKey && cartState.loadKey === cartLoadKey ? cartState.items : []),
    [cartLoadKey, cartState.loadKey, cartState.items]
  );
  const cartLoading = Boolean(cartLoadKey && cartState.loadKey !== cartLoadKey);

  const reloadOrders = useCallback(() => setOrdersReloadTick(t => t + 1), []);

  const setOrders = useCallback((updater) => {
    setOrdersState(prev => ({
      ...prev,
      items: typeof updater === 'function' ? updater(prev.items) : updater
    }));
  }, []);

  useEffect(() => {
    if (!orderFetchKey) return undefined;
    let active = true;
    orderApi.list()
      .then((items) => {
        if (active) setOrdersState({ ownerKey: orderFetchKey, items, error: '' });
      })
      .catch((error) => {
        if (active) {
          setOrdersState({
            ownerKey: orderFetchKey,
            items: [],
            error: error.message || 'Não foi possível carregar os pedidos.'
          });
        }
      });
    return () => { active = false; };
  }, [orderFetchKey]);

  useEffect(() => {
    if (!cartLoadKey || !userCartKey) return undefined;
    let active = true;
    loadUserCart(userCartKey)
      .then((loadedItems) => {
        if (!active) return;
        setCartState((prev) => {
          if (prev.loadKey === cartLoadKey && prev.items.length > 0) {
            const merged = [...loadedItems, ...prev.items];
            saveUserCart(userCartKey, merged).catch(() => {});
            return { loadKey: cartLoadKey, items: merged };
          }
          return { loadKey: cartLoadKey, items: loadedItems };
        });
      })
      .catch(() => {
        if (!active) return;
        setCartState((prev) => (
          prev.loadKey === cartLoadKey ? prev : { loadKey: cartLoadKey, items: [] }
        ));
      });
    return () => { active = false; };
  }, [cartLoadKey, userCartKey]);

  const operatorName = currentUser?.name || 'Operador da Gráfica';

  const uploadArtwork = useCallback(async (order, file) => {
    if (!order || typeof order.dbId !== 'number') {
      throw new Error('Pedido não encontrado no servidor.');
    }
    const rawFile = file?.raw || file;
    if (!rawFile) {
      throw new Error('Nenhum arquivo selecionado.');
    }
    return artworkApi.upload(order.dbId, rawFile);
  }, []);

  const downloadArtwork = useCallback(async (order, art) => {
    if (!order || typeof order.dbId !== 'number' || typeof art?.artworkId !== 'number') {
      addToast('Arquivo indisponível para download.', 'error');
      return;
    }
    try {
      const blob = await artworkApi.download(order.dbId, art.artworkId);
      triggerBlobDownload(blob, art.filename || `arte-v${art.version || 1}`);
    } catch (error) {
      addToast(error.message || 'Erro ao baixar arquivo de arte.', 'error');
    }
  }, [addToast]);

  const createOrder = useCallback(async (orderData, { navigate = true } = {}) => {
    try {
      let saved = await orderApi.create(orderData);
      const localPreview = orderData.file?.preview || null;

      if (orderData.file?.raw && typeof saved.dbId === 'number') {
        try {
          const res = await artworkApi.upload(saved.dbId, orderData.file.raw);
          const uploadedVersion = localPreview
            ? { ...res.artVersion, previewUrl: localPreview }
            : res.artVersion;
          saved = {
            ...saved,
            status: 'EM_ANALISE',
            artVersions: [...(saved.artVersions || []), uploadedVersion]
          };
        } catch (uploadError) {
          setOrders(prev => [saved, ...prev]);
          setSelectedOrderId(saved.id);
          addToast(`Pedido #${saved.id} criado, mas o envio da arte falhou: ${uploadError.message}`, 'warning');
          if (navigate) {
            navigateTo('detalhes-pedido-cliente', { orderId: saved.id });
          }
          return { ok: true, order: saved };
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
  }, [setOrders, setSelectedOrderId, addToast, navigateTo]);

  const submitClientCorrection = useCallback(async (orderId, newFile, note = '') => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder || typeof targetOrder.dbId !== 'number') {
      addToast('Pedido não encontrado.', 'error');
      return { ok: false, error: 'Pedido não encontrado.' };
    }
    if (!newFile?.raw) {
      addToast('Selecione um arquivo de arte válido.', 'error');
      return { ok: false, error: 'Arquivo inválido.' };
    }

    try {
      const res = await artworkApi.upload(targetOrder.dbId, newFile.raw);
      const trimmedNote = note.trim();
      if (trimmedNote) {
        const updatedVersions = [
          ...(targetOrder.artVersions || []),
          { ...res.artVersion, clientCorrectionNote: trimmedNote }
        ];
        const saved = await orderApi.submitCorrection(targetOrder.dbId, {
          art_versions: serializeArtVersions(updatedVersions),
          observations: trimmedNote
        });
        setOrders(prev => prev.map(o => (o.id === orderId ? saved : o)));
      } else {
        const items = await orderApi.list();
        setOrders(items);
      }

      addToast(`Correção da Arte para o pedido #${orderId} enviada com sucesso! Pedido voltou para análise.`, 'success');
      return { ok: true };
    } catch (error) {
      addToast(error.message || 'Erro ao enviar correção da arte.', 'error');
      return { ok: false, error: error.message };
    }
  }, [orders, setOrders, addToast]);

  const requestCorrection = useCallback(async (orderId, reason, note) => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder || typeof targetOrder.dbId !== 'number') {
      addToast('Pedido não encontrado no servidor.', 'error');
      return { ok: false, error: 'Pedido não encontrado no servidor.' };
    }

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
      const saved = await orderApi.update(targetOrder.dbId, {
        status: 'AGUARDANDO_CORRECAO',
        art_versions: serializeArtVersions(updatedVersions),
        timeline: updatedTimeline
      });

      setOrders(prev => prev.map(o => (o.id === orderId ? saved : o)));
      addToast(`Correção solicitada para o pedido #${orderId}. Cliente foi notificado!`, 'warning');
      return { ok: true };
    } catch (error) {
      addToast(error.message || 'Erro ao solicitar correção.', 'error');
      return { ok: false, error: error.message };
    }
  }, [orders, operatorName, setOrders, addToast]);

  const approveArtwork = useCallback(async (orderId, approvalNote = 'Arte em conformidade técnica com o padrão gráfico.') => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder || typeof targetOrder.dbId !== 'number') {
      addToast('Pedido não encontrado no servidor.', 'error');
      return { ok: false, error: 'Pedido não encontrado no servidor.' };
    }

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
      const saved = await orderApi.update(targetOrder.dbId, {
        status: 'APROVADO',
        art_versions: serializeArtVersions(updatedVersions),
        timeline: updatedTimeline
      });

      setOrders(prev => prev.map(o => (o.id === orderId ? saved : o)));
      addToast(`Arte do pedido #${orderId} aprovada com sucesso! Pronto para liberação.`, 'success');
      return { ok: true };
    } catch (error) {
      addToast(error.message || 'Erro ao aprovar arte.', 'error');
      return { ok: false, error: error.message };
    }
  }, [orders, operatorName, setOrders, addToast]);

  const releaseToProduction = useCallback(async (orderId) => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder || typeof targetOrder.dbId !== 'number') {
      addToast('Pedido não encontrado no servidor.', 'error');
      return { ok: false, error: 'Pedido não encontrado no servidor.' };
    }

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
      const saved = await orderApi.update(targetOrder.dbId, {
        status: 'EM_PRODUCAO',
        production_stage: 'Impressão',
        timeline: updatedTimeline
      });

      setOrders(prev => prev.map(o => (o.id === orderId ? saved : o)));
      addToast(`Pedido #${orderId} liberado para a produção gráfica com sucesso!`, 'success');
      return { ok: true };
    } catch (error) {
      addToast(error.message || 'Erro ao liberar pedido para produção.', 'error');
      return { ok: false, error: error.message };
    }
  }, [orders, operatorName, setOrders, addToast]);

  const advanceProductionStage = useCallback(async (orderId, newStage) => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder || typeof targetOrder.dbId !== 'number') {
      addToast('Pedido não encontrado no servidor.', 'error');
      return { ok: false, error: 'Pedido não encontrado no servidor.' };
    }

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
      const saved = await orderApi.update(targetOrder.dbId, {
        status: nextStatus,
        production_stage: newStage,
        timeline: updatedTimeline
      });

      setOrders(prev => prev.map(o => (o.id === orderId ? saved : o)));
      addToast(`Pedido #${orderId} avançou para a etapa: ${newStage}!`, 'info');
      return { ok: true };
    } catch (error) {
      addToast(error.message || 'Erro ao avançar etapa de produção.', 'error');
      return { ok: false, error: error.message };
    }
  }, [orders, setOrders, addToast]);

  const updateQuotation = useCallback(async (orderId, quotationData) => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder || typeof targetOrder.dbId !== 'number') {
      addToast('Pedido não encontrado no servidor.', 'error');
      return { ok: false, error: 'Pedido não encontrado no servidor.' };
    }

    const nextQuotation = {
      ...(targetOrder.quotation || {}),
      ...quotationData,
      status: 'Atualizado pela gráfica'
    };
    const nextTotal = Number(quotationData.total ?? targetOrder.totalValue);

    try {
      const saved = await orderApi.update(targetOrder.dbId, {
        quotation: nextQuotation,
        total_value: nextTotal
      });

      setOrders(prev => prev.map(o => (o.id === orderId ? saved : o)));
      addToast(`Orçamento do pedido #${orderId} registrado com sucesso!`, 'success');
      return { ok: true };
    } catch (error) {
      addToast(error.message || 'Erro ao atualizar orçamento.', 'error');
      return { ok: false, error: error.message };
    }
  }, [orders, setOrders, addToast]);

  const cancelOrder = useCallback(async (orderId) => {
    const target = orders.find((order) => order.id === orderId);
    if (!target || typeof target.dbId !== 'number') return { ok: false, error: 'Pedido não encontrado.' };
    try {
      const saved = await orderApi.cancel(target.dbId);
      setOrders((items) => items.map((order) => (order.id === orderId ? saved : order)));
      addToast(`Pedido #${orderId} cancelado.`, 'success');
      return { ok: true };
    } catch (error) {
      addToast(error.message || 'Não foi possível cancelar o pedido.', 'error');
      return { ok: false, error: error.message };
    }
  }, [orders, setOrders, addToast]);

  const requestPixPayment = useCallback(async (orderId) => {
    const target = orders.find((order) => order.id === orderId);
    if (!target || typeof target.dbId !== 'number') return { ok: false };
    try {
      const saved = await orderApi.requestPix(target.dbId);
      setOrders((items) => items.map((order) => (order.id === orderId ? saved : order)));
      return { ok: true };
    } catch (error) {
      addToast(error.message || 'Não foi possível solicitar o Pix.', 'error');
      return { ok: false, error: error.message };
    }
  }, [orders, setOrders, addToast]);

  const confirmPayment = useCallback(async (orderId) => {
    const target = orders.find((order) => order.id === orderId);
    if (!target || typeof target.dbId !== 'number') return { ok: false };
    try {
      const saved = await orderApi.confirmPayment(target.dbId);
      setOrders((items) => items.map((order) => (order.id === orderId ? saved : order)));
      addToast(`Pagamento do pedido #${orderId} confirmado.`, 'success');
      return { ok: true };
    } catch (error) {
      addToast(error.message || 'Não foi possível confirmar o Pix.', 'error');
      return { ok: false, error: error.message };
    }
  }, [orders, setOrders, addToast]);

  const addToCart = useCallback((item) => {
    const nextItem = { ...item, cartId: Date.now() + Math.random() };
    setCartState((prev) => {
      const nextItems = prev.loadKey === cartLoadKey ? [...prev.items, nextItem] : [nextItem];
      if (userCartKey) saveUserCart(userCartKey, nextItems).catch(() => {});
      return { loadKey: cartLoadKey, items: nextItems };
    });
    addToast(`Item "${item.name}" adicionado ao carrinho!`, 'success');
  }, [cartLoadKey, userCartKey, addToast]);

  const removeFromCart = useCallback((cartId, { silent = false } = {}) => {
    setCartState((prev) => {
      const nextItems = prev.loadKey === cartLoadKey
        ? prev.items.filter(item => item.cartId !== cartId)
        : [];
      if (userCartKey) saveUserCart(userCartKey, nextItems).catch(() => {});
      return { loadKey: cartLoadKey, items: nextItems };
    });
    if (!silent) addToast('Item removido do carrinho.', 'info');
  }, [cartLoadKey, userCartKey, addToast]);

  const clearCart = useCallback(() => {
    setCartState({ loadKey: cartLoadKey, items: [] });
    if (userCartKey) clearUserCart(userCartKey).catch(() => {});
  }, [cartLoadKey, userCartKey]);

  const value = useMemo(
    () => ({
      orders,
      ordersLoading,
      ordersError,
      reloadOrders,
      cart,
      cartLoading,
      uploadArtwork,
      downloadArtwork,
      createOrder,
      submitClientCorrection,
      requestCorrection,
      approveArtwork,
      releaseToProduction,
      advanceProductionStage,
      updateQuotation,
      cancelOrder,
      requestPixPayment,
      confirmPayment,
      addToCart,
      removeFromCart,
      clearCart
    }),
    [
      orders,
      ordersLoading,
      ordersError,
      reloadOrders,
      cart,
      cartLoading,
      uploadArtwork,
      downloadArtwork,
      createOrder,
      submitClientCorrection,
      requestCorrection,
      approveArtwork,
      releaseToProduction,
      advanceProductionStage,
      updateQuotation,
      cancelOrder,
      requestPixPayment,
      confirmPayment,
      addToCart,
      removeFromCart,
      clearCart
    ]
  );

  return (
    <OrderContext.Provider value={value}>
      {children}
    </OrderContext.Provider>
  );
}
