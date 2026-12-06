# Preparação do Supabase

## Integração do DbBiblia (05/12/2026)

Projeto: `qgiznckjsmzehqwfjryj`. Foram aplicadas as migrações remotas
`adapt_existing_profiles_and_secure_access` e `align_profile_lengths_with_signup`.
O SQL equivalente está em `repair_existing_project.sql`.

As duas contas, os 1.088 registros de capítulos e a meta existentes foram preservados.
O cadastro agora aceita nome, sobrenome e e-mail sem exigir CPF ou nascimento.
As políticas restringem o acesso aos registros do usuário autenticado. A função
de trigger não pode ser chamada diretamente por anon/authenticated.

Os testes de isolamento usam contas sintéticas dentro de uma transação revertida;
o teste está em `verify_existing_project.sql` e não deixa registros no banco.

### Comandos

- `npm.cmd start`: versão local com API Python/MariaDB, como antes.
- `npm.cmd run start:supabase`: React com Auth e dados diretamente no Supabase.
- `npm.cmd run build:public`: pacote de leitura sem contas, como antes.
- `npm.cmd run build:supabase`: gera `release/bibliavida-online.zip` com contas.

Não execute dois servidores React na mesma porta. O modo Supabase não precisa
iniciar a API Python. `.env.supabase.local` contém somente URL e chave publicável,
está ignorado pelo Git e nunca deve conter senhas ou chaves secret/service_role.
O MariaDB continua local e não sincroniza automaticamente com o Supabase.

### Antes da publicação com contas

1. Em Authentication > URL Configuration, use como Site URL
   `https://white-bonus-ee12.gumattosv.workers.dev` e adicione os redirecionamentos
   exatos `/login` e `/redefinir-senha` nesse domínio. Para desenvolvimento,
   adicione `http://localhost:3000/login` e `http://localhost:3000/redefinir-senha`.
2. Configure SMTP para confirmação e recuperação de senha no próprio Supabase.
   O Gmail configurado em `server/.env` pertence à API local; não é transferido
   automaticamente. Nunca coloque a senha de app do Google no React.
3. Valide cadastro e confirmação por e-mail, login de uma conta antiga e
   recuperação de senha. As contas do MariaDB não foram importadas.
4. Publique o novo ZIP na Cloudflare somente após validar os fluxos acima.

Pendência do advisor: a proteção contra senhas vazadas está desativada. Verifique
a disponibilidade desse recurso no plano atual antes de ativá-lo; nenhuma
alteração de plano foi feita.

## Instruções antigas para um projeto novo

**Não execute `migrations/20261204_reading.sql` no DbBiblia existente.** Esse
arquivo foi preparado antes da inspeção, somente para um banco novo e vazio.
As instruções abaixo são históricas, não o estado da integração atual.

Esta pasta prepara a futura versão online. O aplicativo ainda usa a configuração
atual; nenhum banco foi alterado pela criação destes arquivos.

1. Acesse https://supabase.com/dashboard usando sua conta existente ou crie uma.
2. Use uma organização no plano Free e crie um projeto novo para evitar conflitos
   com as tabelas de versões antigas. Guarde a senha do banco fora do repositório.
3. Execute `migrations/20261204_reading.sql` no SQL Editor desse projeto novo.
4. Em Authentication > URL Configuration, configure a URL pública da PWA e os
   redirecionamentos de confirmação e recuperação quando a integração estiver pronta.
5. Configure SMTP próprio para os e-mails de autenticação. O envio padrão do
   Supabase é restrito para testes; não substitui um serviço de e-mail público.

Cada usuário só pode consultar e alterar seu próprio progresso e sua própria meta
por meio das políticas RLS. Antes de publicar, verificar com duas contas que uma
não consegue acessar nem modificar os registros da outra.

O frontend deverá receber apenas a URL e a chave publicável do projeto. Nunca
colocar chave secret/service_role, senha de banco ou senha de Gmail no React.

## Preservação do ambiente local

O Python, o MariaDB e suas tabelas locais continuam preservados. A versão online
será selecionada explicitamente na configuração do build. Os dois bancos não
terão sincronização automática: dados novos online não aparecem no MariaDB.
Para uma futura mudança, será preciso exportar e migrar os dados atualizados.

A migração de contas e progresso ainda não foi executada. As senhas locais usam
um formato diferente do Supabase Auth; a estratégia de importação/recuperação
deve ser definida antes de mover as contas existentes. Não copiar a tabela local
`users` para o schema público nem publicar hashes de senha.

## Validação pendente

O SQL ainda precisa ser executado em um projeto Supabase de teste. A integração
do frontend, os testes de isolamento, o fluxo de e-mail e uma nova publicação da
PWA precisam ser concluídos antes de ativar contas online.
