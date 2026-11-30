import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatCurrency } from '../../utils/brazilianFormats';
import { ShoppingCart, Trash2, ArrowRight, ArrowLeft, MapPin, LoaderCircle } from 'lucide-react';

export function Carrinho() {
  const { cart, removeFromCart, clearCart, createOrder, navigateTo, addToast } = useApp();
  const [coupon, setCoupon] = useState('BEMVINDOPRINT10');
  const [appliedCoupon, setAppliedCoupon] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const subtotal = cart.reduce((acc, item) => acc + (Number(item.price) || 0), 0);
  const discount = appliedCoupon ? subtotal * 0.10 : 0;
  const total = subtotal - discount;

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    if (coupon.trim().toUpperCase() === 'BEMVINDOPRINT10') {
      setAppliedCoupon(true);
      addToast('Cupom BEMVINDOPRINT10 de 10% aplicado com sucesso!', 'success');
    } else {
      setAppliedCoupon(false);
      addToast('Cupom inválido ou expirado.', 'error');
    }
  };

  const handleFinalizeOrders = async () => {
    if (isSubmitting || cart.length === 0) return;
    setIsSubmitting(true);
    const couponNote = appliedCoupon ? `[Cupom ${coupon.trim().toUpperCase()} aplicado - 10%] ` : '';
    let createdCount = 0;

    try {
      for (const item of cart) {
        const obs = `${couponNote}${item.observations || ''}`.trim();
        const result = await createOrder(
          {
            serviceId: item.serviceId,
            serviceName: item.name,
            specs: item.specs || {},
            totalValue: item.price,
            observations: obs,
            file: item.file || null
          },
          { navigate: false }
        );
        if (result?.ok) {
          createdCount++;
        } else {
          break;
        }
      }

      if (createdCount === cart.length) {
        clearCart();
        addToast(`${createdCount} pedido(s) criado(s) e enviado(s) para análise!`, 'success');
        navigateTo('meus-pedidos');
      } else if (createdCount > 0) {
        cart.slice(0, createdCount).forEach(item => removeFromCart(item.cartId));
        addToast(`${createdCount} pedido(s) enviado(s), mas houve erro nos itens restantes.`, 'warning');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigateTo('catalogo')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-brand-navy transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Continuar comprando</span>
        </button>
        <h1 className="text-xl font-black text-gray-900 tracking-tight flex items-center gap-2">
          <ShoppingCart className="w-5 h-5 text-brand-navy" />
          Meu Carrinho de Compras
        </h1>
      </div>

      {cart.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Cart Items List */}
          <div className="lg:col-span-7 space-y-3">
            {cart.map(item => (
              <div
                key={item.cartId}
                className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-16 h-16 rounded-xl object-cover border border-gray-100 flex-shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-gray-900 leading-snug truncate">
                      {item.name}
                    </h3>
                    <p className="text-xs text-gray-400 mt-0.5 truncate">
                      {item.specsSummary || 'Especificações personalizadas'}
                    </p>
                    {item.file && (
                      <p className="text-[11px] text-emerald-600 font-medium truncate">
                        Arte: {item.file.name}
                      </p>
                    )}
                    <span className="text-xs font-bold text-brand-navy block mt-1">
                      {formatCurrency(item.price)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => removeFromCart(item.cartId)}
                  className="p-2 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition flex-shrink-0"
                  title="Remover item"
                  aria-label="Remover item"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={clearCart}
                className="text-xs text-gray-500 hover:text-rose-600 underline font-medium"
              >
                Esvaziar carrinho
              </button>
            </div>
          </div>

          {/* Checkout Summary Box */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-md space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-900 border-b border-gray-100 pb-3">
                Resumo da Compra
              </h3>

              {/* Coupon Form */}
              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <input
                  type="text"
                  value={coupon}
                  onChange={(e) => setCoupon(e.target.value)}
                  placeholder="Cupom de desconto"
                  className="flex-1 px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold uppercase text-gray-800 focus:bg-white focus:outline-none focus:border-brand-navy"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-brand-navy hover:bg-brand-dark text-white text-xs font-bold rounded-xl transition"
                >
                  Aplicar
                </button>
              </form>

              {/* Price details */}
              <div className="space-y-2 text-xs pt-2 border-t border-gray-100">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal:</span>
                  <span className="font-semibold">{formatCurrency(subtotal)}</span>
                </div>
                {appliedCoupon && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Desconto (BEMVINDOPRINT10 - 10%):</span>
                    <span>- {formatCurrency(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-gray-600">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-gray-400" />
                    Balcão Delmiro Gouveia:
                  </span>
                  <span className="font-bold text-emerald-600">Grátis</span>
                </div>
              </div>

              {/* Total */}
              <div className="pt-3 border-t border-gray-200 flex justify-between items-baseline">
                <span className="text-xs font-bold uppercase text-gray-500">Total Estimado:</span>
                <span className="text-2xl font-black text-brand-navy">
                  {formatCurrency(total)}
                </span>
              </div>

              {/* Checkout Button */}
              <button
                type="button"
                onClick={handleFinalizeOrders}
                disabled={isSubmitting}
                className="w-full py-3.5 px-4 rounded-xl bg-[#ffdd00] hover:bg-[#ffe633] disabled:opacity-60 text-gray-950 font-black text-xs sm:text-sm transition-all transform hover:scale-[1.02] shadow-md flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <LoaderCircle className="w-4 h-4 animate-spin" />
                    <span>Enviando pedidos...</span>
                  </>
                ) : (
                  <>
                    <span>Finalizar Pedido(s) & Enviar para Análise</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center text-gray-500 space-y-3">
          <ShoppingCart className="w-12 h-12 text-gray-300 mx-auto mb-2" />
          <h2 className="text-base font-bold text-gray-800">Seu carrinho está vazio no momento.</h2>
          <p className="text-xs text-gray-400 max-w-sm mx-auto">
            Acesse nosso catálogo com preços calculados em tempo real e adicione cartões, banners, copos e adesivos.
          </p>
          <button
            type="button"
            onClick={() => navigateTo('catalogo')}
            className="px-6 py-2.5 bg-brand-navy hover:bg-brand-dark text-white text-xs font-bold rounded-xl transition"
          >
            Navegar no Catálogo
          </button>
        </div>
      )}
    </div>
  );
}
