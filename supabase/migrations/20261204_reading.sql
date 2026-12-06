-- Execute somente em um projeto Supabase novo, antes de conectar o aplicativo.
-- O cadastro e as senhas ficam em auth.users, gerenciados pelo Supabase Auth.
begin;

create table public.capitulos_lidos (
  user_id uuid not null references auth.users(id) on delete cascade,
  livro text not null check (char_length(livro) between 1 and 80),
  capitulo smallint not null check (capitulo between 1 and 150),
  lido_em timestamptz not null default now(),
  primary key (user_id, livro, capitulo)
);
create index capitulos_lidos_recente on public.capitulos_lidos(user_id, lido_em desc);

create table public.metas_leitura (
  user_id uuid primary key references auth.users(id) on delete cascade,
  escopo text not null check (escopo in ('biblia', 'antigo', 'novo')),
  data_alvo date not null,
  atualizado_em timestamptz not null default now()
);

alter table public.capitulos_lidos enable row level security;
alter table public.metas_leitura enable row level security;

revoke all on public.capitulos_lidos, public.metas_leitura from anon;
revoke all on public.capitulos_lidos, public.metas_leitura from authenticated;
grant select, insert, update, delete on public.capitulos_lidos, public.metas_leitura to authenticated;

create policy capitulos_do_usuario on public.capitulos_lidos
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy meta_do_usuario on public.metas_leitura
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

commit;
