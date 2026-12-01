# PrintPro Gráfica — Sistema Web de Pré-Produção e Validação de Pedidos

Aplicação web completa para gestão de pedidos gráficos, pré-impressão e catálogo de serviços, composta por API em **FastAPI** + **MySQL 8.0** e interface em **React** + **Vite** + **Tailwind CSS**.

## Perfis de Acesso

- **Cliente**: navega no catálogo, configura especificações dinâmicas, calcula orçamento estimado, envia arte gráfica, acompanha linha do tempo e reenvia correções solicitadas.
- **Responsável da Gráfica**: gerencia fila de pedidos, realiza conferência técnica de pré-impressão, solicita correções, aprova artes, ajusta custos/orçamento, libera para produção e acompanha o chão de fábrica.
- **Administrador**: gerencia usuários e permissões, carteira de clientes, catálogo de serviços e requisitos dinâmicos, além de parâmetros de preços/margens e dashboard de faturamento.

## Stack Tecnológica

- **Backend**: FastAPI, SQLAlchemy, Alembic, PyMySQL (`cryptography`), PyJWT, Pydantic v2, Pytest.
- **Frontend**: React 19, Vite, Tailwind CSS v3, Lucide React, Oxlint, Node Test Runner.
- **Deploy**: Vercel multi-service (`vercel.json`) roteando `/api/*` para `backend` e `/*` para `frontend`.

## Pré-requisitos

- Python 3.11+
- Node.js 20+ e npm
- MySQL 8.0 em execução com um banco criado para a aplicação (ex.: `grafica`)

## Configuração do Backend

No PowerShell, a partir da raiz do repositório:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pip install cryptography
Copy-Item .env.example .env
```

Edite `backend/.env` configurando as variáveis de ambiente:

```env
DATABASE_URL=mysql+pymysql://USER:PASSWORD@localhost:3306/grafica
JWT_SECRET=sua_chave_secreta_segura
JWT_ALGORITHM=HS256
JWT_EXPIRE_MINUTES=30
CORS_ORIGINS=["http://localhost:5173", "http://127.0.0.1:5173"]
```

Se houver um dump `.sql` do banco (por exemplo `Dump20261130.sql`), importe-o antes de iniciar:

```powershell
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p -e "CREATE DATABASE IF NOT EXISTS grafica CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
Get-Content -Raw "caminho\para\dump.sql" | & "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p grafica
```

Inicie a API:

```powershell
uvicorn app.main:app --reload
```

- API local: `http://127.0.0.1:8000`
- Documentação Swagger: `http://127.0.0.1:8000/docs`

## Configuração do Frontend

Em outro terminal, a partir da raiz do repositório:

```powershell
cd frontend
npm install
npm run dev
```

O Vite iniciará em `http://localhost:5173` com proxy automático de `/api` para `http://127.0.0.1:8000` (definido em `frontend/vite.config.js`). Para apontar para uma API externa sem proxy, defina `VITE_API_URL` conforme `frontend/.env.example`.

### Scripts do Frontend

```powershell
cd frontend
npm run lint     # Verificação estática com oxlint
npm test         # Testes unitários (auth + formatadores brasileiros)
npm run build    # Build de produção em frontend/dist
```
