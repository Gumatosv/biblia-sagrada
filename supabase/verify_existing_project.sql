begin;
select set_config('test.owner',gen_random_uuid()::text,true),set_config('test.other',gen_random_uuid()::text,true);
insert into auth.users (id,email,raw_user_meta_data)
select current_setting('test.owner')::uuid,'test-'||current_setting('test.owner')||'@example.invalid',jsonb_build_object('nome',repeat('a',100),'sobrenome',repeat('b',100))
union all select current_setting('test.other')::uuid,'test-'||current_setting('test.other')||'@example.invalid','{"nome":"Outro","sobrenome":"Temporario"}'::jsonb;
insert into public.capitulos_lidos(user_id,livro,capitulo) values (current_setting('test.owner')::uuid,'Genesis',1),(current_setting('test.other')::uuid,'Genesis',1);
insert into public.metas_leitura(user_id,escopo,data_alvo) values (current_setting('test.owner')::uuid,'biblia',current_date+30),(current_setting('test.other')::uuid,'biblia',current_date+30);
select set_config('request.jwt.claim.sub',current_setting('test.owner'),true);
set local role authenticated;
do $$
declare affected integer;
begin
 if (select count(*) from public.capitulos_lidos) <> 1 then raise exception 'Chapter isolation failed'; end if;
 if (select count(*) from public.metas_leitura) <> 1 then raise exception 'Goal isolation failed'; end if;
 if (select count(*) from public.profile) <> 1 then raise exception 'Profile isolation failed'; end if;
 update public.metas_leitura set escopo='novo' where user_id=current_setting('test.other')::uuid;
 get diagnostics affected=row_count;
 if affected<>0 then raise exception 'Cross-user update allowed'; end if;
 delete from public.capitulos_lidos where user_id=current_setting('test.other')::uuid;
 get diagnostics affected=row_count;
 if affected<>0 then raise exception 'Cross-user delete allowed'; end if;
 begin
   insert into public.capitulos_lidos(user_id,livro,capitulo) values(current_setting('test.other')::uuid,'Genesis',2);
   raise exception 'Cross-user insert allowed';
 exception when insufficient_privilege then null;
 end;
 begin
   update public.metas_leitura set user_id=current_setting('test.other')::uuid where user_id=current_setting('test.owner')::uuid;
   raise exception 'Owner reassignment allowed';
 exception when insufficient_privilege then null;
 end;
end;
$$;
reset role;
rollback;
