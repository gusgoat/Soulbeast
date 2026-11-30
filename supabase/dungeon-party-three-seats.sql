begin;
do $limit$
declare
 command_sql text := pg_get_functiondef('public.sb_dungeon_party_command(text,text,text,uuid,boolean)'::regprocedure);
 public_sql text := pg_get_functiondef('public.sb_dungeon_party_public(text,text,text,uuid)'::regprocedure);
begin
 if position('if n>=4 then raise exception ''party_full''' in command_sql)>0
 and position('if n<2 or n>4 then raise exception ''party_size''' in command_sql)>0 then
  command_sql:=replace(command_sql,'if n>=4 then raise exception ''party_full''','if n>=3 then raise exception ''party_full''');
  command_sql:=replace(command_sql,'if n<2 or n>4 then raise exception ''party_size''','if n<2 or n>3 then raise exception ''party_size''');
  execute command_sql;
 elsif position('if n>=3 then raise exception ''party_full''' in command_sql)=0
 or position('if n<2 or n>3 then raise exception ''party_size''' in command_sql)=0 then
  raise exception 'Unexpected party admission definition';
 end if;
 if position('seats.online and seats.size between 1 and 3' in public_sql)>0 then
  execute replace(public_sql,'seats.online and seats.size between 1 and 3','seats.online and seats.size between 1 and 2');
 elsif position('seats.online and seats.size between 1 and 2' in public_sql)=0 then
  raise exception 'Unexpected public dungeon seat filter';
 end if;
end $limit$;
commit;
