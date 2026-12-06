# Integração API.Bible

Publicado em https://app.bibliavida.workers.dev em 06/12/2026.
O segredo `API_BIBLE_KEY` foi cadastrado no Worker. No endereço público,
catálogo NAA/ARC/NTLH, João 3 e busca por esperança responderam com sucesso.
A home exibe o versículo do dia extraído do capítulo na tradução selecionada,
reutilizando o cache, os créditos e o token FUMS. O cartão foi compactado para celular.

## Fonte e comportamento

O leitor e a pesquisa consultam `/api/bible/*` na mesma origem. A chave nunca é
enviada ao navegador. O servidor usa o header `api-key` para chamar somente
`https://rest.api.bible/v1` e não segue redirecionamentos do provedor.

- Flask: `server/bible_api.py`, registrado na API Python existente.
- Cloudflare: `deploy/bible-api.mjs`, integrado ao Worker existente em
  `deploy/video-worker.mjs`; não precisa de outra hospedagem Python para o site.
- Protocolo comum e mapa dos 66 livros: `src/data/apiBible.json`.
- Credenciais, progresso, metas e tabelas existentes não foram migrados ou apagados.

`GET /bibles?language=por&include-full-details=true` descobre as edições liberadas
para a chave. Não há IDs de tradução inventados ou fixados no código. Somente
NAA, ARC e NTLH reconhecidas por abreviação/nome do catálogo aparecem no seletor.
Uma edição por tradução é selecionada deterministicamente se houver variantes.
NAA é o padrão quando habilitada; na ausência dela, ARC e depois NTLH. A
disponibilidade depende da conta, do plano e das licenças do provedor: as três
edições não são prometidas no plano gratuito.

A preferência é salva em `localStorage.bible-version`; valores antigos NVI,
IDs não habilitados ou desconhecidos caem na NAA ou na primeira edição habilitada.
Trocar de versão conserva a rota, livro, capítulo, versículo destacado e marcação.
As marcações continuam independentes da tradução, usando os mesmos nomes de livros.

A busca só é enviada após confirmar o termo (formulário ou link já confirmado).
Trocar a tradução repete o termo confirmado naquela tradução. São 20 resultados
por página. Os créditos acompanham os resultados e o capítulo. O JSON de conteúdo
é renderizado com elementos React, sem executar HTML retornado pela API.

## Cadastrar a chave — não enviar pelo chat

No computador, adicione em **`server/.env`**, que está ignorado pelo Git:

```dotenv
API_BIBLE_KEY=
```

Preencha o valor diretamente no arquivo privado e reinicie a API. Nunca use o
prefixo `REACT_APP_` para esse segredo. Não coloque a chave em `wrangler.jsonc`,
no frontend, em commits ou em logs.

Para configurar outro ambiente Cloudflare, cadastre `API_BIBLE_KEY` em **Worker app →
Settings → Variables and Secrets → Add → Secret**, ou execute localmente:

```powershell
npx.cmd --yes wrangler@4.171.0 secret put API_BIBLE_KEY
```

O segredo já foi configurado no Worker atual; o comando serve para configurar ou atualizar.
A chave é inserida na solicitação oculta do terminal, nunca como argumento.
Em desenvolvimento com Wrangler, `.dev.vars` é outra opção privada; esse nome
também está ignorado pelo Git. Antes de publicar, habilite as edições desejadas
no painel API.Bible conforme as permissões/licenças disponíveis.

## Teste real depois de configurar

Na pasta `biblia`:

```powershell
.\server\.venv\Scripts\python.exe .\server\check_bible_api.py
```

O teste lista apenas códigos, IDs e nomes das edições autorizadas e verifica
João 3, pesquisa “esperança”, créditos e FUMS em cada edição. Não imprime o
segredo nem o conteúdo completo; não toca no progresso ou nas metas. Sem chave,
encerra com código 2 e informa a configuração pendente. Não simula sucesso real.

