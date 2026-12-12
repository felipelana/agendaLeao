# Spec Delta

## Purpose

Permite que cada utilizador autenticado guarde e consulte os seus contactos, com nome, telefone e email.

## ADDED Requirements

### Requirement: Criar contacto
The system SHALL let the user create a contact with name, phone and email, all required.

#### Scenario: Contacto válido
- **WHEN** o utilizador submete nome, telefone e email válidos
- **THEN** o contacto é guardado e aparece na lista

#### Scenario: Campo em falta
- **WHEN** um dos três campos fica vazio
- **THEN** nada é guardado, o campo é assinalado e os valores preenchidos mantêm-se

### Requirement: Validação dos campos
The system SHALL accept names up to 100 characters, emails in address format up to 254 characters, and phones with 3 to 15 digits, optionally using spaces, `+`, `-` or parentheses.

#### Scenario: Telefone ou email inválido
- **WHEN** o telefone contém letras ou o email não tem o formato de um endereço
- **THEN** o contacto não é guardado e é mostrado o erro no campo

### Requirement: Listar e pesquisar contactos
The system SHALL list the user's contacts ordered by name and SHALL filter them by a case-insensitive text match on name, phone or email.

#### Scenario: Pesquisa
- **WHEN** o utilizador pesquisa parte de um nome, telefone ou email
- **THEN** são mostrados apenas os seus contactos correspondentes

#### Scenario: Sem resultados
- **WHEN** não há contactos ou nenhum corresponde à pesquisa
- **THEN** é mostrada uma mensagem a indicar a lista vazia

### Requirement: Editar contacto
The system SHALL let the user change a contact, applying the same validation as on creation.

#### Scenario: Edição válida
- **WHEN** o utilizador grava novos valores válidos
- **THEN** a lista mostra os valores atualizados

### Requirement: Eliminar contacto
The system SHALL delete a contact only after the user confirms.

#### Scenario: Eliminação confirmada
- **WHEN** o utilizador confirma a eliminação
- **THEN** o contacto deixa de existir

#### Scenario: Eliminação cancelada
- **WHEN** o utilizador cancela
- **THEN** o contacto mantém-se inalterado

### Requirement: Isolamento entre utilizadores
The system MUST restrict every contact operation to the contacts owned by the signed-in user.

#### Scenario: Acesso a contacto alheio
- **WHEN** um utilizador pede, altera ou elimina um contacto de outro utilizador pelo seu identificador
- **THEN** recebe a resposta de "não encontrado" e o contacto não é alterado

### Requirement: Apresentação segura
The system MUST display stored values as text, never as markup or script.

#### Scenario: Nome com HTML
- **WHEN** um contacto tem o nome `<script>alert(1)</script>`
- **THEN** o texto é mostrado literalmente e nada é executado
