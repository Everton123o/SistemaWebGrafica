import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { clientApi, userApi } from '../services/auth.js';
import { AdminContext } from './contextRefs';
import { useAuth, useToastActions } from './useApp';

export function AdminProvider({ children }) {
  const { currentUser, sessionVersion } = useAuth();
  const { addToast } = useToastActions();

  const [usersState, setUsersState] = useState({ ownerKey: null, items: [], error: '' });
  const [usersReloadTick, setUsersReloadTick] = useState(0);

  const [clientsState, setClientsState] = useState({ ownerKey: null, items: [], error: '' });
  const [clientsReloadTick, setClientsReloadTick] = useState(0);

  const clientFetchKey =
    currentUser && ['ADMINISTRADOR', 'RESPONSAVEL_GRAFICA'].includes(currentUser.role)
      ? `${sessionVersion}:${currentUser.id}:${currentUser.role}:${clientsReloadTick}`
      : null;
  const clients = useMemo(
    () => (clientFetchKey ? clientsState.items : []),
    [clientFetchKey, clientsState.items]
  );
  const clientsLoading = Boolean(clientFetchKey && clientsState.ownerKey !== clientFetchKey);
  const clientsError = clientFetchKey && clientsState.ownerKey === clientFetchKey ? clientsState.error : '';

  const userFetchKey =
    currentUser?.role === 'ADMINISTRADOR'
      ? `${sessionVersion}:${currentUser.id}:${currentUser.role}:${usersReloadTick}`
      : null;
  const users = useMemo(
    () => (userFetchKey ? usersState.items : []),
    [userFetchKey, usersState.items]
  );
  const usersLoading = Boolean(userFetchKey && usersState.ownerKey !== userFetchKey);
  const usersError = userFetchKey && usersState.ownerKey === userFetchKey ? usersState.error : '';

  const reloadClients = useCallback(() => setClientsReloadTick(t => t + 1), []);
  const reloadUsers = useCallback(() => setUsersReloadTick(t => t + 1), []);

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

  const createUserFromApi = useCallback((userData) => userApi.create(userData).then((newUser) => {
    setUsersState(prev => ({ ...prev, items: [newUser, ...prev.items] }));
    addToast(`Usuário ${userData.name} cadastrado com sucesso!`, 'success');
    return newUser;
  }), [addToast]);

  const editUserFromApi = useCallback((userId, patch) => userApi.update(userId, patch).then((updatedUser) => {
    setUsersState(prev => ({
      ...prev,
      items: prev.items.map(u => (u.id === userId ? updatedUser : u))
    }));
    addToast('Usuário atualizado com sucesso!', 'success');
    return updatedUser;
  }), [addToast]);

  const setUserActiveFromApi = useCallback((userId) => {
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
  }, [users, addToast]);

  const addClient = useCallback(async (clientData) => {
    try {
      const created = await clientApi.create(clientData);
      setClientsState(prev => ({ ...prev, items: [created, ...prev.items] }));
      addToast(`Cliente ${created.name} cadastrado com sucesso!`, 'success');
      return created;
    } catch (error) {
      addToast(error.message || 'Erro ao cadastrar cliente.', 'error');
      throw error;
    }
  }, [addToast]);

  const updateClient = useCallback(async (clientId, patch) => {
    try {
      const updated = await clientApi.update(clientId, patch);
      setClientsState(prev => ({
        ...prev,
        items: prev.items.map(c => (c.id === clientId ? updated : c))
      }));
      addToast('Cliente atualizado com sucesso!', 'success');
      return updated;
    } catch (error) {
      addToast(error.message || 'Erro ao atualizar cliente.', 'error');
      throw error;
    }
  }, [addToast]);

  const value = useMemo(
    () => ({
      users,
      usersLoading,
      usersError,
      reloadUsers,
      clients,
      clientsLoading,
      clientsError,
      reloadClients,
      createUserFromApi,
      editUserFromApi,
      setUserActiveFromApi,
      addClient,
      updateClient
    }),
    [
      users,
      usersLoading,
      usersError,
      reloadUsers,
      clients,
      clientsLoading,
      clientsError,
      reloadClients,
      createUserFromApi,
      editUserFromApi,
      setUserActiveFromApi,
      addClient,
      updateClient
    ]
  );

  return (
    <AdminContext.Provider value={value}>
      {children}
    </AdminContext.Provider>
  );
}
