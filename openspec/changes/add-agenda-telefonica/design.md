# Design

## Context

Repositório vazio (apenas a configuração do OpenSpec). Máquina Windows 11 com Node.js 24. A aplicação é local, para vários utilizadores com agendas privadas. Ver proposal.md.

## Goals / Non-Goals

**Goals:**
- Arrancar com `npm install` e `npm start`, sem servidor de base de dados nem compilação nativa.
- Poucas dependências, com as medidas de segurança cobertas por testes.

**Non-Goals:**
- HTTPS, alojamento, escalabilidade e acesso a partir de outros computadores.
- Cifra do ficheiro da base de dados e framework de frontend.

## Decisions

**Node.js com Express e HTML gerado no servidor.** Formulários simples chegam para o âmbito. Uma SPA (React) acrescentaria build e uma API sem benefício aqui. Um único módulo de escape aplica-se a todos os valores mostrados.

**SQLite através de `node:sqlite`.** Vem com o Node e evita compilar módulos no Windows, ao contrário de `better-sqlite3`. Consultas sempre parametrizadas. Tabelas: `users`, `contacts` (com `user_id`), `sessions`, `login_attempts`. Ficheiro em `data/`, ignorado pelo Git.

**Senhas com `scrypt` (`node:crypto`).** N=2^17, r=8, p=1, salt aleatório por utilizador, parâmetros guardados junto do hash e comparação em tempo constante. Argon2id seria a alternativa, mas exige dependência nativa. Para utilizadores inexistentes calcula-se um hash fictício, para não revelar a sua existência pelo tempo de resposta.

**Sessões no servidor.** Identificador aleatório de 256 bits em cookie `HttpOnly`, `SameSite=Strict`; na base guarda-se apenas o seu hash SHA-256. Preferido a JWT porque permite invalidar ao terminar sessão. O atributo `Secure` fica desligado por a aplicação correr em HTTP local, e é configurável.

**Proteção de pedidos.** O servidor escuta só em `127.0.0.1`; valida os cabeçalhos `Host` (contra DNS rebinding) e `Origin` em todos os pedidos de escrita; os formulários autenticados levam um token CSRF da sessão. Cabeçalhos `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options` e `Cache-Control: no-store`.

**Limitação de tentativas na base de dados**, por nome de utilizador (existente ou não), para sobreviver a reinícios.

**Testes com `node:test`** e `fetch` contra um servidor em porta efémera, com base temporária e relógio injetável para testar expiração e bloqueio.

## Risks / Trade-offs

- [Qualquer pessoa pode bloquear uma conta falhando 5 vezes] → Bloqueio curto (15 minutos) e aplicação apenas local.
- [HTTP sem cifra] → Só `127.0.0.1`; publicar na internet exige uma nova alteração com HTTPS.
- [Sem recuperação de senha] → Documentado no README.
- [Quem tiver acesso ao ficheiro `data/` lê os contactos] → Proteger a conta do Windows; cifra fora do âmbito.
- [`node:sqlite` é recente e pode emitir aviso de funcionalidade experimental] → Acesso aos dados isolado num único módulo, para poder trocar.
