<h1 align="center">📖 Bíblia Sagrada</h1>

<p align="center">
  A Palavra que transforma vidas — leia a bíblia completa, pesquise versículos, marque favoritos e acompanhe seu progresso.
</p>

<p align="center">
  <a href="#tecnologias">Tecnologias</a> |
  <a href="#funcionalidades">Funcionalidades</a> |
  <a href="#como-rodar">Como rodar</a> |
  <a href="#licença">Licença</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="license" />
  <img src="https://img.shields.io/badge/React-20232A?style=flat&logo=react" alt="react" />
</p>

---

## Sobre o projeto

**Publicado:** integração da API.Bible para substituir a NVI no
leitor e na pesquisa, com NAA/ARC/NTLH conforme liberação da chave. Nesta mudança,
o texto e a pesquisa passam a exigir internet; o progresso existente é preservado.
Consulte [configuração e testes da API.Bible](server/API_BIBLE.md). Os trechos
históricos abaixo sobre Bíblia offline descrevem a versão anterior.

O **Bíblia Sagrada** é um aplicativo web feito em React para leitura da bíblia, com navegação por livros e capítulos, busca de versículos e acompanhamento de progresso de leitura.

## Funcionalidades

- 📖 **Leitura** — navegue por todos os livros do Antigo e Novo Testamento
- ❤️ **Favoritos** — marque versículos para revisitar depois
- 📈 **Progresso** — acompanhe sua jornada de leitura
- 🔍 **Busca** — encontre versículos, capítulos ou livros rapidamente

## Instalar como aplicativo (PWA)

O Bibliavida pode ser instalado pela opção **Instalar Bibliavida** no menu. PWA é o mesmo site com ícone e janela própria, sem exigir publicação em uma loja. A configuração de instalação e o cache offline são gerados no build de produção.

Para testar no computador:

```powershell
cd C:\Users\Gustavo\Desktop\reactbiblia\biblia
npm.cmd run build
npm.cmd run pwa:preview
```

Abra **http://localhost:4173/instalar**. Esse comando serve o build e a API na mesma origem, usando o MariaDB e a configuração SMTP locais. Não precisa abrir outra API na porta 4173. Espere a indicação de que a Bíblia está preparada antes de testar sem conexão. A prévia precisa ser reiniciada após um novo build ou alteração de configuração. `npm.cmd start` continua disponível para desenvolvimento, mas não registra o service worker.

No iPhone, depois da publicação em um endereço HTTPS acessível pelo aparelho, abra o site no Safari e use **Compartilhar → Adicionar à Tela de Início**. Se aparecer, deixe **Abrir como App** ligado. O localhost do computador não é acessível como localhost no celular; acessar um IP da rede por HTTP também não habilita o modo offline de produção.

- **Offline:** home, seleção de livros e capítulos, texto da Bíblia e busca. O preparo inicial baixa cerca de 4 MB, além dos arquivos do aplicativo.
- **Com conexão:** login, cadastro, recuperação de senha, progresso e metas. Não há fila de alterações offline. Pedidos à API, senhas e dados pessoais não são salvos no cache PWA.
- **Atualizações:** o site avisa quando há uma nova versão. O usuário escolhe **Atualizar**, evitando recarregar a leitura sem aviso.
- **Armazenamento:** limpar os dados do site ou a remoção do cache pelo navegador exige novo preparo com internet. O cache offline não substitui o banco de dados.

Publicação: sirva o conteúdo de `build/` na raiz de um domínio HTTPS. Configure fallback de navegação para `index.html`, preserve os arquivos estáticos e encaminhe `/api` para o backend Python. Rotas desconhecidas da API devem continuar retornando JSON/404, sem fallback HTML. Sirva `service-worker.js` e `index.html` com revalidação (`Cache-Control: no-cache`), MIME JavaScript correto para o worker e `APP_ORIGIN` configurado com a origem HTTPS. Configure `COOKIE_SECURE=true`. Não publique a pasta `server`, o `.env` nem o MariaDB na hospedagem estática.

Testes do worker: `npm.cmd run test:pwa`. Os testes simulam a navegação sem rede e verificam que API e requisições de escrita não entram no cache; a instalação real ainda deve ser conferida no Safari/iPhone e Android após a publicação.

Os ícones reutilizam o símbolo de livro da identidade do site. A fonte está em `public/icon.svg`; para recriar os PNGs no Windows, execute `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/create-pwa-icons.ps1`.

## Versão online atual e próxima sessão

O tutorial da home usa `public/media/tutorial-bibliavida-v2.mp4` e uma capa
extraída do vídeo. O MP4 só é solicitado ao clicar para assistir e não integra o
cache offline. `deploy/video-worker.mjs` oferece respostas HTTP parciais para
reprodução e navegação no Safari; o Worker também atende `/api/bible/*`.
Valide esse suporte com `node --test scripts/video-worker.test.cjs`.
Para publicar alterações do vídeo, use Wrangler: o ZIP contém apenas os assets,
enquanto o tratamento de streaming está no Worker e em `wrangler.jsonc`.

A PWA está publicada em https://white-bonus-ee12.gumattosv.workers.dev com
Supabase Auth, progresso e metas. O texto bíblico permanece disponível offline;
contas e gravações precisam de conexão. A publicação atual usa Cloudflare Workers
Static Assets e `wrangler.jsonc`, com fallback de aplicação de página única.

Configuração: copie `.env.supabase.example` para `.env.supabase.local` e informe
a URL e a chave publicável do projeto. Nunca use chaves secret/service_role.
Veja [a integração Supabase](supabase/README.md) para banco, RLS e e-mails.

