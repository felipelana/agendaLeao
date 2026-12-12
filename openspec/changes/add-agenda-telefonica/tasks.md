# Tasks

## 1. Base do projeto

- [x] 1.1 Criar `package.json` (Express, `engines` >= 22.20, scripts `start` e `test`) e `.gitignore` com `node_modules/` e `data/`; verificar que `npm install` e `npm test` terminam sem erros
- [x] 1.2 Criar o módulo de base de dados com o esquema de `users`, `contacts`, `sessions` e `login_attempts`; verificar por teste que o esquema é criado numa base vazia e que reabrir não perde dados
- [x] 1.3 Criar o servidor em `127.0.0.1` com validação de `Host`, cabeçalhos de segurança e layout com escape de HTML; verificar por teste os cabeçalhos, a recusa de `Host` estranho e o escape

## 2. Autenticação

- [x] 2.1 Implementar o hash de senhas com `scrypt`; verificar por teste que a senha certa é aceite, a errada recusada e que senhas iguais geram valores diferentes
- [x] 2.2 Implementar o registo com as regras de utilizador e senha; verificar por testes os cenários "Registo de conta" e "Política de senha"
- [x] 2.3 Implementar início, expiração e fim de sessão e a proteção das rotas; verificar por testes os cenários de sessão e de acesso sem sessão, com relógio controlado
- [x] 2.4 Implementar a limitação de tentativas; verificar por testes o bloqueio à sexta tentativa e o seu fim após 15 minutos
- [x] 2.5 Implementar a validação de `Origin` e o token CSRF; verificar por teste que pedidos sem origem ou token válidos são recusados e não alteram dados

## 3. Contactos

- [x] 3.1 Implementar criar e listar contactos com validação; verificar por testes os campos obrigatórios, os formatos, a ordenação e a lista vazia
- [x] 3.2 Implementar a pesquisa por nome, telefone e email; verificar por testes, incluindo maiúsculas, acentos e os caracteres `%` e `_`
- [x] 3.3 Implementar editar e eliminar com página de confirmação; verificar por testes a edição, a confirmação e o cancelamento
- [x] 3.4 Verificar por testes que um utilizador não lê, altera nem elimina contactos de outro e que um nome com HTML é mostrado como texto

## 4. Integração e documentação

- [x] 4.1 Escrever o `README.md` (requisitos, arranque, localização e cópia de segurança dos dados, limitações); verificar que os comandos documentados funcionam num clone limpo
- [x] 4.2 Executar `npm test` e percorrer no browser registo, criar, pesquisar, editar, eliminar e sair; verificar que tudo passa sem erros na consola
