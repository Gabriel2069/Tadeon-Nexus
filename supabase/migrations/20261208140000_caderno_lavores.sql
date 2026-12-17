-- Extend the existing sheet validator without converting stored sheets.
create or replace function private.tdv2_character_valid(d jsonb)
returns boolean language plpgsql immutable security invoker set search_path='' as $$
declare
  november boolean := coalesce(d#>>'{foundation,revision}' = 'TDV-2026-11-23', false);
  owned text[] := array[]::text[]; node record;
  clean jsonb; matrices jsonb; skills jsonb; e jsonb; k text; n numeric;
  m integer; spent integer:=0; credits integer; nx integer; base_nx integer; high_water integer; nx_used integer:=0;
  resource_reinforcements jsonb:='{"pv":0,"pi":0,"pe":0}';
  old_ids jsonb; v integer; expected integer; cap integer; max_resource integer;
begin
  if not d ? 'foundation' then return private.tdv2_legacy_character_valid(d); end if;
  if octet_length(d::text)>8388608 or (not november and d#>>'{foundation,revision}' is distinct from 'VIII') then return false; end if;
  if jsonb_typeof(d#>'{foundation,practices}') is distinct from 'array' or jsonb_array_length(d#>'{foundation,practices}')>40 then return false; end if;
  if november and ((d->'foundation') ? 'legacy' or d#>'{foundation,practices}' <> '[]'::jsonb) then return false; end if;
  -- Reuse common bounds (resource modifiers, effects, face, guard) independently of the new constitution.
  clean:=d-'foundation';
  clean:=jsonb_set(clean,'{matrices}','{"Ímpeto":2,"Cadência":3,"Nexo":3,"Lastro":2}');
  select jsonb_object_agg(key,case when key in ('Engenharia','Investigação') then 2 when key in ('Atletismo','Percepção','Sociedade','Iniciativa') then 1 else 0 end) into skills from jsonb_each(d->'alinhavos');
  clean:=jsonb_set(clean,'{alinhavos}',skills);
  clean:=jsonb_set(clean,'{investments}','[]');
  clean:=jsonb_set(clean,'{milestones}','[]');
  clean:=jsonb_set(clean,'{resources}','{"pv":0,"pi":0,"pe":0}');
  if clean ? 'crisisMarks' then clean:=jsonb_set(clean,'{crisisMarks}',(clean->'crisisMarks')-'surrender'); end if;
  if not private.tdv2_legacy_character_valid(clean) then return false; end if;
  matrices:=d->'matrices'; skills:=d->'alinhavos';
  if jsonb_typeof(matrices) is distinct from 'object' or (select count(*) from jsonb_object_keys(matrices))<>4 then return false; end if;
  foreach k in array array['Ímpeto','Cadência','Nexo','Lastro'] loop
    n:=(matrices->>k)::numeric;
    if n is null or n<>trunc(n) or n<0 or n>5 then return false; end if;
  end loop;
  foreach k in array array['Atletismo','Luta','Pontaria','Furtividade','Engenharia','Ciências','Medicina','Ofício','Percepção','Sobrevivência','Investigação','Condução','Diplomacia','Persuasão','Intimidação','Encenação','Sociedade','Tática','Iniciativa','Canalização','Selagem'] loop
    n:=(skills->>k)::numeric;
    if n is null or n<>trunc(n) or n<0 or n>4 then return false; end if;
  end loop;
  base_nx:=(matrices->>'Nexo')::integer;
  n:=(d#>>'{foundation,nexoHighWater}')::numeric;
  if n is null or n<>trunc(n) or n<0 or n>5 then return false; end if;
  high_water:=n::integer;
  if not d#>'{foundation}' ? 'legacy' then
    if exists(select 1 from jsonb_each_text(matrices) where value::integer>3)
       or (select count(*) from jsonb_each_text(matrices) where value::integer=0)>1
       or (select sum(value::integer) from jsonb_each_text(matrices))>8
       or exists(select 1 from jsonb_each_text(skills) where value::integer>2)
       or (select sum(value::integer) from jsonb_each_text(skills))>6+2*base_nx then return false; end if;
    if d->>'ready'='true' and ((select sum(value::integer) from jsonb_each_text(matrices))<>8 or (select sum(value::integer) from jsonb_each_text(skills))<>6+2*base_nx) then return false; end if;
  else
    if jsonb_typeof(d#>'{foundation,legacy,investmentIds}') is distinct from 'array' or jsonb_typeof(d#>'{foundation,legacy,source}') is distinct from 'string' then return false; end if;
    n:=(d#>>'{foundation,legacy,spent}')::numeric;
    if n is null or n<0 or n<>trunc(n) then return false; end if;
    spent:=n::integer;
  end if;
  if jsonb_typeof(d->'milestones') is distinct from 'array' or jsonb_typeof(d->'investments') is distinct from 'array' then return false; end if;
  m:=jsonb_array_length(d->'milestones');
  if m>20 or jsonb_array_length(d->'investments')>100 or (d->>'ready'='false' and jsonb_array_length(d->'investments')>0) then return false; end if;
  for e in select value from jsonb_array_elements(d->'milestones') loop
    if coalesce(btrim(e->>'event'),'')='' or coalesce(btrim(e->>'incorporation'),'')='' then return false; end if;
  end loop;
  credits:=case when november then 10+4*m+2*(m/4) else 3*m end;
  for e in select value from jsonb_array_elements(d#>'{foundation,practices}') loop
    n:=(e->>'pu')::numeric; v:=(e->>'interval')::integer;
    if n not in (1,2) or n is null or v is null or v<0 or v>19 or v>m or coalesce(btrim(e->>'name'),'')='' or coalesce(e->>'id','')='' then return false; end if;
    credits:=credits+n::integer;
  end loop;
  if exists(select 1 from jsonb_array_elements(d#>'{foundation,practices}') p group by p->>'interval' having sum((p->>'pu')::integer)>2)
    or (select count(*) from jsonb_array_elements(d#>'{foundation,practices}'))<>(select count(distinct p->>'id') from jsonb_array_elements(d#>'{foundation,practices}') p) then return false; end if;
  old_ids:=coalesce(d#>'{foundation,legacy,investmentIds}','[]');
  for e in select value from jsonb_array_elements(d->'investments') loop
    if old_ids ? (e->>'id') then continue; end if;
    if coalesce(btrim(e->>'reason'),'')='' or coalesce(btrim(e->>'target'),'')='' then return false; end if;
    n:=(e->>'cost')::numeric; k:=e->>'target';
    if n is null or n<>trunc(n) or n<0 or n>1000 then return false; end if;
    case e->>'kind'
      when 'Matriz' then
        v:=(matrices->>k)::integer; cap:=case when m>=16 then 5 when m>=4 then 4 else 3 end;
        expected:=case when november then (array[2,3,4,5,8])[v+1] else (array[3,4,5,6,8])[v+1] end;
        if v is null or v>=cap or n<>expected or (v=4 and (coalesce((e->>'transcendent')::boolean,false)=false or coalesce(d#>>'{progression,allowExtraordinary}','false')<>'true')) then return false; end if;
        matrices:=jsonb_set(matrices,array[k],to_jsonb(v+1));
      when 'Alinhavo','Nexo' then
        v:=(skills->>k)::integer; cap:=case when m>=8 then 4 when m>=4 then 3 else 2 end;
        expected:=case when e->>'kind'='Nexo' then 0 when november then (array[2,2,3,4])[v+1] else v+2 end;
        if v is null or v>=cap or n<>expected then return false; end if;
        skills:=jsonb_set(skills,array[k],to_jsonb(v+1));
        if e->>'kind'='Nexo' then nx_used:=nx_used+1; end if;
      when 'Reforço' then
        if k not in ('pv','pi','pe') or n<>(case when november and k='pe' then 1 else 2 end) then return false; end if;
        v:=(resource_reinforcements->>k)::integer+1;
        if v>1+m/4 then return false; end if;
        resource_reinforcements:=jsonb_set(resource_reinforcements,array[k],to_jsonb(v));
      when 'Lavor' then
        if november then
          select * into node from (values
            ('Linha de Cedência', 'atlas:01.01', 0, 2, array[]::text[], null, 0),
            ('Pino Solto', 'atlas:01.02', 0, 2, array[]::text[], null, 0),
            ('Elo Partido', 'atlas:01.03', 0, 2, array[]::text[], null, 0),
            ('Apoio Falso', 'atlas:01.04', 0, 2, array[]::text[], null, 0),
            ('Janela de Fratura', 'atlas:01.05', 4, 3, array['Elo Partido']::text[], null, 0),
            ('Engate em Cadeia', 'atlas:01.06', 4, 3, array['Pino Solto']::text[], null, 0),
            ('Corta-Laço', 'atlas:01.07', 4, 3, array['Apoio Falso']::text[], null, 0),
            ('Contrapeso Invertido', 'atlas:01.08', 4, 3, array[]::text[], 'Ímpeto', 2),
            ('Rastro da Falha', 'atlas:01.09', 4, 3, array['Linha de Cedência']::text[], null, 0),
            ('Fenda Franca', 'atlas:01.10', 4, 3, array['Janela de Fratura']::text[], null, 0),
            ('Queda Mestra', 'atlas:01.11', 12, 4, array['Engate em Cadeia', 'Contrapeso Invertido']::text[], 'Nexo', 3),
            ('Corte de Fonte', 'atlas:01.12', 12, 4, array['Corta-Laço', 'Rastro da Falha']::text[], 'Lastro', 3),
            ('Chave de Ruptura', 'atlas:01.13', 12, 4, array['Linha de Cedência', 'Fenda Franca']::text[], 'Nexo', 3),
            ('Corpo de Escudo', 'atlas:02.01', 0, 2, array[]::text[], null, 0),
            ('Passagem Coberta', 'atlas:02.02', 0, 2, array[]::text[], null, 0),
            ('Anteparo', 'atlas:02.03', 0, 2, array[]::text[], null, 0),
            ('Ponto de Recuo', 'atlas:02.04', 0, 2, array[]::text[], null, 0),
            ('Escudo de Passagem', 'atlas:02.05', 4, 3, array['Corpo de Escudo']::text[], null, 0),
            ('Círculo de Vigia', 'atlas:02.06', 4, 3, array['Passagem Coberta']::text[], null, 0),
            ('Duplo Anteparo', 'atlas:02.07', 4, 3, array['Anteparo']::text[], null, 0),
            ('Fecha-Passo', 'atlas:02.08', 4, 3, array[]::text[], 'Ímpeto', 2),
            ('Mão de Retaguarda', 'atlas:02.09', 4, 3, array['Ponto de Recuo']::text[], null, 0),
            ('Impacto Partilhado', 'atlas:02.10', 4, 3, array['Corpo de Escudo', 'Duplo Anteparo']::text[], null, 0),
            ('Linha Inquebrada', 'atlas:02.11', 12, 4, array['Círculo de Vigia', 'Fecha-Passo']::text[], 'Ímpeto', 3),
            ('Última Travessia', 'atlas:02.12', 12, 4, array['Mão de Retaguarda', 'Impacto Partilhado']::text[], 'Lastro', 3),
            ('Passo de Tangência', 'atlas:03.01', 0, 2, array[]::text[], null, 0),
            ('Âncora de Passagem', 'atlas:03.02', 0, 2, array[]::text[], null, 0),
            ('Marca de Percurso', 'atlas:03.03', 0, 2, array[]::text[], null, 0),
            ('Queda Rasante', 'atlas:03.04', 0, 2, array[]::text[], null, 0),
            ('Rota Dupla', 'atlas:03.05', 4, 3, array['Marca de Percurso']::text[], null, 0),
            ('Contorno de Flanco', 'atlas:03.06', 4, 3, array['Passo de Tangência']::text[], null, 0),
            ('Passo de Brecha', 'atlas:03.07', 4, 3, array['Âncora de Passagem']::text[], null, 0),
            ('Pêndulo de Carga', 'atlas:03.08', 4, 3, array[]::text[], 'Ímpeto', 2),
            ('Desvio de Trajetória', 'atlas:03.09', 4, 3, array['Queda Rasante']::text[], null, 0),
            ('Trilha de Saída', 'atlas:03.10', 4, 3, array['Rota Dupla']::text[], null, 0),
            ('Triângulo de Caça', 'atlas:03.11', 12, 4, array['Contorno de Flanco', 'Passo de Brecha']::text[], 'Cadência', 3),
            ('Travessia de Vãos', 'atlas:03.12', 12, 4, array['Pêndulo de Carga', 'Desvio de Trajetória']::text[], 'Ímpeto', 3),
            ('Marcha Una', 'atlas:03.13', 12, 4, array['Trilha de Saída', 'Âncora de Passagem']::text[], 'Lastro', 3),
            ('Ruído de Fundo', 'atlas:04.01', 0, 2, array[]::text[], null, 0),
            ('Vulto Emprestado', 'atlas:04.02', 0, 2, array[]::text[], null, 0),
            ('Rosto na Multidão', 'atlas:04.03', 0, 2, array[]::text[], null, 0),
            ('Olhar Lateral', 'atlas:04.04', 0, 2, array[]::text[], null, 0),
            ('Silêncio Compartilhado', 'atlas:04.05', 4, 3, array['Ruído de Fundo']::text[], null, 0),
            ('Falsa Origem', 'atlas:04.06', 4, 3, array['Vulto Emprestado']::text[], null, 0),
            ('Véu de Testemunhas', 'atlas:04.07', 4, 3, array['Rosto na Multidão']::text[], null, 0),
            ('Ouvido de Fresta', 'atlas:04.08', 4, 3, array[]::text[], 'Nexo', 2),
            ('Desvio de Atenção', 'atlas:04.09', 4, 3, array['Olhar Lateral']::text[], null, 0),
            ('Rastro Apagado', 'atlas:04.10', 4, 3, array['Falsa Origem']::text[], null, 0),
            ('Teatro de Ausências', 'atlas:04.11', 12, 4, array['Silêncio Compartilhado', 'Desvio de Atenção']::text[], 'Nexo', 3),
            ('Sumiço à Vista', 'atlas:04.12', 12, 4, array['Véu de Testemunhas', 'Rastro Apagado']::text[], 'Cadência', 3),
            ('Arquivo Cego', 'atlas:04.13', 12, 4, array['Ouvido de Fresta', 'Falsa Origem']::text[], 'Lastro', 3),
            ('Sequência de Passos', 'atlas:05.01', 0, 2, array[]::text[], null, 0),
            ('Pó Deslocado', 'atlas:05.02', 0, 2, array[]::text[], null, 0),
            ('Ausência Medida', 'atlas:05.03', 0, 2, array[]::text[], null, 0),
            ('Fio de Depoimento', 'atlas:05.04', 0, 2, array[]::text[], null, 0),
            ('Topografia da Fuga', 'atlas:05.05', 4, 3, array['Sequência de Passos']::text[], null, 0),
            ('Quarto Ausente', 'atlas:05.06', 4, 3, array['Ausência Medida']::text[], null, 0),
            ('Relógio de Vestígios', 'atlas:05.07', 4, 3, array['Pó Deslocado']::text[], null, 0),
            ('Cotejo de Fontes', 'atlas:05.08', 4, 3, array['Fio de Depoimento']::text[], null, 0),
            ('Nervo da Falha', 'atlas:05.09', 4, 3, array[]::text[], 'Nexo', 2),
            ('Prova de Avesso', 'atlas:05.10', 4, 3, array['Cotejo de Fontes']::text[], null, 0),
            ('Cena em Negativo', 'atlas:05.11', 12, 4, array['Quarto Ausente', 'Relógio de Vestígios']::text[], 'Nexo', 3),
            ('Malha de Implicados', 'atlas:05.12', 12, 4, array['Topografia da Fuga', 'Prova de Avesso']::text[], 'Lastro', 3),
            ('Pergunta de Gume', 'atlas:06.01', 0, 2, array[]::text[], null, 0),
            ('Termo Claro', 'atlas:06.02', 0, 2, array[]::text[], null, 0),
            ('Voz de Alerta', 'atlas:06.03', 0, 2, array[]::text[], null, 0),
            ('Olhos da Praça', 'atlas:06.04', 0, 2, array[]::text[], null, 0),
            ('Cláusula de Retorno', 'atlas:06.05', 4, 3, array['Termo Claro']::text[], null, 0),
            ('Contramando', 'atlas:06.06', 4, 3, array['Voz de Alerta']::text[], null, 0),
            ('Contradição Pública', 'atlas:06.07', 4, 3, array['Olhos da Praça']::text[], null, 0),
            ('Ponto Comum', 'atlas:06.08', 4, 3, array['Pergunta de Gume', 'Termo Claro']::text[], null, 0),
            ('Testemunha-Chave', 'atlas:06.09', 4, 3, array[]::text[], 'Lastro', 2),
            ('Bandeira Baixa', 'atlas:06.10', 4, 3, array['Contramando']::text[], null, 0),
            ('Foro de Três', 'atlas:06.11', 12, 4, array['Ponto Comum', 'Contradição Pública']::text[], 'Nexo', 3),
            ('Ordem em Xeque', 'atlas:06.12', 12, 4, array['Contramando', 'Testemunha-Chave']::text[], 'Lastro', 3),
            ('Acordo de Evacuação', 'atlas:06.13', 12, 4, array['Bandeira Baixa', 'Cláusula de Retorno']::text[], 'Lastro', 3),
            ('Adaptador de Campo', 'atlas:07.01', 0, 2, array[]::text[], null, 0),
            ('Peça Vicária', 'atlas:07.02', 0, 2, array[]::text[], null, 0),
            ('Leitura de Máquina', 'atlas:07.03', 0, 2, array[]::text[], null, 0),
            ('Acesso Ordenado', 'atlas:07.04', 0, 2, array[]::text[], null, 0),
            ('Linha de Alimentação', 'atlas:07.05', 4, 3, array['Adaptador de Campo']::text[], null, 0),
            ('Gatilho de Recuo', 'atlas:07.06', 4, 3, array['Peça Vicária']::text[], null, 0),
            ('Ferramenta Bifronte', 'atlas:07.07', 4, 3, array['Acesso Ordenado']::text[], null, 0),
            ('Passarela Ajustável', 'atlas:07.08', 4, 3, array['Adaptador de Campo', 'Leitura de Máquina']::text[], null, 0),
            ('Mão de Roldana', 'atlas:07.09', 4, 3, array[]::text[], 'Ímpeto', 2),
            ('Sentinela de Fio', 'atlas:07.10', 4, 3, array['Leitura de Máquina']::text[], null, 0),
            ('Oficina de Campanha', 'atlas:07.11', 12, 4, array['Passarela Ajustável', 'Ferramenta Bifronte']::text[], 'Nexo', 3),
            ('Reserva de Engenho', 'atlas:07.12', 12, 4, array['Linha de Alimentação', 'Peça Vicária']::text[], 'Nexo', 3),
            ('Engrenagem de Vigia', 'atlas:07.13', 12, 4, array['Gatilho de Recuo', 'Sentinela de Fio']::text[], 'Cadência', 3),
            ('Mão Estanque', 'atlas:08.01', 0, 2, array[]::text[], null, 0),
            ('Respiração de Retorno', 'atlas:08.02', 0, 2, array[]::text[], null, 0),
            ('Peso Partilhado', 'atlas:08.03', 0, 2, array[]::text[], null, 0),
            ('Pouso de Guarda', 'atlas:08.04', 0, 2, array[]::text[], null, 0),
            ('Sutura de Campo', 'atlas:08.05', 4, 3, array['Mão Estanque']::text[], null, 0),
            ('Retorno ao Nome', 'atlas:08.06', 4, 3, array['Respiração de Retorno']::text[], null, 0),
            ('Mão de Resgate', 'atlas:08.07', 4, 3, array['Peso Partilhado']::text[], null, 0),
            ('Ferida Contida', 'atlas:08.08', 4, 3, array['Sutura de Campo']::text[], null, 0),
            ('Guarda do Limiar', 'atlas:08.09', 4, 3, array[]::text[], 'Lastro', 2),
            ('Corredor de Amparo', 'atlas:08.10', 4, 3, array['Pouso de Guarda', 'Mão de Resgate']::text[], null, 0),
            ('Vigília de Amparo', 'atlas:08.11', 12, 4, array['Guarda do Limiar', 'Retorno ao Nome']::text[], 'Lastro', 3),
            ('Fôlego de Outro', 'atlas:08.12', 12, 4, array['Sutura de Campo', 'Corredor de Amparo']::text[], 'Ímpeto', 3),
            ('Primeiro Sinal', 'atlas:09.01', 0, 2, array[]::text[], null, 0),
            ('Pulso Reservado', 'atlas:09.02', 0, 2, array[]::text[], null, 0),
            ('Repetição Consciente', 'atlas:09.03', 0, 2, array[]::text[], null, 0),
            ('Aviso de Compasso', 'atlas:09.04', 0, 2, array[]::text[], null, 0),
            ('Vez Marcada', 'atlas:09.05', 4, 3, array['Primeiro Sinal']::text[], null, 0),
            ('Golpe Cadenciado', 'atlas:09.06', 4, 3, array['Pulso Reservado']::text[], null, 0),
            ('Ritmo Interrompido', 'atlas:09.07', 4, 3, array[]::text[], 'Cadência', 2),
            ('Janela de Aviso', 'atlas:09.08', 4, 3, array['Aviso de Compasso']::text[], null, 0),
            ('Respiração de Marcha', 'atlas:09.09', 4, 3, array['Repetição Consciente']::text[], null, 0),
            ('Rendição de Posto', 'atlas:09.10', 4, 3, array['Vez Marcada', 'Pulso Reservado']::text[], null, 0),
            ('Compasso a Três', 'atlas:09.11', 12, 4, array['Golpe Cadenciado', 'Janela de Aviso']::text[], 'Nexo', 3),
            ('Último Intervalo', 'atlas:09.12', 12, 4, array['Ritmo Interrompido', 'Rendição de Posto']::text[], 'Lastro', 3)
          ) as atlas(name,id,marco,cost,parents,matrix,grade) where name=k;
          if not found then return false; end if;
          if k=any(owned) or m<node.marco or n<>node.cost or (e->>'transcendent') is distinct from 'false'
            or not (node.parents <@ owned) or (node.matrix is not null and (matrices->>node.matrix)::integer<node.grade)
            or (select count(*) from jsonb_array_elements(d->'records') r where r->>'kind'='Lavor' and r->>'name'=k and r->>'id'=node.id)<>1
          then return false; end if;
          owned:=array_append(owned,k);
        elsif n not in (4,6) and not (n>=8 and m>=16 and coalesce((e->>'transcendent')::boolean,false) and coalesce(d#>>'{progression,allowExtraordinary}','false')='true') then return false;
        end if;
      else return false;
    end case;
    spent:=spent+n::integer;
  end loop;
  if november and (select count(*) from jsonb_array_elements(d->'records') r where left(r->>'id',6)='atlas:')<>cardinality(owned) then return false; end if;
  nx:=(matrices->>'Nexo')::integer;
  if nx_used>2*(greatest(high_water,nx)-base_nx) or spent>credits then return false; end if;
  foreach k in array array['pv','pi','pe'] loop
    n:=(d->'resources'->>k)::numeric;
    max_resource:=case k when 'pv' then 2*(4+m)+2*(matrices->>'Ímpeto')::integer+2*(resource_reinforcements->>'pv')::integer when 'pi' then ceil(1.75*(3+m))::integer+2*(matrices->>'Lastro')::integer+2*(resource_reinforcements->>'pi')::integer else 5+m+2*(matrices->>'Cadência')::integer+(resource_reinforcements->>'pe')::integer end;
    if november then
      max_resource:=max_resource+(case k when 'pv' then 4+m/4 when 'pi' then 3+m/4 else 1 end);
    end if;
    max_resource:=greatest(0,max_resource+coalesce((d->'resourceModifiers'->>k)::integer,0));
    if n is null or n<>trunc(n) or n<0 or n>max_resource then return false; end if;
  end loop;
  if d#>'{crisisMarks}' ? 'surrender' then n:=(d#>>'{crisisMarks,surrender}')::numeric; if n is null or n<>trunc(n) or n<0 or n>3 then return false; end if; end if;
  return true;
exception when invalid_text_representation or numeric_value_out_of_range or invalid_parameter_value then return false;
end; $$;
