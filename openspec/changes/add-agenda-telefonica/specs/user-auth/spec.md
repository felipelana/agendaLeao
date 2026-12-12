# Spec Delta

## Purpose

Permite que cada pessoa crie uma conta e aceda à sua agenda de forma segura, com utilizador e senha.

## ADDED Requirements

### Requirement: Registo de conta
The system SHALL allow a visitor to create an account with a unique username (3 to 32 letters, digits, `.`, `_` or `-`, case-insensitive) and a password.

#### Scenario: Registo válido
- **WHEN** o visitante submete um utilizador disponível e uma senha válida, repetida na confirmação
- **THEN** a conta é criada e o visitante fica autenticado

#### Scenario: Utilizador já existente
- **WHEN** o visitante submete um utilizador já registado, mesmo com maiúsculas diferentes
- **THEN** nenhuma conta é criada e é mostrada uma mensagem a indicar que o nome não está disponível

#### Scenario: Dados inválidos
- **WHEN** o nome de utilizador não cumpre o formato ou a confirmação não coincide
- **THEN** nenhuma conta é criada e é indicado o campo a corrigir

### Requirement: Política de senha
The system SHALL accept only passwords with 12 to 128 characters that differ from the username, without imposing character composition rules.

#### Scenario: Senha demasiado curta
- **WHEN** o visitante submete uma senha com 11 caracteres
- **THEN** o registo é recusado com indicação do mínimo de 12 caracteres

### Requirement: Armazenamento seguro da senha
The system MUST store passwords only as salted hashes from a deliberately slow key derivation function, and MUST NOT write passwords to logs or pages.

#### Scenario: Inspeção dos dados guardados
- **WHEN** duas contas são criadas com a mesma senha
- **THEN** os dados guardados não contêm a senha em texto simples e os dois valores derivados são diferentes

### Requirement: Início de sessão
The system SHALL authenticate users by username and password, without revealing which of the two was wrong.

#### Scenario: Credenciais corretas
- **WHEN** o utilizador submete as credenciais corretas
- **THEN** é criada uma sessão nova e é mostrada a sua agenda

#### Scenario: Credenciais erradas
- **WHEN** o utilizador não existe ou a senha está errada
- **THEN** é mostrada a mesma mensagem genérica em ambos os casos e não é criada sessão

### Requirement: Limitação de tentativas
The system SHALL block sign-in for a username for 15 minutes after 5 failed attempts within 15 minutes.

#### Scenario: Sexta tentativa
- **WHEN** ocorrem 5 falhas para o mesmo utilizador e é feita nova tentativa, mesmo com a senha correta
- **THEN** a tentativa é recusada com indicação para aguardar

#### Scenario: Fim do bloqueio
- **WHEN** passam os 15 minutos de bloqueio e são submetidas as credenciais corretas
- **THEN** a sessão é iniciada

### Requirement: Acesso apenas autenticado
The system SHALL require a valid session for every page and operation on contacts.

#### Scenario: Acesso sem sessão
- **WHEN** um visitante sem sessão pede uma página ou operação de contactos
- **THEN** é encaminhado para o início de sessão e nenhum dado é mostrado ou alterado

### Requirement: Expiração da sessão
The system SHALL end a session after 30 minutes without activity, or 8 hours after sign-in, whichever comes first.

#### Scenario: Sessão inativa
- **WHEN** o utilizador faz um pedido após 30 minutos de inatividade
- **THEN** é pedido novo início de sessão

### Requirement: Terminar sessão
The system SHALL let the user end the session, invalidating it on the server.

#### Scenario: Reutilização após sair
- **WHEN** o identificador de uma sessão terminada é enviado novamente
- **THEN** o pedido é tratado como não autenticado

### Requirement: Proteção contra pedidos forjados
The system MUST reject state-changing requests that do not originate from its own pages.

#### Scenario: Pedido de outro sítio
- **WHEN** um formulário noutro sítio tenta criar, alterar ou eliminar dados
- **THEN** o pedido é recusado e nada é alterado
