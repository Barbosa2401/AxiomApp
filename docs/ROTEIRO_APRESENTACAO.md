# Roteiro de apresentação — Axiom

Tempo principal: **8 a 10 minutos**  
Demonstração: **até 3 minutos**  
Último slide: apenas apoio para perguntas.

## Antes de começar

- Substitua na capa `[preencher]` pelo curso, disciplina e professor(a).
- Abra o PowerPoint e confira se as fontes e o logo carregaram.
- Deixe contas de colaborador, analista e chefe abertas em abas diferentes.
- Não mostre senhas, variáveis de ambiente ou dados pessoais durante a apresentação.
- Tenha o GitHub aberto em `github.com/Barbosa2401/AxiomApp`.

## Slide 1 — Capa (30–40 segundos)

> Bom dia/boa noite. Meu nome é Gabriel Barbosa e vou apresentar o Axiom, uma Central de Chamados desenvolvida para organizar o atendimento de TI. A proposta é integrar abertura e acompanhamento de chamados, produtividade dos analistas, avaliação do atendimento e controle de jornada em uma única aplicação acessível pelo celular.

## Slide 2 — Problema (45 segundos)

> O problema principal é a fragmentação. Quando o chamado chega por mensagens, e-mail ou conversas, é difícil priorizar e acompanhar. Também falta rastreabilidade: o cliente não sabe o andamento e a gestão não tem uma visão consolidada. Além disso, atividades relacionadas, como presença, ponto, avaliação e relatório, ficam em ferramentas diferentes.

## Slide 3 — Solução (45 segundos)

> A solução foi estruturada em três experiências. O colaborador abre e acompanha os próprios chamados. O analista executa o atendimento e registra sua jornada. O chefe analisa desempenho e horários. Os dados são centralizados, mas cada pessoa enxerga apenas o que é permitido ao seu perfil.

## Slide 4 — Fluxo principal (50 segundos)

> O colaborador abre o chamado com dados completos. A fila organiza a triagem por empresa, departamento e prioridade. O analista assume e resolve. Depois, o cliente precisa avaliar o atendimento antes de abrir uma nova solicitação. Essas avaliações alimentam a gestão e fecham um ciclo de melhoria contínua.

## Slide 5 — Funcionalidades (50 segundos)

> O sistema não se limita ao chamado. Ele inclui ponto e presença, avaliações obrigatórias, visão de gestão, relatórios enviados por e-mail e recuperação segura de senha. A intenção foi representar um processo real de central de serviços, cobrindo operação e gestão.

## Slide 6 — Ponto e presença (45 segundos)

> O ponto segue uma jornada diária com quatro eventos. A hora é definida pelo servidor no fuso de São Paulo. Se uma batida for esquecida, ela pode ser incluída com justificativa, mas só entra no cálculo após aprovação. O chefe compara o ponto com a presença online e identifica divergências.

## Slide 7 — Arquitetura (55 segundos)

> O usuário acessa pelo navegador ou instala a PWA. O Next.js reúne interface e rotas de servidor. O Payload centraliza banco de dados, regras de acesso e painel administrativo. A autenticação é separada por perfil. O Resend cuida dos e-mails e o GitHub mantém o código e a documentação.

Se perguntarem o que é PWA:

> É uma aplicação web instalável no celular, com ícone e abertura em tela cheia, sem precisar publicar inicialmente nas lojas de aplicativos.

## Slide 8 — Segurança (50 segundos)

> A segurança foi pensada em camadas. Os perfis têm coleções e regras próprias. Um colaborador não consegue listar dados de outro. Campos críticos são definidos ou validados pelo servidor. Senhas e códigos são protegidos, e segredos externos não ficam no código. O princípio adotado é o menor privilégio.

## Slide 9 — Valor (40 segundos)

> O valor não está apenas em digitalizar o chamado. A solução melhora transparência, reduz retrabalho, consolida dados para decisão e entrega uma experiência mobile. Como evolução, o sistema pode medir tempo médio de atendimento, SLA, satisfação e reabertura para demonstrar impacto quantitativo.

## Slide 10 — Demonstração (até 3 minutos)

1. **Colaborador:** entrar, abrir um chamado e mostrar o código automático.
2. **Analista:** abrir a fila, selecionar o cliente, assumir e resolver.
3. **Colaborador:** preencher a avaliação obrigatória.
4. **Chefe:** mostrar ranking, horários e aprovações.
5. Mostrar rapidamente o PWA e o repositório no GitHub.

Se algo falhar:

> Como esta é uma demonstração em ambiente de desenvolvimento, vou seguir para a próxima tela e explicar o comportamento já implementado.

Não tente corrigir o sistema ao vivo.

## Slide 11 — Conclusão (40 segundos)

> Como conclusão, o Axiom entrega um fluxo completo com três perfis, segurança, avaliação, jornada e gestão. Entre as próximas evoluções estão transferência de chamados, histórico real, notificações, indicadores de SLA e testes automatizados. O principal resultado é transformar um processo disperso em um fluxo rastreável e orientado por dados. Obrigado. Fico à disposição para perguntas.

## Slide 12 — Apoio para perguntas

Não apresente este slide normalmente. Use apenas se alguma pergunta da banca estiver relacionada ao conteúdo.

## Resposta curta se perguntarem “o que você realmente desenvolveu?”

> Desenvolvi o fluxo funcional e a modelagem do sistema: autenticação por três perfis, regras de acesso, abertura e resolução de chamados, avaliação obrigatória, ponto, presença, aprovação da gestão, relatórios por e-mail, recuperação de senha, PWA e documentação do projeto no GitHub.

## Resposta curta se perguntarem sobre limitações

> As principais evoluções pendentes são conectar a transferência de chamados a um fluxo real, substituir o histórico demonstrativo por eventos persistidos, adicionar notificações push e ampliar os testes automatizados.
