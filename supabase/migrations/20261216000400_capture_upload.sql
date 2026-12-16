-- Screenshot uploads were always refused: inside the device check, an unqualified "name" meant the
-- computer's name, not the file path. Qualify it.
drop policy if exists captures_owner_insert on storage.objects;
create policy captures_owner_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'captures'
    and (storage.foldername(objects.name))[2] = auth.uid()::text
    and dreampulse_private.is_member(((storage.foldername(objects.name))[1])::uuid)
    and exists (
      select 1 from dreampulse.devices d
      where d.user_id = auth.uid()
        and d.company_id = ((storage.foldername(objects.name))[1])::uuid
        and d.status = 'active'
    )
  );
