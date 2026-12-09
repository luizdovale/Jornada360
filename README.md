<p align="center">
  <a href="https://valetechsolucoes.com.br">
    <img src="https://lh3.googleusercontent.com/pw/AP1GczPhGnFVCsJDN6QkM968cClyfRPNDGlNa81MhyateI-M4S5CRvcVdFuaMesaeSEn6q6ChfM8pWnPQJKLUXfA2EDta9_GfXeR0nVxp05YsKLhKu5Q1yh-vLv-lstCOVbQiEd6xmD7B7KuI8uDL1x0nj5Q=w1366-h434-s-no-gm?authuser=2" />
  </a>
</p>


<h1 align="center">Jornada360</h1>

<p align="center">
  Controle de jornada para motoristas profissionais: horas trabalhadas, horas extras,<br />
  adicional noturno, escala de folgas, quilometragem e relatórios em PDF.
</p>

<p align="center">
  <a href="https://jornada360.valetechsolucoes.com.br"><img src="https://img.shields.io/badge/Acessar_o_app-Jornada360-1E263C?style=for-the-badge" alt="Acessar o app" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-1E263C?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-1E263C?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.8" />
  <img src="https://img.shields.io/badge/Vite-6-1E263C?style=flat-square&logo=vite&logoColor=white" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3-1E263C?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 3" />
  <img src="https://img.shields.io/badge/Supabase-Postgres-1E263C?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Capacitor-Android-1E263C?style=flat-square&logo=capacitor&logoColor=white" alt="Capacitor Android" />
</p>

---

## Sumário

