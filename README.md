# Central de Chamados

App mobile (PWA) para gestão de chamados de T.I. Três perfis de acesso, cada um com sua própria tela:

| Perfil | Quem é | O que faz |
| --- | --- | --- |
| **Colaborador** (`customers`) | Funcionário de uma empresa cliente | Abre chamados, escolhe o analista, acompanha só os próprios chamados, avalia o atendimento |
| **Analista** (`analysts`) | Equipe de T.I. | Dashboard, fila por cliente e departamento, atende chamados, bate ponto, relatório por e-mail, vê as próprias avaliações |
| **Chefe** (`chiefs`) | Gestão | Ranking de analistas, análise de horários (ponto x status online), aprovação de batidas incluídas |

Cada perfil é uma tabela separada no banco, com login próprio e dados privados entre si.

## Stack

- **Next.js 16** (App Router) + **React 19** + **Tailwind CSS v4**
- **Payload CMS 4** (banco de dados, autenticação, painel `/admin`) via `@payloadcms/figma` (gerenciado pelo Figma Make)
- **Resend** para o envio de e-mails (código de redefinição de senha e relatório do chamado)
- **PWA**: manifesto, ícones e service worker (instalável no celular)

## Estrutura

```
src/
  app/
    manifest.ts                    Manifesto do PWA
    (frontend)/
      page.tsx                     Tela única: login ou o app do perfil logado
      app-auth/{login,logout}      Login/logout por perfil
      app-auth/{esqueci,verificar,redefinir}   Esqueci a senha (código de 6 dígitos)
      app-chamados[/id]            Abrir chamado (colaborador) / assumir e resolver (analista)
      app-avaliacoes               Avaliações pendentes e envio
      app-ponto, app-presenca      Bater ponto, incluir batida, status online/offline/break
      app-gestao[/aprovar]         Análise de horários e aprovação (chefe)
      app-relatorio                Relatório do chamado por e-mail (analista)
    (payload)/                     Painel /admin e API do Payload (gerenciado)
  collections/                     Analysts, Chiefs, Customers, Clients, Tickets,
                                   Reviews, TimePunches, PresenceLogs, PasswordResets
  access/app.ts                    Regras de acesso entre os perfis
  lib/                             app-auth, password-reset, email, ponto, gestao
  components/                      HelpDesk.tsx (telas), PwaRegister.tsx
public/                            Ícones do PWA e service worker (sw.js)
```

## Processos do sistema

**Login.** Na tela inicial o usuário escolhe "Analista", "Cliente" (colaborador) ou "Chefe". O login é validado só na tabela daquele perfil, então uma conta de um tipo não entra pela opção de outro. A sessão fica em um cookie HTTP-only separado do login do `/admin`.

**Esqueci minha senha.** Pede o e-mail, envia um código de 6 dígitos (vale 10 minutos, 5 tentativas, uso único), libera a tela de nova senha (mínimo 8 caracteres). O código é guardado criptografado e a resposta é a mesma exista ou não a conta.

**Chamados.** O colaborador abre um chamado escolhendo o analista, informando título, descrição, departamento e prioridade. O código é gerado automaticamente: prefixo fixo do colaborador + sequência (`A0008-0001`). O colaborador só vê os chamados que ele mesmo abriu. O analista assume e resolve; o status e o analista só podem ser alterados por ele.

**Avaliação (obrigatória).** Ao resolver o chamado, o colaborador recebe um aviso e uma tela que só fecha após avaliar (1 a 5 estrelas para o atendimento e para o analista, mais observações a melhorar). Enquanto houver avaliação pendente, não é possível abrir novo chamado. O analista vê a distribuição de notas na aba Avaliações.

**Ponto.** Uma jornada por dia, com 4 batidas em ordem: entrada, ida ao almoço, volta do almoço e saída. O horário é do servidor (fuso de Brasília). Batida esquecida pode ser incluída manualmente, com justificativa; fica pendente até o chefe aprovar ou desaprovar e só então entra no cálculo das horas. O status (online, offline, break) é alterado manualmente e também muda ao bater ponto; todo o histórico fica registrado.

**Chefe.** Ranking por avaliações do analista (5★ +2, 4★ +1, 3★ 0, 2★ −1, 1★ −2; desempate por média e chamados atendidos); aba Horários compara o ponto batido com o tempo online/break/offline e aponta divergências; aba Aprovações decide as batidas incluídas.

**Relatório.** O analista escolhe o cliente e digita o número do chamado (qualquer status), escreve o que foi feito e envia por e-mail ao colaborador que abriu o chamado, com os dados do chamado, o nome do analista e a observação. Cada colaborador pode ter um `reportEmail` pessoal separado do e-mail de login; quando ele não está preenchido, o envio usa o próprio e-mail de login. Se o provedor bloquear o envio automático, o sistema oferece um link `mailto:` com destinatário, assunto e relatório preenchidos para o analista concluir no aplicativo de e-mail.

## Segurança

- Contas separadas por perfil; regras de acesso por coleção em `src/access/app.ts` (o analista não lê dados do chefe, o colaborador não lê analistas nem outros colaboradores, etc.).
- Campos controlados pelo servidor (dono do chamado, empresa, status, código, aprovação do ponto) não aceitam valor vindo do cliente.
- Senhas e códigos são guardados com hash; chaves só em variáveis de ambiente do servidor.

## Variáveis de ambiente

| Variável | Uso |
| --- | --- |
| `RESEND_API_KEY` | Envio de e-mails (obrigatória para "Esqueci minha senha" e relatório) |

As variáveis do banco e da plataforma (`FIGMA_*` e as do Payload) são injetadas pelo Figma Make e não devem ser definidas manualmente. Nenhum segredo é versionado (`.env*` está no `.gitignore`).

O remetente dos e-mails fica em `src/lib/email.ts`. No modo de testes do Resend, e-mails só são entregues ao dono da conta Resend; para enviar a qualquer destinatário, verifique um domínio no Resend e atualize o remetente.

## Executar

O projeto roda no Figma Make (banco e variáveis gerenciados). Comandos úteis:

```bash
pnpm install
pnpm dev          # servidor de desenvolvimento
pnpm build        # build de produção (payload build)
pnpm exec tsc --noEmit
```

Fora do Figma Make é necessário fornecer as variáveis do Payload/banco; sem elas o app não sobe.

## Contas e dados

As contas são criadas no painel `/admin` (grupo **Contas do app**): analistas, chefes e colaboradores (cada colaborador é ligado a uma empresa em **Clientes**). Troque as senhas iniciais no primeiro acesso, por "Esqueci minha senha" ou pelo `/admin`.

## Instalar no celular (PWA)

Com o app publicado, abra o endereço no celular. **Android (Chrome):** menu ⋮ → Instalar aplicativo. **iPhone (Safari):** Compartilhar → Adicionar à Tela de Início.
