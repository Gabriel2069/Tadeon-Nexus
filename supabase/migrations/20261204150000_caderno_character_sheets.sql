-- The lock covers snapshot and conversion together, so an edit cannot fall between them.
lock table public.character_sheets in access exclusive mode;
create table private.caderno_sheet_originals (
  sheet_id uuid primary key references public.character_sheets(id) on delete cascade,
  original jsonb not null
);
alter table private.caderno_sheet_originals enable row level security;
revoke all on private.caderno_sheet_originals from public, anon, authenticated;
grant select on private.caderno_sheet_originals to authenticated;
create policy read_owned_original on private.caderno_sheet_originals for select to authenticated
using (exists (select 1 from public.character_sheets s where s.id=sheet_id
  and (s.owner_id=(select auth.uid()) or exists(select 1 from public.user_roles r
       where r.user_id=(select auth.uid()) and r.role='mestre'))));

create function public.get_caderno_sheet_original(p_sheet_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select original from private.caderno_sheet_originals where sheet_id=p_sheet_id
$$;
revoke all on function public.get_caderno_sheet_original(uuid) from public,anon;
grant execute on function public.get_caderno_sheet_original(uuid) to authenticated;

insert into private.caderno_sheet_originals
select id,to_jsonb(s) from public.character_sheets s
where tdv2_data#>>'{foundation,revision}' is distinct from 'TDV-2026-11-23';

alter table public.character_sheets add column caderno_has_original boolean not null default false;
alter table public.character_sheets disable trigger preserve_november_revision;
do $convert$
declare
  seed constant jsonb := '{"version":2,"foundation":{"revision":"TDV-2026-11-23","nexoHighWater":0,"practices":[]},"ready":false,"matrices":{"Ímpeto":1,"Cadência":1,"Nexo":1,"Lastro":1},"alinhavos":{"Atletismo":0,"Luta":0,"Pontaria":0,"Furtividade":0,"Engenharia":0,"Ciências":0,"Medicina":0,"Ofício":0,"Percepção":0,"Sobrevivência":0,"Investigação":0,"Condução":0,"Diplomacia":0,"Persuasão":0,"Intimidação":0,"Encenação":0,"Sociedade":0,"Tática":0,"Iniciativa":0,"Canalização":0,"Selagem":0},"face":{"origin":"","occupation":"","conviction":"","limit":"","mark":{"trigger":"","manifestation":"","residue":""},"links":[{"id":"","node":"","nature":"","state":"Frágil","grade":1,"offer":"","demand":"","tension":""}],"anchor":{"pillar":"Convicção","detail":"","shaken":false}},"creation":{"groupReason":"","familiarities":[],"reviewed":false},"resources":{"pv":14,"pi":11,"pe":8},"guard":{"modifier":0,"source":"","broken":false},"equilibrium":0,"tension":0,"milestones":[],"investments":[],"records":[],"conditions":[],"scene":{"shaken":[],"forcedAtZero":false,"recoveryWindow":""},"critical":"Ativa","deathWindow":"","history":"","notes":""}';
  item record; src jsonb; previous jsonb; d jsonb; candidate jsonb; rec jsonb; fields jsonb;
  k text; kind text; lo int; hi int; mid int;
begin
  for item in select sheet_id,original from private.caderno_sheet_originals loop
    src:=item.original;
    previous:=src->'tdv2_data';
    d:=jsonb_set(seed,'{face,links,0,id}',to_jsonb(gen_random_uuid()::text));
    if (src->>'rules_version')::int=2 then
      d:=previous || jsonb_build_object('foundation',seed->'foundation','ready',false,
        'investments','[]'::jsonb,'resources','{"pv":0,"pi":0,"pe":0}'::jsonb);
      -- Retain each legal initial distribution. Reserve balances are capped after the ledger.
      if not private.tdv2_character_valid(d) then
        candidate:=jsonb_set(d,'{alinhavos}',seed->'alinhavos');
        if not private.tdv2_character_valid(candidate) then
          candidate:=jsonb_set(d,'{matrices}',seed->'matrices');
        end if;
        if not private.tdv2_character_valid(candidate) then
          candidate:=d || jsonb_build_object('matrices',seed->'matrices','alinhavos',seed->'alinhavos');
        end if;
        d:=candidate;
      end if;
      if previous->>'ready'='true' then
        candidate:=d || '{"ready":true}';
        if private.tdv2_character_valid(candidate) then
          d:=candidate;
          for rec in select value from jsonb_array_elements(previous->'investments') loop
            candidate:=jsonb_set(d,'{investments}',(d->'investments')||jsonb_build_array(rec));
            if private.tdv2_character_valid(candidate) then d:=candidate; end if;
          end loop;
        end if;
      end if;
      foreach k in array array['pv','pi','pe'] loop
        lo:=0; hi:=(previous->'resources'->>k)::int;
        while lo<hi loop
          mid:=(lo+hi+1)/2;
          if private.tdv2_character_valid(jsonb_set(d,array['resources',k],to_jsonb(mid))) then lo:=mid;
          else hi:=mid-1; end if;
        end loop;
        d:=jsonb_set(d,array['resources',k],to_jsonb(lo));
      end loop;
    else
      d:=d || jsonb_build_object('history',coalesce(src#>>'{description,historia}',''),
        'notes',coalesce(src->>'notes',''));
      d:=jsonb_set(d,'{face}',(d->'face') || jsonb_build_object(
        'origin',coalesce(src->>'origin',''),'occupation',coalesce(src->>'occupation',''),
        'conviction',coalesce(nullif(src#>>'{identity_data,conviction}',''),src->>'motivation',''),
        'limit',coalesce(src#>>'{identity_data,limit}','')));
      d:=jsonb_set(d,'{face,mark,manifestation}',to_jsonb(coalesce(src->>'brand','')));
      if jsonb_typeof(src#>'{identity_data,links}')='array' and jsonb_array_length(src#>'{identity_data,links}')>0 then
        d:=jsonb_set(d,'{face,links}',(select jsonb_agg(seed#>'{face,links,0}' || jsonb_build_object(
          'id',coalesce(nullif(v->>'id',''),gen_random_uuid()::text),'node',coalesce(v->>'name',''),
          'nature',coalesce(v->>'relation','')) order by n)
          from jsonb_array_elements(src#>'{identity_data,links}') with ordinality as links(v,n)));
      end if;
      for k,kind in select * from (values ('inventory','Equipamento'),('defense_items','Equipamento'),
        ('weapons','Arma'),('abilities','Lavor'),('plots','Trama'),('fragments_items','Fragmento')) kinds loop
        if jsonb_typeof(src->k)='array' then
          for rec in select value from jsonb_array_elements(src->k) loop
            select coalesce(jsonb_object_agg(key,coalesce(value,'')),'{}') into fields from jsonb_each_text(rec-'id'-'nome'-'name');
            fields:=fields || jsonb_build_object('Descrição',coalesce(rec->>'descricao',''),'Registro de origem',k);
            d:=jsonb_set(d,'{records}',(d->'records') || jsonb_build_array(jsonb_build_object(
              'id',coalesce(nullif(rec->>'id',''),gen_random_uuid()::text),'kind',kind,
              'name',coalesce(rec->>'nome',rec->>'name','Sem nome'),'fields',fields)));
          end loop;
        end if;
      end loop;
    end if;
    if not private.tdv2_character_valid(d) then raise exception 'Invalid consolidated sheet; conversion cancelled'; end if;
    update public.character_sheets set rules_version=2,tdv2_data=d,caderno_has_original=true where id=item.sheet_id;
  end loop;
end; $convert$;
alter table public.character_sheets enable trigger preserve_november_revision;