```powershell
npm.cmd run start:supabase
npm.cmd run build:supabase
npx.cmd --yes wrangler@4.171.0 deploy
```

O build cria `release/bibliavida-online.zip`. Antes de publicar, confirme a conta
Cloudflare autorizada e o conteúdo de `build-public/release-info.json`.
`npm.cmd start` e `npm.cmd run server` preservam a alternativa local Python/MariaDB.
Os dois bancos não são sincronizados automaticamente. Os arquivos em `deploy/`
são uma preparação alternativa para VM, não usada nem validada com Docker nesta
publicação. Nenhum servidor ou plano pago foi contratado.

Validação desta sessão: 40 testes React e 4 testes do service worker passaram.
As políticas do Supabase foram verificadas com contas temporárias e rollback,
preservando os dados existentes. Login e envio de recuperação foram testados
pelo usuário. A versão pública e as rotas de login, recuperação, leitura e service
worker foram verificadas após o deploy.

**Objetivo para amanhã, 06/12/2026:** definir uma URL pública melhor, priorizando
uma opção gratuita. Verificar se basta renomear o subdomínio Cloudflare ou se há
um domínio próprio disponível; atualizar Site URL e Redirect URLs do Supabase;
testar confirmação, recuperação, login e instalação da PWA no novo endereço.
Uma troca de origem pode exigir reinstalar a PWA e preparar novamente o cache
offline. Não comprar domínio nem mudar de plano sem autorização.

### Próximas metas do projeto

- [ ] Melhorar a URL/domínio público e atualizar os links de autenticação.
- [ ] Adicionar novas versões/traduções da Bíblia, com seleção na leitura.
- [ ] Adicionar comentários bíblicos relacionados às passagens.
- [ ] Incluir devocionais diários gerados com auxílio de IA, com referência bíblica,
  reflexão e oração, identificando o conteúdo gerado por IA. Avaliar revisão,
  qualidade das referências e custos antes de implementar.
- [ ] Melhorar a aba de pesquisa, tornando a busca e a apresentação dos resultados
  mais claras e fáceis de usar.

Antes de incorporar novas traduções e comentários, verificar as fontes e as
licenças de uso e distribuição. Definir os conteúdos e os detalhes da pesquisa
com o usuário na etapa de implementação, mantendo a preferência por gratuidade.

## Primeira publicação gratuita: somente leitura (histórico)

Para gerar o pacote público sem conectar ou expor o backend local:

```powershell
npm.cmd run build:public
```

Esse comando gera `build-public/` separado do build local e `release/bibliavida-pwa.zip`. O ZIP tem os arquivos estáticos na raiz, sem código Python, `.env`, arquivos SQL ou source maps. O empacotador compara o conteúdo com as credenciais locais e interrompe o processo se encontrar alguma delas. Essa verificação é uma proteção adicional e não representa uma auditoria completa de segurança.

O modo público bloqueia chamadas da aplicação à API e substitui as telas de conta por uma explicação. A home oferece leitura, busca e instalação. O projeto local continua completo com `npm.cmd start` e `npm.cmd run server`; o build local continua sendo `npm.cmd run build`. O cadastro completo agora coleta somente nome, sobrenome, e-mail e senha. Dados antigos não foram apagados do banco; CPF e data de nascimento existentes não são retornados nas respostas de sessão.

Para publicar na Cloudflare Pages pelo painel:

1. Crie sua conta na Cloudflare e abra **Workers & Pages**.
2. Escolha criar uma aplicação **Pages** e o envio direto dos arquivos (upload/drag and drop).
3. Escolha um nome para o projeto e envie apenas `release/bibliavida-pwa.zip`.
4. Publique e abra o endereço HTTPS `*.pages.dev` informado pelo painel.
5. No iPhone, abra esse endereço no Safari e use **Compartilhar → Adicionar à Tela de Início**.
6. Abra o ícone, entre em **Instalar Bibliavida** e espere o aviso de leitura offline preparada antes de testar sem internet.

Não envie a pasta completa do projeto, `server/`, `.env`, banco de dados ou credenciais. O arquivo `public/_headers` define as proteções de conteúdo, enquadramento, referência e permissões, além da revalidação do worker e do HTML. As rotas da SPA usam o fallback padrão de Pages para `index.html`.

O upload direto aceita ZIP e dispensa acesso ao GitHub, mas o mesmo projeto Pages não pode ser convertido posteriormente para integração Git; para isso, crie outro projeto. A plataforma oferece endereço de subdomínio; um domínio próprio é opcional. Os planos gratuitos têm limites e devem ser conferidos no momento da publicação. Referências: [upload direto](https://developers.cloudflare.com/pages/get-started/direct-upload/), [headers](https://developers.cloudflare.com/pages/configuration/headers/) e [limites](https://developers.cloudflare.com/pages/platform/limits/).

Esta publicação não disponibiliza contas, metas ou sincronização. Para a etapa completa, será necessário hospedar a API e um banco privado, configurar `APP_ORIGIN`, cookies seguros e backups. Não abra a porta do MariaDB do computador para tentar conectar a PWA pública.

## Banco de dados e API

O projeto agora utiliza uma API Python com Flask preparada para MariaDB para cadastro, login, progresso e metas. Consulte [server/README.md](server/README.md) para configurar o banco, iniciar a API e planejar a transferência dos dados do Supabase. A transferência das contas existentes ainda exige exportação e uma estratégia para as senhas.

## Tecnologias

- React
- React Router DOM
- Tailwind CSS
- Lucide Icons

## Como rodar

\`\`\`bash
git clone https://github.com/Gumatosv/biblia-sagrada.git
cd biblia-sagrada
npm install
npm start
\`\`\`

## Licença

Este projeto está sob a licença MIT.    
