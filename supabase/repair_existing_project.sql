begin;
alter table public.profile alter column cpf drop not null;
alter table public.profile alter column data_nasc drop not null;
alter table public.profile alter column nome type varchar(100),
  alter column sobrenome type varchar(100), alter column email type varchar(254);
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profile (id, nome, sobrenome, email)
  values (new.id,
    left(coalesce(new.raw_user_meta_data->>'nome', ''), 100),
    left(coalesce(new.raw_user_meta_data->>'sobrenome', ''), 100),
    new.email);
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create index if not exists capitulos_lidos_user_recente on public.capitulos_lidos(user_id, lido_em desc);
do $$
declare p record; owner_column text;
begin
  for p in select tablename, policyname, cmd from pg_policies
    where schemaname='public' and tablename in ('capitulos_lidos','metas_leitura','profile')
  loop
    owner_column := case when p.tablename='profile' then 'id' else 'user_id' end;
    if p.cmd='INSERT' then
      execute format('alter policy %I on public.%I to authenticated with check ((select auth.uid()) = %I)', p.policyname,p.tablename,owner_column);
    elsif p.cmd='UPDATE' then
      execute format('alter policy %I on public.%I to authenticated using ((select auth.uid()) = %I) with check ((select auth.uid()) = %I)', p.policyname,p.tablename,owner_column,owner_column);
    else
      execute format('alter policy %I on public.%I to authenticated using ((select auth.uid()) = %I)', p.policyname,p.tablename,owner_column);
    end if;
  end loop;
end;
$$;
commit;
