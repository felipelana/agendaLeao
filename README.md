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
| `PUBLIC_HOST` | (nenhum) | Domínio público aceite além do endereço local, sem `https://`. Exige HTTPS e `COOKIE_SECURE=1` |

No PowerShell, por exemplo: `$env:PORT = 4000; npm start`.

## Docker

```sh
docker build -t agenda-telefonica .
docker run -d --name agenda -p 127.0.0.1:3000:3000 -v agenda-dados:/data agenda-telefonica
```

Abra <http://127.0.0.1:3000>. Os dados ficam no volume `agenda-dados`.

- Mantenha o `127.0.0.1:` em `-p`: sem ele, a aplicação fica exposta à rede, sem HTTPS.
- A porta do computador tem de ser igual à do container. Para usar outra, por exemplo 4000: `-e PORT=4000 -p 127.0.0.1:4000:4000`.

## Dados e cópia de segurança

Tudo fica em `data/agenda.db`, que não é incluído no Git. Para fazer uma cópia de segurança, pare a aplicação e copie esse ficheiro. Para repor, copie-o de volta com a aplicação parada.

## Segurança e limitações

- As senhas são guardadas apenas como hash `scrypt`.
- Após 5 tentativas falhadas em 15 minutos, o início de sessão desse utilizador fica bloqueado 15 minutos.
- A sessão termina após 30 minutos sem atividade, ou 8 horas depois do início.
- **Não há recuperação de senha.** Quem a esquecer perde o acesso à conta.
- A aplicação só aceita ligações do próprio computador, por HTTP. Não a publique na internet sem HTTPS.
- A base de dados **não está cifrada**: quem tiver acesso ao ficheiro consegue ler os contactos.
