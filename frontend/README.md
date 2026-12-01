# Frontend — PrintPro Gráfica

Interface web em React 19, Vite e Tailwind CSS v3 para o sistema da PrintPro Gráfica.

## Scripts Disponíveis

Execute dentro da pasta `frontend/`:

- `npm run dev`: inicia o servidor de desenvolvimento Vite (`http://localhost:5173`) com proxy `/api` → `http://127.0.0.1:8000`.
- `npm run build`: gera o bundle de produção em `frontend/dist`.
- `npm run preview`: serve localmente o build gerado em `dist/`.
- `npm run lint`: executa o linter `oxlint` em todo o código-fonte.
- `npm test`: executa os testes unitários com `node --test` (`src/services/auth.test.js` e `src/utils/brazilianFormats.test.js`).

## Estrutura Principal

- `src/context/`: `AppContext.jsx` (estado global, autenticação e integração com API) e `useApp.js`.
- `src/services/`: `auth.js` (cliente HTTP com cookies + CSRF, mapeamento de usuários, clientes, serviços e pedidos).
- `src/utils/`: `brazilianFormats.js` (máscaras/validação de CPF, CNPJ, telefone, CEP e formatação de moeda/data).
- `src/components/`: componentes de layout (`GivTopBar`, `GivHeader`, `GivNavbar`, `GivFooter`), loja (`HeroCarousel`, `CategoryMiniBanners`, `ProductShowcase`, `ProductCard`), painel admin (`RevenueChart`), compartilhados (`FileUploadZone`, `OrderTimeline`) e comuns (`Badge`, `Modal`, `Toast`).
- `src/pages/`: páginas separadas por perfil (`auth/`, `client/`, `responsavel/`, `admin/`).

## Variáveis de Ambiente

Veja `frontend/.env.example`. Em desenvolvimento local com Vite, não é necessário configurar `VITE_API_URL` pois o proxy redireciona `/api` automaticamente para `http://127.0.0.1:8000`.
