# Proposal

## Why

É necessária uma agenda telefónica onde guardar nome, telefone e email de contactos, com acesso protegido por utilizador e senha. O repositório ainda não tem código, pelo que esta é a primeira funcionalidade da aplicação.

## What Changes

- Nova aplicação web local, usada no browser, com a interface em português de Portugal.
- Registo de contas, início e fim de sessão, com proteção das credenciais e das sessões.
- Gestão de contactos (criar, listar, pesquisar, editar e eliminar) com nome, telefone e email.
- Cada utilizador vê e altera apenas os seus próprios contactos.

Fora do âmbito: publicação na internet, recuperação de senha, perfis de administrador, agenda partilhada e importação ou exportação de contactos.

## Capabilities

### New Capabilities
- `user-auth`: registo de contas, autenticação, sessões e proteção do acesso.
- `contacts`: gestão dos contactos privados de cada utilizador.

### Modified Capabilities

Nenhuma.

## Impact

- Código novo na raiz do repositório (servidor, páginas, testes).
- Requer Node.js 22.20 ou superior. Uma dependência externa (Express).
- Dados guardados num ficheiro SQLite local, que não deve ser incluído no Git.
