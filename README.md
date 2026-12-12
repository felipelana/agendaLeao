# Agenda telefónica

Aplicação web local para guardar contactos (nome, telefone e email). Cada utilizador tem a sua conta e vê apenas os seus contactos.

## Requisitos

- Node.js 22.20 ou superior

## Arranque

```sh
npm install
npm start
```

Abra <http://127.0.0.1:3000> no browser e escolha **Criar conta**. Para parar, use `Ctrl+C`.

Para os testes: `npm test`.

## Configuração

| Variável | Valor por omissão | Efeito |
|---|---|---|
| `PORT` | `3000` | Porta do servidor |
| `AGENDA_DB` | `data/agenda.db` | Ficheiro da base de dados |
| `COOKIE_SECURE` | (desligado) | `1` apenas se a aplicação for servida por HTTPS |

No PowerShell, por exemplo: `$env:PORT = 4000; npm start`.

## Dados e cópia de segurança

Tudo fica em `data/agenda.db`, que não é incluído no Git. Para fazer uma cópia de segurança, pare a aplicação e copie esse ficheiro. Para repor, copie-o de volta com a aplicação parada.

## Segurança e limitações

- As senhas são guardadas apenas como hash `scrypt`.
- Após 5 tentativas falhadas em 15 minutos, o início de sessão desse utilizador fica bloqueado 15 minutos.
- A sessão termina após 30 minutos sem atividade, ou 8 horas depois do início.
- **Não há recuperação de senha.** Quem a esquecer perde o acesso à conta.
- A aplicação só aceita ligações do próprio computador, por HTTP. Não a publique na internet sem HTTPS.
- A base de dados **não está cifrada**: quem tiver acesso ao ficheiro consegue ler os contactos.