Para testar a UI com contas Supabase e leitura via Flask, mantenha os dois
terminais abertos:

```powershell
npm.cmd run server
```

```powershell
npm.cmd run start:supabase
```

Abra `http://localhost:3000/leitura/Jo%C3%A3o/3`, troque as edições habilitadas e
depois pesquise “esperança”. Confirme a mesma marcação antes/depois da troca.
No modo local MariaDB, use `npm.cmd start` no lugar de `start:supabase`.

## Créditos, FUMS e cache

As respostas de capítulos e pesquisa preservam `meta.fumsToken` e os créditos
da edição (buscando os detalhes da Bíblia caso o catálogo não inclua copyright).
O frontend chama `fums('trackView', token)` somente quando exibe conteúdo.
O script oficial é `https://pkg.api.bible/fumsV3.min.js`; a CSP foi atualizada.
O ID opcional da conta não é compartilhado com o rastreador.

O servidor guarda capitulos por uma hora e buscas por cinco minutos, separados
por edicao, passagem, termo e pagina. O catalogo permanece por cinco minutos.
O cache em memoria tem limite de 64 entradas e 8 MiB; respostas individuais
acima de 512 KiB e erros nao sao armazenados. Trocar a chave limpa o cache.
Ele e descartado ao reiniciar Python ou reciclar uma instancia do Worker;
nao e persistente nem compartilhado entre instancias. Pedidos simultaneos
reaproveitam o resultado em andamento (Python serializa o acesso).
Creditos e FUMS continuam presentes, inclusive ao exibir conteudo do cache.
O navegador recebe `Cache-Control: no-store`, sem cache de texto no service
worker. A validade fica abaixo dos 14 dias recomendados e do maximo de 30 dias.

A fonte NVI original continua no repositório, mas o gerador remove sua cópia dos
builds. Ela não é consultada pelo leitor, pesquisa ou home, nem serve de fallback.
Uma atualização da PWA remove os caches antigos do aplicativo. Portanto, nesta
integração, ler e pesquisar exige internet; não há promessa de Bíblia offline.

Timeout, serviço indisponível, edição proibida, passagem ausente e limite 429
produzem mensagens específicas. Erros brutos do provedor não são retornados ou
registrados. No futuro, limites por visitante no edge/WAF podem complementar a
proteção da cota; o proxy não transforma a chave privada em um limite de consumo.

## Verificações realizadas nesta etapa

Testes locais usam fixtures identificadas como fictícias, não comprovam acesso
real a NAA/ARC/NTLH. Foram cobertos catálogo autorizado, migração de preferência
NVI, troca de edição em João 3, busca confirmada por esperança, paginação da
consulta, créditos/FUMS, erros, expiração de metadados e progresso preservado.
O build React e o dry-run local do Worker foram verificados.

Após o cadastro local da chave, o teste real foi executado com sucesso:

- NAA: `1368c5774fbd64c0-01`; João 3 e busca esperança (146 resultados).
- ARC: `3129f41d6c0103b0-01`; João 3 e busca esperança (140 resultados).
- NTLH: `acef2bc597c450a1-01`; João 3 e busca esperança (234 resultados).

Os IDs acima documentam o catálogo observado, não são usados como constantes da
integração. As respostas reais incluíram créditos e tokens FUMS. Isso não comprova
a entrega de eventos do rastreador no navegador, que deve ser conferida na UI.
Progresso e metas não foram consultados ou modificados pelo teste real.
O deploy foi autorizado e realizado após a validação local. O segredo foi
cadastrado separadamente; a chave local não é transferida pelo build React.

Referências oficiais: [Bíblias](https://docs.api.bible/guides/bibles/),
[capítulos](https://docs.api.bible/guides/chapters/),
[pesquisa](https://docs.api.bible/guides/search/),
[formatos](https://docs.api.bible/resources/content-output-formats/),
[FUMS](https://docs.api.bible/resources/fair-use/),
[cache](https://care.api.bible/article/401-caching-content).
