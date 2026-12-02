import React from 'react';
import { ToastProvider } from './ToastContext';
import { NavigationProvider } from './NavigationContext';
import { AuthProvider } from './AuthContext';
import { CatalogProvider } from './CatalogContext';
import { OrderProvider } from './OrderContext';
import { AdminProvider } from './AdminContext';

export function AppProvider({ children }) {
  return (
    <ToastProvider>
      <NavigationProvider>
        <AuthProvider>
          <CatalogProvider>
            <OrderProvider>
              <AdminProvider>
                {children}
              </AdminProvider>
            </OrderProvider>
          </CatalogProvider>
        </AuthProvider>
      </NavigationProvider>
    </ToastProvider>
  );
}
