CREATE OR REPLACE FUNCTION public.create_username_identity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE handle text := nullif(lower(trim(NEW.raw_user_meta_data->>'username')),'');
BEGIN
  IF handle IS NOT NULL THEN
    IF handle !~ '^[a-z0-9_.-]{3,24}$' THEN RAISE EXCEPTION 'Invalid username'; END IF;
    IF lower(NEW.email) <> handle || '@users.birchos.app' THEN RAISE EXCEPTION 'Username identity mismatch'; END IF;
    INSERT INTO public.profiles(id,username) VALUES(NEW.id,handle);
  END IF;
  INSERT INTO public.viewer_profiles(id,user_id,name,avatar_url) VALUES(NEW.id,NEW.id,'','');
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.create_username_identity() FROM PUBLIC, anon, authenticated;