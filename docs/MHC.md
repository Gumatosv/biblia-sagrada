# Matthew Henry no Bíblia Vida

## Fonte e preservação

Fonte: módulo **MHC 2.2** anexado pelo usuário, CrossWire/SWORD, preparado a
partir da CCEL. O arquivo `mhc.conf` declara `DistributionLicense=Public Domain`.
SHA-256 do ZIP: `6bcb936873ca144e317805e5c1677940fd86e2403f7c14517752e44f25c8882b`.

O importador `scripts/import_mhc.py` lê zCom4/ZIP/BOOK e valida o índice KJV.
Os 66 livros originais ficam em `public/commentaries/mhc/en/*.json.gz`.
Cada entrada mantém autor e fonte, início/fim, hash do texto-fonte, OSIS original,
parágrafos, títulos e destinos OSIS das referências. Versículos vinculados no
módulo compartilham o mesmo comentário; não são apresentados como comentários
individuais escritos pelo autor. Introduções ficam separadas dos versículos.

```powershell
python scripts/import_mhc.py C:/caminho/MHC.zip
python -m unittest discover -s scripts -p test_mhc_import.py
```

## Tradução para português

João 1–21 está preparado como **rascunho de tradução automática local**, sem
revisão textual integral. João 1 possui correções editoriais parciais em
`scripts/data/mhc-pt-BR-editorial.json`; os demais capítulos estão pendentes
de revisão. A interface identifica “Tradução do Bíblia Vida · Prévia” e expõe
o método e a fonte em “Sobre a tradução e a fonte”. Não é uma tradução oficial
de Matthew Henry, da CrossWire ou da CCEL.

Os arquivos por capítulo ficam em `public/commentaries/mhc/pt-BR/JHN/`.
`src/data/mhcPortuguese.json` informa quais capítulos existem; a interface não
substitui silenciosamente um capítulo ausente por outro ou pelo inglês.
Os testes verificam todos os parágrafos, intervalos e referências em relação ao
original; isso não substitui uma revisão de fidelidade da tradução.

A ferramenta opcional usa CTranslate2 e SentencePiece com o pacote Argos
`translate-en_pt-1_9` / OPUS-MT. O modelo original é CC BY 4.0; crédito a
Jörg Tiedemann e Santhosh Thottingal (2020). Ferramentas, modelo e cache de
tradução estão em `.local-installers/mhc/`, ignorado pelo Git. Não são enviados
ao navegador, nem exigidos para executar o aplicativo.

```powershell
$env:PYTHONPATH=(Join-Path (Get-Location) '.local-installers/mhc/python')
.\server\.venv\Scripts\python.exe scripts/translate_mhc.py --model .local-installers/mhc/translation-model/translate-en_pt-1_9 --book JHN --all-chapters --skip-existing
```

O processo salva checkpoints por entrada e publica cada arquivo local somente
quando o capítulo está completo, usando substituição atômica. O catálogo é
atualizado ao final. `--skip-existing` preserva capítulos já produzidos; para
reaplicar alterações editoriais, gere explicitamente o capítulo sem essa opção.
O conteúdo traduzido vem exclusivamente do módulo MHC em domínio público,
sem enviar textos ou chaves para um serviço de tradução e sem consumir API.Bible.

## Leitura e celular

O seletor de comentário fica abaixo do seletor da Bíblia. Os números dos
versículos abrem um painel sem alterar os parágrafos bíblicos. No celular,
o painel abre uma tela de estudo com a Bíblia acima e o comentário abaixo,
cada um com rolagem própria. Os números e as setas permitem mudar o versículo
sem fechar a explicação. Os cabeçalhos distinguem versículo selecionado de
intervalo comentado pelo autor. Referências cruzadas explícitas são mostradas
com nomes em português e capítulo/versículo completos; não são tratadas como
divisões temáticas inferidas. O fundo fica bloqueado até fechar pelo X.
O texto da Bíblia já carregado é reutilizado, sem outra consulta API.Bible;
a nova exibição na tela dividida envia o token FUMS correspondente.

A alça entre as duas leituras permite regular o espaço arrastando. Arrastar
até o topo, tocar duas vezes na alça ou usar o botão de expansão deixa apenas
o comentário visível; o botão de restauração volta à divisão anterior, sem
perder a rolagem. A preferência é salva no dispositivo. A alça também aceita
setas do teclado, Home e End. Cancelar um gesto restaura o tamanho inicial.

As divisões editoriais por versículo dentro do comentário de João 1 ficam em
`src/data/mhcVerseSections.json`. Elas se aplicam apenas ao hash exato do texto
importado, preservando todos os parágrafos e a ordem original. Para os demais
capítulos, os títulos, referências e divisões originais continuam disponíveis;
nenhuma divisão temática é inferida automaticamente de uma referência cruzada.

Para testar no Safari do iPhone antes de publicar:

1. Mantenha React (`npm.cmd run start:supabase`) e API (`npm.cmd run server`)
   abertos no computador.
2. Conecte iPhone e computador à mesma rede Wi-Fi.
3. Abra `http://<IPv4-do-computador>:3000/leitura/Jo%C3%A3o/2?comentario=mhc-pt`.
4. Escolha outro capítulo e toque em um número de versículo.

Essa é uma prévia no navegador pela rede local; o app instalado usa a versão
publicada e não recebe estas mudanças até um novo deploy. O catálogo e os
capítulos portugueses são arquivos locais do site; abrir os comentários não
consome API.Bible. A leitura da Bíblia continua usando a integração e seu cache.

## Aplicativos já instalados

A versão foi publicada em `app.bibliavida.workers.dev`. O acesso anterior
`white-bonus-ee12.bibliavida.workers.dev` também foi atualizado, pois ainda
entregava um bundle antigo e pode ser a origem de instalações anteriores.
Enquanto essas instalações forem mantidas, publique a mesma versão nos dois
Workers (o segundo usa `wrangler deploy --name white-bonus-ee12`). Ambos têm
o segredo `API_BIBLE_KEY` configurado separadamente.

O aplicativo verifica o service worker ao iniciar e ao voltar para a tela,
com intervalo mínimo entre verificações automáticas. A página `/instalar`
oferece “Verificar atualização” e “Atualizar agora”. A instalação continua
exigindo ação do usuário para ativar a atualização e recarregar a interface.
Isso não permite controlar remotamente a tela do iPhone; uma instância antiga
que ficou aberta precisa ser reaberta para receber a versão publicada.