- [Sobre](#sobre)
- [Funcionalidades](#funcionalidades)
- [Como as horas são calculadas](#como-as-horas-são-calculadas)
- [Planos](#planos)
- [Como instalar no celular](#como-instalar-no-celular)
- [Tecnologia](#tecnologia)
- [Desenvolvimento](#desenvolvimento)
- [Publicação](#publicação)
- [Autor](#autor)

## Sobre

O motorista registra o dia em poucos toques e o app faz as contas do ciclo de fechamento da empresa: quanto trabalhou, quanto fez de hora extra a 50% e a 100%, quanto foi noturno e quanto rodou. No fim do período, gera um PDF para conferir com a folha de ponto.

## Funcionalidades

**Jornadas**
- Tela inicial com o resumo do ciclo e a jornada de hoje (início, refeição e fim).
- Registro de trabalho, plantão ou folga, com marcação de feriado e de folga trabalhada.
- Refeição, descanso extra, entregas, KM inicial e final, número da viagem e observações.
- O nome do número da viagem é configurável (RV, Shift etc.).
- Rascunho salvo no aparelho enquanto o formulário não é enviado.
- Histórico com ordenação por data, total de horas ou horas extras.
- Aviso de jornadas que ficaram incompletas.

**Escala e configurações**
- Escalas 6x1, 5x2, 6x2, 4x2 e 12x36, com calendário de dias de trabalho e folga.
- Jornada base, dia de fechamento do ciclo, nome da empresa e controle de KM.
- Histórico de configurações: mudar de empresa ou de regra não recalcula os períodos anteriores.

**Relatórios**
- PDF de ponto e horas, pelo ciclo de fechamento.
- PDF de KM rodado, pelo mês do calendário.
- Prévia na tela, com opção de baixar ou compartilhar.

**Conta**
- Cadastro com e-mail e senha, recuperação de senha e foto de perfil.
- Exclusão da própria conta pelo app, com cancelamento da assinatura e remoção dos dados.

**Administração**
- Painel restrito ao administrador, para acompanhar usuários, planos e a integração de pagamentos.

## Como as horas são calculadas

| Situação | Regra aplicada |
|---|---|
| Tempo trabalhado | Do início ao fim, menos refeição e descanso extra. Jornadas que passam da meia-noite são aceitas. |
| Dia comum | O que passa da jornada base é hora extra a **50%**. |
| Feriado ou folga trabalhada | Todo o tempo trabalhado é hora extra a **100%**. |
| Plantão (sem feriado nem folga trabalhada) | Não gera hora extra. |
| Adicional noturno | Das 22h às 5h, descontada a refeição nesse intervalo, com a hora noturna reduzida (52min30s). |

> Os valores servem para acompanhamento e conferência. Acordos e convenções coletivas podem prever regras diferentes.

## Planos

| | Gratuito | PRO |
|---|---|---|
| Registro de jornadas e resumo do ciclo | Incluído | Incluído |
| Relatório em PDF | 1 por mês | Ilimitado |
| Calendário completo de escala | 1 visualização por mês | Ilimitado |
| Preço | R$ 0 | R$ 9,90 por mês ou R$ 99,90 por ano |

O PRO é pago por Pix ou cartão, pelo [Asaas](https://www.asaas.com). Ao cancelar, o acesso continua até o fim do período já pago.

## Como instalar no celular

**iPhone:** abra [jornada360.valetechsolucoes.com.br](https://jornada360.valetechsolucoes.com.br) no Safari, toque em **Compartilhar** e em **Adicionar à Tela de Início**.

**Android:** use o aplicativo Android ou abra o endereço no Chrome e toque em **Instalar app**.

O app precisa de internet para salvar os registros.

## Tecnologia

| Camada | Ferramentas |
|---|---|
| Interface | React 19, TypeScript, Vite, Tailwind CSS, React Router, Lucide |
| Dados e login | Supabase (Postgres, Auth, Storage e Edge Functions) |
| Pagamentos | Asaas, com suporte a assinaturas antigas do Mercado Pago |
| Mobile | PWA e app Android com Capacitor 8 |
| Hospedagem | Vercel |

### Estrutura

```
Jornada360/
├── App.tsx, index.tsx     # rotas e inicialização
├── pages/                 # telas
├── components/            # layout, peças de interface e painel de administração
├── contexts/              # autenticação e jornadas
├── hooks/                 # hooks compartilhados
├── lib/                   # cálculos, cliente Supabase e ajustes do Android
├── types.ts               # tipos do domínio
├── public/                # manifest, ícones e service worker
├── supabase/
│   ├── functions/         # Edge Functions
│   └── migrations/        # alterações do banco
└── android/               # projeto nativo
```

### Edge Functions

| Função | O que faz |
|---|---|
| `asaas-subscription` | Cria, sincroniza e cancela assinaturas |
| `asaas-webhook` | Recebe os avisos de pagamento do Asaas |
| `delete-account` | Cancela as cobranças e exclui a conta |
| `mp-create-pix-payment`, `mp-create-subscription`, `mp-sync-subscription`, `mp-webhook` | Fluxo do Mercado Pago |

## Desenvolvimento

Requer [Node.js](https://nodejs.org) 22 ou mais recente.

```bash
git clone https://github.com/luizdovale/Jornada360.git
```

```bash
cd Jornada360
```

```bash
npm install
```

```bash
npm run dev
```

O app abre em `http://localhost:3000`.

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Gera a versão de produção em `dist/` |
| `npm run preview` | Serve a versão gerada |

> **Atenção:** o endereço e a chave pública do Supabase estão em `lib/supabaseClient.ts`, então o ambiente local usa o **banco de produção**. Para testar à vontade, aponte para um projeto Supabase próprio.

As pastas `supabase/migrations` guardam as alterações feitas sobre um banco já existente. Elas não recriam o banco do zero.

As chaves secretas das Edge Functions ficam apenas no painel do Supabase: `ASAAS_API_KEY`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` e, opcionalmente, `ASAAS_BASE_URL`, `ASAAS_WEBHOOK_TOKEN` e `SITE_URL`.

## Publicação

- **Site:** cada envio para a branch `main` é publicado automaticamente pela Vercel.
- **Edge Functions e banco:** são publicados separadamente, no Supabase. O envio ao GitHub não os atualiza.
- **Android:** o app carrega o site publicado, então mudanças de tela chegam sem nova versão. Só mudanças na parte nativa (`android/` ou `capacitor.config.ts`) exigem gerar e enviar um novo pacote.

## Autor

Desenvolvido por **Luiz Fernando** ([ValeTech Soluções](https://valetechsolucoes.com.br)).

Contato: [luizdovaletech@gmail.com](mailto:luizdovaletech@gmail.com)

## Licença

Este projeto está licenciado sob a **MIT License**.
